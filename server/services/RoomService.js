const { randomInt } = require('crypto');
const { check, room } = require('../utils/Coordinar');
const battle = require('./BattleService');
const combat = require('./Combat');
const cursor = require('../utils/CursorPartida');
const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const generate = () => Array.from({ length: 12 }, () => alphabet[randomInt(32)]).join('');
function normalize(v) {
  check(
    typeof v === 'string' &&
      v.length <= 64 &&
      /^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{12}$/i.test(v.trim()),
    400,
    'CODIGO_INVALIDO',
  );
  return v.trim().toUpperCase();
}
function state(x) {
  const { r, ms, me, p, js, uid } = x;
  if (!me) return null;
  return {
    ...r,
    id_perfil: me.id_perfil,
    miembros: ms.map(
      ({ id_usuario, nombre, es_host, conectado, estado_preparacion, vence_lobby }) => ({
        id_usuario,
        nombre,
        es_host,
        conectado,
        estado_preparacion,
        vence_lobby,
      }),
    ),
    partida: p ? battle.view(p, js, uid) : null,
  };
}
async function add(x, id, host, connected) {
  await x.q(
    `INSERT INTO sala_participante(id_sala,id_usuario,id_host,es_host,posicion,conectado,desconexion_desde,vence_lobby)
VALUES(?,?,?,?,?,?,?,?)`,
    id,
    x.uid,
    host,
    +(host === x.uid),
    host === x.uid ? 1 : 2,
    +connected,
    connected ? null : new Date(x.now),
    connected ? null : new Date(x.now + 120000),
  );
  return { id_sala: id };
}
async function run(uid, action, a = {}, online = () => false) {
  const target = action === 'ingresar' ? { codigo: normalize(a.codigo) } : { sala: a.sala };
  return room(uid, target, async (x) => {
    const { q, r, me, ms, id, p, own } = x;
    if (r) {
      const expired = p
        ? x.js.some((j) => j.vence_reconexion && +j.vence_reconexion <= x.now)
        : ms.some((m) => m.vence_lobby && +m.vence_lobby <= x.now);
      check(!expired, 409, 'PLAZO_VENCIDO');
    }
    if (action === 'actual') {
      const data = state(x);
      if (data?.partida) await combat.project(q, p, data.partida, uid);
      return data;
    }
    if (action === 'crear') {
      if (own) return { id_sala: own.id_sala };
      for (let i = 0; i < 5; i++) {
        try {
          const { insertId } = await q(
            'INSERT INTO salas(codigo_invitacion,id_host) VALUES(?,?)',
            generate(),
            uid,
          );
          return add(x, insertId, uid, online(uid));
        } catch (e) {
          if (e.code !== 'ER_DUP_ENTRY') throw e;
        }
      }
      check(false, 503);
    }
    if (action === 'ingresar') {
      check(r && r.codigo_invitacion === target.codigo, 404, 'SALA_NO_DISPONIBLE');
      if (me) return { id_sala: id };
      check(!own && ms.length === 1 && !p && r.estado === 'ESPERANDO');
      await q("UPDATE salas SET estado='PREPARANDO' WHERE id_sala=?", id);
      return add(x, id, r.id_host, online(uid));
    }
    check(me, 404, 'SIN_ACCESO');
    if (action === 'historial')
      return (await x.c.query(...cursor.historial(id, uid, a.antes, a.limite)))[0];
    if (['partida', 'eventos'].includes(action)) {
      const [game] = await q(
        (action === 'eventos' ? 'SELECT p.id_partida' : 'SELECT p.*') +
          ' FROM partidas p JOIN partida_jugador j USING(id_partida) WHERE p.id_sala=? AND p.id_partida=? AND j.id_usuario=?',
        id,
        a.partida,
        uid,
      );
      check(game, 404, 'SIN_ACCESO');
      if (action === 'eventos')
        return (
          await x.c.query(
            ...cursor.eventos(
              a.partida,
              a.fecha ? { fecha: a.fecha, id: a.evento } : null,
              a.limite,
            ),
          )
        )[0];
      const detail = battle.view(
        game,
        await q(
          'SELECT * FROM partida_jugador WHERE id_partida=? ORDER BY orden_jugador',
          a.partida,
        ),
        uid,
      );
      return combat.project(q, game, detail, uid);
    }
    if (action === 'tirar') return combat.launch(x, a, online, battle.view);
    if (action === 'declarar') return combat.declare(x, a, online, battle.view);
    if (action === 'iniciar') return battle.start(x, a.numero, online);
    if (['rendirse', 'abandonar'].includes(action)) {
      check(p?.id_partida === a.partida);
      return battle.finish(
        x,
        action === 'rendirse' ? 'RENDICION' : 'ABANDONO',
        ms.find((m) => m !== me).id_usuario,
      );
    }
    check(!p);
    if (action === 'salir' || action === 'cerrar') {
      check(!!me.es_host === (action === 'cerrar'), 403);
      check(r.ultimo_numero_partida === a.numero);
      await battle.leave(x, me);
    } else if (action === 'perfil') {
      if (a.perfil !== null) await battle.profile(x, { ...me, id_perfil: a.perfil });
      if (a.perfil !== me.id_perfil)
        await q(
          "UPDATE sala_participante SET id_perfil=?,estado_preparacion='NO_PREPARADO' WHERE id_usuario=?",
          a.perfil,
          uid,
        );
    } else {
      check(action === 'preparar', 400);
      if (a.listo) {
        check(me.id_perfil);
        try {
          await battle.snapshot(x, me);
        } catch (e) {
          if (e.errno) throw e;
          check(false, 409, 'CONFIGURACION_INCOMPLETA');
        }
      }
      await q(
        'UPDATE sala_participante SET estado_preparacion=? WHERE id_usuario=?',
        a.listo ? 'PREPARADO' : 'NO_PREPARADO',
        uid,
      );
    }
    return { id_sala: id };
  });
}
module.exports = { run, state, generate, normalize };
