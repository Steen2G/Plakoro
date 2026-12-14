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

const status = require('../services/StatusService');
const mainTypes = ['ENVENENADO', 'QUEMADO', 'PARALISIS', 'DORMIDO'];
const independent = ['CONFUNDIDO', 'DRENADORAS', 'ACUAARO'];
const types = (p) => p.estados.map((e) => e.tipo);
function combination(...names) {
  const p = player(1);
  for (const name of names) {
    assert(rules.apply(p, name, 1, name === 'ACUAARO' ? 1 : 2, []));
    if (['ACUAARO', 'DRENADORAS'].includes(name)) p.estados.at(-1).restantes = 3;
  }
  return p;
}
test('D20-11 · categoría derivada y códigos desconocidos sin mutación', () => {
  const p = combination('QUEMADO'),
    before = structuredClone(p);
  assert.deepEqual([...mainTypes, ...independent].map(status.category), [
    'PRINCIPAL',
    'PRINCIPAL',
    'PRINCIPAL',
    'PRINCIPAL',
    'ESPECIAL',
    'APLICADO',
    'APLICADO',
  ]);
  for (const code of ['OTRO', 'constructor', '__proto__', 'CONFUNDIDO ', null, ['DORMIDO'], 42]) {
    assert.throws(() => rules.apply(p, code, 2, 1, []), /ESTADO_DESCONOCIDO/);
    assert.deepEqual(p, before);
  }
});
for (const main of mainTypes)
  test('D20-11 · exclusividad, coexistencia y orden de alta con ' + main, () => {
    for (const names of [[main, ...independent], [...independent].reverse().concat(main)]) {
      const p = combination(...names);
      assert.deepEqual(types(p), names);
      const before = structuredClone(p),
        events = [];
      for (const name of [...mainTypes, 'CONFUNDIDO', 'DRENADORAS']) {
        assert.equal(rules.apply(p, name, 5, 1, events), false);
        assert.deepEqual(p, before);
      }
      assert.deepEqual(events, []);
    }
  });
test('Parálisis impide tirar y conserva confusión. Los aplicados cuentan el cierre omitido', (t) => {
  const random = t.mock.method(crypto, 'randomInt', () => 0);
  const p = combination('PARALISIS', ...independent),
    r = player(2);
  p.ataques = [attack('Pistola de agua')];
  assert.equal(rules.enter(p, 2, []), 'PARALISIS');
  assert.deepEqual(rules.allowed(p, new Set()), []);
  assert.throws(() => rules.attempt(p, r, p.ataques[0], 2), /ATAQUE_IMPEDIDO/);
  rules.end(p, 2, [], r);
  assert.equal(random.mock.callCount(), 0);
  assert.deepEqual(
    p.estados.slice(2).map((e) => e.restantes),
    [2, 2],
  );
  assert.equal(p.ps_actual, 110);
  rules.enter(r, 3, []);
  assert.deepEqual(types(p), ['PARALISIS', ...independent]);
  rules.enter(p, 4, []);
  assert.deepEqual(types(p), independent);
  assert.deepEqual(rules.allowed(p, new Set()), [1]);
});
for (const main of ['QUEMADO', 'ENVENENADO'])
  test('Confusión con ' + main + ' · falta de energía, cara y cierre independiente', (t) => {
    const p = combination(main, ...independent),
      r = player(2);
    const rng = t.mock.method(crypto, 'randomInt', () => 0);
    assert.equal(rules.attempt(p, r, attack('Ascuas'), 2).estado, 'FALLIDO_ENERGIA');
    assert.equal(rng.mock.callCount(), 4);
    assert.deepEqual(types(p), [main, ...independent]);
    assert.equal(rules.attempt(p, r, attack('Pistola de agua'), 2).moneda, 'CARA');
    assert.deepEqual(types(p), [main, 'DRENADORAS', 'ACUAARO']);
    rng.mock.mockImplementation(() => 1);
    const log = [];
    rules.end(p, 2, log, r);
    assert.equal(p.ps_actual, main === 'QUEMADO' ? 90 : 100);
    rules.enter(p, 4, []);
    rules.end(p, 4, log, r);
    assert.equal(log.filter((e) => e.fuente === main).length, main === 'QUEMADO' ? 1 : 2);
  });
test('Descanso sustituye solo el principal y resuelve confusión y sueño en sus ventanas', (t) => {
  const p = combination('ENVENENADO', ...independent),
    r = player(2);
  p.ps_actual = 40;
  const rng = t.mock.method(crypto, 'randomInt', () => 0);
  const out = rules.attempt(p, r, attack('Descanso'), 2);
  assert.equal(out.moneda, 'CARA');
  assert.equal(p.ps_actual, 120);
  assert.deepEqual(types(p), ['DRENADORAS', 'ACUAARO', 'DORMIDO']);
  rng.mock.mockImplementation(() => 1);
  rules.end(p, 2, out.log, r);
  assert.equal(out.log.find((e) => e.moneda).moneda, 'CRUZ');
  assert.deepEqual(
    p.estados.slice(0, 2).map((e) => e.restantes),
    [2, 2],
  );
  assert.equal(rules.enter(p, 4, []), 'DORMIDO');
});
test('Expirar aplicados no elimina veneno ni confusión', (t) => {
  t.mock.method(crypto, 'randomInt', () => 1);
  const p = combination('ENVENENADO', ...independent);
  for (const turn of [2, 4, 6]) rules.end(p, turn, [], player(2));
  assert.deepEqual(types(p), ['ENVENENADO', 'CONFUNDIDO']);
});
test('Daño letal detiene el cierre antes de robar, curar o tirar otra moneda', (t) => {
  const rng = t.mock.method(crypto, 'randomInt', () => 1);
  for (const [main, hp] of [
    ['QUEMADO', 20],
    ['ENVENENADO', 10],
    ['QUEMADO', 30],
  ]) {
    const p = combination(main, ...independent),
      r = player(2),
      log = [];
    p.ps_actual = hp;
    rules.end(p, 2, log, r);
    assert.equal(p.ps_actual, 0);
    assert.equal(r.ps_actual, 100);
    assert.deepEqual(
      log.map((e) => e.fuente),
      hp === 30 ? [main, 'DRENADORAS'] : [main],
    );
  }
  assert.equal(rng.mock.callCount(), 0);
  const p = combination('QUEMADO', ...independent),
    r = player(2);
  p.ps_actual = 20;
  const out = rules.attempt(p, r, attack('Pistola de agua'), 2);
  assert.equal(out.estado, 'CANCELADO_CONFUSION');
  assert.equal(p.ps_actual, 0);
  assert.equal(r.ps_actual, 100);
  assert.deepEqual(
    out.log.map((e) => e.fuente),
    ['CONFUNDIDO'],
  );
});
