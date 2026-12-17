// Sólo instalaciones nuevas. El esquema consolidado ya incorpora las migraciones.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const mysql = require('mysql2/promise');
const { execFileSync } = require('node:child_process');
const { root, structure, digest } = require('./migrar1912');
const target = require('../../database/migrations/019_12_checksums.json').points.at(-1);
function plan() {
  const statements = (file) =>
    fs
      .readFileSync(path.join(root, file), 'utf8')
      .replace(/^--.*$/gm, '')
      .split(';')
      .map((s) => s.trim())
      .filter(Boolean);
  const ddl = statements('schema.sql');
  const data = statements('seed.sql').filter((s) => s.startsWith('INSERT INTO'));
  assert(ddl.length === 31 && ddl.every((s) => /^CREATE (TABLE|TRIGGER) /.test(s)));
  assert(
    data.length &&
      data.every((s) => /^INSERT INTO .(roles|elementos|personajes|personaje_debilidad). /.test(s)),
  );
  return [...ddl, ...data];
}
async function install(createTrigger) {
  const statements = plan();
  const name = process.env.DB_NAME;
  assert(
    process.argv[2] === '--create' &&
      process.argv[3] === name &&
      /^plakoro_beta(_[a-z0-9]+)?$/.test(name),
  );
  assert(
    ['localhost', '127.0.0.1', '::1'].includes(process.env.DB_HOST) &&
      process.env.DB_USER &&
      process.env.DB_PASSWORD &&
      Number(process.env.DB_PORT) > 0,
  );
  const db = await mysql.createConnection({
    ...require('../config/database'),
    database: 'information_schema',
  });
  try {
    const id = mysql.escapeId(name);
    await db.query('CREATE DATABASE ' + id + ' CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci');
    await db.query('USE ' + id);
    assert.equal((await db.query('SELECT DATABASE() db'))[0][0].db, name);
    for (const statement of statements) {
      // Con binlog estricto el operador puede ejecutar solo los dos triggers
      // desde una conexión separada sin elevar al instalador.
      if (createTrigger && statement.startsWith('CREATE TRIGGER ')) {
        assert.equal(name, 'plakoro_beta');
        await createTrigger(statement);
      } else await db.query(statement);
    }
    assert.equal(digest(await structure(db)), target);
    for (const file of ['seedAtaques.js', 'seedDados.js'])
      execFileSync(process.execPath, [path.join(__dirname, file)], {
        stdio: 'ignore',
        windowsHide: true,
        cwd: __dirname,
        env: Object.fromEntries(
          Object.entries(process.env).filter(([key]) =>
            /^(DB_(HOST|PORT|USER|PASSWORD|NAME)|PLAKORO_RSA_FILE|SystemRoot)$/i.test(key),
          ),
        ),
      });
    const [[r]] = await db.query(
      'SELECT (SELECT COUNT(*) FROM ataques) a,(SELECT COUNT(*) FROM personajes) p,(SELECT COUNT(*) FROM usuarios) u,(SELECT COUNT(*) FROM personaje_chip_predeterminado) c',
    );
    assert(r.a === 17 && r.p === 3 && r.u === 0 && r.c > 0);
    console.log('Esquema y catálogos verificados');
  } finally {
    await db.end();
  }
}
module.exports = { plan, install };
if (require.main === module)
  install().catch(() => {
    console.error('Instalación detenida. Revisar destino y catálogos antes de usar.');
    process.exitCode = 1;
  });
