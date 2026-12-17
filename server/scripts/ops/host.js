// Este proceso solo recibe el entorno mínimo de Start-Beta.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.join(process.env.LOCALAPPDATA, 'Plakoro', 'beta');
const state = path.join(root, 'running.json');
const env = require('dotenv').parse(fs.readFileSync(path.join(root, 'runtime.env')));
assert.equal(env.DB_NAME, 'plakoro_beta');
assert.equal(env.DB_USER, 'plakoro_beta_app');
assert.equal(env.DB_HOST, '127.0.0.1');
assert.equal(env.PLAKORO_MODE, 'beta');
assert.equal(env.PLAKORO_HOST, '127.0.0.1');
// Los eventos operativos no incluyen URL, cabeceras, cuerpos ni errores crudos.
function event(code) {
  try {
    fs.appendFileSync(
      path.join(root, 'operations.log'),
      new Date().toISOString() + ' ' + code + '\n',
    );
  } catch {
    // No impedir el cierre por errores de disco.
  }
}
const checking = process.argv[2] === 'check';

assert.equal(env.PORT, '3001');
assert.equal(env.DB_PORT, '3306');
env.BETA_ORIGIN = 'https://pending.invalid';
Object.assign(process.env, env);
const runtime = require('../../config/runtime');
runtime.quick = true;
runtime.authority = null;
const pool = require('../../database/connection');
async function main() {
  const [[r]] = await pool.query(
    'SELECT DATABASE() db,CURRENT_USER() u,CURRENT_ROLE() roleName,(SELECT COUNT(*) FROM ataques) n',
  );
  assert(
    r.db === env.DB_NAME &&
      r.u === env.DB_USER + '@localhost' &&
      r.roleName === 'NONE' &&
      r.n === 17,
  );

  const grants = (await pool.query('SHOW GRANTS'))[0].map((x) => Object.values(x)[0]).sort();
  const hash = (b) => require('node:crypto').createHash('sha256').update(b).digest('hex');
  assert.equal(
    hash(JSON.stringify(grants)),
    '388a62903721f6c9f95faa8d1dc7089a70022c594df7193044aeaca124c3b910',
  );
  await assert.rejects(pool.query('SELECT 1 FROM plakoro.usuarios LIMIT 0'), (e) =>
    [1044, 1142].includes(e.errno),
  );
  const cli = path.join(root, 'cloudflared.exe');
  assert.equal(
    hash(fs.readFileSync(cli)),
    'a2d069c637a199e208a83fc38247ae7cccd128d90d2335ed74f31224cb83db3b',
  );
  const app = require('../../server');
  const live = require('../../services/Live');
  if (checking) {
    const [[status]] = await pool.query(
      'SELECT COUNT(*) active FROM partidas WHERE sala_activa IS NOT NULL',
    );
    console.log(status.active);
    return pool.end();
  }
  const http = require('node:http').createServer(app);
  http.maxConnections = 160;
  const sockets = new Set();
  http.on('connection', (s) => {
    sockets.add(s);
    s.once('close', () => sockets.delete(s));
  });
  const stop = await live.attach(app, http);
  http.listen(runtime.port, runtime.host);
  await require('node:events').once(http, 'listening');
  const local = 'http://127.0.0.1:3001';
  const probe = async (url, options) => fetch(local + url, options);
  assert.equal((await (await probe('/api/health')).json()).baseDatos, 'Conectada');
  for (const url of [
    '/.env',
    '/.git/config',
    '/docs/tasks/history/022_03.md',
    '/server.js',
    '/app.js',
    '/scripts/beta.js',
    '/database/schema.sql',
  ])
    assert.equal((await probe(url)).status, 404);
  assert.equal(
    (await probe('/api/health', { headers: { Origin: 'https://invalid.example' } })).status,
    403,
  );
  for (const action of ['register', 'login'])
    assert.equal(
      (await probe('/api/auth/' + action, { method: 'POST', headers: { Origin: local } })).status,
      403,
    );
  assert.equal(
    (await probe('/api/auth/verify', { headers: { Authorization: 'Bearer invalid' } })).status,
    401,
  );
  event('LOCAL_OK');
  const nonce = require('node:crypto').randomUUID();
  const request = path.join(root, 'stop-' + nonce);
  const record = { pid: process.pid, nonce, port: runtime.port };
  fs.writeFileSync(state, JSON.stringify(record), { flag: 'wx' });
  let child,
    closing = false;
  async function close() {
    if (closing) return;
    closing = true;
    runtime.authority = null;
    if (child && child.exitCode === null && !child.signalCode) child.kill();
    for (const s of sockets) s.destroy();
    await stop();
    await pool.end();
    fs.rmSync(request, { force: true });
    fs.unlinkSync(state);
    event('STOP');
    process.exit(0);
  }
  setInterval(() => {
    if (fs.existsSync(request)) close();
  }, 500);
  if (process.argv[2] === 'offline') return;
  child = require('node:child_process').spawn(cli, ['tunnel', '--no-autoupdate', '--url', local], {
    windowsHide: true,
    cwd: root,
    env: { SystemRoot: process.env.SystemRoot, USERPROFILE: root, TEMP: process.env.TEMP },
    stdio: ['ignore', 'ignore', 'pipe'],
  });
  record.tunnel = child.pid;
  fs.writeFileSync(state + '.tmp', JSON.stringify(record));
  fs.renameSync(state + '.tmp', state);
  child.once('exit', () => {
    if (!closing) event('TUNEL_DESCONECTADO');
    close();
  });
  process.once('exit', () => {
    if (child.exitCode === null && !child.signalCode) child.kill();
  });
  child.once('error', close);
  let log = '';
  child.stderr.on('data', (data) => {
    if (closing || record.url) return;
    log = (log + data).slice(-8192);
    const url = log.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com\b/)?.[0];
    if (!url) return;
    runtime.origin = url;
    runtime.authority = new URL(url).host;
    event('URL_DETECTADA');
    record.url = url;

    fs.writeFileSync(state + '.tmp', JSON.stringify(record));
    fs.renameSync(state + '.tmp', state);
  });
}
main().catch(() => {
  event(checking ? 'ERROR_VERIFICACION' : 'ERROR_INICIO');
  process.exit(1);
});
