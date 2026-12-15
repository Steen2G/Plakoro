const { pool, sql, run, pair, create, report } = require('./qa19');
const assert = require('assert/strict');
const jwt = require('jsonwebtoken');
const app = require('../../server');
const server = require('http').createServer(app);
const { io } = require('socket.io-client');
const { once } = require('events');
const wait = require('timers/promises').setTimeout;
const sockets = [];
let stop;
async function until(fn) {
  for (let i = 0; i < 120; i++) {
    if (await fn()) return;
    await wait(100);
  }
  throw Error('TIMEOUT');
}
async function test() {
  const grants = await sql('SHOW GRANTS');
  assert.equal((await sql('SELECT CURRENT_ROLE() r'))[0].r, 'NONE');
  assert(
    grants.every((g) => {
      const s = Object.values(g)[0];
      return (
        s.startsWith('GRANT USAGE ON *.*') ||
        (s.includes('ON `' + process.env.DB_NAME + '`.') &&
          !/GRANT OPTION|ALTER|CREATE|DROP/.test(s))
      );
    }),
  );
  await assert.rejects(sql('SELECT id_usuario FROM plakoro.usuarios LIMIT 0'), (e) =>
    [1142, 1044].includes(e.errno),
  );
  await assert.rejects(sql('UPDATE partida_jugador SET snapshot_json=NULL WHERE 0'), (e) =>
    [1142, 1143].includes(e.errno),
  );
  stop = await require('../../services/Live').attach(app, server);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const url = 'http://127.0.0.1:' + server.address().port;
  const { h, g, sala, codigo } = await pair();
  const third = await create();
  function token(u, ttl = 600) {
    return require('../../services/Sessions').register(
      jwt.sign(
        { id_usuario: u.id_usuario, nombre_usuario: u.nombre_usuario, roles: [] },
        process.env.JWT_SECRET,
        { expiresIn: ttl, jwtid: require('crypto').randomUUID() },
      ),
    );
  }
  async function http(u, op, body, expected = 200) {
    const r = await fetch(url + '/api/salas/' + op, {
      method: body ? 'POST' : 'GET',
      headers: {
        Authorization: 'Bearer ' + (typeof u === 'string' ? u : token(u)),
        'Content-Type': 'application/json',
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await r.json();
    assert.equal(r.status, expected, op + ' ' + r.status);
    assert(!/password_hash|snapshot_json|correo|sqlMessage/.test(JSON.stringify(data)));
    return data.datos;
  }
  async function connect(u, fail = false) {
    const s = io(url, {
      auth: { token: typeof u === 'string' ? u : token(u) },
      forceNew: true,
      reconnection: false,
    });
    sockets.push(s);
    s.on('estado', (v) => {
      s.view = v;
    });
    s.on('sala', (v) => {
      s.shared = v;
    });
    await once(s, fail ? 'connect_error' : 'connect');
    return s;
  }
  await connect(token(g, -1), true);
  const expiring = await connect(token(third, 2));
  await until(() => !expiring.connected);
  const revoked = await connect(third);
  const dir = require('path').join(process.env.LOCALAPPDATA, 'Plakoro19');
  const admin = require('dotenv').parse(
    require('fs').readFileSync(require('path').join(dir, 'admin.env')),
  );
  const manager = await require('mysql2/promise').createConnection({
    ...require('../../config/database'),
    user: admin.DB_USER,
    password: admin.DB_PASSWORD,
  });
  try {
    assert.equal((await manager.query('SELECT DATABASE() db'))[0][0].db, process.env.DB_NAME);
    await manager.execute("UPDATE usuarios SET estado='SUSPENDIDO' WHERE id_usuario=?", [
      third.id_usuario,
    ]);
    await until(() => !revoked.connected);
    await http(third, 'actual', null, 403);
    await connect(third, true);
  } finally {
    await manager.execute("UPDATE usuarios SET estado='ACTIVO' WHERE id_usuario=?", [
      third.id_usuario,
    ]);
    await manager.end();
  }
  await http(token(g, -1), 'actual', null, 401);
  const a = await connect(h),
    b = await connect(g),
    extra = await connect(g),
    unknown = await connect(third);
  await until(() => a.view && b.view && extra.view && unknown.view === null);
  unknown.emit('join', sala);
  await once(unknown, 'disconnect');
  extra.disconnect();
  await wait(900);
  assert((await http(h, 'actual')).miembros.every((m) => m.conectado));
  assert(!Object.hasOwn(a.view.miembros[1], 'id_perfil'));
  assert.equal(a.view.id_perfil, h.id_perfil);
  assert(!JSON.stringify(a.shared).includes('id_perfil'));
  await Promise.all(Array.from({ length: 32 }, () => http(h, 'actual')));
  await http(g, 'iniciar', { sala, numero: 1 }, 403);
  await http(g, 'cerrar', { sala, numero: 0 }, 403);
  await http(g, 'perfil', { sala, perfil: h.id_perfil }, 409);
  await http(third, 'historial?sala=' + sala, null, 404);
  await http(third, 'ingresar', { codigo }, 409);
  await http(third, 'ingresar', { codigo: "' OR 1=1" }, 400);
  await http(g, 'preparar', { sala, listo: 1 }, 400);
  await http(h, 'iniciar', { sala, numero: 1, id_ganador: h.id_usuario }, 400);
  assert.equal(
    (
      await fetch(url + '/api/salas/crear', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{',
      })
    ).status,
    400,
  );
  const gate = Promise.withResolvers(),
    resume = Promise.withResolvers();
  const orig = pool.getConnection.bind(pool);
  pool.getConnection = async () => {
    const c = await orig(),
      execute = c.execute.bind(c);
    c.execute = async (q, args) => {
      const r = await execute(q, args);
      if (q.includes('INSERT INTO partida_evento')) {
        gate.resolve();
        await resume.promise;
        throw Error('INJECT');
      }
      return r;
    };
    return c;
  };
  const attempt = http(h, 'iniciar', { sala, numero: 1 }, 500);
  await gate.promise;
  try {
    await wait(900);
    assert(!a.view.partida && !b.view.partida);
    assert.equal((await sql('SELECT * FROM partidas WHERE id_sala=?', sala)).length, 0);
  } finally {
    resume.resolve();
    pool.getConnection = orig;
  }
  await attempt;
  const proto = require('socket.io').Socket.prototype;
  const emit = proto.emit;
  let failures = 0;
  proto.emit = function (k, data, ...args) {
    if (k === 'estado' && data?.partida && !failures++) {
      throw Error('INJECT');
    }
    return emit.call(this, k, data, ...args);
  };
  const start = () => http(h, 'iniciar', { sala, numero: 1 });
  const [one, two] = await Promise.all([start(), start()]);
  assert.deepEqual(one, two);
  const partida = one.id_partida;
  await until(() => failures > 0);
  proto.emit = emit;
  assert.equal((await http(h, 'actual')).partida.id_partida, partida);
  console.log('C19-20 OK');
  await http(h, 'cerrar', { sala, numero: 0 }, 409);
  await assert.rejects(
    require('../../services/AttackService').configurarAtaquesPerfil(
      h.id_usuario,
      h.id_perfil,
      h.ids,
    ),
    /USUARIO_EN_PARTIDA/,
  );
  await assert.rejects(
    require('../../services/DiceService').restablecerDadosPerfil(g.id_usuario, g.id_perfil),
    /USUARIO_EN_PARTIDA/,
  );
  const params = '?sala=' + sala + '&partida=' + partida;
  const game = await http(h, 'partida' + params);
  assert.equal(game.jugadores[0].enekoro.length, 3);
  assert(!('enekoro' in game.jugadores[1]));
  const [initial, opened] = await http(h, 'eventos' + params);
  assert.equal(initial.tipo_evento, 'PARTIDA_INICIADA');
  assert.equal(opened.tipo_evento, 'TURNO_INICIADO');
  assert.deepEqual(
    await http(
      h,
      'eventos' + params + '&fecha=' + encodeURIComponent(initial.fecha) + '&evento=' + initial.id,
    ),
    [opened],
  );
  await http(h, 'eventos' + params + '&limite=0', null, 400);
  await until(() => a.view?.partida && b.view?.partida);
  assert(!('enekoro' in b.view.partida.jugadores[0]));
  const [actor, other] = game.id_usuario_inicial === h.id_usuario ? [h, g] : [g, h];
  const t = (await http(actor, 'actual')).partida.turno;
  assert.equal(t.dados, 2);
  assert.equal((await http(other, 'actual')).partida.turno.permitidas.length, 0);
  const intent = { sala, partida, turno: 1, version: t.version, posicion: t.permitidas[0] };
  assert(intent.posicion);
  for (const key of ['ps', 'ganador', 'dados', 'moneda', 'energia', 'dano', 'estado', 'tiempo'])
    await http(actor, 'declarar', { ...intent, [key]: 1 }, 400);
  await http(other, 'declarar', intent, 403);
  await http(third, 'declarar', intent, 404);
  await http(actor, 'declarar', { ...intent, posicion: 5 }, 409);
  await http(actor, 'declarar', { ...intent, turno: 2 }, 409);
  await http(actor, 'declarar', intent);
  await http(actor, 'declarar', intent, 409);
  await until(() => [a, b].every((s) => s.view?.partida?.turno?.fase === 'DECLARADO'));
  assert.equal(b.view.partida.turno.posicion, intent.posicion);
  assert(!('enekoro' in b.view.partida.jugadores[0]));
  assert.equal((await fetch(url + '/api/salas/actual')).status, 401);
  await http('token-invalido', 'actual', null, 401);
  await http(actor, 'tirar', { sala, partida, turno: 1, version: '1 OR 1=1' }, 400);
  const roll = { sala, partida, turno: 1, version: a.view.partida.turno.version };
  await http(actor, 'tirar', { ...roll, dados: [] }, 400);
  await http(other, 'tirar', roll, 403);
  await http(third, 'tirar', roll, 404);
  const confirmed = await http(actor, 'tirar', roll);
  assert.equal(confirmed.ultima.dados.length, 2);
  await http(actor, 'tirar', roll, 409);
  await until(() => [a, b].every((s) => s.view?.partida?.turno?.numero === 2));
  assert.deepEqual(a.view.partida.ultima, b.view.partida.ultima);
  assert(!JSON.stringify(a.view.partida.ultima).includes('id_chip'));
  await http(h, 'rendirse', { sala, partida });
  // Retener una lectura Socket.IO ya autorizada mientras entra la salida HTTP.
  const rooms = require('../../services/RoomService');
  const read = rooms.run,
    live = app.locals.live,
    dispatch = live.request;
  const held = Promise.withResolvers(),
    release = Promise.withResolvers(),
    queued = Promise.withResolvers();
  const observed = [];
  b.on('estado', (data) => observed.push(data?.id_sala ?? null));
  let leaving;
  try {
    rooms.run = async (...args) => {
      const result = await read(...args);
      if (args[0] === g.id_usuario && args[1] === 'actual') {
        held.resolve();
        await release.promise;
      }
      return result;
    };
    const timeout = AbortSignal.timeout(10000);
    const bound = (promise) =>
      Promise.race([
        promise,
        new Promise((_, reject) =>
          timeout.addEventListener('abort', () => reject(Error('BARRERA')), { once: true }),
        ),
      ]);
    await bound(held.promise);
    live.request = (fn) => {
      queued.resolve();
      return dispatch(fn);
    };
    leaving = http(g, 'salir', { sala, numero: 1 });
    await bound(queued.promise);
    assert.equal(
      (await sql('SELECT id_sala FROM sala_participante WHERE id_usuario=?', g.id_usuario)).length,
      1,
    );
  } finally {
    rooms.run = read;
    live.request = dispatch;
    release.resolve();
  }
  await leaving;
  await until(() => b.view === null);
  await http(g, 'partida' + params, null, 404);
  await http(third, 'ingresar', { codigo: codigo.toLowerCase() });
  assert.deepEqual(await http(third, 'historial?sala=' + sala), []);
  await http(third, 'eventos' + params, null, 404);
  await http(third, 'salir', { sala, numero: 1 });
  assert.equal(b.shared, null);
  assert.equal(observed.at(-1), null);
  assert(!observed.slice(observed.indexOf(null)).some(Boolean));
  await http(g, 'ingresar', { codigo });
  assert.equal((await http(g, 'historial?sala=' + sala)).length, 1);
  await http(h, 'cerrar', { sala, numero: 1 });
  await until(() => a.view === null);
  for (let i = 0; i < 31; i++) {
    const r = await fetch(url + '/api/salas/ingresar', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token(third), 'content-type': 'application/json' },
      body: '{}',
    });
    if (i === 30) assert.equal(r.status, 429);
  }
  console.log('HTTP Socket.IO privacidad permisos OK');
}
test()
  .catch((e) => {
    console.error(e.operator, e.actual?.length, e.expected?.length);
    report(e);
  })
  .finally(async () => {
    for (const s of sockets) s.disconnect();
    await stop?.();
    server.close();
    await pool.end();
  });
