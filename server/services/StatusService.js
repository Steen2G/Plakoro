'use strict';
const { coin } = require('./Energy');
// D20-11. Solo PRINCIPAL impone exclusividad entre tipos diferentes.
const categories = Object.freeze({
  ENVENENADO: 'PRINCIPAL',
  QUEMADO: 'PRINCIPAL',
  PARALISIS: 'PRINCIPAL',
  DORMIDO: 'PRINCIPAL',
  CONFUNDIDO: 'ESPECIAL',
  DRENADORAS: 'APLICADO',
  ACUAARO: 'APLICADO',
});
function category(type) {
  if (typeof type !== 'string' || !Object.hasOwn(categories, type)) throw Error('ESTADO_DESCONOCIDO');
  return categories[type];
}
function isPrincipal(type) {
  return category(type) === 'PRINCIPAL';
}
function conflict(states, type) {
  const exclusive = isPrincipal(type);
  return states.find((e) => e.tipo === type || (exclusive && isPrincipal(e.tipo)));
}
function canAttack(status) {
  if (status !== null) category(status);
  return status !== 'PARALISIS' && status !== 'DORMIDO';
}
// Cada función representa una ventana individual. AttackRules coordina el cierre.
function afterDice(status) {
  if (status !== 'CONFUNDIDO') throw new Error('ESTADO_INVALIDO');
  const cara = coin();
  return {
    cara,
    cancelarAtaque: !cara,
    cancelarPokedado: !cara,
    danoPropio: cara ? 0 : 20,
    eliminar: cara,
  };
}
function endCoin(status) {
  if (!['ENVENENADO', 'DORMIDO'].includes(status)) throw new Error('ESTADO_INVALIDO');
  return coin();
}
function statusDamage(status) {
  if (status === 'QUEMADO') return 20;
  if (status === 'ENVENENADO') return 10;
  throw new Error('ESTADO_INVALIDO');
}
module.exports = { category, isPrincipal, conflict, canAttack, afterDice, endCoin, statusDamage };
