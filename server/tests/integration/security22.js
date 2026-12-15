const { sql, pool, report } = require('./qa19');
const app = require('../../server'),
  http = require('node:http').createServer(app);
const assert = require('node:assert/strict'),
  { once } = require('node:events');
const { randomUUID } = require('node:crypto');
const clients = [];
let stop;
async function main() {
  const [meta] = await sql('SELECT DATABASE() db,CURRENT_USER() u');
  assert(meta.db === process.env.DB_NAME && meta.u === process.env.DB_USER + '@localhost');
  stop = await require('../../services/Live').attach(app, http);
  http.listen(0, '127.0.0.1');
  await once(http, 'listening');
  const base = 'http://127.0.0.1:' + http.address().port;
  const identificador = 'QA' + randomUUID().slice(0, 8),
    password = randomUUID();
  await require('../../services/AuthService').registrarUsuario({
    nombre_usuario: identificador,
    correo: identificador + '@example.invalid',
    password,
  });
  async function call(path, status, headers = {}, data) {
    const r = await fetch(base + '/api/auth/' + path, {
      method: data ? 'POST' : 'GET',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
      signal: AbortSignal.timeout(5000),
    });
    assert.equal(r.status, status);
    assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
    return r;
  }
  async function login(headers) {
    const r = await call('login', 200, headers, { identificador, password });
    const token = require('./session22')(r, await r.json());
    return { Cookie: 'plakoro_session=' + token };
  }
  async function socket(headers, denied = false, auth = {}) {
    const s = require('socket.io-client').io(base, {
      extraHeaders: headers,
      auth,
      forceNew: true,
      reconnection: false,
      transports: ['websocket'],
    });
    clients.push(s);
    await once(s, denied ? 'connect_error' : 'connect', { signal: AbortSignal.timeout(5000) });
    return s;
  }
  const synthetic = {
    nombre_usuario: 'QA' + randomUUID().slice(0, 8),
    correo: randomUUID() + '@example.invalid',
  };
  const boundary = randomUUID().repeat(2);
  await call('register', 400, {}, { ...synthetic, password: boundary + 'é' });
  await call('register', 201, {}, { ...synthetic, password: boundary });
  await call('login', 401, {}, { identificador: synthetic.correo, password: boundary + 'x' });
  const a = await login(),
    b = await login();
  const c = await login(a);
  assert(a.Cookie !== c.Cookie);
  await call('verify', 401, a);
  await call('verify', 401, { Cookie: b.Cookie + '; ' + c.Cookie });
  const payload = require('jsonwebtoken').decode(b.Cookie.split('=')[1]);
  const unregistered = require('jsonwebtoken').sign(
    { ...payload, jti: randomUUID() },
    process.env.JWT_SECRET,
  );
  await call('verify', 401, { Authorization: 'Bearer ' + unregistered });
  await socket({}, true, { token: unregistered });
  await call('verify', 401, { ...c, 'X-Plakoro-User': '0' });
  await call('verify', 401, { ...c, Authorization: 'Bearer ' + c.Cookie.split('=')[1] });
  await call('logout-all', 403, { ...b, Origin: base + '1' }, {});
  await call('logout', 403, { ...b, 'Sec-Fetch-Site': 'same-site' }, {});
  await call('verify', 200, b);
  await socket({ ...b, Origin: 'http://localhost:1' }, true);
  const one = await socket(b),
    two = await socket(c);
  const gone = (s) => once(s, 'disconnect', { signal: AbortSignal.timeout(5000) });
  await Promise.all([gone(one), call('logout', 200, b, {})]);
  assert(two.connected);
  await call('verify', 401, b);
  await call('verify', 200, c);
  const d = await login();
  await Promise.all([gone(two), call('logout-all/', 200, d, {})]);
  for (const headers of [b, c, d]) {
    await call('verify', 401, headers);
    const token = headers.Cookie.split('=')[1];
    await call('verify', 401, { Authorization: 'Bearer ' + token });
    await socket(headers, true);
    await socket({}, true, { token });
  }
  const active = await login();
  const group = [];
  async function burst() {
    const outcomes = await Promise.all(
      Array.from({ length: 24 }, async () => {
        const s = require('socket.io-client').io(base, {
          extraHeaders: active,
          forceNew: true,
          reconnection: false,
          transports: ['websocket'],
        });
        clients.push(s);
        return Promise.race([
          once(s, 'connect', { signal: AbortSignal.timeout(8000) }).then(() => s),
          once(s, 'connect_error').then(([e]) => {
            assert.equal(e.message, 'ACCESO_DENEGADO');
            return null;
          }),
        ]);
      }),
    );
    const accepted = outcomes.filter(Boolean);
    assert.equal(accepted.length, 12);
    assert.equal(app.locals.live.counts().slots, 12);
    return accepted;
  }
  group.push(...(await burst()));
  await socket(active, true);
  group.forEach((s) => s.disconnect());
  for (let i = 0; i < 100 && app.locals.live.counts().slots; i++)
    await new Promise((r) => setTimeout(r, 20));
  assert.equal(app.locals.live.counts().slots, 0);
  await burst();
  await call('logout-all', 200, active, {});
  assert.equal(app.locals.live.counts().slots, 0);
  await call('login', 400, {}, Array(129).fill(1));
  await call('login', 413, {}, { x: 'x'.repeat(32768) });
  console.log('Rotación, origen, tamaños, logout local/global y rechazo HTTP/Socket OK');
}
main()
  .catch(report)
  .finally(async () => {
    clients.forEach((s) => s.disconnect());
    await stop?.();
    http.close();
    await pool.end();
  });
