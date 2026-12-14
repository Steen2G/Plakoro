const { room, rows } = require('../utils/Coordinar');
const pool = require('../database/connection');
const { plazos, recuperar, resolver } = require('../utils/TiempoPartida');
const battle = require('./BattleService');
const { randomUUID } = require('crypto');
const query = (...args) => rows(pool, ...args);
async function expire(x, t, version = x.p?.version_temporal) {
  const { p, js, ms } = x;
  if (!p) {
    const due = ms
      .filter((m) => !m.conectado && m.vence_lobby && +m.vence_lobby <= t)
      .sort((a, b) => a.vence_lobby - b.vence_lobby || b.es_host - a.es_host);
    for (const m of due) {
      await battle.leave(x, m);
      if (m.es_host) return { salida: m.id_usuario };
    }
    if (due.length) return { salida: due[0].id_usuario };
    return;
  }
  if (p.recuperacion_hasta && t < +p.recuperacion_hasta) return;
  const result = resolver(
    js.map((j, i) => ({
      id: j.id_usuario,
      host: !!ms[i].es_host,
      desde: j.vence_reconexion ? +j.desconexion_desde : null,
      consumo: j.consumo_ms,
    })),
    t,
    p.version_temporal,
    version,
  );
  if (result === 'OBSOLETO') return { obsoleto: true };
  if (result === 'CANCELAR_Y_ELIMINAR') {
    await battle.removeRoom(x);
    return { resultado: 'CANCELADA' };
  }
  if (result) return battle.finish(x, 'TIEMPO_AGOTADO', result.ganador);
}
async function change(x, m, on, t, deadline, spent) {
  const { q, p } = x;
  const since = on ? null : new Date(t);
  const lobby = on || p ? null : new Date(t + plazos.lobby);
  await q(
    `UPDATE sala_participante SET conectado=?,desconexion_desde=?,vence_lobby=?,version_conexion=version_conexion+1 WHERE id_usuario=?`,
    +on,
    since,
    lobby,
    m.id_usuario,
  );
  if (!p) return;
  const j = x.js.find((j) => j.id_usuario === m.id_usuario);
  const cost =
    spent ??
    Math.min(
      plazos.partida,
      j.consumo_ms +
        (!j.conectado && j.vence_reconexion ? Math.max(0, t - j.desconexion_desde) : 0),
    );
  const from = on ? null : new Date(deadline ?? t);
  const end = on ? null : new Date(+from + plazos.partida - cost);
  await q(
    `UPDATE partida_jugador SET conectado=?,desconexion_desde=?,vence_reconexion=?,consumo_ms=?,version_conexion=version_conexion+1 WHERE id_usuario=? AND id_partida=?`,
    +on,
    from,
    end,
    cost,
    m.id_usuario,
    p.id_partida,
  );
  if (j.conectado !== +on)
    await battle.event(x, on ? 'JUGADOR_RECONECTADO' : 'JUGADOR_DESCONECTADO', m.id_usuario);
}
async function sync(x, online, time = x.now, restart = null, version = x.p?.version_temporal) {
  const { r, p, q, ms, js } = x;
  if (!r) return;
  const t =
    restart && p ? Math.min(time, Math.max(restart.heartbeat, +(p?.transicion_utc || 0))) : time;
  const expired = await expire(x, t, version);
  if (expired) {
    // Si solo salió el invitado, aún hay que aplicar el cambio del host.
    const host = ms.find((m) => m.es_host);
    if (expired.id_ganador === r.id_host || (expired.salida && expired.salida !== r.id_host)) {
      const on =
        !restart && online(host.id_usuario) && x.users.get(host.id_usuario).estado === 'ACTIVO';
      if (+on !== host.conectado) await change({ ...x, p: null }, host, on, time);
    }
    return expired;
  }
  // Conservar la marca de una recuperación agotada mientras siga la misma
  // interrupción. Solo volver a OPERATIVA habilita una recuperación nueva.
  let limit = p?.recuperacion_hasta ? +p.recuperacion_hasta : null;
  if (restart && p && limit === null) limit = time + plazos.recuperacion;
  const connected = ms.map(
    (m) => !restart && online(m.id_usuario) && x.users.get(m.id_usuario).estado === 'ACTIVO',
  );
  if (connected.every(Boolean)) limit = null;
  const until = limit > time ? limit : null;
  const next = until
    ? 'RECUPERACION_SERVIDOR'
    : connected.every(Boolean)
      ? 'OPERATIVA'
      : 'PAUSADA_DESCONEXION';
  const win = await require('./Combat').clock(x, t, next, time);
  if (win) {
    for (const [i, m] of ms.entries())
      if (!connected[i]) await change({ ...x, p: null }, m, false, time);
    return win;
  }
  let changed = false;
  for (const [i, m] of ms.entries()) {
    const on = connected[i];
    if (!restart && +on === m.conectado) continue;
    if (restart && !p && !m.conectado) continue;
    let spent;
    if (restart && p) {
      const j = js[i];
      spent = j.conectado
        ? j.consumo_ms
        : recuperar(
            {
              inicio: +j.desconexion_desde,
              consumo: j.consumo_ms,
              heartbeat: restart.heartbeat,
              transicion: +p.transicion_utc,
              limiteAnterior: +p.recuperacion_hasta > t ? +p.recuperacion_hasta : null,
            },
            time,
          ).consumo;
    }
    await change(x, m, on, time, until, spent);
    changed = true;
  }
  if (p && (changed || (!until && p.estado_operativo === 'RECUPERACION_SERVIDOR'))) {
    const status = next;
    await q(
      'UPDATE partidas SET estado_operativo=?,recuperacion_hasta=?,version_temporal=version_temporal+1,transicion_utc=? WHERE id_partida=?',
      status,
      limit !== null ? new Date(limit) : null,
      new Date(time),
      p.id_partida,
    );
    if (restart) await battle.event(x, 'RECUPERACION');
  }
}
async function sweep(online, notify, restart, observed = Date.now()) {
  for (const expected of await query(
    `SELECT s.id_sala,p.id_partida,p.version_temporal,
      h.version_conexion hostVersion,g.id_usuario guest,g.version_conexion guestVersion
      FROM salas s LEFT JOIN partidas p ON p.sala_activa=s.id_sala
      JOIN sala_participante h ON h.id_sala=s.id_sala AND h.posicion=1
      LEFT JOIN sala_participante g ON g.id_sala=s.id_sala AND g.posicion=2
      ORDER BY s.id_sala`,
  )) {
    const out = await room(null, { sala: expected.id_sala }, (x) => {
      if (
        x.ms[0]?.version_conexion !== expected.hostVersion ||
        (x.ms[1]?.id_usuario ?? null) !== expected.guest ||
        (x.ms[1]?.version_conexion ?? null) !== expected.guestVersion ||
        (x.p?.id_partida ?? null) !== expected.id_partida ||
        (x.p?.version_temporal ?? null) !== expected.version_temporal
      )
        return;
      return sync(x, online, observed, restart, expected.version_temporal);
    });
    if (out) await notify(out);
  }
}
async function boot() {
  // Solo un servidor puede interpretar presencia y reinicios en este esquema.
  const lease = await pool.getConnection();
  try {
    const [lock] = await rows(
      lease,
      "SELECT GET_LOCK(CONCAT('pk19:',SHA2(DATABASE(),224)),0) held",
    );
    if (lock.held !== 1) throw Error('SERVIDOR_ACTIVO');
    lease.on('error', () => {
      console.error('BLOQUEO_PERDIDO');
      process.exit(1);
    });
    const [last] = await query(
      'SELECT COALESCE(apagado_utc,heartbeat_utc) heartbeat FROM servidor_estado ORDER BY inicio_utc DESC LIMIT 1',
    );
    const key = randomUUID();
    await sweep(
      () => false,
      () => {},
      { heartbeat: +last?.heartbeat || 0 },
    );
    await query(
      'INSERT INTO servidor_estado(id_ejecucion,inicio_utc,heartbeat_utc) VALUES(?,UTC_TIMESTAMP(6),UTC_TIMESTAMP(6))',
      key,
    );
    const timer = setInterval(
      () =>
        rows(
          lease,
          'UPDATE servidor_estado SET heartbeat_utc=UTC_TIMESTAMP(6) WHERE id_ejecucion=?',
          key,
        ).catch(() => console.error('HEARTBEAT')),
      plazos.heartbeat,
    );
    return async () => {
      clearInterval(timer);
      try {
        await rows(
          lease,
          'UPDATE servidor_estado SET apagado_utc=UTC_TIMESTAMP(6) WHERE id_ejecucion=?',
          key,
        );
        // destroy() no espera a que MySQL cierre la sesión. Confirmar la
        // liberación en la misma conexión antes de permitir otro arranque.
        const [lock] = await rows(
          lease,
          "SELECT RELEASE_LOCK(CONCAT('pk19:',SHA2(DATABASE(),224))) released",
        );
        if (lock.released !== 1) throw Error('BLOQUEO_PERDIDO');
      } finally {
        lease.destroy();
      }
    };
  } catch (e) {
    lease.destroy();
    throw e;
  }
}
module.exports = { boot, sweep, sync, expire };
