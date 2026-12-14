'use strict';
const { check } = require('../utils/Coordinar');
const { count } = require('./Energy');
const { validarSnapshotV1 } = require('../utils/SnapshotV1');
const { remaining, resume, canonical } = require('./Turn');
const rules = require('./AttackRules');
const db = require('./CombatStore');

async function begin(x, first) {
  await db.open(x, first, 1, x.now);
}
async function close(x, result) {
  const t = await db.current(x.q, x.p.id_partida);
  await db.close(
    x,
    t,
    ['RENDICION', 'ABANDONO', 'TIEMPO_AGOTADO'].includes(result) ? result : 'OTRO',
    true,
  );
}
async function project(q, p, view, uid) {
  const id = p.id_partida,
    t = await db.current(q, id);
  if (!t) return view;
  const active = t.id_usuario_activo,
    player = view.jugadores.find((j) => j.id_usuario === active);
  check(player);
  await db.states(q, id, view.jugadores);
  for (const j of view.jugadores)
    j.ataques = j.ataques.map((a) => ({ ...a, bloqueado: !rules.supported(a) }));
  const attacks = await q(
    'SELECT id_ataque,estado,id_turno FROM partida_ataque WHERE id_partida=? AND id_usuario=?',
    id,
    active,
  );
  const declaration = attacks.find((a) => a.id_turno === t.id_turno);
  const used = new Set(attacks.filter((a) => a.estado === 'EJECUTADO').map((a) => a.id_ataque));
  const posicion = declaration
    ? player.ataques.find((a) => a.id_ataque === declaration.id_ataque)?.posicion
    : null;
  const fase = canonical(t, declaration, p.estado === 'EN_CURSO');
  const closed = fase === 'FINALIZADO';
  const ready =
    !closed &&
    uid === active &&
    p.estado_operativo === 'OPERATIVA' &&
    +t.fecha_limite > Date.now() &&
    view.jugadores.every((j) => j.conectado && j.ps_actual > 0);
  const options = rules.allowed(player, used);
  view.turno = {
    numero: t.numero_turno,
    activo: active,
    dados: count(t.numero_turno),
    version: Number(p.version_temporal),
    fase,
    posicion,
    limite: closed || p.estado_operativo !== 'OPERATIVA' ? null : t.fecha_limite,
    saldo: closed ? null : p.turno_restante_ms,
    permitidas: ready && !declaration ? options : [],
    puede_tirar: ready && !!declaration && options.includes(posicion),
  };
  const [last] = await q(
    "SELECT datos FROM partida_evento WHERE id_partida=? AND tipo_evento='DADOS_LANZADOS' ORDER BY id_evento DESC LIMIT 1",
    id,
  );
  view.ultima = last?.datos ?? null;
  return view;
}
async function bump(x, now) {
  check(
    (
      await x.q(
        "UPDATE partidas SET version_temporal=version_temporal+1,transicion_utc=? WHERE id_partida=? AND version_temporal=? AND estado_operativo='OPERATIVA'",
        new Date(now),
        x.p.id_partida,
        x.p.version_temporal,
      )
    ).affectedRows === 1,
  );
  x.p.version_temporal = Number(x.p.version_temporal) + 1;
}
async function validate(x, a, online, view) {
  const { p, uid, ms, q } = x;
  check(
    p && p.id_partida === a.partida && p.estado === 'EN_CURSO' && p.estado_operativo === 'OPERATIVA',
  );
  const connected = () =>
    ms.length === 2 &&
    ms.every(
      (m) => m.conectado && online(m.id_usuario) && x.users.get(m.id_usuario).estado === 'ACTIVO',
    );
  check(connected());
  const t = await db.current(q, p.id_partida);
  check(
    t &&
      t.estado === 'EN_CURSO' &&
      t.numero_turno === a.turno &&
      Number(p.version_temporal) === a.version,
    409,
    'TURNO_OBSOLETO',
  );
  check(uid === t.id_usuario_activo, 403, 'FUERA_DE_TURNO');
  check(+t.fecha_limite > x.now, 409, 'PLAZO_VENCIDO');
  const data = await project(q, p, view(p, x.js, uid), uid);
  return { t, data, connected };
}
async function declare(x, a, online, view) {
  const { t, data, connected } = await validate(x, a, online, view);
  check(data.turno.permitidas.includes(a.posicion), 409, 'ATAQUE_NO_PERMITIDO');
  const attack = data.jugadores.find((j) => j.id_usuario === x.uid).ataques[a.posicion - 1];
  await x.q(
    'INSERT INTO partida_ataque(id_partida,id_turno,id_usuario,id_ataque) VALUES(?,?,?,?)',
    a.partida,
    t.id_turno,
    x.uid,
    attack.id_ataque,
  );
  await db.record(x, t, 'ATAQUE_DECLARADO', {
    numero: a.turno,
    posicion: a.posicion,
    nombre: attack.nombre,
  });
  await bump(x, x.now);
  check(connected());
  return { id_partida: a.partida, turno: a.turno, posicion: a.posicion, version: a.version + 1 };
}
async function launch(x, a, online, view) {
  const { t, data, connected } = await validate(x, a, online, view);
  check(data.turno.puede_tirar, 409, 'TIRADA_NO_PERMITIDA');
  const [attack] = await x.q(
    "SELECT id_partida_ataque,id_ataque FROM partida_ataque WHERE id_partida=? AND id_turno=? AND id_usuario=? AND estado='DECLARADO' FOR UPDATE",
    a.partida,
    t.id_turno,
    x.uid,
  );
  check(attack);
  const out = await advance(x, t, attack, x.now);
  check(connected());
  return out;
}
async function advance(x, t, attack, now) {
  for (const j of x.js) validarSnapshotV1(j.snapshot_json, { ...j, id_pj: j.snapshot_json.id_pj });
  const players = x.js.map((j) => ({
    ...j.snapshot_json,
    ps_actual: j.ps_actual,
    ps_maximos: j.ps_maximos,
  }));
  let reason = attack ? 'ATAQUE' : 'TIEMPO_AGOTADO',
    last;
  await bump(x, now);
  for (;;) {
    const old = await db.states(x.q, x.p.id_partida, players);
    const actor = players.find((j) => j.id_usuario === t.id_usuario_activo),
      other = players.find((j) => j !== actor);
    const log = [];
    if (!reason) {
      reason = rules.enter(actor, t.numero_turno, log);
      if (!reason) {
        await db.persist(x, t, players, old, log);
        return {
          id_partida: x.p.id_partida,
          turno: t.numero_turno,
          version: x.p.version_temporal,
          ultima: last,
        };
      }
    }
    if (attack) {
      const a = actor.ataques.find((a) => a.id_ataque === attack.id_ataque);
      const out = rules.attempt(actor, other, a, t.numero_turno);
      await db.result(x, t, attack, out);
      log.push(...out.log);
      last = out;
      attack = null;
    }
    if (actor.ps_actual && other.ps_actual) rules.end(actor, t.numero_turno, log, other);
    await db.persist(x, t, players, old, log);
    await db.close(x, t, reason);
    if (!actor.ps_actual || !other.ps_actual) {
      const win = actor.ps_actual ? actor : other;
      const final = await require('./BattleService').finish(x, 'VICTORIA', win.id_usuario);
      return { ...final, participantes: players.map((j) => j.id_usuario), ultima: last };
    }
    t = await db.open(x, other.id_usuario, t.numero_turno + 1, now);
    reason = null;
  }
}
// La presencia llama bajo el mismo bloqueo y versión que los comandos.
async function clock(x, at, next, time) {
  const { p, q } = x;
  if (!p) return;
  const running = p.estado_operativo === 'OPERATIVA';
  let t = await db.current(q, p.id_partida);
  if (!t || t.estado !== 'EN_CURSO') return;
  if (running && +t.fecha_limite <= at) {
    const out = await advance(x, t, null, at);
    if (out.id_ganador) return out;
    t = await db.current(q, p.id_partida);
  }
  if (running && next !== 'OPERATIVA') {
    const balance = remaining(+t.fecha_limite, Math.max(+t.fecha_inicio, +p.transicion_utc, at));
    await q('UPDATE partidas SET turno_restante_ms=? WHERE id_partida=?', balance, p.id_partida);
  } else if (!running && next === 'OPERATIVA') {
    check(p.turno_restante_ms != null);
    await q(
      'UPDATE partida_turno SET fecha_limite=? WHERE id_turno=?',
      new Date(resume(p.turno_restante_ms, time)),
      t.id_turno,
    );
    await q('UPDATE partidas SET turno_restante_ms=NULL WHERE id_partida=?', p.id_partida);
  }
}
module.exports = { begin, project, declare, launch, close, clock };
