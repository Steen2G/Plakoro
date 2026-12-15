const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { randomUUID, randomBytes } = require('node:crypto');
const sessions = require('../services/Sessions');
const jwt = require('jsonwebtoken');
const key = randomBytes(32);
function token(ttl = 120) {
  return jwt.sign({ id_usuario: 42 }, key, { expiresIn: ttl, jwtid: randomUUID() });
}
function fixture(t) {
  const root = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'plakoro-sqlite-'));
  const previous = process.env.LOCALAPPDATA;
  process.env.LOCALAPPDATA = root;
  const dir = path.join(root, '.plakoro-sessions');
  const db = path.join(dir, 'sessions-v2-' + sessions.namespace() + '.sqlite');
  t.after(() => {
    if (previous === undefined) delete process.env.LOCALAPPDATA;
    else process.env.LOCALAPPDATA = previous;
    if (fs.existsSync(db)) fs.unlinkSync(db);
    if (fs.existsSync(dir)) fs.rmdirSync(dir);
    fs.rmdirSync(root);
  });
  return db;
}
test('EXT-22-02 · purga por lotes sin login y reutilización de páginas', (t) => {
  const file = fixture(t);
  let callback,
    cleared = 0;
  const handle = { unref() {} };
  t.mock.method(global, 'setInterval', (fn, ms) => {
    assert.equal(ms, 60000);
    assert(!callback);
    callback = fn;
    return handle;
  });
  t.mock.method(global, 'clearInterval', (value) => {
    assert.equal(value, handle);
    cleared++;
  });
  const end = sessions.maintain();
  const other = sessions.maintain();
  const base = Date.now();
  let now = base;
  t.mock.method(Date, 'now', () => now);
  try {
    other();
    assert.equal(cleared, 0);
    const kept = sessions.register(token(1800));
    const removed = sessions.register(token(1800));
    sessions.revoke(
      {
        path: '/logout',
        sessionHash: sessions.digest(removed),
        usuario: { id_usuario: 42 },
        app: { locals: {} },
      },
      { clearCookie: () => ({ json() {} }) },
    );
    let first;
    for (let i = 0; i < 2; i++) {
      for (let j = 0; j < 520; j++) sessions.register(token());
      assert.deepEqual(sessions.stats(), { active: 521, expired: 0 });
      now += 180000;
      assert.deepEqual(sessions.stats(), { active: 1, expired: 520 });
      assert.equal(callback(), 512);
      assert.equal(callback(), 8);
      assert.equal(callback(), 0);
      assert(sessions.valid(sessions.digest(kept), 42));
      assert(!sessions.valid(sessions.digest(removed), 42));
      const bytes = fs.statSync(file).size;
      console.log('SQLite bytes tras ciclo', i + 1, bytes);
      if (first) assert(bytes <= first * 1.5);
      first = bytes;
    }
  } finally {
    end();
    end();
  }
  assert.equal(cleared, 1);
});
test('EXT-22-02 · fallo de SQLite y recuperación sin pérdida de sesión', (t) => {
  const file = fixture(t);
  let tick;
  t.mock.method(global, 'setInterval', (fn) => {
    tick = fn;
    return { unref() {} };
  });
  const end = sessions.maintain();
  const db = new DatabaseSync(file);
  const valid = sessions.register(token());
  try {
    db.exec('BEGIN IMMEDIATE');
    const messages = [];
    t.mock.method(console, 'error', (msg) => messages.push(msg));
    assert.equal(tick(), undefined);
    assert.deepEqual(messages, ['LIMPIEZA_SESIONES_FALLIDA']);
    assert.throws(() => sessions.register(token(), valid));
    db.exec('ROLLBACK');
    assert(sessions.valid(sessions.digest(valid), 42));
    assert.equal(tick(), 0);
  } finally {
    db.close();
    end();
  }
});
test('EXT-22-02 · aislamiento por esquema y destino', () => {
  const env = process.env;
  try {
    process.env = { ...env, DB_HOST: 'localhost', DB_PORT: '3306', DB_NAME: 'qa_a' };
    const original = sessions.namespace();
    for (const [key, v] of Object.entries({
      DB_HOST: '127.0.0.1',
      DB_PORT: '3307',
      DB_NAME: 'qa_b',
    })) {
      const before = process.env[key];
      process.env[key] = v;
      assert.notEqual(sessions.namespace(), original);
      process.env[key] = before;
    }
  } finally {
    process.env = env;
  }
});
