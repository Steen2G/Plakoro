const { Server } = require('socket.io');
const { valid } = require('./Sessions');
const { local, limiter } = require('../middleware/limits');
const { verificarToken } = require('../middleware/authMiddleware');
const rooms = require('./RoomService');
const presence = require('./Presence');
const { room, timeline } = require('../utils/Coordinar');
function auth(socket) {
  const token = socket.handshake.auth?.token;
  const headers = {
    cookie: socket.request.headers.cookie,
    'x-plakoro-user': socket.handshake.auth?.user,
  };
  if (token !== undefined) {
    if (typeof token !== 'string' || token.length > 4096) throw Error('JWT');
    headers.authorization = 'Bearer ' + token;
  }
  const req = { headers };
  return new Promise((resolve, reject) => {
    const fail = () => reject(Error('JWT'));
    verificarToken(req, { status: () => ({ json: fail }) }, () => {
      socket.data.exp = req.expires;
      socket.data.hash = req.sessionHash;
      resolve(req.usuario.id_usuario);
    }).catch(fail);
  });
}
async function attach(app, http) {
  const stop = await presence.boot();
  const allow = limiter(180);
  const io = new Server(http, {
    maxHttpBufferSize: 8192,
    pingInterval: 5000,
    pingTimeout: 5000,
    connectTimeout: 5000,
    allowRequest: (req, cb) =>
      cb(null, local(req) && allow(req.socket.remoteAddress) && io.engine.clientsCount < 128),
  });
  const active = new Map();
  const order = timeline();
  const online = (id) =>
    [...(active.get(id) || [])].some((s) => s.connected && s.data.exp > Date.now());
  const send = (s, k, v) => {
    try {
      s.emit(k, v);
      return true;
    } catch {
      console.error('EMISION_FALLIDA');
    }
  };
  async function refresh(s, view = {}) {
    try {
      const id = await auth(s);
      // El barrido exclusivo agrupa sockets por cuenta. Revalidar cada sesión,
      // compartir la lectura únicamente dentro de su grupo y de este barrido.
      if (view.id !== id) {
        view.data = await rooms.run(id, 'actual');
        view.id = id;
      }
      const data = view.data;
      const value = require('node:crypto')
        .createHash('sha256')
        .update(JSON.stringify(data))
        .digest('hex');
      if (
        s.connected &&
        s.data.exp > Date.now() &&
        valid(s.data.hash, id) &&
        s.data.last !== value
      ) {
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
  async function publish(result) {
    if (!result?.id_ganador) return;
    for (const recipient of result.participantes ?? [result.id_ganador])
      for (const s of active.get(recipient) || []) {
        try {
          const id = await auth(s);
          if (s.connected && s.data.exp > Date.now() && id === recipient && valid(s.data.hash, id))
            send(s, 'resultado', result);
        } catch {
          s.disconnect(true);
        }
      }
  }
  app.locals.live = {
    revoke(id, hash) {
      for (const s of active.get(id) || []) if (!hash || hash === s.data.hash) s.disconnect(true);
    },
    online,
    publish,
    request: order.request,
  };
  io.use(async (s, next) => {
    try {
      s.data.id = await auth(s);

      if (s.data.exp <= Date.now() || (active.get(s.data.id)?.size || 0) >= 12) throw Error();
      next();
    } catch {
      next(Error('ACCESO_DENEGADO'));
    }
  });
  let stopping = false;
  function update(id, socket) {
    if (stopping) return;
    const t = Date.now(),
      on = online(id);
    order
      .exclusive(async () => {
        const result = await room(id, {}, (x) =>
          presence.sync(
            x,
            (u) => (u === id ? on : !!x.ms.find((m) => m.id_usuario === u)?.conectado),
            t,
          ),
        );
        await publish(result);
        if (socket?.connected) await refresh(socket);
      })
      .catch((e) => {
        if (e.status === 403) socket?.disconnect(true);
        else console.error('PRESENCIA');
      });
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
    update(id, s);
  });
  let busy = false;
  const tick = setInterval(async () => {
    if (busy) return;
    busy = true;
    try {
      // Congelar instante y conexiones juntos antes de esperar MySQL.
      const observed = Date.now();
      const connected = new Set([...active.keys()].filter(online));
      const views = [...active.values()].flatMap((group) => [...group]);
      await order.exclusive(async () => {
        await presence.sweep((id) => connected.has(id), publish, null, observed);
        const view = {};
        for (const s of views) if (s.connected) await refresh(s, view);
      });
    } catch {
      console.error('SINCRONIZACION');
    } finally {
      busy = false;
    }
  }, 750);
  return async () => {
    stopping = true;
    clearInterval(tick);
    await io.close();
    await order.exclusive(() => {});
    await stop();
  };
}
module.exports = { attach };
