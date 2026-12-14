import { latest } from './model.mjs';
const key = 'plakoro.v1';
export const session = () => sessionStorage.getItem(key);
export const remember = (token) => sessionStorage.setItem(key, token);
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
export function logout() {
  dispose?.();
  sessionStorage.removeItem(key);
  location.reload();
}
export async function api(path, data, method = 'POST', { signal, sample } = {}) {
  const token = session(),
    timeout = AbortSignal.timeout(10000),
    sent = performance.now();
  const res = await fetch('/api/' + path, {
    method: data === undefined ? 'GET' : method,
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    },
    body: JSON.stringify(data),
  });
  const received = performance.now();
  signal?.throwIfAborted();
  if (
    token &&
    token === session() &&
    (res.status === 401 || (res.status === 403 && ['auth/verify', 'salas/actual'].includes(path)))
  )
    logout();
  const body = await res.json();
  signal?.throwIfAborted();
  if (!res.ok) throw Error(body.mensaje || body.codigo?.replaceAll('_', ' ') || 'Acceso denegado');
  sample?.(estimate(res.headers, sent, received));
  return Object.hasOwn(body, 'datos') ? body.datos : body;
}
export function watch(render, status, error, result) {
  dispose?.();
  const start = latest(),
    socket = io({ auth: { token: session() }, autoConnect: false });
  let timer,
    request,
    closed = false;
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
    let candidate;
    try {
      const room = await api('salas/actual', undefined, 'GET', {
        signal: request.signal,
        sample: (v) => (candidate = v),
      });
      if (valid()) {
        if (Number.isFinite(candidate)) offset = candidate;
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
    .on('connect', sync)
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
    if (reason === 'io server disconnect') logout();
    else schedule();
  });
  socket.on('connect_error', (e) => {
    if (closed) return;
    status(false);
    if (e.message === 'ACCESO_DENEGADO') logout();
  });
  sync.destroy = dispose = () => {
    if (closed) return;
    closed = true;
    cancel();
    socket.removeAllListeners?.();
    socket.disconnect?.();
    offset = NaN;
  };
  socket.connect();
  return sync;
}
