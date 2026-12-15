// Lista positiva local. Una base vacía invalida todas las sesiones anteriores.
const { DatabaseSync } = require('node:sqlite');
const { createHash } = require('node:crypto');
const path = require('node:path');
const fs = require('node:fs');
const digest = (value) => createHash('sha256').update(value).digest('hex');
const name = 'plakoro_session';
let store;
function open() {
  if (store) return store;
  const dir = path.join(process.env.LOCALAPPDATA || require('node:os').homedir(), '.plakoro');
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(
    path.join(dir, 'sessions-v1-' + digest(process.env.DB_NAME || 'local') + '.sqlite'),
  );
  try {
    db.exec(`PRAGMA busy_timeout=500;
 CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY, uid INTEGER NOT NULL, expires INTEGER NOT NULL);
 CREATE INDEX IF NOT EXISTS sessions_user ON sessions(uid);
 CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires)`);
    store = {
      add: db.prepare('INSERT INTO sessions VALUES(?,?,?)'),
      valid: db.prepare('SELECT 1 FROM sessions WHERE hash=? AND uid=? AND expires>?'),
      remove: db.prepare('DELETE FROM sessions WHERE hash=?'),
      all: db.prepare('DELETE FROM sessions WHERE uid=?'),
      clean: db.prepare('DELETE FROM sessions WHERE expires<=?'),
      db,
    };
    return store;
  } catch (e) {
    db.close();
    throw e;
  }
}
function register(token, previous) {
  const { id_usuario, exp } = require('jsonwebtoken').decode(token);
  const s = open();
  s.db.exec('BEGIN IMMEDIATE');
  try {
    s.clean.run(Date.now());
    if (previous) s.remove.run(digest(previous));
    s.add.run(digest(token), id_usuario, exp * 1000);
    s.db.exec('COMMIT');
  } catch (e) {
    s.db.exec('ROLLBACK');
    throw e;
  }
  return token;
}
function cookie(headers) {
  const values = (headers.cookie || '')
    .split(';')
    .map((x) => x.trim())
    .filter((x) => x.startsWith(name + '='));
  if (values.length > 1) return null;
  return values[0]?.slice(name.length + 1);
}
function valid(hash, id) {
  return !!open().valid.get(hash, id, Date.now());
}
function options(req) {
  return {
    httpOnly: true,
    sameSite: 'strict',
    secure: !!(req.secure || req.socket?.encrypted),
    path: '/',
  };
}
function revoke(req, res) {
  const all = /^\/logout-all\/?$/i.test(req.path);
  if (all) open().all.run(req.usuario.id_usuario);
  else open().remove.run(req.sessionHash);
  req.app.locals.live?.revoke(req.usuario.id_usuario, all ? null : req.sessionHash);
  res.clearCookie(name, options(req)).json({ estado: 'OK' });
}
module.exports = { name, options, revoke, valid, cookie, digest, register };
