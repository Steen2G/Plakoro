import { latest } from './model.mjs';
const key = 'plakoro.user';
if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem('plakoro.v1');
export const session = () => sessionStorage.getItem(key);
export const remember = (id) => sessionStorage.setItem(key, String(id));
let dispose,
  offset = NaN;
export const now = () => performance.now() + offset;
export function estimate(headers, sent, received) {
  const stamp = headers.get('X-Plakoro-Time');
  const server = stamp && /^\d{13}$/.test(stamp) ? Number(stamp) : Date.parse(headers.get('date'));
  if (
    !Number.isFinite(server) ||
    server <= 0 ||
    !Number.isFinite(sent) ||
    !Number.isFinite(received) ||
    received < sent
  )
    return NaN;
  return server - (sent + received) / 2;
}
export async function logout(all = false, invalid = false) {
  const user = session();
  if (!invalid && user) {
    const r = await fetch('/api/auth/' + (all ? 'logout-all' : 'logout'), {
      method: 'POST',
      headers: { 'X-Plakoro-User': user },
      signal: AbortSignal.timeout(10000),
    });
    if (!r.ok && r.status !== 401) throw Error('No se pudo cerrar la sesión.');
  }
  dispose?.();
  sessionStorage.removeItem(key);
  location.reload();
}
export async function api(path, data, method = 'POST', { signal, sample, invite } = {}) {
  const user = session(),
    timeout = AbortSignal.timeout(10000),
    sent = performance.now();
  const res = await fetch('/api/' + path, {
    method: data === undefined ? 'GET' : method,
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    headers: {
      ...(invite?{'X-Plakoro-Invite':invite}:{}),
      'Content-Type': 'application/json',
      ...(user ? { 'X-Plakoro-User': user } : {}),
    },
    body: JSON.stringify(data),
  });
  const received = performance.now();
  signal?.throwIfAborted();
  if (
    user &&
    user === session() &&
    (res.status === 401 || (res.status === 403 && ['auth/verify', 'salas/actual'].includes(path)))
  )
    logout(false, true);
  const body = await res.json();
  signal?.throwIfAborted();
  if (!res.ok) throw Error(body.mensaje || body.codigo?.replaceAll('_', ' ') || 'Acceso denegado');
  sample?.(estimate(res.headers, sent, received), received - sent);
  return Object.hasOwn(body, 'datos') ? body.datos : body;
}
export function watch(render, status, error, result) {
  dispose?.();
  const start = latest(),
    socket = io({ auth: { user: session() }, autoConnect: false });
  let timer,
    request,
    closed = false;
  const samples = [];
  function cancel() {
    start();
    clearTimeout(timer);
    request?.abort();
  }
  function schedule() {
    clearTimeout(timer);
    if (!closed) timer = setTimeout(sync, 5000);
  }
  async function sync() {
    if (closed) return;
    cancel();
    const valid = start();
    request = new AbortController();
    let candidate, rtt;
    try {
      const room = await api('salas/actual', undefined, 'GET', {
        signal: request.signal,
        sample: (v, ms) => {
          candidate = v;
          rtt = ms;
        },
      });
      if (valid()) {
        if (Number.isFinite(candidate)) {
          samples.push({ candidate, rtt });
          if (samples.length > 5) samples.shift();
          offset = best(samples);
        }
        render(room);
        status(socket.connected);
      }
    } catch (e) {
      if (valid()) {
        status(false);
        error(e);
      }
    } finally {
      if (valid()) {
        request = null;
        schedule();
      }
    }
  }
  socket
    .on('connect', () => {
      samples.length = 0;
      return sync();
    })
    .on('estado', sync)
    .on('resultado', (b) => {
      if (!closed) {
        result(b);
        return sync();
      }
    });
  socket.on('disconnect', (reason) => {
    if (closed) return;
    cancel();
    status(false);
    if (reason === 'io server disconnect') logout(false, true);
    else schedule();
  });
  socket.on('connect_error', (e) => {
    if (closed) return;
    status(false);
    if (e.message === 'ACCESO_DENEGADO') logout(false, true);
  });
  function visible() {
    if (!document.hidden) {
      samples.length = 0;
      sync();
    }
  }
  globalThis.document?.addEventListener?.('visibilitychange', visible);
  sync.destroy = dispose = () => {
    if (closed) return;
    globalThis.document?.removeEventListener?.('visibilitychange', visible);
    closed = true;
    cancel();
    socket.removeAllListeners?.();
    socket.disconnect?.();
    offset = NaN;
  };
  socket.connect();
  return sync;
}

export function best(samples) {
  return samples.reduce((prev, row) => (row.rtt <= prev.rtt ? row : prev)).candidate;
}
