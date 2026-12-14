const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { roll, covers } = require('../services/Energy');
const { damage, winner } = require('../services/DamageService');
const { resolveEnergy } = require('../services/Resolution');
const status = require('../services/StatusService');
const { options, phase, remaining, resume } = require('../services/Turn');

test('Enekoro V1, selección inicial explícita, caras públicas sin configuración', (t) => {
  const s = {
    enekoro: [1, 2, 3].map((numero) => ({
      numero,
      caras: Array.from({ length: 6 }, (_, i) => ({
        id_chip: 91,
        energias: i < 4 ? ['AGUA'] : ['AGUA', 'FUEGO'],
      })),
    })),
  };
  const original = structuredClone(s);
  const rng = t.mock.method(crypto, 'randomInt', (n) => n - 1);
  for (const nums of [undefined, [1, 1], [1, 4], [1, 2, 3]]) assert.throws(() => roll(s, 1, nums));
  assert.deepEqual(
    roll(s, 1, [2, 3]),
    [2, 3].map((numero) => ({ numero, energias: ['AGUA', 'FUEGO'] })),
  );
  rng.mock.mockImplementation(() => 0);
  const normal = roll(s, 2);
  assert.equal(normal.length, 3);
  assert.equal(rng.mock.callCount(), 5);
  normal[0].energias.pop();
  assert.deepEqual(s, original);
});
test('Costes exactos antes del flexible y sin doble consumo', () => {
  const dice = [{ energias: ['AGUA', 'FUEGO'] }];
  assert(covers({ NORMAL: 1, AGUA: 1 }, dice));
  assert(!covers({ NORMAL: 2, AGUA: 1 }, dice));
  assert(!covers({ ELEMENTO_PROPIO: 1, AGUA: 1 }, dice, 'AGUA'));
  assert.throws(() => covers({}, [{ energias: ['NORMAL'] }]));
  const attack = {
    tipo: 'DANIO',
    condiciones: [],
    efectos: [],
    elemento: 'AGUA',
    costes: { AGUA: 1 },
    dano_base: 30,
  };
  const target = { ps_actual: 20, snapshot_json: { debilidad: 'PLANTA' } };
  assert.equal(resolveEnergy({}, attack, [], target).estado, 'FALLIDO_ENERGIA');
  assert.equal(resolveEnergy({}, attack, dice, target).ps, 0);
  assert.equal(target.ps_actual, 20);
  for (const change of [{ elemento: 'PLANTA' }, { efectos: [{}] }, { condiciones: [{}] }])
    assert.throws(() => resolveEnergy({}, { ...attack, ...change }, dice, target));
});
test('PS y derrota única', () => {
  assert.equal(damage(120, 20), 100);
  assert.throws(() => damage(10, -5));
  const a = { id_usuario: 1, ps_actual: 0, ps_maximos: 120 };
  assert.equal(winner([a, { ...a, id_usuario: 2, ps_actual: 1 }]), 2);
  assert.throws(() => winner([a, a]));
});
test('Estados individuales y límites de efectos', (t) => {
  const p = {
    ataques: [
      { posicion: 1, condiciones: [] },
      { posicion: 2, condiciones: [{}] },
    ],
  };
  for (const s of ['PARALISIS', 'DORMIDO']) assert.deepEqual(options(p, s, []), []);
  assert.deepEqual(options(p, 'CONFUNDIDO', []), [1]);
  assert.deepEqual(options(p, null, [{}]), []);
  assert.equal(status.statusDamage('QUEMADO'), 20);
  assert.equal(status.statusDamage('ENVENENADO'), 10);
  const rng = t.mock.method(crypto, 'randomInt', () => 0);
  assert(status.endCoin('DORMIDO'));
  assert(status.afterDice('CONFUNDIDO').eliminar);
  rng.mock.mockImplementation(() => 1);
  assert(!status.endCoin('ENVENENADO'));
  assert.deepEqual(status.afterDice('CONFUNDIDO'), {
    cara: false,
    cancelarAtaque: true,
    cancelarPokedado: true,
    danoPropio: 20,
    eliminar: false,
  });
});

test('Fases, repetici?n y pausa sin consumo', () => {
  const event = (tipo_evento) => ({ tipo_evento, id_usuario: 1, datos: { numero: 1, posicion: 1 } });
  const start = event('TURNO_INICIADO'),
    attack = event('ATAQUE_DECLARADO'),
    end = event('TURNO_FINALIZADO');
  const player = { ataques: [{ posicion: 1, condiciones: [] }] };
  assert.equal(phase([start, attack, end], 1, player).fase, 'FINALIZADO');
  for (const events of [
    [start, end, attack],
    [start, attack, attack],
    [start, start],
    [start, end, end],
  ])
    assert.throws(() => phase(events, 1, player));
  assert.equal(resume(remaining(900, 700), 1500), 1700);
  assert.equal(remaining(900, 901), 0);
  assert.throws(() => resume(-1, 0));
});
