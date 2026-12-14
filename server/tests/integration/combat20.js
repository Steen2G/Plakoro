'use strict';
const assert = require('node:assert/strict');
const { pair, ready, run, sql, pool, report } = require('./qa19');
const { room, rows } = require('../../utils/Coordinar');
const presence = require('../../services/Presence');
const combat = require('../../services/Combat');
const battle = require('../../services/BattleService');
const { applyDamage } = require('../../services/Resolution');

// Inspección completa y prueba de la ruta interna de daño con reversión en QA.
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
  const deadline = +first.turno.limite;
  const freeze = deadline - 31000;
  await room(null, { sala }, (x) => presence.sync(x, () => false, freeze));
  assert.equal((await state(actor)).turno.saldo, 31000);
  await room(null, { sala }, (x) => presence.sync(x, () => true, freeze + 2100));
  assert.equal(+(await state(actor)).turno.limite, deadline + 2100);
  const declare = () => run(actor, 'declarar', a);
  await tick(false);
  await assert.rejects(declare());
  await tick(true);
  await assert.rejects(declare());
  const beforeDeclaration = +(await state(actor)).turno.limite;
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
  assert.equal(+(await state(actor)).turno.limite, beforeDeclaration);
  await tick(false);
  await tick(true);
  assert.equal((await state(actor)).turno.posicion, a.posicion);
  await damageQA(partida, sala);
  assert.deepEqual(
    (await state(actor)).jugadores.map((j) => j.ps_actual),
    [120, 120],
  );
  const snapshots = async () =>
    sql('SELECT snapshot_json FROM partida_jugador WHERE id_partida=? ORDER BY orden_jugador', partida);
  const original = await snapshots();
  const launch = { sala, partida, turno: 1, version: (await state(actor)).turno.version };
  await assert.rejects(
    room(actor.id_usuario, { sala }, async (x) => {
      await combat.launch(x, launch, () => true, battle.view);
      throw Error('ROLLBACK_TIRADA');
    }),
    /ROLLBACK_TIRADA/,
  );
  assert.equal((await state(actor)).ultima, null);
  let connected = true;
  await assert.rejects(
    room(actor.id_usuario, { sala }, async (x) => {
      const write = x.q;
      x.q = async (s, ...args) => {
        const r = await write(s, ...args);
        if (s.includes('INSERT INTO partida_tirada_dado')) connected = false;
        return r;
      };
      await combat.launch(x, launch, () => connected, battle.view);
    }),
    (e) => e.status === 409,
  );
  assert.equal(connected, false);
  assert.equal((await state(actor)).ultima, null);
  const rolls = await Promise.allSettled(Array.from({ length: 6 }, () => run(actor, 'tirar', launch)));
  assert.equal(rolls.filter((r) => r.status === 'fulfilled').length, 1);
  const second = await state(h);
  assert.equal(second.turno.numero, 2);
  assert.equal(second.turno.dados, 3);
  assert.deepEqual(
    second.ultima.dados.map((d) => d.numero),
    [1, 2],
  );
  const at = +second.turno.limite;
  await room(null, { sala }, (x) => presence.sync(x, () => true, at - 1));
  assert.equal((await state(h)).turno.numero, 2);
  // Un vencimiento que coincide con una desconexión conserva el saldo del nuevo turno.
  await assert.rejects(
    room(null, { sala }, async (x) => {
      await presence.sync(x, () => false, at);
      const [game] = await x.q('SELECT turno_restante_ms FROM partidas WHERE id_partida=?', partida);
      assert.equal(game.turno_restante_ms, 45000);
      throw Error('REVERTIR_PAUSA');
    }),
    /REVERTIR_PAUSA/,
  );
  const rival = actor === h ? g : h;
  const stale = { sala, partida, turno: 2, version: second.turno.version, posicion: 1 };
  const race = await Promise.allSettled([
    room(null, { sala }, (x) => presence.sync(x, () => true, at)),
    room(rival.id_usuario, { sala }, (x) =>
      combat.declare({ ...x, now: at }, stale, () => true, battle.view),
    ),
  ]);
  assert.deepEqual(
    race.map((r) => r.status),
    ['fulfilled', 'rejected'],
  );
  assert.deepEqual(await snapshots(), original);
  assert.equal((await state(h)).turno.numero, 3);
  await run(h, 'rendirse', { sala, partida });
  assert.equal((await run(g, 'partida', { sala, partida })).turno.fase, 'FINALIZADO');
  for (const u of [h, g]) await ready(u, sala);
  const next = await start(2);
  assert.equal((await state(h)).turno.fase, 'DECLARACION');
  await assert.rejects(declare());
  const fresh = (await state(h)).turno;
  const lead = fresh.activo === h.id_usuario ? h : g;
  await run(lead, 'declarar', {
    sala,
    partida: next,
    turno: 1,
    version: fresh.version,
    posicion: (await state(lead)).turno.permitidas[0],
  });
  const rollNext = { sala, partida: next, turno: 1, version: (await state(lead)).turno.version };
  const ended = await Promise.allSettled([
    run(lead, 'tirar', rollNext),
    run(g, 'rendirse', { sala, partida: next }),
  ]);
  assert.equal(ended[1].status, 'fulfilled');
  assert.equal(
    (
      await sql(
        "SELECT id_evento FROM partida_evento WHERE id_partida=? AND tipo_evento='PARTIDA_FINALIZADA'",
        next,
      )
    ).length,
    1,
  );
  await assert.rejects(run(lead, 'tirar', rollNext));
  await run(h, 'cerrar', { sala, numero: 2 });
  console.log('Combate QA OK');
}
verify()
  .catch(report)
  .finally(() => pool.end());
