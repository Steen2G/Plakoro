'use strict';
const { coin } = require('./Energy');
function canAttack(status) {
  if (![null, 'PARALISIS', 'QUEMADO', 'ENVENENADO', 'DORMIDO', 'CONFUNDIDO'].includes(status))
    throw new Error('ESTADO_DESCONOCIDO');
  return status !== 'PARALISIS' && status !== 'DORMIDO';
}
// Cada función representa una ventana individual. El orden entre ventanas sigue pendiente.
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
module.exports = { canAttack, afterDice, endCoin, statusDamage };
