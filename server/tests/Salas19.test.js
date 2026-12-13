const { test } = require('node:test');
const assert = require('node:assert/strict');
const { normalize, generate, state } = require('../services/RoomService');
const { view } = require('../services/BattleService');
const { transaction } = require('../utils/Coordinar');
const pool = require('../database/connection');
test('Código de invitación canónico y alfabeto cerrado', () => {
  for (let i = 0; i < 512; i++) {
    const s = generate();
    assert.match(s, /^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{12}$/);
    assert.equal(normalize(' ' + s.toLowerCase() + ' '), s);
  }
  for (const v of [null, {}, 1, '0'.repeat(12), 'ABCDEFGHIJKL', 'I'.repeat(12), 'a'.repeat(13)])
    assert.throws(() => normalize(v));
});
test('Lobby con selección privada y sin atributos del rival', () => {
  const ms = [1, 2].map((id_usuario) => ({
    id_usuario,
    id_perfil: id_usuario + 9,
    mote: 'secreto',
    ataques: [],
  }));
  const data = state({ ms, me: ms[0], r: { id_sala: 5 } });
  assert.equal(data.id_perfil, 10);
  assert(!JSON.stringify(data.miembros).includes('id_perfil'));
  assert(!JSON.stringify(data).includes('secreto'));
  assert.equal(state({ ms }), null);
});
test('Rechazo controlado de captura futura', () => {
  assert.throws(() => view({}, [{ id_usuario: 1, snapshot_version: 2 }, { id_usuario: 2 }], 1), {
    publicCode: 'VERSION_DESCONOCIDA',
  });
});
test('No repetir COMMIT incierto', async (t) => {
  let attempts = 0,
    releases = 0;
  t.mock.method(pool, 'getConnection', async () => ({
    query() {},
    beginTransaction() {},
    commit() {
      throw Object.assign(Error('incierto'), { code: 'ER_LOCK_DEADLOCK' });
    },
    rollback() {},
    release() {
      releases++;
    },
  }));
  await assert.rejects(
    transaction(() => attempts++),
    /incierto/,
  );
  assert.equal(attempts, 1);
  assert.equal(releases, 1);
});
