const assert = require('node:assert/strict');
const path = require('path');
const file = path.join(process.env.LOCALAPPDATA, 'Plakoro19', 'qa.env');
const env = require('dotenv').config({ path: file, override: true, quiet: true });
assert(!env.error && ['127.0.0.1', 'localhost', '::1'].includes(env.parsed.DB_HOST));
assert(/^plakoro_test19_[a-f0-9]{12}$/.test(process.env.DB_NAME));
assert.equal(process.env.DB_USER, 'pk_qa_' + process.env.DB_NAME.slice(-12));
for (const key of [
  'DB_HOST',
  'DB_PORT',
  'DB_USER',
  'DB_NAME',
  'DB_PASSWORD',
  'JWT_SECRET',
  'PLAKORO_RSA_FILE',
])
  assert(env.parsed[key] && process.env[key] === env.parsed[key]);
require('node:child_process').execFileSync(
  process.execPath,
  [require.resolve('./check22'), '--qa'],
  { stdio: 'ignore', timeout: 10000, windowsHide: true },
);
const pool = require('../../database/connection');
const sql = async (s, ...a) => (await pool.query(s, a))[0];
const api = require('../../services/RoomService');
const run = (u, action, a, online = () => true) => api.run(u.id_usuario, action, a, online);
async function create() {
  const name = 'QA' + require('crypto').randomBytes(6).toString('hex');
  const auth = require('../../services/AuthService');
  const u = await auth.registrarUsuario({
    nombre_usuario: name,
    correo: name + '@example.invalid',
    password: require('crypto').randomUUID(),
  });
  const [profile] = await auth.obtenerPersonajesUsuario(u.id_usuario);
  const { ataques } = await require('../../services/AttackService').obtenerAtaquesPersonaje(
    profile.id_pj,
  );
  const ids = ataques.slice(0, 4).map((a) => a.id_ataque);
  await require('../../services/AttackService').configurarAtaquesPerfil(
    u.id_usuario,
    profile.id_perfil,
    ids,
  );
  return { ...u, ...profile, ids };
}
async function ready(u, sala) {
  await run(u, 'perfil', { sala, perfil: u.id_perfil });
  await run(u, 'preparar', { sala, listo: true });
}
async function pair(h, g) {
  h ??= await create();
  g ??= await create();
  const { id_sala: sala } = await run(h, 'crear');
  const codigo = (await run(h, 'actual')).codigo_invitacion;
  await run(g, 'ingresar', { codigo });
  await ready(h, sala);
  await ready(g, sala);
  return { h, g, sala, codigo };
}
function report(e) {
  console.error(
    e.code,
    e.errno,
    e.publicCode,
    e.cause?.cause?.code ?? e.cause?.code,
    e.stack
      .split('\n')
      .filter((l) => l.startsWith('    at '))
      .slice(0, 9),
  );
  process.exitCode = 1;
}
module.exports = { pool, sql, run, create, ready, pair, report };
if (require.main === module)
  (async () => {
    const { h, g, sala } = await pair();
    const { id_partida: partida } = await run(h, 'iniciar', { sala, numero: 1 });
    assert.equal((await run(g, 'actual')).partida.jugadores.length, 2);
    await run(g, 'rendirse', { sala, partida });
    await run(h, 'cerrar', { sala, numero: 1 });
    console.log('OK');
  })()
    .catch(report)
    .finally(() => pool.end());
