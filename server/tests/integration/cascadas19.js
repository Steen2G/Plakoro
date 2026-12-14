const { pool, run, ready, pair, report } = require('./qa19');
const assert = require('node:assert/strict');
const mysql = require('mysql2/promise');
const fs = require('fs'),
  path = require('path');
const { room } = require('../../utils/Coordinar');
const { removeRoom } = require('../../services/BattleService');

async function audit() {
  const admin = require('dotenv').parse(
    fs.readFileSync(path.join(process.env.LOCALAPPDATA, 'Plakoro19', 'admin.env')),
  );
  const db = await mysql.createConnection({
    ...require('../../config/database'),
    user: admin.DB_USER,
    password: admin.DB_PASSWORD,
  });
  const q = async (s, ...args) => (await db.query(s, args))[0];
  try {
    const [env] = await q('SELECT DATABASE() db,@@foreign_key_checks fk,@@version version');
    assert.equal(env.db, process.env.DB_NAME);
    assert.equal(env.fk, 1);
    const refs = await q(
      'SELECT CONSTRAINT_NAME name,DELETE_RULE action FROM information_schema.REFERENTIAL_CONSTRAINTS WHERE CONSTRAINT_SCHEMA=DATABASE()',
    );
    assert.equal(refs.length, 54);
    for (const [name, action] of Object.entries({
      fk_partida_sala_19: 'CASCADE',
      fk_partida_jugador_partida: 'CASCADE',
      fk_evento_turno: 'SET NULL',
      fk_efecto_temporal_ataque: 'SET NULL',
      fk_tirada_ataque: 'CASCADE',
      fk_pa_turno: 'CASCADE',
      fk_reserva_jugador: 'CASCADE',
      fk_partida_perfil_usuario: 'RESTRICT',
    }))
      assert.equal(refs.find((f) => f.name === name)?.action, action, name);
    console.log(
      'MySQL',
      env.version,
      refs.reduce((v, f) => ({ ...v, [f.action]: (v[f.action] || 0) + 1 }), {}),
    );
    const { h, g, sala } = await pair();
    const games = [],
      attacks = [];
    for (let numero = 1; numero <= 3; numero++) {
      if (numero > 1) {
        await ready(h, sala);
        await ready(g, sala);
      }
      const { id_partida: partida } = await run(h, 'iniciar', { sala, numero });
      games.push(partida);
      if (numero < 3) await run(g, 'rendirse', { sala, partida });
    }
    async function count() {
      const result = {};
      for (const name of [
        'partidas',
        'partida_jugador',
        'partida_jugador_activo',
        'partida_turno',
        'partida_ataque',
        'partida_estado',
        'partida_efecto_temporal',
        'partida_evento',
        'partida_tirada_dado',
        'salas',
        'sala_participante',
      ]) {
        const [key, values] =
          name === 'partida_tirada_dado'
            ? ['id_partida_ataque', attacks]
            : name.startsWith('sala')
              ? ['id_sala', [sala]]
              : ['id_partida', games];
        result[name] = (
          await q('SELECT COUNT(*) n FROM ' + name + ' WHERE ' + key + ' IN (?)', values)
        )[0].n;
      }
      return result;
    }
    async function probe(label, operation) {
      await db.beginTransaction();
      try {
        await operation();
        const left = Object.fromEntries(Object.entries(await count()).filter(([, n]) => n));
        console.log(label, left);
        return left;
      } finally {
        await db.rollback();
      }
    }
    for (const game of games) {
      for (const n of [2, 3]) {
        const a = h.id_usuario,
          b = g.id_usuario;
        const { insertId: turn } = await q(
          'INSERT INTO partida_turno(id_partida,numero_turno,id_usuario_activo,fecha_limite) VALUES(?,?,?,UTC_TIMESTAMP(6))',
          game,
          n,
          a,
        );
        const { insertId: hit } = await q(
          'INSERT INTO partida_ataque(id_partida,id_turno,id_usuario,id_ataque) VALUES(?,?,?,?)',
          game,
          turn,
          a,
          h.ids[0],
        );
        attacks.push(hit);
        await q(
          "INSERT INTO partida_tirada_dado(id_partida_ataque,tipo_dado,resultado) VALUES(?,'POKE','{}'),(?,'MONEDA','{}')",
          hit,
          hit,
        );
        await q(
          "INSERT INTO partida_efecto_temporal(id_partida,id_usuario_afectado,id_usuario_aplicador,id_partida_ataque,tipo_efecto,configuracion,turno_aplicacion) VALUES(?,?,?,?,'OTRO','{}',?)",
          game,
          a,
          b,
          hit,
          n,
        );
        await q(
          "INSERT INTO partida_evento(id_partida,id_turno,id_usuario,tipo_evento,descripcion) VALUES(?,?,?,'OTRO','QA')",
          game,
          turn,
          a,
        );
      }
      await q(
        "INSERT INTO partida_estado(id_partida,id_usuario_afectado,id_usuario_aplicador,tipo_estado,turno_aplicacion) VALUES(?,?,?,'DORMIDO',1)",
        game,
        h.id_usuario,
        g.id_usuario,
      );
    }
    const before = await count();
    assert(Object.values(before).every((n) => n > 0));
    console.log('Antes', before);
    await assert.rejects(
      q('DELETE FROM perfil_personaje WHERE id_perfil=?', h.id_perfil),
      (e) => e.errno === 1451,
    );
    const drop = () => q('DELETE FROM salas WHERE id_sala=?', sala);
    await probe('Directa', drop);
    await probe('Conjunto', async () => {
      await q('DELETE FROM partidas WHERE id_sala=?', sala);
      await drop();
    });
    await probe('Secuencial anterior', async () => {
      for (const id of games) await q('DELETE FROM partidas WHERE id_partida=?', id);
      await drop();
    });
    assert.deepEqual(await probe('Secuencial', () => removeRoom({ id: sala, q })), {});
    assert.deepEqual(await count(), before);
    await assert.rejects(
      room(null, { sala }, async (x) => {
        await removeRoom(x);
        throw Error('ROLLBACK_QA');
      }),
      /ROLLBACK_QA/,
    );
    assert.deepEqual(await count(), before);
    const result = await run(h, 'abandonar', { sala, partida: games[2] });
    assert.equal(result.id_ganador, g.id_usuario);
    assert(Object.values(await count()).every((n) => n === 0));
    assert.equal(
      (
        await q('SELECT id_perfil FROM perfil_personaje WHERE id_perfil IN (?)', [
          h.id_perfil,
          g.id_perfil,
        ])
      ).length,
      2,
    );
    console.log('AUD-19-01 rollback y cierre OK');
  } finally {
    await db.end();
  }
}
audit()
  .catch((e) => {
    console.error(e.operator, e.errno);
    report(e);
  })
  .finally(() => pool.end());
