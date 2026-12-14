'use strict';
const assert = require('node:assert/strict');
const { pair, ready, run, sql, pool, report } = require('./qa19');
const { room, rows } = require('../../utils/Coordinar');
const presence = require('../../services/Presence');
const combat = require('../../services/Combat');
const battle = require('../../services/BattleService');
const { applyDamage } = require('../../services/Resolution');

// El servicio carece de UPDATE(ps_actual). Ejercitar el adaptador con rollback en QA.
async function damageQA(partida, sala) {
  const path = require('node:path');
  const admin = require('dotenv').parse(
    require('node:fs').readFileSync(path.join(process.env.LOCALAPPDATA, 'Plakoro19', 'admin.env')),
  );
  const c = await require('mysql2/promise').createConnection({
    ...require('../../config/database'),
    user: admin.DB_USER,
    password: admin.DB_PASSWORD,
  });
  const q = (s, ...args) => rows(c, s, ...args);
  try {
    assert.equal((await q('SELECT DATABASE() db'))[0].db, process.env.DB_NAME);
    const tables = await q(
      'SELECT TABLE_NAME t FROM information_schema.tables WHERE table_schema=DATABASE()',
    );
    assert.equal(tables.length, 29);
    for (const t of tables) {
      const [schema] = await c.query('SHOW CREATE TABLE ??', [t.t]);
      assert(schema[0]['Create Table'].includes('PRIMARY KEY'));
    }
    console.log('29 tablas QA con PK');
    await c.beginTransaction();
    const ms = await q(
      'SELECT * FROM sala_participante WHERE id_sala=? ORDER BY id_usuario FOR UPDATE',
      sala,
    );
    const [p] = await q('SELECT * FROM partidas WHERE id_partida=? FOR UPDATE', partida);
    const js = await q(
      'SELECT * FROM partida_jugador WHERE id_partida=? ORDER BY orden_jugador FOR UPDATE',
      partida,
    );
    const x = { p, q, ms, js, id: sala, now: Date.now() };
    const version = Number(p.version_temporal);
    const target = js[1].id_usuario;
    assert.equal(js[1].ps_actual, 120);
    await assert.rejects(applyDamage(x, version - 1, target, 20));
    const win = await applyDamage(x, version, target, 120);
    assert.equal(win.resultado, 'VICTORIA');
    assert.equal(win.id_ganador, js[0].id_usuario);
    await assert.rejects(applyDamage(x, version, target, 120));
    assert.equal(
      (await q('SELECT * FROM partida_jugador_activo WHERE id_partida=?', partida)).length,
      0,
    );
    assert.equal(
      (
        await q(
          'SELECT ps_actual FROM partida_jugador WHERE id_partida=? AND id_usuario=?',
          partida,
          target,
        )
      )[0].ps_actual,
      0,
    );
  } finally {
    await c.rollback();
    await c.end();
  }
}
async function verify() {
  const { h, g, sala } = await pair();
  const start = async (numero) => (await run(h, 'iniciar', { sala, numero })).id_partida;
  const partida = await start(1);
  const state = async (u) => (await run(u, 'actual')).partida;
  const actor = (await state(h)).turno.activo === h.id_usuario ? h : g;
  const tick = (on) => room(null, { sala }, (x) => presence.sync(x, () => on));
  const first = await state(actor);
  const a = {
    sala,
    partida,
    turno: 1,
    posicion: first.turno.permitidas[0],
    version: first.turno.version,
  };
  const declare = () => run(actor, 'declarar', a);
  await tick(false);
  await assert.rejects(declare());
  await tick(true);
  await assert.rejects(declare());
  a.version = (await state(actor)).turno.version;
  await assert.rejects(
    room(actor.id_usuario, { sala }, async (x) => {
      await combat.declare(x, a, () => true, battle.view);
      throw Error('INJECT');
    }),
    /INJECT/,
  );
  assert.equal((await state(actor)).turno.version, a.version);
  const attempts = await Promise.allSettled(Array.from({ length: 8 }, declare));
  assert.equal(attempts.filter((v) => v.status === 'fulfilled').length, 1);
  assert.equal(
    (
      await sql(
        "SELECT * FROM partida_evento WHERE id_partida=? AND tipo_evento='ATAQUE_DECLARADO'",
        partida,
      )
    ).length,
    1,
  );
  await tick(false);
  await tick(true);
  assert.equal((await state(actor)).turno.posicion, a.posicion);
  await damageQA(partida, sala);
  assert.deepEqual(
    (await state(actor)).jugadores.map((j) => j.ps_actual),
    [120, 120],
  );
  await run(h, 'rendirse', { sala, partida });
  assert.equal((await run(g, 'partida', { sala, partida })).turno.fase, 'FINALIZADO');
  for (const u of [h, g]) await ready(u, sala);
  const next = await start(2);
  assert.equal((await state(h)).turno.fase, 'DECLARACION');
  await assert.rejects(declare());
  await run(g, 'rendirse', { sala, partida: next });
  await run(h, 'cerrar', { sala, numero: 2 });
  console.log('Combate QA OK');
}
verify()
  .catch(report)
  .finally(() => pool.end());
