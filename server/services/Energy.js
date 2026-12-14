'use strict';
const crypto = require('node:crypto');
const coin = () => crypto.randomInt(2) === 0;
function count(turn) {
  if (!Number.isSafeInteger(turn) || turn < 1) throw new Error('TURNO_INVALIDO');
  return turn === 1 ? 2 : 3;
}
// La selección inicial debe venir de una política del servidor todavía por definir.
function roll(snapshot, turn, numbers = turn === 1 ? [] : [1, 2, 3]) {
  if (
    numbers.length !== count(turn) ||
    new Set(numbers).size !== numbers.length ||
    !numbers.every((n) => [1, 2, 3].includes(n))
  )
    throw new Error('SELECCION_INVALIDA');
  return numbers.map((numero) => {
    const die = snapshot.enekoro[numero - 1];
    const face = die.caras[crypto.randomInt(6)];
    if (die.numero !== numero || face.energias.includes('NORMAL')) throw new Error('DADO_INVALIDO');
    return { numero, energias: [...face.energias] };
  });
}
function covers(costs, rolls, own) {
  const bag = rolls.flatMap((d) => d.energias);
  if (bag.includes('NORMAL')) throw new Error('ENERGIA_INVALIDA');
  for (const [key, n] of Object.entries(costs)) {
    if (!Number.isSafeInteger(n) || n <= 0) throw new Error('COSTE_INVALIDO');
    if (key === 'NORMAL') continue;
    for (let i = 0; i < n; i++) {
      const index = bag.indexOf(key === 'ELEMENTO_PROPIO' ? own : key);
      if (index < 0) return false;
      bag.splice(index, 1);
    }
  }
  return bag.length >= (costs.NORMAL ?? 0);
}
module.exports = { roll, covers, coin, count };
