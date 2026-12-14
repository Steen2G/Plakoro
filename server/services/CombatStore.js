'use strict';
const { check } = require('../utils/Coordinar');
const { category } = require('./StatusService');
const { duration } = require('./Turn');
async function current(q, id) {
  const [t] = await q(
    'SELECT * FROM partida_turno WHERE id_partida=? ORDER BY numero_turno DESC LIMIT 1',
    id,
  );
  return t;
}
async function record(x, t, type, datos, uid = t.id_usuario_activo) {
  await x.q(
    'INSERT INTO partida_evento(id_partida,id_turno,id_usuario,tipo_evento,descripcion,datos) VALUES(?,?,?,?,?,?)',
    x.p.id_partida,
    t.id_turno,
    uid,
    type,
    type,
    JSON.stringify(datos),
  );
}
async function open(x, uid, numero, now) {
  const fecha_limite = new Date(now + duration);
  const { insertId: id_turno } = await x.q(
    'INSERT INTO partida_turno(id_partida,numero_turno,id_usuario_activo,fecha_inicio,fecha_limite) VALUES(?,?,?,?,?)',
    x.p.id_partida,
    numero,
    uid,
    new Date(now),
    fecha_limite,
  );
  const t = { id_turno, id_usuario_activo: uid, numero_turno: numero, fecha_limite, estado: 'EN_CURSO' };
  await record(x, t, 'TURNO_INICIADO', { numero, motor: 2 });
  return t;
}
async function close(x, t, reason, cancel = false) {
  if (!t || t.estado !== 'EN_CURSO') return;
  const state = cancel ? 'CANCELADO' : reason === 'ATAQUE' ? 'COMPLETADO' : 'OMITIDO';
  const result = await x.q(
    "UPDATE partida_turno SET estado=?,motivo_finalizacion=?,fecha_finalizacion=UTC_TIMESTAMP(6) WHERE id_turno=? AND estado='EN_CURSO'",
    state,
    reason,
    t.id_turno,
  );
  check(result.affectedRows === 1);
  await record(x, t, 'TURNO_FINALIZADO', { numero: t.numero_turno, motivo: reason });
}
async function states(q, id, players) {
  const rows = await q(
    'SELECT id_estado,id_usuario_afectado,id_usuario_aplicador,tipo_estado,turno_aplicacion,configuracion FROM partida_estado WHERE id_partida=? AND activo=1 ORDER BY id_estado',
    id,
  );
  for (const j of players)
    j.estados = rows
      .filter((e) => e.id_usuario_afectado === j.id_usuario)
      .map((e) => ({
        tipo: e.tipo_estado,
        categoria: category(e.tipo_estado),
        turno: e.turno_aplicacion,
        origen: e.id_usuario_aplicador,
        expira: e.configuracion?.expira,
        restantes: e.configuracion?.restantes,
      }));
  return rows;
}
async function persist(x, t, players, old, log) {
  const { q, p } = x;
  for (const j of players) {
    const prev = x.js.find((v) => v.id_usuario === j.id_usuario);
    if (prev.ps_actual !== j.ps_actual) {
      check(
        (
          await q(
            'UPDATE partida_jugador SET ps_actual=? WHERE id_partida=? AND id_usuario=? AND ps_actual=?',
            j.ps_actual,
            p.id_partida,
            j.id_usuario,
            prev.ps_actual,
          )
        ).affectedRows === 1,
      );
      prev.ps_actual = j.ps_actual;
    }
    const before = old.filter((e) => e.id_usuario_afectado === j.id_usuario);
    for (const row of before) {
      const e = j.estados.find((e) => e.tipo === row.tipo_estado && e.turno === row.turno_aplicacion);
      if (!e)
        await q(
          'UPDATE partida_estado SET activo=0,fecha_finalizacion=UTC_TIMESTAMP(6) WHERE id_estado=?',
          row.id_estado,
        );
      else if (e.expira !== row.configuracion?.expira || e.restantes !== row.configuracion?.restantes)
        await q(
          'UPDATE partida_estado SET configuracion=? WHERE id_estado=?',
          JSON.stringify({ expira: e.expira, restantes: e.restantes }),
          row.id_estado,
        );
    }
    for (const e of j.estados)
      if (!before.some((r) => e.tipo === r.tipo_estado && e.turno === r.turno_aplicacion))
        await q(
          'INSERT INTO partida_estado(id_partida,id_usuario_afectado,id_usuario_aplicador,tipo_estado,turno_aplicacion,configuracion) VALUES(?,?,?,?,?,?)',
          p.id_partida,
          j.id_usuario,
          e.origen,
          e.tipo,
          e.turno,
          JSON.stringify({ expira: e.expira, restantes: e.restantes }),
        );
  }
  for (const e of log) await record(x, t, e.tipo, e, e.usuario);
}
async function result(x, t, attack, out) {
  const { q } = x;
  const id = attack.id_partida_ataque;
  const save = (type, data, n = null) =>
    q(
      'INSERT INTO partida_tirada_dado(id_partida_ataque,tipo_dado,numero_dado,resultado) VALUES(?,?,?,?)',
      id,
      type,
      n,
      JSON.stringify(data),
    );
  for (const d of out.dados) await save('ENERGIA', d, d.numero);
  await save('POKE', out.pokedado);
  if (out.moneda) await save('MONEDA', { moneda: out.moneda });
  check(
    (
      await q(
        "UPDATE partida_ataque SET estado=?,dano_base=?,dano_debilidad=?,dano_total=?,energia_validada=?,efecto_activado=?,fecha_ejecucion=UTC_TIMESTAMP(6) WHERE id_partida_ataque=? AND estado='DECLARADO'",
        out.estado,
        out.base,
        out.debilidad,
        out.total,
        +out.energia.suficiente,
        +out.efecto,
        id,
      )
    ).affectedRows === 1,
  );
  const { log, ...summary } = out;
  await record(x, t, 'DADOS_LANZADOS', { ...summary, turno: t.numero_turno, ataque: attack.id_ataque });
  await record(
    x,
    t,
    out.estado === 'EJECUTADO'
      ? 'ENERGIA_VALIDADA'
      : out.estado === 'FALLIDO_ENERGIA'
        ? 'ATAQUE_FALLIDO'
        : 'ATAQUE_CANCELADO',
    { estado: out.estado },
  );
}
module.exports = { current, record, open, close, states, persist, result };
