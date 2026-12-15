const assert = require('node:assert/strict'),
  mysql = require('mysql2/promise'),
  path = require('node:path'),
  fs = require('node:fs');
const config = (role) =>
  require('dotenv').parse(
    fs.readFileSync(path.join(process.env.LOCALAPPDATA, 'Plakoro19', role + '.env')),
  );
async function verify() {
  const admin = config('admin'),
    qa = config('qa');
  for (const env of [admin, qa])
    assert(['localhost', '127.0.0.1', '::1'].includes(env.DB_HOST) && env.DB_PORT === qa.DB_PORT);
  assert(
    admin.DB_NAME === 'plakoro' &&
      /^plakoro_test19_[a-f0-9]{12}$/.test(qa.DB_NAME) &&
      qa.DB_USER === 'pk_qa_' + qa.DB_NAME.slice(-12),
  );
  const open = (e) =>
    mysql.createConnection({
      host: e.DB_HOST,
      port: +e.DB_PORT,
      user: e.DB_USER,
      password: e.DB_PASSWORD,
      database: e.DB_NAME,
      timezone: 'Z',
      serverPublicKey: fs.readFileSync(qa.PLAKORO_RSA_FILE, 'utf8'),
    });
  const identity = async (c, e) => {
    const [r] = await c.query(
      'SELECT DATABASE() db,CURRENT_USER() u,CURRENT_ROLE() r,@@server_uuid uuid,@@port port,VERSION() v',
    );
    assert(
      r[0].db === e.DB_NAME &&
        r[0].u === e.DB_USER + '@localhost' &&
        r[0].r === 'NONE' &&
        r[0].port === +e.DB_PORT,
    );
    return r[0];
  };
  const q = await open(qa);
  let uuid;
  try {
    uuid = (await identity(q, qa)).uuid;
    const instance = require('node:crypto').createHash('sha256').update(uuid).digest('hex');
    assert(
      fs
        .readFileSync(path.join(__dirname, '../../../docs/tasks/history/018_7_9_H_1.md'), 'utf8')
        .includes(instance),
    );
    for (const row of (await q.query('SHOW GRANTS'))[0]) {
      const g = Object.values(row)[0];
      assert(
        g.startsWith('GRANT USAGE ON *.*') ||
          (g.includes('ON `' + qa.DB_NAME + '`.') && !/GRANT OPTION|ALTER|CREATE|DROP/.test(g)),
      );
    }
    console.log('QA verificada', (await q.query('SELECT COUNT(*) salas FROM salas'))[0]);
  } finally {
    await q.end();
  }
  if (process.argv.includes('--qa')) return;
  const c = await open(admin);
  try {
    const primary = await identity(c, admin);
    assert(primary.uuid === uuid);
    console.log(primary.v);
    const sql = async (q) => (await c.query(q))[0];
    assert.equal((await sql('SELECT DATABASE() db'))[0].db, 'plakoro');
    await sql('START TRANSACTION WITH CONSISTENT SNAPSHOT, READ ONLY');

    const tables = (await sql('SHOW TABLES')).map((r) => Object.values(r)[0]).sort();
    const hash = require('node:crypto').createHash('sha256');
    let count = 0;
    for (const table of tables) {
      const name = mysql.escapeId(table);
      hash.update((await sql('SHOW CREATE TABLE ' + name))[0]['Create Table']);
      const rows = await sql('SELECT * FROM ' + name);
      count += rows.length;
      hash.update(JSON.stringify(rows.map((r) => JSON.stringify(r)).sort()));
    }
    console.log(
      tables.length,
      count,
      hash.digest('hex'),
      await sql(
        'SELECT constraint_type,COUNT(*) n FROM information_schema.table_constraints WHERE table_schema=DATABASE() GROUP BY constraint_type',
      ),
    );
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
verify().catch((e) => {
  console.error(
    e.code,
    e.stack
      .split('\n')
      .filter((l) => l.includes('at '))
      .slice(0, 2),
  );
  process.exitCode = 1;
});
