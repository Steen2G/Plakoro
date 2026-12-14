'use strict';
const crypto = require('node:crypto');
const coin = () => crypto.randomInt(2) === 0;
function count(turn) {
  if (!Number.isSafeInteger(turn) || turn < 1) throw new Error('TURNO_INVALIDO');
  return turn === 1 ? 2 : 3;
}
function roll(snapshot, turn, numbers = turn === 1 ? [1, 2] : [1, 2, 3]) {
  if (
    numbers.length !== count(turn) ||
    new Set(numbers).size !== numbers.length ||
    !numbers.every((n, i) => n === i + 1)
  )
    throw new Error('SELECCION_INVALIDA');
  return numbers.map((numero) => {
    const die = snapshot.enekoro[numero - 1];
    const face = die.caras[crypto.randomInt(6)];
    if (die.numero !== numero || face.energias.includes('NORMAL')) throw new Error('DADO_INVALIDO');
    return { numero, energias: [...face.energias] };
  });
}
function assign(costs, rolls, own) {
  const bag = rolls.flatMap((d) => d.energias);
  const asignada = [],
    obtenida = [...bag];
  let suficiente = true;
  if (bag.includes('NORMAL')) throw new Error('ENERGIA_INVALIDA');
  for (const [key, n] of Object.entries(costs)) {
    if (!Number.isSafeInteger(n) || n <= 0) throw new Error('COSTE_INVALIDO');
    if (key === 'NORMAL') continue;
    for (let i = 0; i < n; i++) {
      const index = bag.indexOf(key === 'ELEMENTO_PROPIO' ? own : key);
      if (index < 0) {
        suficiente = false;
        break;
      }
      asignada.push(...bag.splice(index, 1));
    }
  }
  const flexible = costs.NORMAL ?? 0;
  suficiente = suficiente && bag.length >= flexible;
  asignada.push(...bag.splice(0, flexible));
  return { obtenida, requerida: costs, asignada, sobrante: bag, suficiente, modificadores: [] };
}
const covers = (...args) => assign(...args).suficiente;
// Orden estable de ORIENTACIONES_VALIDAS en seedAtaques.
const faces = ['DE_PIE', 'DE_CABEZA', 'LADO_IZQUIERDO', 'LADO_DERECHO', 'BOCA_ARRIBA', 'BOCA_ABAJO'];
function poke() {
  const i = crypto.randomInt(6);
  return { cara: i + 1, orientacion: faces[i] };
}
module.exports = { assign, poke, roll, covers, coin, count };
