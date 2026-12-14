'use strict';
const fs = require('node:fs'),
  path = require('node:path'),
  crypto = require('node:crypto');
const assert = require('node:assert/strict');
const { open, structure, fingerprint, sha, query, digest } = require('./migrar1912');
const dir = path.join(process.env.LOCALAPPDATA, 'Plakoro19');
const read = (name) => require('dotenv').parse(fs.readFileSync(path.join(dir, name + '.env')));
const grants = {
  partidas: 'UPDATE(turno_restante_ms)',
  partida_jugador: 'UPDATE(ps_actual)',
  partida_turno:
    'SELECT,INSERT,DELETE,UPDATE(estado,fecha_limite,fecha_finalizacion,motivo_finalizacion)',
  partida_ataque:
    'SELECT,INSERT,UPDATE(estado,dano_base,dano_debilidad,dano_total,energia_validada,efecto_activado,fecha_ejecucion)',
  partida_tirada_dado: 'INSERT',
  partida_estado: 'SELECT,INSERT,UPDATE(activo,fecha_finalizacion,configuracion)',
};
async function grant(db, base, user) {
  for (const [table, g] of Object.entries(grants))
    await db.query('GRANT ' + g + " ON ??.?? TO ?@'localhost'", [base, table, user]);
}
async function verify(db) {
  const [info] = await query(
    db,
    "SELECT @@version version,@@foreign_key_checks fk,@@autocommit ac,@@sql_mode LIKE '%STRICT%' strictMode,(SELECT COUNT(*) FROM partidas WHERE sala_activa IS NOT NULL) active",
  );
  console.log(info);
  assert(info.fk && info.ac && info.strictMode && !info.active);
  const keys = await query(
    db,
    'SELECT TABLE_NAME t,CONSTRAINT_NAME k,COLUMN_NAME c,REFERENCED_TABLE_NAME p,REFERENCED_COLUMN_NAME r FROM information_schema.key_column_usage WHERE table_schema=DATABASE() AND referenced_table_name IS NOT NULL',
  );
  const groups = Object.values(Object.groupBy(keys, (r) => r.t + '.' + r.k));
  assert.equal(groups.length, 54);
  const id = require('mysql2').escapeId;
  for (const cols of groups) {
    const [{ t, p, r }] = cols;
    const missing = await query(
      db,
      'SELECT 1 FROM ' +
        id(t) +
        ' a LEFT JOIN ' +
        id(p) +
        ' b ON ' +
        cols.map((v) => 'a.' + id(v.c) + '=b.' + id(v.r)).join(' AND ') +
        ' WHERE ' +
        cols.map((v) => 'a.' + id(v.c) + ' IS NOT NULL').join(' AND ') +
        ' AND b.' +
        id(r) +
        ' IS NULL LIMIT 1',
    );
    assert(!missing.length);
  }
  const f = await fingerprint(db);
  assert.equal(f.tables, 29);
  return { hash: f.hash, rows: f.rows, ddl: digest(await structure(db)) };
}
async function backup(db) {
  const e = read('admin'),
    file = path.join(dir, 'pre20_' + Date.now() + '.sql');
  const run = (cmd, args, input) => {
    const result = require('node:child_process').spawnSync(
      cmd,
      [
        '--no-defaults',
        '--host=' + e.DB_HOST,
        '--port=' + e.DB_PORT,
        '--user=' + e.DB_USER,
        '--get-server-public-key',
        ...args,
      ],
      { windowsHide: true, input, env: { ...process.env, MYSQL_PWD: e.DB_PASSWORD } },
    );
    assert.equal(result.status, 0, cmd);
  };
  run('mysqldump', [
    '--single-transaction',
    '--no-tablespaces',
    '--set-gtid-purged=OFF',
    '--result-file=' + file,
    'plakoro',
  ]);
  const data = fs.readFileSync(file);
  assert(data.length);
  const tmp = 'plakoro_test20_' + crypto.randomBytes(8).toString('hex');
  await db.query('CREATE DATABASE ?? CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci', [tmp]);
  try {
    run('mysql', [tmp], data);
    await db.query('USE ??', [tmp]);
    const restored = await verify(db);
    await db.query('USE plakoro');
    assert.deepEqual(restored, await verify(db));
    console.log(path.basename(file), sha(data), restored);
  } finally {
    await db.query('USE plakoro');
    await db.query('DROP DATABASE ??', [tmp]);
  }
}
async function main(mode) {
  assert(['qa', 'prepare', 'apply'].includes(mode));
  process.env.PLAKORO_MIGRATION_ENV = path.join(dir, 'admin.env');
  const db = await open('plakoro', true);
  try {
    const qa = read('qa'),
      prod = mode !== 'qa',
      base = prod ? 'plakoro' : qa.DB_NAME;
    assert(/^plakoro_test19_[a-f0-9]{12}$/.test(qa.DB_NAME));
    const account = prod
      ? require('dotenv').parse(fs.readFileSync(path.join(__dirname, '../.env')))
      : qa;
    assert(
      account.DB_NAME === base &&
        account.DB_USER === (prod ? 'pk_app_' : 'pk_qa_') + qa.DB_NAME.slice(-12),
    );
    await db.query('USE ??', [base]);
    const before = await verify(db);
    console.log(before);
    if (prod) {
      const [l] = await query(db, "SELECT GET_LOCK(CONCAT('pk19:',SHA2(DATABASE(),224)),0) held");
      assert.equal(l.held, 1);
      await backup(db);
      if (mode === 'prepare') return;
    }
    const inspect = async () =>
      (await query(db, "SHOW GRANTS FOR ?@'localhost'", [account.DB_USER])).map(
        (r) => Object.values(r)[0],
      );
    const old = await inspect();
    assert(
      old.every(
        (s) =>
          s.startsWith('GRANT USAGE ON *.*') ||
          (s.includes('ON ' + String.fromCharCode(96) + base + String.fromCharCode(96) + '.') &&
            !/GRANT OPTION|ALTER|CREATE|DROP/.test(s)),
      ),
    );
    if (prod)
      fs.writeFileSync(path.join(dir, 'grants20_' + Date.now() + '.json'), JSON.stringify(old), {
        flag: 'wx',
      });
    await grant(db, base, account.DB_USER);
    assert.deepEqual(before, await verify(db));
    console.log('Grants OK', (await inspect()).length);
  } finally {
    await db.end();
  }
}
module.exports = grant;
if (require.main === module)
  main(process.argv[2]).catch((e) => {
    console.error(
      e.code,
      e.errno,
      e.stack.split('\n').filter((l) => l.includes('at main') || l.includes('at backup')),
    );
    process.exitCode = 1;
  });
