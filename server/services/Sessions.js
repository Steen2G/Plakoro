// Lista positiva local. Una base vacía invalida todas las sesiones anteriores.
const { DatabaseSync } = require('node:sqlite');
const { createHash } = require('node:crypto');
const path = require('node:path');
const fs = require('node:fs');
const digest = (value) => createHash('sha256').update(value).digest('hex');
const name = 'plakoro_session';
let store;
let timer;
let owners = 0;
function directory() {
  const dir = path.join(
    process.env.LOCALAPPDATA || require('node:os').homedir(),
    '.plakoro-sessions',
  );
  if (process.platform === 'win32') {
    // Crear con ACL privada. Nunca cambiar permisos de un directorio previo.
    require('node:child_process').execFileSync(
      path.join(process.env.SystemRoot, 'System32/WindowsPowerShell/v1.0/powershell.exe'),
      [
        '-NoProfile',
        '-NonInteractive',
        '-Command',
        `
      $ErrorActionPreference='Stop'
      $dir=$env:PLAKORO_SESSION_DIR
      $sid=[Security.Principal.WindowsIdentity]::GetCurrent().User
      if(-not [IO.Directory]::Exists($dir)){
        $acl=New-Object Security.AccessControl.DirectorySecurity
        $acl.SetAccessRuleProtection($true,$false)
        $acl.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new($sid,'FullControl','ContainerInherit,ObjectInherit','None','Allow'))
        [void][IO.Directory]::CreateDirectory($dir,$acl)
      }
      $item=Get-Item -LiteralPath $dir -Force
      if($item.Attributes -band [IO.FileAttributes]::ReparsePoint){exit 1}
      $acl=Get-Acl -LiteralPath $dir
      if($acl.GetOwner([Security.Principal.SecurityIdentifier]).Value -ne $sid.Value){exit 1}
      foreach($rule in $acl.GetAccessRules($true,$true,[Security.Principal.SecurityIdentifier])){
        if($rule.AccessControlType -eq 'Allow' -and $rule.IdentityReference.Value -notin @($sid.Value,'S-1-5-18','S-1-5-32-544')){exit 1}
      }
    `,
      ],
      {
        env: { SystemRoot: process.env.SystemRoot, PLAKORO_SESSION_DIR: dir },
        windowsHide: true,
        timeout: 10000,
        stdio: 'ignore',
      },
    );
  } else {
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    const stat = fs.lstatSync(dir);
    if (!stat.isDirectory() || stat.uid !== process.getuid() || stat.mode & 0o077)
      throw Error('DIRECTORIO_INSEGURO');
  }
  return dir;
}
function namespace() {
  return digest(
    JSON.stringify([
      fs.realpathSync(__dirname),
      process.env.DB_HOST,
      process.env.DB_PORT,
      process.env.DB_NAME,
    ]),
  );
}
function open() {
  if (store) return store;
  const file = path.join(directory(), 'sessions-v2-' + namespace() + '.sqlite');
  if (fs.existsSync(file) && !fs.lstatSync(file).isFile()) throw Error('ARCHIVO_INSEGURO');
  const db = new DatabaseSync(file);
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
      clean: db.prepare(
        'DELETE FROM sessions WHERE hash IN (SELECT hash FROM sessions WHERE expires<=? ORDER BY expires LIMIT 512)',
      ),
      counts: db.prepare(
        'SELECT COUNT(*) total, COUNT(CASE WHEN expires<=? THEN 1 END) expired FROM sessions',
      ),
      db,
    };
    return store;
  } catch (e) {
    db.close();
    throw e;
  }
}
function stats() {
  const { total, expired } = open().counts.get(Date.now());
  return { active: total - expired, expired };
}
function sweep() {
  try {
    return open().clean.run(Date.now()).changes;
  } catch {
    console.error('LIMPIEZA_SESIONES_FALLIDA');
  }
}
function maintain() {
  if (!owners) {
    open();
    sweep();
    timer = setInterval(sweep, 60000);
    timer.unref();
  }
  owners++;
  let closed = false;
  return () => {
    if (closed) return;
    closed = true;
    if (--owners) return;
    clearInterval(timer);
    timer = null;
    store.db.close();
    store = undefined;
  };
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
module.exports = {
  maintain,
  stats,
  namespace,
  name,
  options,
  revoke,
  valid,
  cookie,
  digest,
  register,
};
