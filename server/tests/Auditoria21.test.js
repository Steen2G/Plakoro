const { test, before } = require('node:test');
const assert = require('node:assert/strict');
let net, m, stream;
before(async () => {
  net = await import('../public/juego/net.mjs');
  m = await import('../public/juego/model.mjs');
  ({ stream } = await import('../public/juego/events.mjs'));
});
test('AUD-21-01 · precisión, RTT y reloj civil manipulado', (t) => {
  const stamp = 1800000000789;
  t.mock.method(Date, 'now', () => 0);
  const headers = new Headers({
    'X-Plakoro-Time': String(stamp),
    Date: new Date(stamp).toUTCString(),
  });
  assert.equal(net.estimate(headers, 100, 180) + 180, stamp + 40);
  headers.delete('X-Plakoro-Time');
  assert.equal(net.estimate(headers, 100, 180) + 180, stamp - 789 + 40);
  assert(Number.isNaN(net.estimate(headers, 180, 100)));
  assert(Number.isNaN(net.estimate(new Headers(), 0, 5)));
});
test('AUD-21-01 · pausa, reanudación, datos inválidos y vencimiento', () => {
  assert.equal(m.seconds(null, 0), null);
  assert.equal(m.seconds({ limite: 'inválido' }, 1), null);
  assert.equal(m.seconds({ saldo: Infinity }, 50), null);
  assert.equal(m.seconds({ saldo: 0 }, NaN), 0);
  assert.equal(m.seconds({ saldo: -100 }, 1), 0);
  const t = { saldo: 1500, limite: new Date(2200).toISOString() };
  assert.equal(m.seconds(t, 2000), 2);
  t.saldo = null;
  assert.equal(m.seconds(t, 2000), 1);
  assert.equal(m.seconds(t, 2200), 0);
});
function transport(t) {
  const h = new Map(),
    timers = new Set(),
    requests = [],
    views = [],
    states = [],
    errors = [];
  const socket = {
    connected: true,
    on(k, f) {
      assert(!h.has(k));
      h.set(k, f);
      return this;
    },
    connect() {},
    removeAllListeners() {
      h.clear();
    },
    disconnect() {
      this.connected = false;
    },
  };
  global.io = () => socket;
  let token = 'prueba';
  global.sessionStorage = { getItem: () => token, removeItem: () => (token = null) };
  global.location = { reload() {} };
  t.mock.method(global, 'setTimeout', (fn, ms) => {
    assert.equal(ms, 5000);
    timers.add(fn);
    return fn;
  });
  t.mock.method(global, 'clearTimeout', (fn) => timers.delete(fn));
  t.mock.method(global, 'fetch', (path, options) => {
    if (path === '/api/auth/logout') assert.equal(options.method, 'POST');
    else {
      assert.equal(path, '/api/salas/actual');
      assert.equal(options.method, 'GET');
    }
    const p = Promise.withResolvers();
    requests.push({ ...p, signal: options.signal });
    return p.promise;
  });
  const sync = net.watch(
    (v) => views.push(v),
    (x) => states.push(x),
    (e) => errors.push(e),
    () => {},
  );
  t.after(() => {
    sync.destroy();
    delete global.io;
    delete global.sessionStorage;
    delete global.location;
  });
  const fire = () => {
    assert.equal(timers.size, 1);
    return [...timers][0]();
  };
  function drop() {
    socket.connected = false;
    h.get('disconnect')('transport close');
  }
  return { socket, sync, h, timers, views, states, requests, errors, fire, drop };
}
function respond(r, value, time = 1800000000000) {
  r.resolve(Response.json({ datos: value }, { headers: { 'X-Plakoro-Time': String(time) } }));
}
test('AUD-21-02 · desconexión pendiente y programada, HTTP sin presencia', async (t) => {
  const { sync, requests, drop, fire, states, views, timers } = transport(t);
  const p = sync();
  drop();
  assert(requests[0].signal.aborted);
  respond(requests[0], 1);
  await p;
  assert.deepEqual(views, []);
  const q = fire();
  respond(requests[1], 2);
  await q;
  assert.deepEqual(views, [2]);
  assert.equal(states.at(-1), false);
  drop();
  drop();
  assert.equal(timers.size, 1);
  sync.destroy();
  assert.equal(timers.size, 0);
});
test('AUD-21-02 · ambos transportes caídos, fallos HTTP y reconexión repetida', async (t) => {
  const { socket, drop, fire, requests, h, timers, views, states, errors } = transport(t);
  drop();
  const p = fire();
  requests[0].reject(Error('sin red'));
  await p;
  socket.connected = true;
  const q = h.get('connect')();
  requests[1].reject(Error('sin HTTP'));
  await q;
  assert.equal(errors.length, 2);
  assert.equal(states.at(-1), false);
  const a = h.get('connect')(),
    b = h.get('connect')();
  respond(requests[3], 3);
  await b;
  respond(requests[2], 2, 1900000000000);
  await a;
  assert.deepEqual(views, [3]);
  assert(net.now() < 1900000000000);
  assert.equal(states.at(-1), true);
  assert.equal(timers.size, 1);
  assert.equal(h.size, 5);
});
for (const status of [401, 403])
  test('AUD-21-04 · cierre por sesión rechazada ' + status, async (t) => {
    const { sync, requests, h, timers } = transport(t);
    const p = sync();
    requests[0].resolve(Response.json({ mensaje: 'Acceso denegado' }, { status }));
    await p;
    assert.equal(net.session(), null);
    assert.equal(h.size, 0);
    assert.equal(timers.size, 0);
  });
test('AUD-21-04 · cierre explícito cancela y no publica una lectura tardía', async (t) => {
  const { sync, requests, h, timers, views } = transport(t);
  const p = sync();
  const closing = net.logout();
  requests[1].resolve(Response.json({ estado: 'OK' }));
  await closing;
  respond(requests[0], 1);
  await p;
  assert.deepEqual(views, []);
  assert.equal(h.size + timers.size, 0);
  assert.equal(net.session(), null);
});
const rows = Array.from({ length: 205 }, (_, i) => ({
  fecha: '2026-12-14 10:00:00.123456',
  id: String(9007199254740992n + BigInt(i)),
}));
test('AUD-21-03 · tres páginas, microsegundos idénticos, duplicado y cola incremental', async () => {
  const pages = [rows.slice(0, 100), rows.slice(100, 200), rows.slice(200, 204), rows.slice(203)];
  const queries = [],
    live = [],
    log = [];
  const feed = stream(
    async (q) => {
      queries.push(q);
      return pages.shift();
    },
    (r, incremental) => {
      live.push(incremental);
      log.push(...r);
    },
    assert.fail,
  );
  await feed.update();
  assert.equal(queries.length, 3);
  await feed.update();
  assert.equal(queries[3], '&fecha=2026-12-14%2010%3A00%3A00.123456&evento=' + rows[203].id);
  assert.deepEqual(live, [false, false, false, true]);
  assert.deepEqual(log, rows);
});
test('AUD-21-03 · interrupción conserva última página y permite retry', async () => {
  const log = [],
    queries = [],
    errors = [];
  const feed = stream(
    async (q) => {
      queries.push(q);
      if (queries.length === 2) throw Error('red');
      return queries.length === 1 ? rows.slice(0, 100) : rows.slice(100, 102);
    },
    (r) => log.push(...r),
    (e) => errors.push(e),
  );
  await feed.update();
  await feed.retry();
  assert.equal(errors.length, 1);
  assert.equal(queries[1], queries[2]);
  assert.deepEqual(log, rows.slice(0, 102));
});
test('AUD-21-03 · notificaciones simultáneas y destrucción entre partidas', async () => {
  const p = Promise.withResolvers(),
    log = [];
  let n = 0;
  const feed = stream(
    async () => (++n === 1 ? p.promise : rows.slice(1, 2)),
    (r) => log.push(...r),
    assert.fail,
  );
  const first = feed.update();
  feed.update();
  feed.update();
  p.resolve(rows.slice(0, 1));
  await first;
  assert.equal(n, 2);
  assert.deepEqual(log, rows.slice(0, 2));
  const delayed = stream(async () => rows, assert.fail, assert.fail);
  const stale = delayed.update();
  delayed.destroy();
  await stale;
});
const game = {
  id_partida: 2,
  estado_operativo: 'OPERATIVA',
  turno: { numero: 4, activo: 2, permitidas: [1] },
  jugadores: [{ id_usuario: 2, ataques: [{ posicion: 1 }] }],
};
test('AUD-21-05 · ejecución solo confirmada para actor y turno exactos', () => {
  const b = { ...game, ultima: { turno: 4, estado: 'EJECUTADO' } };
  assert(m.executedBy(game, b, 2));
  assert(!m.executedBy(game, b, 1));
  assert(!m.executedBy(b, b, 2));
  for (const estado of ['FALLIDO_ENERGIA', 'CANCELADO_CONFUSION'])
    assert(!m.executedBy(game, { ...b, ultima: { turno: 4, estado } }, 2));
  assert(!m.executedBy(game, { ...b, ultima: { turno: 5, estado: 'EJECUTADO' } }, 2));
});
test('AUD-21-06 · selección solo con turno operativo y posición autorizada', () => {
  assert(m.canChoose(game, 2, 1));
  assert(!m.canChoose(game, 1, 1));
  assert(!m.canChoose({ ...game, turno: null }, 2, 1));
  assert(!m.canChoose({ ...game, estado_operativo: 'PAUSADA_DESCONEXION' }, 2, 1));
  assert(!m.canChoose({ ...game, resultado: 'VICTORIA' }, 2, 1));
  assert(!m.canChoose({ ...game, turno: { ...game.turno, posicion: 1 } }, 2, 1));
});

test('AUD-21-05 · escena sin turno, tirada, PS, aplicación, retirada, duplicado y movimiento reducido', async () => {
  const { mount } = await import('../public/juego/arena.mjs');
  const effects = [],
    texts = [];
  let reduced = false;
  global.matchMedia = () => ({ matches: reduced });
  const node = (x, y) => ({
    x,
    y,
    width: 20,
    scaleY: 1,
    setOrigin() {
      return this;
    },
    setStrokeStyle() {
      return this;
    },
    add() {},
    setScale() {},
    setInteractive() {
      return this;
    },
    on() {},
    destroy() {},
  });
  const scene = {
    add: {
      circle: node,
      rectangle: node,
      star: node,
      container: node,
      text(x, y, value) {
        texts.push(value);
        return node(x, y);
      },
    },
    children: {
      list: [
        {
          destroy() {
            texts.length = 0;
          },
        },
      ],
    },
    tweens: {
      killAll() {
        effects.length = 0;
      },
      add(v) {
        effects.push(v);
      },
    },
  };
  global.Phaser = {
    Game: class {
      constructor(c) {
        c.scene.create.call(scene);
      }
      destroy() {}
    },
  };
  try {
    const view = mount({}, 2, () => {});
    const jugadores = [1, 2].map((id_usuario) => ({
      id_usuario,
      usuario: 'QA' + id_usuario,
      personaje: 'Ficha',
      elemento: 'FUEGO',
      ps_actual: 50,
      ps_maximos: 100,
      ataques: [{ nombre: 'Ascuas', posicion: 1 }],
      estados: [],
    }));
    const initial = {
      ...game,
      jugadores,
      id_usuario_inicial: 2,
      turno: { ...game.turno, numero: 1, dados: 2 },
    };
    view.show(initial);
    assert(effects.some((e) => e.y));
    const declared = { ...initial, turno: { ...initial.turno, posicion: 1 } };
    view.show(declared);
    assert(texts.includes('◆ Ascuas'));
    assert(effects.length >= 2);
    const rolled = {
      ...initial,
      turno: { ...game.turno, numero: 2, activo: 1 },
      ultima: {
        turno: 1,
        estado: 'EJECUTADO',
        dados: [{ energias: ['FUEGO'] }, { energias: ['AGUA'] }],
        pokedado: { cara: 1, orientacion: 'DE_PIE' },
        moneda: 'CARA',
      },
      jugadores: [
        { ...jugadores[0], ps_actual: 40, estados: [{ tipo: 'QUEMADO' }] },
        { ...jugadores[1], ps_actual: 70 },
      ],
    };
    view.show(rolled);
    assert(texts.includes('QUEMADO'));
    assert(texts.includes('DE PIE · CARA'));
    assert.equal(effects.filter((e) => e.angle).length, 2);
    assert(effects.some((e) => e.scaleX?.to === 0.4));
    assert(effects.some((e) => e.scaleX?.to === 0.7));
    assert(effects.some((e) => e.x));
    view.show(rolled);
    assert.equal(effects.length, 0);
    view.show({ ...rolled, jugadores });
    assert(texts.includes('− QUEMADO'));
    reduced = true;
    view.show(initial);
    assert.equal(effects.length, 0);
    view.show({ ...initial, turno: null, id_usuario_inicial: null, resultado: 'CANCELADA' });
    assert(texts.some((t) => t.includes('Sin ganador')));
    view.destroy();
  } finally {
    delete global.Phaser;
    delete global.matchMedia;
  }
});
