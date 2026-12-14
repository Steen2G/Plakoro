'use strict';
const { isDeepStrictEqual: equal } = require('node:util');
const { roll, assign, poke } = require('./Energy');
const status = require('./StatusService');
const { damage } = require('./DamageService');
const catalog = ['agua', 'fuego', 'normal', 'planta'].flatMap((name) =>
  require('../../database/ataques/ataques_' + name + '.json'),
);
function supported(a) {
  const ref = catalog.find((v) => v.nombre === a.nombre);
  const e = a.efectos[0];
  if (
    !ref ||
    a.efectos.length !== 1 ||
    !equal(e.configuracion, ref.configuracion_efecto) ||
    e.tipo !== e.configuracion.tipo ||
    !equal(e.orientaciones, ref.orientaciones_efecto) ||
    !equal(a.condiciones, ref.restricciones ?? []) ||
    !equal(a.costes, ref.costo_energetico) ||
    ref.codigo_elemento !== a.elemento ||
    ref.tipo !== a.tipo ||
    ref.dano_base !== a.dano_base
  )
    return false;
  return (
    [
      'DANIO_ADICIONAL',
      'DANIO_POR_ENERGIA',
      'CURACION',
      'COMPUESTO',
      'QUEMADO',
      'ACUAARO',
      'DRENADORAS',
    ].includes(e.tipo) &&
    a.condiciones.every((c) => ['QUEMADO', 'RETROCESO', 'LIMITE_USOS'].includes(c.tipo))
  );
}
function allowed(player, used) {
  if (player.estados.some((e) => !status.canAttack(e.tipo))) return [];
  return player.ataques
    .filter(
      (a) =>
        supported(a) && !a.condiciones.some((c) => c.tipo === 'LIMITE_USOS' && used.has(a.id_ataque)),
    )
    .map((a) => a.posicion);
}
function hit(player, n, fuente, log) {
  const antes = player.ps_actual;
  player.ps_actual = damage(antes, n);
  log.push({
    tipo: 'DANIO_APLICADO',
    usuario: player.id_usuario,
    fuente,
    cantidad: antes - player.ps_actual,
    ps: player.ps_actual,
  });
  return player.ps_actual === 0;
}
function heal(player, n, log) {
  const antes = player.ps_actual;
  if (!antes) return;
  player.ps_actual = Math.min(player.ps_maximos, antes + n);
  log.push({
    tipo: 'CAMBIO_PS',
    usuario: player.id_usuario,
    cantidad: player.ps_actual - antes,
    ps: player.ps_actual,
  });
}
function remove(player, e, log) {
  player.estados.splice(player.estados.indexOf(e), 1);
  log.push({ tipo: 'ESTADO_ELIMINADO', usuario: player.id_usuario, estado: e.tipo });
}
function apply(player, tipo, turn, from, log) {
  return applyEffect(player, tipo, turn, from, log, false);
}
// Las excepciones solo proceden de los manejadores de catálogo validados.
function applyEffect(player, tipo, turn, from, log, replace) {
  const categoria = status.category(tipo);
  const existing = status.conflict(player.estados, tipo);
  if (existing && !replace) return false;
  if (existing) remove(player, existing, log);
  const entry = { tipo, categoria, turno: turn, origen: from };
  player.estados.push(entry);
  log.push({ tipo: 'ESTADO_APLICADO', usuario: player.id_usuario, estado: tipo });
  return true;
}
// Mutar únicamente las proyecciones de esta transacción, nunca la captura.
function attempt(actor, target, attack, turn) {
  if (actor.estados.some((e) => !status.canAttack(e.tipo))) throw Error('ATAQUE_IMPEDIDO');
  if (!supported(attack)) throw Error('ATAQUE_NO_IMPLEMENTADO');
  const dados = roll(actor, turn),
    pokedado = poke(),
    energia = assign(attack.costes, dados, actor.elemento);
  const log = [];
  const out = {
    dados,
    pokedado,
    energia,
    log,
    estado: 'FALLIDO_ENERGIA',
    base: 0,
    debilidad: 0,
    total: 0,
    efecto: false,
  };
  if (!energia.suficiente) return out;
  const confused = actor.estados.find((e) => e.tipo === 'CONFUNDIDO');
  if (confused) {
    const result = status.afterDice(confused.tipo);
    out.moneda = result.cara ? 'CARA' : 'CRUZ';
    if (!result.cara) {
      out.estado = 'CANCELADO_CONFUSION';
      hit(actor, 20, 'CONFUNDIDO', log);
      return out;
    }
    remove(actor, confused, log);
  }
  out.estado = 'EJECUTADO';
  const e = attack.efectos[0],
    f = e.configuracion;
  const matches = e.orientaciones.includes(pokedado.orientacion);
  out.base = attack.dano_base;
  out.debilidad = out.base > 0 && target.debilidad === attack.elemento ? 20 : 0;
  out.total = out.base + out.debilidad;
  if (matches && f.tipo === 'DANIO_ADICIONAL') {
    out.total += f.cantidad;
    out.efecto = true;
  }
  if (matches && f.tipo === 'DANIO_POR_ENERGIA') {
    out.total += energia.obtenida.filter((x) => x === f.elemento).length * f.cantidad_por_energia;
    out.efecto = true;
  }
  if (out.total && hit(target, out.total, attack.nombre, log)) return out;
  if (matches) {
    if (['ACUAARO', 'DRENADORAS'].includes(f.tipo)) {
      const recipient = f.tipo === 'ACUAARO' ? actor : target;
      out.efecto = applyEffect(recipient, f.tipo, turn, actor.id_usuario, log, f.tipo === 'ACUAARO');
      if (out.efecto) recipient.estados.at(-1).restantes = f.turnos_restantes ?? 3;
    }
    if (f.tipo === 'QUEMADO') out.efecto = apply(target, f.tipo, turn, actor.id_usuario, log);
    if (f.tipo === 'CURACION') {
      heal(actor, f.cantidad, log);
      out.efecto = true;
    }
    if (f.tipo === 'COMPUESTO') {
      for (const action of f.acciones) {
        if (action.tipo === 'CURACION_TOTAL') heal(actor, actor.ps_maximos, log);
        else if (action.tipo === 'ELIMINAR_ESTADO') {
          const old = actor.estados.find((v) => v.tipo === action.estado);
          if (old) remove(actor, old, log);
        } else if (action.tipo === 'DORMIDO')
          applyEffect(
            actor,
            action.tipo,
            turn,
            actor.id_usuario,
            log,
            action.sustituir_estado_principal,
          );
        else throw Error('EFECTO_INVALIDO');
      }
      out.efecto = true;
    }
  }
  for (const c of attack.condiciones) {
    if (c.tipo === 'QUEMADO') apply(target, c.tipo, turn, actor.id_usuario, log);
    if (c.tipo === 'RETROCESO') hit(actor, c.cantidad, c.tipo, log);
  }
  return out;
}
function mainEnd(actor, turn, log) {
  const e = actor.estados.find((v) => status.isPrincipal(v.tipo));
  if (!e || e.expira != null) return;
  if (['QUEMADO', 'ENVENENADO'].includes(e.tipo) && hit(actor, status.statusDamage(e.tipo), e.tipo, log))
    return;
  if (['DORMIDO', 'ENVENENADO'].includes(e.tipo)) {
    const cara = status.endCoin(e.tipo);
    log.push({
      tipo: 'OTRO',
      usuario: actor.id_usuario,
      estado: e.tipo,
      moneda: cara ? 'CARA' : 'CRUZ',
    });
    if (cara) remove(actor, e, log);
  } else e.expira = turn + 2;
}
function end(actor, turn, log, other) {
  mainEnd(actor, turn, log);
  if (!actor.ps_actual) return;
  for (const tipo of ['DRENADORAS', 'ACUAARO']) {
    const e = actor.estados.find((v) => v.tipo === tipo);
    if (!e) continue;
    if (tipo === 'DRENADORAS') {
      if (hit(actor, 10, tipo, log)) return;
      heal(other, 10, log);
    } else heal(actor, 20, log);
    if (--e.restantes === 0) remove(actor, e, log);
  }
}
function enter(actor, turn, log) {
  for (const e of [...actor.estados])
    if (status.isPrincipal(e.tipo) && e.expira === turn) remove(actor, e, log);
  return actor.estados.find((e) => !status.canAttack(e.tipo))?.tipo;
}
module.exports = { supported, allowed, attempt, apply, end, enter };
