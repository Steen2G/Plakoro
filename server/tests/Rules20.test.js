'use strict';
const test = require('node:test'),
  assert = require('node:assert/strict'),
  crypto = require('node:crypto');
const rules = require('../services/AttackRules');
const { assign, poke } = require('../services/Energy');
const catalog = ['agua', 'fuego', 'normal', 'planta'].flatMap((name) =>
  require('../../database/ataques/ataques_' + name + '.json'),
);
const attack = (name) => {
  const a = catalog.find((a) => a.nombre === name);
  return {
    ...a,
    id_ataque: catalog.indexOf(a) + 1,
    posicion: 1,
    condiciones: a.restricciones ?? [],
    costes: a.costo_energetico,
    elemento: a.codigo_elemento,
    efectos: [
      {
        tipo: a.configuracion_efecto.tipo,
        configuracion: a.configuracion_efecto,
        orientaciones: a.orientaciones_efecto,
      },
    ],
  };
};
const player = (id, elemento = 'AGUA') => ({
  id_usuario: id,
  elemento,
  ps_actual: 100,
  ps_maximos: 120,
  estados: [],
  enekoro: [1, 2, 3].map((numero) => ({
    numero,
    caras: Array.from({ length: 6 }, () => ({ energias: [elemento, elemento] })),
  })),
});
for (const ref of catalog)
  test('Catálogo · ' + ref.nombre, (t) => {
    const a = attack(ref.nombre),
      p = player(1, a.elemento === 'NORMAL' ? 'AGUA' : a.elemento),
      r = player(2);
    t.mock.method(crypto, 'randomInt', () => 0);
    r.debilidad = a.elemento;
    const out = rules.attempt(p, r, a, 2);
    assert.equal(out.estado, 'EJECUTADO');
    assert.equal(out.debilidad, a.dano_base ? 20 : 0);
    const extra =
      ref.configuracion_efecto.tipo === 'DANIO_ADICIONAL' && ref.orientaciones_efecto.includes('DE_PIE')
        ? ref.configuracion_efecto.cantidad
        : a.nombre === 'Hierba Lazo'
          ? 60
          : 0;
    assert.equal(r.ps_actual, 100 - out.debilidad - a.dano_base - extra);
    if (['Giro Fuego', 'Ascuas'].includes(a.nombre)) assert.equal(r.estados[0].tipo, 'QUEMADO');
    if (a.nombre === 'Doble filo') assert.equal(p.ps_actual, 90);
    if (a.nombre === 'Envite Ígneo') assert.equal(p.ps_actual, 80);
    if (a.nombre === 'Giga Drenado') assert.equal(p.ps_actual, 120);
    if (a.nombre === 'Descanso') {
      assert.equal(p.ps_actual, 120);
      assert.equal(p.estados[0].tipo, 'DORMIDO');
      rules.end(p, 2, [], r);
      assert.equal(p.estados.length, 0);
      assert.deepEqual(rules.allowed({ ...p, ataques: [a] }, new Set([a.id_ataque])), []);
    }
    if (a.nombre === 'Aqua Aro' || a.nombre === 'Drenadoras')
      assert.equal((a.nombre === 'Aqua Aro' ? p : r).estados[0].restantes, 3);
    assert(!rules.supported({ ...a, condiciones: [{ tipo: 'DESCONOCIDA' }] }));
  });
test('Seis posiciones y unidades no reutilizables', (t) => {
  let i = 0;
  t.mock.method(crypto, 'randomInt', (n) => {
    assert.equal(n, 6);
    return i++;
  });
  const faces = Array.from({ length: 6 }, poke);
  assert.deepEqual(
    faces.map((x) => x.cara),
    [1, 2, 3, 4, 5, 6],
  );
  assert.equal(new Set(faces.map((x) => x.orientacion)).size, 6);
  const e = assign(
    { NORMAL: 1, ELEMENTO_PROPIO: 1 },
    [{ energias: ['AGUA', 'FUEGO', 'AGUA'] }],
    'FUEGO',
  );
  assert.deepEqual(e.asignada, ['FUEGO', 'AGUA']);
  assert.deepEqual(e.sobrante, ['AGUA']);
});
test('Confusión posterior al coste, cara, cruz y cancelación', (t) => {
  const actor = player(1),
    target = player(2);
  const rng = t.mock.method(crypto, 'randomInt', (n) => (n === 2 ? 1 : 0));
  rules.apply(actor, 'CONFUNDIDO', 1, 2, []);
  assert.equal(rules.attempt(actor, target, attack('Ascuas'), 2).estado, 'FALLIDO_ENERGIA');
  assert.equal(rng.mock.callCount(), 4);
  const a = attack('Pistola de agua');
  assert.equal(rules.attempt(actor, target, a, 2).estado, 'CANCELADO_CONFUSION');
  assert.equal(actor.ps_actual, 80);
  assert.equal(target.ps_actual, 100);
  rng.mock.mockImplementation(() => 0);
  assert.equal(rules.attempt(actor, target, a, 2).estado, 'EJECUTADO');
  assert.equal(actor.estados.length, 0);
});
test('Quemado y parálisis afectan una vez y no se sustituyen', () => {
  for (const tipo of ['QUEMADO', 'PARALISIS']) {
    const p = player(1);
    rules.apply(p, tipo, 1, 2, []);
    assert(!rules.apply(p, 'DORMIDO', 1, 2, []));
    assert.equal(rules.enter(p, 2, []), tipo === 'PARALISIS' ? tipo : undefined);
    rules.end(p, 2, []);
    assert.equal(p.ps_actual, tipo === 'QUEMADO' ? 80 : 100);
    rules.enter(p, 4, []);
    assert.equal(p.estados.length, 0);
  }
});
test('Daño letal cancela retroceso, curación y monedas', (t) => {
  const rng = t.mock.method(crypto, 'randomInt', () => 0);
  for (const name of ['Envite Ígneo', 'Giga Drenado']) {
    const a = attack(name),
      p = player(1, a.elemento),
      r = player(2);
    r.ps_actual = 1;
    rules.attempt(p, r, a, 2);
    assert.equal(p.ps_actual, 100);
    assert.equal(r.ps_actual, 0);
  }
  const p = player(1);
  p.ps_actual = 10;
  rules.apply(p, 'ENVENENADO', 1, 2, []);
  rules.end(p, 2, []);
  assert.equal(rng.mock.callCount(), 8);
});
test('Orden de cierre, renovación solo de Aqua Aro y tres activaciones', (t) => {
  t.mock.method(crypto, 'randomInt', () => 0);
  const p = player(1),
    r = player(2, 'PLANTA');
  const seed = attack('Drenadoras'),
    ring = attack('Aqua Aro');
  rules.attempt(r, p, seed, 1);
  rules.attempt(p, r, ring, 2);
  rules.apply(p, 'ENVENENADO', 1, 2, []);
  const log = [];
  rules.end(p, 2, log, r);
  assert.deepEqual(
    log.map((e) => e.tipo),
    ['DANIO_APLICADO', 'OTRO', 'ESTADO_ELIMINADO', 'DANIO_APLICADO', 'CAMBIO_PS', 'CAMBIO_PS'],
  );
  assert.equal(p.ps_actual, 100);
  assert.equal(r.ps_actual, 110);
  rules.attempt(r, p, seed, 3);
  rules.attempt(p, r, ring, 4);
  assert.deepEqual(
    p.estados.map((e) => e.restantes),
    [2, 3],
  );
  for (const n of [4, 6]) rules.end(p, n, [], r);
  assert.deepEqual(
    p.estados.map((e) => e.tipo),
    ['ACUAARO'],
  );
  rules.end(p, 8, [], r);
  assert.equal(p.estados.length, 0);
});
