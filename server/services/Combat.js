'use strict';
const { check } = require('../utils/Coordinar');
const { count } = require('./Energy');
const { options, phase } = require('./Turn');

async function record(x, type, user, data) {
  await x.q(
    'INSERT INTO partida_evento(id_partida,id_usuario,tipo_evento,descripcion,datos) VALUES(?,?,?,?,?)',
    x.p.id_partida,
    user,
    type,
    type,
    JSON.stringify(data),
  );
}
async function begin(x, first) {
  await record(x, 'TURNO_INICIADO', first, { motor: 1, numero: 1 });
}
// Proyección bajo el bloqueo de partida de Coordinar. Las partidas anteriores
// sin evento de apertura conservan su contrato de lectura y cierre.
async function project(q, p, view, uid) {
  const events = await q(
    "SELECT tipo_evento,id_usuario,datos FROM partida_evento WHERE id_partida=? AND tipo_evento IN ('TURNO_INICIADO','ATAQUE_DECLARADO','TURNO_FINALIZADO') ORDER BY id_evento",
    p.id_partida,
  );
  const [start] = events;
  if (start?.datos?.motor !== 1) return view;
  const actor = p.id_usuario_inicial;
  const player = view.jugadores.find((j) => j.id_usuario === actor);
  check(player, 409, 'TURNO_INVALIDO');
  const { fase, posicion } = phase(events, actor, player);
  const ready =
    fase === 'DECLARACION' &&
    uid === actor &&
    p.estado === 'EN_CURSO' &&
    p.estado_operativo === 'OPERATIVA' &&
    view.jugadores.every((j) => j.conectado && j.ps_actual > 0);
  view.turno = {
    numero: 1,
    activo: actor,
    dados: count(1),
    version: Number(p.version_temporal),
    fase,
    posicion,
    permitidas: ready ? options(player, null, []) : [],
  };
  return view;
}
async function declare(x, a, online, view) {
  const { p, uid, ms, q } = x;
  check(p?.id_partida === a.partida && p.estado === 'EN_CURSO' && p.estado_operativo === 'OPERATIVA');
  check(uid === p.id_usuario_inicial, 403, 'FUERA_DE_TURNO');
  const connected = () =>
    ms.length === 2 &&
    ms.every(
      (m) => m.conectado && online(m.id_usuario) && x.users.get(m.id_usuario).estado === 'ACTIVO',
    );
  check(connected());
  const { turno: t } = await project(q, p, view(p, x.js, uid), uid);
  check(t && t.numero === a.turno && t.version === a.version, 409, 'TURNO_OBSOLETO');
  check(t.permitidas.includes(a.posicion), 409, 'ATAQUE_NO_PERMITIDO');
  await record(x, 'ATAQUE_DECLARADO', uid, { numero: t.numero, posicion: a.posicion });
  const changed = await q(
    "UPDATE partidas SET version_temporal=version_temporal+1 WHERE id_partida=? AND version_temporal=? AND estado_operativo='OPERATIVA'",
    a.partida,
    a.version,
  );
  check(changed.affectedRows === 1 && connected());
  return { id_partida: a.partida, turno: t.numero, posicion: a.posicion, version: t.version + 1 };
}
async function close(x, result) {
  const [start] = await x.q(
    "SELECT datos FROM partida_evento WHERE id_partida=? AND tipo_evento='TURNO_INICIADO' ORDER BY id_evento DESC LIMIT 1",
    x.p.id_partida,
  );
  if (start?.datos?.motor === 1)
    await record(x, 'TURNO_FINALIZADO', x.p.id_usuario_inicial, {
      numero: start.datos.numero,
      motivo: result,
    });
}
module.exports = { begin, project, declare, close };
