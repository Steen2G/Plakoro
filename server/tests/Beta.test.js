const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const secret = () => crypto.randomBytes(32).toString('hex');
const env = {
  PLAKORO_MODE: 'beta',
  BETA_ORIGIN: 'https://beta.example.invalid',
  BETA_INVITE: secret(),
  JWT_SECRET: secret(),
  DB_NAME: 'plakoro_beta',
  DB_USER: 'synthetic',
  DB_PASSWORD: secret(),
  DB_PORT: '3306',
  DB_HOST: '127.0.0.1',
  PORT: '3000',
  PLAKORO_HOST: '127.0.0.1',
};
Object.assign(process.env, env);
const { settings } = require('../config/runtime');
test('Beta cerrada exige configuración completa y separada', () => {
  for (const invalid of [
    { DB_NAME: 'plakoro' },
    { BETA_ORIGIN: '*' },
    { BETA_ORIGIN: 'http://localhost' },
    { PLAKORO_HOST: '0.0.0.0' },
    { JWT_SECRET: env.BETA_INVITE },
    { BETA_INVITE: '' },
    { PORT: '0' },
  ])
    assert.throws(() => settings({ ...env, ...invalid }));
  assert.equal(settings({}).host, '127.0.0.1');
  assert.equal(settings({ PORT: '0' }).port, 0);
  assert.throws(() => settings({ PORT: '' }));
});
test('Proxy único y origen exacto en escritura', () => {
  const { local } = require('../middleware/limits');
  const headers = {
    host: 'beta.example.invalid',
    origin: env.BETA_ORIGIN,
    'x-forwarded-for': '192.0.2.1',
    'x-forwarded-proto': 'https',
  };
  const req = { method: 'POST', socket: { remoteAddress: '127.0.0.1' }, headers };
  assert(local(req));
  for (const bad of [
    { origin: undefined },
    { origin: 'https://otro.invalid' },
    { host: 'localhost' },
    { 'x-forwarded-proto': 'http' },
    { 'x-forwarded-for': '::1, ::2' },
  ])
    assert(!local({ ...req, headers: { ...headers, ...bad } }));
  assert(!local({ ...req, socket: { remoteAddress: '192.0.2.2' } }));
});
test('Login y registro están protegidos antes de acceder a MySQL', async (t) => {
  const service = require('../services/AuthService');
  t.mock.method(service, 'iniciarSesion', async () => ({
    id_usuario: 1,
    nombre_usuario: 'QA',
    roles: [],
  }));
  const sessions = require('../services/Sessions');
  t.mock.method(sessions, 'register', () => {});
  const app = require('../server');
  const server = app.listen(0, '127.0.0.1');
  await require('node:events').once(server, 'listening');
  t.after(() => server.close());
  // Usar HTTP nativo para conservar Host al simular el proxy.
  const send = (path, invite) =>
    new Promise((resolve, reject) => {
      const req = require('node:http').request(
        {
          host: '127.0.0.1',
          port: server.address().port,
          path: '/api/auth/' + path,
          method: 'POST',
          headers: {
            host: 'beta.example.invalid',
            'x-forwarded-proto': 'https',
            'x-forwarded-for': '192.0.2.1',
            origin: env.BETA_ORIGIN,
            'x-plakoro-invite': invite,
          },
        },
        (res) => {
          res.resume();
          resolve(res);
        },
      );
      req.on('error', reject);
      req.end();
    });
  for (const route of ['login', 'register'])
    assert.equal((await send(route, secret())).statusCode, 403);
  const res = await send('login', env.BETA_INVITE);
  assert.equal(res.statusCode, 200);
  for (const flag of ['Secure', 'HttpOnly', 'SameSite=Strict'])
    assert(res.headers['set-cookie'][0].includes(flag));
});
test('Instalador excluye USE y tablas privadas', () => {
  const plan = require('../scripts/beta').plan();
  assert(plan.length > 31 && !plan.some((s) => /^USE |^INSERT INTO .usuarios/.test(s)));
});
test('Proyección y texturas reutilizables', async () => {
  const { project } = await import('../public/juego/isometric.mjs');
  const { generateCharacterTexture } = await import('../public/juego/sprites.mjs');
  const points = new Set();
  for (let r = 0; r < 8; r++)
    for (let c = 0; c < 8; c++) {
      const { x, y } = project(r, c);
      points.add([x, y].join());
      assert(x >= 384 && x <= 896 && y > 200 && y < 510);
    }
  assert.equal(points.size, 64);
  const keys = new Set();
  global.Phaser = { Textures: { FilterMode: { NEAREST: 0 } } };
  const scene = {
    textures: {
      exists: (k) => keys.has(k),
      createCanvas(k) {
        assert(!keys.has(k));
        keys.add(k);
        return {
          getContext: () => ({ clearRect() {}, fillRect() {} }),
          refresh() {},
          setFilter(f) {
            assert.equal(f, 0);
          },
        };
      },
    },
  };
  try {
    for (const name of ['Venusaur', 'Charizard', 'Blastoise', '?', 'otro'])
      generateCharacterTexture(scene, name);
    assert.equal(keys.size, 4);
  } finally {
    delete global.Phaser;
  }
});
test('Quick Tunnel limita Host, origen y protocolo y separa loopback', (t) => {
  const runtime = require('../config/runtime');
  const { local } = require('../middleware/limits');
  runtime.quick = true;
  t.after(() => delete runtime.quick);
  const req = {
    method: 'POST',
    socket: { remoteAddress: runtime.host },
    headers: {
      host: runtime.authority,
      origin: runtime.origin,
      'cf-connecting-ip': '192.0.2.5',
      'x-forwarded-for': '1.2.3.4, 192.0.2.5',
      'x-forwarded-proto': 'https',
    },
  };
  assert(local(req));
  assert.equal(runtime.client(req), '192.0.2.5');
  for (const patch of [
    { host: 'other.trycloudflare.com' },
    { origin: 'https://other.trycloudflare.com' },
    { 'cf-connecting-ip': undefined },
    { 'x-forwarded-proto': 'http' },
  ])
    assert(!local({ ...req, headers: { ...req.headers, ...patch } }));
  const host = '127.0.0.1:3000';
  assert(local({ ...req, headers: { host, origin: 'http://' + host } }));
  assert(!local({ ...req, headers: { ...req.headers, host, origin: 'http://' + host } }));
});
