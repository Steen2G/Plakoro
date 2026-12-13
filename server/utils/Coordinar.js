const pool = require('../database/connection');
const rows = async (c, q, ...a) => (await c.execute(q, a))[0];
const check = (ok, status = 409, code = 'CONFLICTO') => {
  if (!ok) throw Object.assign(new Error(code), { status, publicCode: code });
};
async function user(c, id) {
  const [u] = await rows(
    c,
    'SELECT estado,nombre_usuario FROM usuarios WHERE id_usuario=? FOR UPDATE',
    id,
  );
  return u;
}
async function perfil(c, id) {
  check((await user(c, id))?.estado === 'ACTIVO', 403);
  const [m] = await rows(c, 'SELECT * FROM sala_participante WHERE id_usuario=? FOR UPDATE', id);
  return m;
}
async function invalidar(c, m, id) {
  if (m?.id_perfil === id)
    await rows(
      c,
      "UPDATE sala_participante SET estado_preparacion='NO_PREPARADO' WHERE id_usuario=?",
      m.id_usuario,
    );
}
async function transaction(fn) {
  for (let i = 0; ; i++) {
    const c = await pool.getConnection();
    let committing = false;
    try {
      await c.query('SET TRANSACTION ISOLATION LEVEL READ COMMITTED');
      await c.beginTransaction();
      const out = await fn(c);
      committing = true;
      await c.commit();
      return out;
    } catch (e) {
      try {
        await c.rollback();
      } catch {
        c.destroy();
        throw e;
      }
      if (
        committing ||
        i >= 3 ||
        !['ER_LOCK_DEADLOCK', 'ER_LOCK_WAIT_TIMEOUT', 'RETRY'].includes(e.code)
      )
        throw e;
    } finally {
      c.release();
    }
  }
}
async function room(uid, target, fn) {
  return transaction(async (c) => {
    const q = (sql, ...args) => rows(c, sql, ...args);
    // Descubrir sin bloquear. Si cambia el conjunto de usuarios, repetir desde cero.
    const [found] = target.codigo
      ? await q('SELECT id_sala FROM salas WHERE codigo_invitacion=?', target.codigo)
      : target.sala
        ? [{ id_sala: target.sala }]
        : await q('SELECT id_sala FROM sala_participante WHERE id_usuario=?', uid);
    const id = found?.id_sala;
    const members = 'SELECT * FROM sala_participante WHERE id_sala=? ORDER BY posicion';
    const before = id ? await q(members, id) : [];
    const users = new Map();
    for (const key of [...new Set([...before.map((x) => x.id_usuario), uid].filter(Boolean))].sort(
      (a, b) => a - b,
    ))
      users.set(key, await user(c, key));
    if (uid) check(users.get(uid)?.estado === 'ACTIVO', 403);
    const [own] = uid ? await q('SELECT id_sala FROM sala_participante WHERE id_usuario=?', uid) : [];
    if (uid && target.sala) check(own?.id_sala === id, 404, 'SIN_ACCESO');
    const [r] = id ? await q('SELECT * FROM salas WHERE id_sala=? FOR UPDATE', id) : [];
    const ms = r ? await q(members + ' FOR UPDATE', id) : [];
    if (
      ms.some((x) => !users.has(x.id_usuario)) ||
      (!target.sala && !target.codigo && own?.id_sala !== r?.id_sala)
    )
      throw Object.assign(new Error('CAMBIO'), { code: 'RETRY' });
    for (const m of ms) m.nombre = users.get(m.id_usuario).nombre_usuario;
    const [p] = r ? await q('SELECT * FROM partidas WHERE sala_activa=? FOR UPDATE', id) : [];
    const js = p
      ? await q(
          'SELECT * FROM partida_jugador WHERE id_partida=? ORDER BY orden_jugador FOR UPDATE',
          p.id_partida,
        )
      : [];
    return fn({
      q,
      c,
      r,
      ms,
      uid,
      users,
      own,
      p,
      js,
      me: ms.find((m) => m.id_usuario === uid),
      id,
      now: Date.now(),
    });
  });
}
// Las solicitudes HTTP pueden concurrir entre sí. Una observación de presencia
// espera al lote anterior y establece una barrera para el siguiente.
function timeline() {
  let tail = Promise.resolve();
  const pending = new Set();
  function request(fn) {
    const job = tail.then(fn);
    pending.add(job);
    const done = () => pending.delete(job);
    job.then(done, done);
    return job;
  }
  function exclusive(fn) {
    const job = Promise.allSettled([tail, ...pending]).then(fn);
    pending.clear();
    tail = job.then(
      () => {},
      () => {},
    );
    return job;
  }
  return { request, exclusive };
}
module.exports = { timeline, rows, perfil, invalidar, transaction, room, check };
