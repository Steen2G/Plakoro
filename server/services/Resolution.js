'use strict';
// Núcleo interno sin ruta HTTP. El llamador debe mantener la transacción de sala.
const { check } = require('../utils/Coordinar');
const { winner, damage, baseDamage } = require('./DamageService');
const { covers } = require('./Energy');
const { finish } = require('./BattleService');

function resolveEnergy(player, attack, rolls, target) {
  if (attack.condiciones.length) throw new Error('CONDICIONES_PENDIENTES');
  if (!covers(attack.costes, rolls, player.elemento)) return { estado: 'FALLIDO_ENERGIA' };
  return { estado: 'EJECUTADO', ps: baseDamage(attack, target) };
}

// Sólo para daño ya determinado por el dominio. Una versión consume una resolución.
async function applyDamage(x, version, targetId, amount) {
  const { p, js, q } = x;
  check(
    p.estado === 'EN_CURSO' &&
      p.estado_operativo === 'OPERATIVA' &&
      Number(p.version_temporal) === version &&
      js.every((j) => j.conectado && j.ps_actual > 0),
  );
  const target = js.find((j) => j.id_usuario === targetId);
  check(target && target.id_partida === p.id_partida);
  const ps = damage(target.ps_actual, amount);
  const result = winner(js.map((j) => (j === target ? { ...j, ps_actual: ps } : j)));
  const update = await q(
    "UPDATE partidas SET version_temporal=version_temporal+1 WHERE id_partida=? AND version_temporal=? AND estado='EN_CURSO' AND estado_operativo='OPERATIVA'",
    p.id_partida,
    version,
  );
  check(update.affectedRows === 1);
  check(
    (
      await q(
        'UPDATE partida_jugador SET ps_actual=? WHERE id_partida=? AND id_usuario=? AND ps_actual=?',
        ps,
        p.id_partida,
        targetId,
        target.ps_actual,
      )
    ).affectedRows === 1,
  );
  await q(
    "INSERT INTO partida_evento(id_partida,id_usuario,tipo_evento,descripcion,datos) VALUES(?,?,'DANIO_APLICADO','DANIO_APLICADO',?)",
    p.id_partida,
    targetId,
    JSON.stringify({ antes: target.ps_actual, ps }),
  );
  return result === null ? { ps } : finish(x, 'VICTORIA', result);
}
module.exports = { resolveEnergy, applyDamage };
