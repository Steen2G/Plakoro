const test = require('node:test'),
  assert = require('node:assert/strict');
const { limiter, local, bounded } = require('../middleware/limits');
const sessions = require('../services/Sessions');
test('22 origen estricto y sin confianza en proxies', () => {
  const request = (origin, site) =>
    local({
      headers: {
        host: 'localhost:3000',
        origin,
        'sec-fetch-site': site,
        'x-forwarded-proto': 'https',
      },
      socket: {},
    });
  assert(request('http://localhost:3000', 'same-origin'));
  assert(!request('http://localhost:3001'));
  assert(!request('null'));
  assert(!request(undefined, 'same-site'));
  assert(!request('https://localhost:3000'));
  assert(sessions.options({ secure: true }).secure);
});
test('22 ventana móvil y capacidad', () => {
  const allow = limiter(2, 100);
  assert(allow('a', 0) && allow('a', 1) && !allow('a', 99) && allow('a', 100));
  for (let i = 0; i < 1023; i++) assert(allow(i, 100));
  assert(!allow('otro', 100));
  assert(allow('otro', 200));
});
test('22 estructura acotada', () => {
  assert(bounded(Array(128).fill('a'.repeat(4096))));
  assert(!bounded(Array(129).fill(1)));
  assert(!bounded({ x: 'a'.repeat(4097) }));
  assert(!bounded(JSON.parse('{"__proto__":1}')));
  let obj = {};
  for (let i = 0; i < 11; i++) obj = { obj };
  assert(!bounded(obj));
});
test('22 muestra de menor latencia y desempate reciente', async () => {
  const { best } = await import('../public/juego/net.mjs');
  assert.equal(
    best([
      { rtt: 12, candidate: 50 },
      { rtt: 250, candidate: 0 },
      { rtt: 12, candidate: 51 },
    ]),
    51,
  );
});
test('22 credencial duplicada y caducidad', () => {
  assert.equal(sessions.cookie({ cookie: 'plakoro_session=a; plakoro_session=b' }), null);
  assert.equal(sessions.cookie({ cookie: 'z=1; plakoro_session=a' }), 'a');
});
test('22 registro persistente, rotación y revocación tras reinicio', () => {
  const { execFileSync } = require('node:child_process');
  const env = { ...process.env, DB_NAME: 'plakoro_unit22' };
  const token = require('jsonwebtoken').sign(
    { id_usuario: 22 },
    require('node:crypto').randomBytes(32),
    { expiresIn: 60 },
  );
  const run = (code) =>
    execFileSync(
      process.execPath,
      [
        '-e',
        `const s=require('./services/Sessions'), t=require('fs').readFileSync(0,'utf8'), h=s.digest(t); ` +
          code,
      ],
      { env, input: token, stdio: ['pipe', 'ignore', 'pipe'] },
    );
  run('s.register(t)');
  run(
    'if(!s.valid(h,22))process.exit(1);s.revoke({path:"/logout",sessionHash:h,usuario:{id_usuario:22},app:{locals:{}}},{clearCookie:()=>({json(){}})})',
  );
  run('if(s.valid(h,22))process.exit(1)');
});
