const { test, before } = require('node:test');
const assert = require('node:assert/strict');
const { category } = require('../services/StatusService');
let m, net;
before(async () => {
  m = await import('../public/juego/model.mjs');
  net = await import('../public/juego/net.mjs');
});
test('21 · navegación por membresía confirmada', () => {
  assert.deepEqual([null, {}, { partida: {} }].map(m.page), ['inicio', 'sala', 'arena']);
});
test('21 · solo la lectura más nueva publica', () => {
  const start = m.latest(),
    a = start(),
    b = start();
  assert(!a());
  assert(b());
});
test('21 · doble clic y liberación después de fallo', async () => {
  const run = m.exclusive(),
    pending = Promise.withResolvers();
  const a = run(() => pending.promise);
  await run(() => assert.fail());
  pending.reject(Error('red'));
  await assert.rejects(a, /red/);
  assert.equal(await run(() => 42), 42);
});
test('21 · deduplicar sin redondear id de eventos', () => {
  const a = { id: '9007199254740992' },
    b = { id: '9007199254740993' };
  assert.deepEqual(m.unique([a, a, b, b]), [a, b]);
});
test('21 · estimación nunca negativa y pausa congelada', () => {
  const t = { limite: new Date(1001).toISOString() };
  assert.equal(m.seconds(t, 0), 2);
  assert.equal(m.seconds(t, 2000), 0);
  assert.equal(m.seconds({ ...t, saldo: 3000 }, 8000), 3);
});
test('21 · perspectiva y resultado explícito', () => {
  const b = {
    id_ganador: 1,
    resultado: 'RENDICION',
    jugadores: [{ id_usuario: 1 }, { id_usuario: 2 }],
  };
  assert.equal(m.zones(b, 1)[1].id_usuario, 1);
  assert.match(m.summary(b, 1), /Victoria/);
  assert.match(m.summary(b, 2), /Derrota/);
  assert.match(m.summary({ resultado: 'CANCELADA' }, 1), /Sin ganador/);
});
test('21 · transición, duplicado, interrupción y revancha', () => {
  const b = { id_partida: 1, turno: { numero: 1 } };
  assert.deepEqual(m.changes(b, b), []);
  const c = { ...b, turno: { numero: 2 }, ultima: { turno: 1 } };
  assert.deepEqual(m.changes(b, c), ['turno', 'tirar']);
  assert.deepEqual(m.changes(c, { ...b, id_partida: 2 }), ['inicio']);
  assert.deepEqual(m.changes(c, { ...c, resultado: 'VICTORIA' }), ['fin']);
});
for (const tipo of [
  'PARALISIS',
  'QUEMADO',
  'ENVENENADO',
  'DORMIDO',
  'CONFUNDIDO',
  'DRENADORAS',
  'ACUAARO',
])
  test('21 · insignia ' + tipo, () => {
    const categoria = category(tipo);
    const value = m.badge({ tipo, categoria, turno: 4, restantes: 2 });
    assert(value.toUpperCase().includes(categoria));
    assert(
      value
        .replaceAll(' ', '')
        .toUpperCase()
        .includes(tipo === 'ACUAARO' ? 'AQUAARO' : tipo),
    );
    assert.match(value, /T4 · quedan 2/);
  });
test('21 · portador por pestaña, errores y limpieza de sesión', async (t) => {
  const storage = new Map();
  global.sessionStorage = {
    getItem: (k) => storage.get(k),
    setItem: (k, v) => storage.set(k, v),
    removeItem: (k) => storage.delete(k),
  };
  global.location = { reload() {} };
  t.mock.method(global, 'fetch', async (url, req) => {
    assert.equal(req.headers.Authorization, undefined);
    assert.equal(req.headers['X-Plakoro-User'], 'prueba');
    return Response.json({ codigo: 'TOKEN_INVALIDO' }, { status: 401 });
  });
  net.remember('prueba');
  await assert.rejects(net.api('auth/verify'), /TOKEN INVALIDO/);
  assert.equal(storage.size, 0);
});
test('21 · costos iguales en catálogo y combate', () => {
  assert.equal(m.cost({ costes: { FUEGO: 2 } }), m.cost({ costo_energetico: { FUEGO: 2 } }));
});

test('21 · destrucción anterior al arranque de Phaser corta el pintado pendiente', async () => {
  const { mount } = await import('../public/juego/arena.mjs');
  let scene,
    removed = false;
  global.Phaser = {
    Game: class {
      constructor(config) {
        scene = config.scene;
      }
      destroy(remove) {
        removed = remove;
      }
    },
  };
  try {
    const board = mount({}, 1, () => assert.fail());
    board.show({ id_partida: 1 });
    board.destroy();
    scene.create.call({});
    assert(removed);
  } finally {
    delete global.Phaser;
  }
});
test('21 · Socket.IO invalida lecturas en vuelo y no acumula listeners', async (t) => {
  const handlers = new Map(),
    views = [],
    requests = [];
  global.io = () => ({
    on(name, fn) {
      assert(!handlers.has(name));
      handlers.set(name, fn);
      return this;
    },
    connect() {},
    connected: true,
  });
  global.sessionStorage = { getItem: () => null };
  t.mock.method(global, 'fetch', () => {
    const request = Promise.withResolvers();
    requests.push(request);
    return request.promise;
  });
  t.mock.method(global, 'setTimeout', () => 0);
  try {
    const sync = net.watch(
      (v) => views.push(v),
      () => {},
      (e) => {
        throw e;
      },
      () => {},
    );
    const first = sync(),
      next = handlers.get('estado')();
    requests[1].resolve(Response.json({ datos: { id_sala: 2 } }));
    await next;
    requests[0].resolve(Response.json({ datos: { id_sala: 1 } }));
    await first;
    const stale = sync();
    handlers.get('disconnect')('transport close');
    requests[2].resolve(Response.json({ datos: null }));
    await stale;
    assert.deepEqual(views, [{ id_sala: 2 }]);
    assert.equal(handlers.size, 5);
  } finally {
    delete global.io;
    delete global.sessionStorage;
  }
});
