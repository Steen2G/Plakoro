'use strict';
const { canAttack } = require('./StatusService');

const duration = 45000;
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
function phase(events, actor, player, numero = 1) {
  let current = null,
    posicion = null;
  for (const { tipo_evento, id_usuario, datos } of events) {
    if (datos?.numero !== numero || id_usuario !== actor) throw new Error('TURNO_INVALIDO');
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
function canonical(t, declared, active) {
  if (!active || t.estado !== 'EN_CURSO') return 'FINALIZADO';
  if (declared && declared.estado !== 'DECLARADO') throw Error('TRANSICION_INVALIDA');
  return declared ? 'DECLARADO' : 'DECLARACION';
}
module.exports = { canonical, duration, options, phase, remaining, resume };
