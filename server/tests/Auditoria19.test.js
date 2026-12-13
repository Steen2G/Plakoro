const { test } = require('node:test');
const assert = require('node:assert/strict');
const { sync } = require('../services/Presence');
const battle = require('../services/BattleService');
function fixture() {
  const writes = [];
  const ms = [1, 2].map((id_usuario) => ({ id_usuario, es_host: id_usuario === 1, conectado: 0 }));
  return {
    id: 9,
    r: { id_host: 1 },
    ms,
    writes,
    users: new Map(ms.map((m) => [m.id_usuario, { estado: 'ACTIVO' }])),
    q: async (sql, ...a) => {
      writes.push([sql, ...a]);
      return [];
    },
  };
}
test('AUD-19-03 ambos vencidos, invitado primero', async (t) => {
  const x = fixture(),
    order = [];
  t.mock.method(battle, 'leave', async (_, m) => order.push(m.id_usuario));
  x.ms[0].vence_lobby = new Date(200);
  x.ms[1].vence_lobby = new Date(100);
  await sync(x, () => true, 200);
  assert.deepEqual(order, [2, 1]);
});
test('AUD-19-03 reconectar al host antes de su plazo aunque el invitado ya venció', async () => {
  const x = fixture();
  x.ms[0].vence_lobby = new Date(200);
  x.ms[1].vence_lobby = new Date(100);
  await sync(x, () => true, 199);
  assert(x.writes.some(([s, on]) => s.includes('SET conectado') && on === 1));
});
test('AUD-19-04 reinicio con invitado vencido, host sin socket', async () => {
  const x = fixture();
  x.ms[0].conectado = 1;
  x.ms[1].vence_lobby = new Date(100);
  await sync(x, () => false, 130, { heartbeat: 110 });
  assert(x.writes.some(([s, on, , end]) => s.includes('SET conectado') && !on && +end === 120130));
});
for (const time of [99999, 100000, 100001, 112000]) {
  test('AUD-19-04 sin prórroga en ' + time, async () => {
    const x = fixture();
    x.p = { id_partida: 1, recuperacion_hasta: new Date(100000), transicion_utc: new Date(40000) };
    x.js = x.ms.map((m) => ({
      ...m,
      desconexion_desde: new Date(100000),
      consumo_ms: 10000,
      vence_reconexion: new Date(150000),
    }));
    await sync(x, () => false, time, { heartbeat: time });
    const [, status, until] = x.writes.find(([q]) => q.startsWith('UPDATE partidas'));
    assert.equal(status, time < 100000 ? 'RECUPERACION_SERVIDOR' : 'PAUSADA_DESCONEXION');
    assert(+until <= 100000);
    for (const [, on, from, end, cost] of x.writes.filter(([s]) =>
      s.startsWith('UPDATE partida_jugador'),
    )) {
      assert.equal(cost, 10000 + Math.max(0, time - 100000));
      assert.equal(+end, 150000);
    }
  });
}

test('AUD-19-02 las vistas y las mutaciones quedan separadas por barreras incluso tras error', async () => {
  const queue = require('../utils/Coordinar').timeline();
  const log = [],
    gate = Promise.withResolvers(),
    both = Promise.withResolvers();
  const reads = [1, 2].map((i) =>
    queue.request(async () => {
      log.push('http' + i);
      if (log.length === 2) both.resolve();
      await gate.promise;
    }),
  );
  const view = queue.exclusive(() => {
    log.push('vista');
    throw Error('emision');
  });
  const fail = assert.rejects(view, /emision/);
  const leave = queue.request(() => log.push('revocar'));
  const after = queue.exclusive(() => log.push('null'));
  await both.promise;
  assert.deepEqual(log, ['http1', 'http2']);
  gate.resolve();
  await Promise.all([...reads, fail, leave, after]);
  assert.deepEqual(log, ['http1', 'http2', 'vista', 'revocar', 'null']);
});
test('AUD-19-03 empate cierra por host y no vuelve a tocar al invitado', async (t) => {
  const x = fixture(),
    order = [];
  t.mock.method(battle, 'leave', async (_, m) => order.push(m.id_usuario));
  for (const m of x.ms) m.vence_lobby = new Date(100);
  await sync(x, () => true, 100);
  assert.deepEqual(order, [1]);
});
