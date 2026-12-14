// Verificaciones de lectura con la identidad configurada para el servicio local.
require('dotenv').config({ quiet: true });
const assert = require('node:assert/strict');
const pool = require('../database/connection');
async function verify() {
  const query = async (sql) => (await pool.query(sql))[0];
  const [env] = await query(
    'SELECT DATABASE() db, CURRENT_ROLE() roles, CURRENT_USER() account, SHA2(@@server_uuid,256) instance',
  );
  assert(
    env.db === 'plakoro' && env.roles === 'NONE' && /^pk_app_[0-9a-f]{12}@localhost$/.test(env.account),
  );
  assert(env.instance === 'ca0396ffea7b0ae63ffc40fd2d650af8d37199ab511550708e3c4724198e69fb');
  const grants = (await query('SHOW GRANTS')).map((g) => Object.values(g)[0]);
  assert(
    grants.length === 29 &&
      grants.every(
        (g) =>
          /^GRANT USAGE ON \*\.\*/.test(g) ||
          (g.includes(' ON `plakoro`.') && !/GRANT OPTION|DROP|ALTER|CREATE|TRIGGER|EXECUTE/.test(g)),
      ),
  );
  for (const table of [
    'partida_turno',
    'partida_ataque',
    'partida_estado',
    'partida_efecto_temporal',
    'partida_tirada_dado',
  ]) {
    const g = grants.find((row) =>
      row.includes('.' + String.fromCharCode(96) + table + String.fromCharCode(96) + ' '),
    );
    const write = ['partida_ataque', 'partida_turno', 'partida_estado'].includes(table);
    assert(
      g.includes('SELECT') &&
        g.includes('UPDATE (') === write &&
        g.includes('INSERT') === (table !== 'partida_efecto_temporal') &&
        g.includes('DELETE') === ['partida_ataque', 'partida_turno'].includes(table),
    );
    if (!write) assert(g.includes('SELECT (') && !g.includes('UPDATE'));
  }
  const snapshots = grants.find((g) => g.includes('.`partida_jugador` '));
  assert(
    snapshots.includes('UPDATE (') &&
      snapshots.includes('ps_actual') &&
      !snapshots.includes('snapshot') &&
      !snapshots.includes('DELETE'),
  );
  assert.equal((await query('SELECT COUNT(*) n FROM perfil_chip'))[0].n, 108);
  console.log('Instancia, servicio local, roles, 29 concesiones y 108 asociaciones verificados');
}
verify()
  .catch((e) => {
    console.error(e.code || 'VERIFICACION');
    process.exitCode = 1;
  })
  .finally(() => pool.end());
