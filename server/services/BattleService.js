const { randomInt } = require('crypto');
const { check } = require('../utils/Coordinar');
const { validarSnapshotV1 } = require('../utils/SnapshotV1');
const dice = require('./DiceService');
const combat = require('./Combat');
async function profile(x, m) {
  const [s] = await x.q(
    `SELECT pp.id_usuario, pp.id_perfil,pp.id_pj,pp.mote,p.nombre personaje,p.imagen,p.sprite,
p.ps_maximos_base,e.codigo elemento,d.codigo debilidad
FROM perfil_personaje pp JOIN usuario_personaje up USING(id_usuario,id_pj)
JOIN personajes p USING(id_pj) JOIN elementos e ON e.id_elemento=p.id_elemento
JOIN personaje_debilidad pd ON pd.id_pj=p.id_pj JOIN elementos d ON d.id_elemento=pd.id_elemento
WHERE pp.id_usuario=? AND pp.id_perfil=? AND p.activo AND e.activo AND d.activo FOR SHARE`,
    m.id_usuario,
    m.id_perfil,
  );
  check(s, 409, 'PERFIL_NO_DISPONIBLE');
  return s;
}
async function snapshot(x, m) {
  const s = await profile(x, m);
  const attacks = await x.q(
    `SELECT pa.posicion,a.id_ataque,a.nombre,a.tipo,a.dano_base,a.imagen,a.animacion,a.descripcion,
e.codigo elemento,a.costo_energetico costes,a.restricciones,a.configuracion_efecto,a.orientaciones_efecto
FROM perfil_ataque pa JOIN ataques a USING(id_ataque) JOIN elementos e USING(id_elemento)
JOIN personaje_ataque ca ON ca.id_ataque=a.id_ataque AND ca.id_pj=?
WHERE pa.id_perfil=? AND a.activo AND e.activo ORDER BY pa.posicion FOR SHARE`,
    s.id_pj,
    s.id_perfil,
  );
  const dados = await dice.congelar(x.c, s.id_pj, s.id_perfil);
  const snap = {
    ...s,
    usuario: m.nombre,
    version: 1,
    captura: new Date(x.now).toISOString(),
    ataques: attacks.map(
      ({ restricciones, configuracion_efecto: f, orientaciones_efecto: o, ...a }) => ({
        ...a,
        condiciones: restricciones ?? [],
        efectos: f ? [{ tipo: f.tipo, configuracion: f, orientaciones: o ?? [] }] : [],
      }),
    ),
    enekoro: dados.map((d) => ({
      numero: d.numero_dado,
      caras: d.caras.map(({ numero_cara, ...f }) => ({
        ...f,
        numero: numero_cara,
        origen: f.id_chip ? 'CHIP' : 'FIJA',
      })),
    })),
  };
  validarSnapshotV1(snap, s);
  return snap;
}
async function event(x, type, uid = null) {
  await x.q(
    'INSERT INTO partida_evento(id_partida,id_usuario,tipo_evento,descripcion) VALUES(?,?,?,?)',
    x.p.id_partida,
    uid,
    type,
    type,
  );
}
async function start(x, n, online) {
  const { q, r, ms, id } = x;
  check(x.me.es_host, 403);
  if (n <= r.ultimo_numero_partida) {
    const [old] = await q('SELECT id_partida FROM partidas WHERE id_sala=? AND numero_partida=?', id, n);
    check(old);
    return old;
  }
  check(!x.p && n === r.ultimo_numero_partida + 1 && ms.length === 2 && r.estado === 'PREPARANDO');
  for (const m of ms) {
    check(
      m.estado_preparacion === 'PREPARADO' &&
        m.conectado &&
        x.users.get(m.id_usuario).estado === 'ACTIVO',
    );
    check(
      !(
        await q(
          'SELECT id_usuario FROM partida_jugador_activo WHERE id_usuario=? FOR UPDATE',
          m.id_usuario,
        )
      ).length,
    );
  }
  for (const m of ms)
    check(
      (
        await q(
          'SELECT id_perfil FROM perfil_personaje WHERE id_perfil=? AND id_usuario=? FOR SHARE',
          m.id_perfil,
          m.id_usuario,
        )
      ).length,
    );
  const snaps = [];
  for (const m of ms) {
    try {
      snaps.push(await snapshot(x, m));
    } catch (e) {
      if (e.errno) throw e;
      check(false, 409, 'INICIO_NO_DISPONIBLE');
    }
  }
  check(ms.every((m) => online(m.id_usuario)));
  const first = ms[randomInt(2)].id_usuario;
  const { insertId: b } = await q(
    'INSERT INTO partidas(id_sala,numero_partida,id_usuario_inicial,fecha_inicio) VALUES(?,?,?,UTC_TIMESTAMP(6))',
    id,
    n,
    first,
  );
  x.p = { id_partida: b };
  for (const [i, s] of snaps.entries()) {
    await q(
      `INSERT INTO partida_jugador(id_partida,id_usuario,id_perfil,orden_jugador,ps_actual,ps_maximos,snapshot_version,snapshot_json)
VALUES(?,?,?,?,?,?,1,?)`,
      b,
      s.id_usuario,
      s.id_perfil,
      i + 1,
      s.ps_maximos_base,
      s.ps_maximos_base,
      JSON.stringify(s),
    );
    await q(
      'INSERT INTO partida_jugador_activo(id_usuario,id_partida,id_sala) VALUES(?,?,?)',
      s.id_usuario,
      b,
      id,
    );
  }
  await q("UPDATE partidas SET estado='EN_CURSO' WHERE id_partida=?", b);
  await q("UPDATE salas SET estado='EN_PARTIDA',ultimo_numero_partida=? WHERE id_sala=?", n, id);
  await event(x, 'PARTIDA_INICIADA', first);
  await combat.begin(x, first);
  check(ms.every((m) => online(m.id_usuario)));
  return x.p;
}
// Con varias partidas la cascada anidada de la instancia dejó jugadores
// de revanchas sin padre. Eliminar por clave y verificar antes de confirmar.
async function removeRoom(x) {
  const games = await x.q(
    'SELECT id_partida FROM partidas WHERE id_sala=? ORDER BY numero_partida FOR UPDATE',
    x.id,
  );
  for (const { id_partida: id } of games) {
    // Varias ramas de cascada confluyen en ataque. Cortar esa rama antes del padre.
    const hits = await x.q(
      'SELECT id_partida_ataque FROM partida_ataque WHERE id_partida=? ORDER BY id_partida_ataque FOR UPDATE',
      id,
    );
    for (const hit of hits) {
      await x.q(
        'DELETE FROM partida_ataque WHERE id_partida_ataque=? AND id_partida=?',
        hit.id_partida_ataque,
        id,
      );
      check(
        !(
          await x.q(
            'SELECT id_partida_ataque FROM partida_tirada_dado WHERE id_partida_ataque=? LIMIT 1',
            hit.id_partida_ataque,
          )
        ).length,
        500,
        'INTEGRIDAD',
      );
    }
    // MySQL 26.7 puede omitir turnos cuando convergen las cascadas por jugador y partida.
    const turns = await x.q(
      'SELECT id_turno FROM partida_turno WHERE id_partida=? ORDER BY id_turno FOR UPDATE',
      id,
    );
    for (const t of turns)
      check(
        (await x.q('DELETE FROM partida_turno WHERE id_turno=? AND id_partida=?', t.id_turno, id))
          .affectedRows === 1,
        500,
        'INTEGRIDAD',
      );
    const deletion = await x.q('DELETE FROM partidas WHERE id_partida=? AND id_sala=?', id, x.id);
    check(deletion.affectedRows === 1, 500, 'INTEGRIDAD');
    for (const table of [
      'partida_jugador',
      'partida_jugador_activo',
      'partida_evento',
      'partida_ataque',
      'partida_turno',
      'partida_efecto_temporal',
      'partida_estado',
    ]) {
      check(
        !(await x.q('SELECT id_partida FROM ' + table + ' WHERE id_partida=? LIMIT 1', id)).length,
        500,
        'INTEGRIDAD',
      );
    }
  }
  await x.q('DELETE FROM salas WHERE id_sala=?', x.id);
  check(
    !(await x.q('SELECT 1 FROM sala_participante WHERE id_sala=? LIMIT 1', x.id)).length,
    500,
    'INTEGRIDAD',
  );
}
async function leave(x, m) {
  if (m.es_host) await removeRoom(x);
  else {
    await x.q('DELETE FROM sala_participante WHERE id_usuario=?', m.id_usuario);
    await x.q("UPDATE salas SET estado='ESPERANDO' WHERE id_sala=?", x.id);
    await x.q("UPDATE sala_participante SET estado_preparacion='NO_PREPARADO' WHERE id_sala=?", x.id);
  }
}
async function finish(x, result, winner) {
  const { p, q, id, ms } = x;
  check(p && ['VICTORIA', 'ABANDONO', 'TIEMPO_AGOTADO', 'RENDICION', 'CANCELADA'].includes(result));
  const cancel = result === 'CANCELADA';
  check(cancel ? winner === null : ms.some((m) => m.id_usuario === winner));
  const b = p.id_partida;
  const loser = ms.find((m) => m.id_usuario !== winner);
  const expired = result === 'TIEMPO_AGOTADO';
  const out = await q(
    `UPDATE partidas SET estado=?,estado_operativo='TERMINADA',turno_restante_ms=NULL,resultado=?,id_ganador=?,fecha_fin=UTC_TIMESTAMP(6),
motivo_expiracion=?,version_temporal=version_temporal+1,transicion_utc=UTC_TIMESTAMP(6),recuperacion_hasta=NULL
WHERE id_partida=? AND sala_activa=?`,
    cancel ? 'CANCELADA' : 'FINALIZADA',
    result,
    winner,
    expired ? 'RECONEXION' : null,
    b,
    id,
  );
  check(out.affectedRows === 1);
  if (!cancel)
    await q(
      "UPDATE partida_jugador SET estado_participacion=IF(id_usuario=?,'VICTORIA',?) WHERE id_partida=?",
      winner,
      expired ? 'DESCONEXION' : result === 'ABANDONO' ? 'ABANDONO' : 'DERROTA',
      b,
    );
  // Cerrar los intervalos abiertos para que el historial no siga descontando tiempo.
  for (const j of x.js.filter((j) => !j.conectado)) {
    const used =
      expired && j.id_usuario === loser.id_usuario
        ? 60000
        : Math.min(60000, j.consumo_ms + Math.max(0, x.now - j.desconexion_desde));
    await q(
      'UPDATE partida_jugador SET consumo_ms=?,vence_reconexion=NULL WHERE id_partida=? AND id_usuario=?',
      used,
      b,
      j.id_usuario,
    );
  }
  await q('DELETE FROM partida_jugador_activo WHERE id_partida=?', b);
  await q("UPDATE salas SET estado='PREPARANDO' WHERE id_sala=?", id);
  await q(
    "UPDATE sala_participante SET estado_preparacion='NO_PREPARADO',desconexion_desde=IF(conectado,NULL,?),vence_lobby=IF(conectado,NULL,?) WHERE id_sala=?",
    new Date(x.now),
    new Date(x.now + 120000),
    id,
  );
  if (expired || result === 'RENDICION')
    await event(x, expired ? 'TIEMPO_AGOTADO' : 'JUGADOR_RENDIDO', loser.id_usuario);
  await combat.close(x, result);
  await event(x, 'PARTIDA_FINALIZADA', winner);
  if (expired || result === 'ABANDONO') await leave(x, loser);
  return { id_partida: b, resultado: result, id_ganador: winner };
}
function view(p, js, uid) {
  const {
    id_partida,
    numero_partida,
    estado,
    estado_operativo,
    resultado,
    id_ganador,
    id_usuario_inicial,
    motivo_expiracion,
    recuperacion_hasta,
  } = p;
  check(js.length === 2 && js.some((j) => j.id_usuario === uid), 404);
  return {
    id_partida,
    numero_partida,
    estado,
    estado_operativo,
    resultado,
    id_ganador,
    id_usuario_inicial,
    motivo_expiracion,
    recuperacion_hasta: estado_operativo === 'RECUPERACION_SERVIDOR' ? recuperacion_hasta : null,
    jugadores: js.map((j) => {
      const s = j.snapshot_json;
      check(j.snapshot_version === 1 && s?.version === 1, 409, 'VERSION_DESCONOCIDA');
      validarSnapshotV1(s, { ...j, id_pj: s.id_pj });
      const {
        id_usuario,
        usuario,
        personaje,
        mote,
        elemento,
        debilidad,
        imagen,
        sprite,
        ataques,
        ps_maximos_base,
      } = s;
      return {
        id_usuario,
        usuario,
        personaje,
        mote,
        elemento,
        debilidad,
        imagen,
        sprite,
        ataques,
        ps_maximos_base,
        ps_actual: j.ps_actual,
        ps_maximos: j.ps_maximos,
        conectado: j.conectado,
        vence_reconexion: j.vence_reconexion,
        consumo_ms: j.consumo_ms,
        ...(id_usuario === uid ? { enekoro: s.enekoro } : {}),
      };
    }),
  };
}
module.exports = { removeRoom, profile, snapshot, event, start, leave, finish, view };
