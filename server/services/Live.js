const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const { verificarToken } = require('../middleware/authMiddleware');
const rooms = require('./RoomService');
const presence = require('./Presence');
const { room } = require('../utils/Coordinar');
function auth(socket) {
  const token = socket.handshake.auth?.token;
  if (typeof token !== 'string' || token.length > 4096) throw Error('JWT');
  const req = { headers: { authorization: 'Bearer ' + token } };
  return new Promise((resolve, reject) => {
    const fail = () => reject(Error('JWT'));
    verificarToken(req, { status: () => ({ json: fail }) }, () => resolve(req.usuario.id_usuario)).catch(
      fail,
    );
  });
}
async function attach(app, http) {
  const stop = await presence.boot();
  const io = new Server(http, {
    maxHttpBufferSize: 8192,
    pingInterval: 5000,
    pingTimeout: 5000,
    allowRequest: (req, cb) =>
      cb(
        null,
        !req.headers.origin ||
          (req.headers.origin === 'http://' + req.headers.host &&
            /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host)),
      ),
  });
  const active = new Map();
  const online = (id) => [...(active.get(id) || [])].some((s) => s.connected && s.data.exp > Date.now());
  const send = (s, k, v) => {
    try {
      s.emit(k, v);
      return true;
    } catch {
      console.error('EMISION_FALLIDA');
    }
  };
  async function refresh(s) {
    try {
      const id = await auth(s);
      const data = await rooms.run(id, 'actual');
      const value = JSON.stringify(data);
      if (s.connected && s.data.exp > Date.now() && s.data.last !== value) {
        const shared = data
          ? {
              id_sala: data.id_sala,
              estado: data.estado,
              miembros: data.miembros,
              partida: data.partida?.id_partida,
              operacion: data.partida?.estado_operativo,
              numero: data.ultimo_numero_partida,
            }
          : null;
        if (JSON.stringify(shared) !== s.data.shared && send(s, 'sala', shared))
          s.data.shared = JSON.stringify(shared);
        if (send(s, 'estado', data)) s.data.last = value;
      }
    } catch (e) {
      if (e.publicCode !== 'PLAZO_VENCIDO') s.disconnect(true);
    }
  }
  function publish(result) {
    if (result?.id_ganador)
      for (const s of active.get(result.id_ganador) || []) {
        auth(s)
          .then(() => send(s, 'resultado', result))
          .catch(() => s.disconnect(true));
      }
  }
  app.locals.live = { online, publish };
  io.use(async (s, next) => {
    try {
      s.data.id = await auth(s);
      s.data.exp = jwt.decode(s.handshake.auth.token).exp * 1000;
      if (s.data.exp <= Date.now() || (active.get(s.data.id)?.size || 0) >= 12) throw Error();
      next();
    } catch {
      next(Error('ACCESO_DENEGADO'));
    }
  });
  const queues = new Map();
  let stopping = false;
  function update(id) {
    if (stopping) return Promise.resolve();
    const t = Date.now(),
      on = online(id);
    const pending = Promise.all([...queues.values()])
      .then(async () => {
        const result = await room(id, {}, (x) =>
          presence.sync(
            x,
            (u) => (u === id ? on : !!x.ms.find((m) => m.id_usuario === u)?.conectado),
            t,
          ),
        );
        publish(result);
      })
      .catch((e) => {
        if (e.status !== 403) console.error('PRESENCIA');
      })
      .finally(() => {
        if (queues.get(id) === pending) queues.delete(id);
      });
    queues.set(id, pending);
    return pending;
  }
  io.on('connection', (s) => {
    const id = s.data.id;
    if (!active.has(id)) active.set(id, new Set());
    active.get(id).add(s);
    s.on('disconnect', () => {
      active.get(id)?.delete(s);
      if (!active.get(id)?.size) {
        active.delete(id);
        update(id);
      }
    });
    s.onAny(() => s.disconnect(true));
    update(id).then(() => refresh(s));
  });
  let busy = false;
  const tick = setInterval(async () => {
    if (busy) return;
    busy = true;
    try {
      await Promise.all(queues.values());
      if (!queues.size) await presence.sweep(online, publish);
      for (const sockets of active.values()) for (const s of sockets) await refresh(s);
    } catch {
      console.error('SINCRONIZACION');
    } finally {
      busy = false;
    }
  }, 750);
  return async () => {
    stopping = true;
    clearInterval(tick);
    io.close();
    await Promise.all(queues.values());
    await stop();
  };
}
module.exports = { attach };
