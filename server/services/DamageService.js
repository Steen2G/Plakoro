'use strict';
function damage(ps, amount) {
  if (![ps, amount].every((n) => Number.isSafeInteger(n) && n >= 0))
    throw new RangeError('PS_INVALIDOS');
  return Math.max(0, ps - amount);
}
function winner(players) {
  if (
    players.length !== 2 ||
    players.some(
      (j) => !Number.isSafeInteger(j.ps_actual) || j.ps_actual < 0 || j.ps_actual > j.ps_maximos,
    )
  )
    throw new Error('PS_INVALIDOS');
  const alive = players.filter((j) => j.ps_actual > 0);
  if (!alive.length) throw new Error('DERROTA_SIMULTANEA_PENDIENTE');
  return alive.length === 1 ? alive[0].id_usuario : null;
}
function baseDamage(attack, target) {
  if (
    attack.tipo !== 'DANIO' ||
    attack.efectos.length ||
    attack.condiciones.length ||
    attack.elemento === target.snapshot_json.debilidad
  )
    throw new Error('RESOLUCION_PENDIENTE');
  return damage(target.ps_actual, attack.dano_base);
}
module.exports = { damage, winner, baseDamage };
