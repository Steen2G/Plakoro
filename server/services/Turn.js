'use strict';
const { canAttack } = require('./StatusService');

// No calcular plazos sin duración aprobada. Preservar el saldo en las pausas.
function remaining(deadline, now) {
  if (![deadline, now].every((n) => Number.isSafeInteger(n) && n >= 0))
    throw new Error('PLAZO_INVALIDO');
  return Math.max(0, deadline - now);
}
function resume(balance, now) {
  if (![balance, now, now + balance].every((n) => Number.isSafeInteger(n) && n >= 0))
    throw new Error('PLAZO_INVALIDO');
  return now + balance;
}
function options(player, status, effects) {
  if (!canAttack(status) || effects.some((e) => e.activo !== false && e.activo !== 0)) return [];
  return player.ataques.filter((a) => !a.condiciones.length).map((a) => a.posicion);
}
function phase(events, actor, player) {
  let current = null,
    posicion = null;
  for (const { tipo_evento, id_usuario, datos } of events) {
    if (datos?.numero !== 1 || id_usuario !== actor) throw new Error('TURNO_INVALIDO');
    if (!current && tipo_evento === 'TURNO_INICIADO') current = 'DECLARACION';
    else if (
      current === 'DECLARACION' &&
      tipo_evento === 'ATAQUE_DECLARADO' &&
      options(player, null, []).includes(datos.posicion)
    ) {
      current = 'DECLARADO';
      posicion = datos.posicion;
    } else if (['DECLARACION', 'DECLARADO'].includes(current) && tipo_evento === 'TURNO_FINALIZADO')
      current = 'FINALIZADO';
    else throw new Error('TRANSICION_INVALIDA');
  }
  return { fase: current, posicion };
}
module.exports = { options, phase, remaining, resume };
