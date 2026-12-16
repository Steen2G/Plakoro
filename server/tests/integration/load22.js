const { pool, sql, report } = require('./qa19');
const assert = require('node:assert/strict'),
  { once } = require('node:events'),
  { setTimeout: wait } = require('node:timers/promises');
const { monitorEventLoopDelay } = require('node:perf_hooks'),
  { randomUUID } = require('node:crypto');
const app = require('../../server'),
  http = require('node:http').createServer(app);
const sockets = [],
  delay = monitorEventLoopDelay({ resolution: 10 });
let stop,
  base,
  events = 0;
const long = process.argv.includes('--soak');
const deadline = performance.now() + (long ? 500000 : 90000);
async function request(path, headers, body) {
  const r = await fetch(base + '/api/' + path, {
    method: body ? 'POST' : 'GET',
    headers: { ...headers, 'content-type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(8000),
  });
  assert.equal(r.status, 200);
  return r;
}
function limits() {
  assert(
    performance.now() < deadline &&
      process.memoryUsage().rss < 512 * 1024 * 1024 &&
      require('node:os').freemem() > 512 * 1024 * 1024,
  );
}
async function connect(headers) {
  const s = require('socket.io-client').io(base, {
    extraHeaders: headers,
    transports: ['websocket'],
    reconnection: false,
    forceNew: true,
  });
  sockets.push(s);
  s.onAny(() => events++);
  const controller = new AbortController();
  const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(6000)]);
  try {
    await Promise.race([
      once(s, 'connect', { signal }),
      once(s, 'connect_error', { signal }).then(() => {
        throw Error('socket');
      }),
    ]);
  } finally {
    controller.abort();
  }
}
function sample() {
  global.gc?.();
  const m = process.memoryUsage(),
    p = pool.pool;
  return [m.rss, m.heapUsed, m.heapTotal, m.external]
    .map((n) => Math.round(n / 1024))
    .concat(
      p._allConnections.length,
      p._connectionQueue.length,
      sockets.filter((s) => s.connected).length,
      process.getActiveResourcesInfo().filter((x) => x === 'Timeout').length,
      http.listenerCount('request'),
    );
}
async function phase(users, ms, pause = 125) {
  const times = [],
    start = performance.now(),
    cpu = process.cpuUsage(),
    before = events;
  delay.reset();
  await Promise.all(
    users.map(async (h, i) => {
      let j = i;
      do {
        limits();
        const t = performance.now();
        await (await request(j++ % 2 ? 'salas/actual' : 'auth/personajes', h)).json();
        times.push(performance.now() - t);
        await wait(pause);
      } while (performance.now() - start < ms);
    }),
  );
  const elapsed = performance.now() - start,
    c = process.cpuUsage(cpu);
  times.sort((a, b) => a - b);
  console.log(
    JSON.stringify({
      sessions: require('../../services/Sessions').stats(),
      live: app.locals.live.counts(),
      n: users.length,
      ms: Math.round(elapsed),
      requests: times.length,
      rps: Math.round((times.length * 1000) / elapsed),
      eps: ((events - before) * 1000) / elapsed,
      p: [0.5, 0.95, 0.99].map((v) => +times[Math.floor(v * times.length)].toFixed(2)),
      cpuMs: Math.round((c.user + c.system) / 1000),
      loop99: Math.round(delay.percentile(99) / 1e6),
      resources: sample(),
    }),
  );
}
async function main() {
  const [meta] = await sql(
    'SELECT DATABASE() db,CURRENT_USER() u,CURRENT_ROLE() r,(SELECT COUNT(*) FROM salas) n',
  );
  assert(
    meta.db === process.env.DB_NAME &&
      meta.u === process.env.DB_USER + '@localhost' &&
      meta.r === 'NONE' &&
      !meta.n,
  );
  for (const g of await sql('SHOW GRANTS'))
    assert(
      Object.values(g)[0].startsWith('GRANT USAGE ON *.*') ||
        Object.values(g)[0].includes('ON `' + meta.db + '`.'),
    );
  stop = await require('../../services/Live').attach(app, http);
  http.listen(0, '127.0.0.1');
  await once(http, 'listening');
  base = 'http://127.0.0.1:' + http.address().port;
  const counters = () =>
    sql(
      "SHOW GLOBAL STATUS WHERE Variable_name IN ('Innodb_deadlocks','Innodb_row_lock_waits','Innodb_row_lock_time')",
    );
  console.log('before', await counters());
  const start = performance.now();
  delay.enable();
  const accounts = await Promise.all(
    Array.from({ length: 12 }, async () => {
      const nombre_usuario = 'L' + randomUUID().slice(0, 8),
        password = randomUUID();
      await require('../../services/AuthService').registrarUsuario({
        nombre_usuario,
        password,
        correo: nombre_usuario + '@example.invalid',
      });
      return { identificador: nombre_usuario, password };
    }),
  );
  const t = performance.now();
  const users = await Promise.all(
    accounts.map(async (body) => {
      const r = await request('auth/login', {}, body);
      assert(!('token' in (await r.json())));
      return { Cookie: r.headers.get('set-cookie').split(';')[0] };
    }),
  );
  if (long) {
    // Credencial sintética sin transmitir, para observar la purga sin nuevos accesos.
    require('../../services/Sessions').register(
      require('jsonwebtoken').sign({ id_usuario: 1 }, require('node:crypto').randomBytes(32), {
        expiresIn: 15,
        jwtid: randomUUID(),
      }),
    );
  }
  console.log('login12 ms', Math.round(performance.now() - t), sample());
  for (const n of [2, 6, 12]) {
    const group = users.slice(0, n);
    await Promise.all(group.slice(sockets.length).map(connect));
    await phase(group, 3000);
  }
  for (let i = 0; i < (long ? 12 : 1); i++) {
    sockets.splice(0).forEach((s) => s.disconnect());
    await Promise.all(users.map(connect));
    await phase(users, long ? 30000 : 3000);
    if (long) {
      const { pair, run, ready } = require('./qa19');
      const players = await Promise.all(
        accounts.slice(0, i === 0 ? 10 : 2).map(async ({ identificador }) => {
          const [u] = await sql(
            'SELECT id_usuario FROM usuarios WHERE nombre_usuario=?',
            identificador,
          );
          const [p] = await require('../../services/AuthService').obtenerPersonajesUsuario(
            u.id_usuario,
          );
          const attacks = require('../../services/AttackService');
          const { ataques } = await attacks.obtenerAtaquesPersonaje(p.id_pj);
          await attacks.configurarAtaquesPerfil(
            u.id_usuario,
            p.id_perfil,
            ataques.slice(0, 4).map((a) => a.id_ataque),
          );
          return { ...u, ...p };
        }),
      );
      const rooms = await Promise.all(
        Array.from({ length: players.length / 2 }, (_, k) =>
          pair(players[2 * k], players[2 * k + 1]),
        ),
      );
      for (const room of rooms)
        room.first = await run(room.h, 'iniciar', { sala: room.sala, numero: 1 });
      console.log('simultaneous', rooms.length);
      for (const { h, g, sala, first } of rooms) {
        for (const numero of [1, 2]) {
          if (numero === 2) for (const u of [h, g]) await ready(u, sala);
          const { id_partida: partida } =
            numero === 1 ? first : await run(h, 'iniciar', { sala, numero });
          await run(g, 'rendirse', { sala, partida });
        }
        await run(h, 'cerrar', { sala, numero: 2 });
      }
    }
  }
  if (process.argv.includes('--stress')) {
    for (let i = 0; i < 3; i++) await Promise.all(users.map(connect));
    await phase([...users, ...users, ...users, ...users], 3000, 20);
  }
  sockets.splice(0).forEach((s) => s.disconnect());
  await wait(5000);
  console.log('after', await counters());
  console.log('released', app.locals.live.counts(), require('../../services/Sessions').stats());
  assert.deepEqual(Object.values(app.locals.live.counts()), [0, 0, 0, 0]);
  console.log('recovery', sample(), Math.round(performance.now() - start), events);
}
main()
  .catch(report)
  .finally(async () => {
    delay.disable();
    sockets.forEach((s) => s.disconnect());
    await stop?.();
    http.close();
    await pool.end();
    console.log('closed', sample());
  });
