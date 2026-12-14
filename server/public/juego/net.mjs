import { latest } from './model.mjs';
const key = 'plakoro.v1';
export const session = () => sessionStorage.getItem(key);
export const remember = (token) => sessionStorage.setItem(key, token);
let socket,
  offset = 0;
export const now = () => performance.now() + offset;
export function logout() {
  sessionStorage.removeItem(key);
  socket?.removeAllListeners().disconnect();
  location.reload();
}
export async function api(path, data, method = 'POST') {
  const token = session();
  const res = await fetch('/api/' + path, {
    method: data === undefined ? 'GET' : method,
    signal: AbortSignal.timeout(10000),
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    },
    body: JSON.stringify(data),
  });
  if (token && (res.status === 401 || (res.status === 403 && path === 'auth/verify'))) logout();
  const body = await res.json();
  if (!res.ok) throw Error(body.mensaje || body.codigo?.replaceAll('_', ' ') || 'Acceso denegado');
  if (path === 'salas/actual') offset = Date.parse(res.headers.get('date')) - performance.now();
  return Object.hasOwn(body, 'datos') ? body.datos : body;
}
export function watch(render, status, error, result) {
  const start = latest();
  let timer;
  async function sync() {
    const valid = start();
    clearTimeout(timer);
    try {
      const room = await api('salas/actual');
      if (valid()) {
        render(room);
        status(socket.connected);
      }
    } catch (e) {
      if (valid()) {
        status(false);
        error(e);
      }
    } finally {
      if (valid()) timer = setTimeout(sync, 5000);
    }
  }
  socket = io({ auth: { token: session() }, autoConnect: false });
  socket
    .on('connect', sync)
    .on('estado', sync)
    .on('resultado', (b) => {
      result(b);
      sync();
    });
  socket.on('disconnect', (reason) => {
    start();
    status(false);
    if (reason === 'io server disconnect') logout();
  });
  socket.on('connect_error', (e) => {
    status(false);
    if (e.message === 'ACCESO_DENEGADO') logout();
  });
  socket.connect();
  return sync;
}
