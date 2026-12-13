// La cuenta de juego carece de acceso a tablas de combate futuro.
// Usar la identidad de auditoría exclusivamente para lectura en QA.
const { pool, report } = require('./qa19');
const assert = require('assert/strict');
const fs = require('fs'),
  path = require('path'),
  mysql = require('mysql2/promise');
async function verify() {
  const admin = require('dotenv').parse(
    fs.readFileSync(path.join(process.env.LOCALAPPDATA, 'Plakoro19', 'admin.env')),
  );
  const c = await mysql.createConnection({
    ...require('../../config/database'),
    user: admin.DB_USER,
    password: admin.DB_PASSWORD,
  });
  try {
    const sql = async (q) => (await c.query(q))[0];
    assert.equal((await sql('SELECT DATABASE() db'))[0].db, process.env.DB_NAME);
    await sql('START TRANSACTION WITH CONSISTENT SNAPSHOT, READ ONLY');
    const refs = await sql(
      'SELECT TABLE_NAME t,CONSTRAINT_NAME fk,COLUMN_NAME col,REFERENCED_TABLE_NAME parent,REFERENCED_COLUMN_NAME ref FROM information_schema.key_column_usage WHERE table_schema=DATABASE() AND referenced_table_name IS NOT NULL',
    );
    const keys = Object.values(Object.groupBy(refs, (r) => r.t + ':' + r.fk));
    assert.equal(keys.length, 54);
    const id = mysql.escapeId;
    for (const group of keys) {
      const { t, parent, ref } = group[0];
      const join = group.map((r) => 'c.' + id(r.col) + '=p.' + id(r.ref)).join(' AND ');
      const present = group.map((r) => 'c.' + id(r.col) + ' IS NOT NULL').join(' AND ');
      assert.equal(
        (
          await sql(
            'SELECT 1 FROM ' +
              id(t) +
              ' c LEFT JOIN ' +
              id(parent) +
              ' p ON ' +
              join +
              ' WHERE ' +
              present +
              ' AND p.' +
              id(ref) +
              ' IS NULL LIMIT 1',
          )
        ).length,
        0,
      );
    }
    assert.equal(
      (
        await sql(
          'SELECT p.id_partida FROM partidas p LEFT JOIN partida_jugador_activo a USING(id_partida) GROUP BY p.id_partida HAVING COUNT(a.id_usuario)<>IF(MAX(p.sala_activa) IS NULL,0,2)',
        )
      ).length,
      0,
    );
    assert.equal(
      (
        await sql(
          'SELECT s.id_sala FROM salas s LEFT JOIN sala_participante m ON m.id_sala=s.id_sala AND m.id_usuario=s.id_host WHERE m.id_usuario IS NULL',
        )
      ).length,
      0,
    );
    console.log(
      '54 FK, reservas y hosts OK',
      await sql(
        'SELECT (SELECT COUNT(*) FROM salas) salas, (SELECT COUNT(*) FROM partida_jugador_activo) reservas, (SELECT COUNT(*) FROM partidas WHERE sala_activa IS NOT NULL) activas',
      ),
    );
  } finally {
    await c.end();
  }
}
verify()
  .catch(report)
  .finally(() => pool.end());
