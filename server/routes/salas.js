const router = require('express').Router();
const { verificarToken } = require('../middleware/authMiddleware');
const { check } = require('../utils/Coordinar');
const { run } = require('../services/RoomService');
const required = {
  tirar: ['sala', 'partida', 'turno', 'version'],
  declarar: ['sala', 'partida', 'turno', 'version', 'posicion'],
  crear: [],
  ingresar: ['codigo'],
  perfil: ['sala', 'perfil'],
  preparar: ['sala', 'listo'],
  iniciar: ['sala', 'numero'],
  salir: ['sala', 'numero'],
  cerrar: ['sala', 'numero'],
  rendirse: ['sala', 'partida'],
  abandonar: ['sala', 'partida'],
};
const reads = {
  actual: [],
  historial: ['sala'],
  partida: ['sala', 'partida'],
  eventos: ['sala', 'partida'],
};
function validate(action, data, get) {
  const fields = (get ? reads : required)[action];
  const optional =
    action === 'historial'
      ? ['antes', 'limite']
      : action === 'eventos'
        ? ['fecha', 'evento', 'limite']
        : [];
  const valid = (v) => check(v, 400, 'DATOS_INVALIDOS');
  valid(
    data &&
      typeof data === 'object' &&
      !Array.isArray(data) &&
      fields.every((f) => Object.hasOwn(data, f)),
  );
  const a = {};
  for (const [key, value] of Object.entries(data)) {
    valid(fields.includes(key) || optional.includes(key));
    if (key === 'listo') valid(typeof value === 'boolean');
    else if (key === 'fecha')
      valid(
        typeof value === 'string' &&
          /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d\.\d{6}$/.test(value) &&
          Number.isFinite(Date.parse(value.replace(' ', 'T') + 'Z')),
      );
    else if (key === 'evento') valid(typeof value === 'string' && /^[1-9]\d{0,18}$/.test(value));
    else if (key !== 'codigo' && !(key === 'perfil' && value === null)) {
      if (get) valid(typeof value === 'string' && /^[1-9]\d{0,9}$/.test(value));
      const n = get ? Number(value) : value;
      valid(
        Number.isInteger(n) &&
          n <= 2147483647 &&
          (n > 0 || (n === 0 && (key === 'version' || (key === 'numero' && action !== 'iniciar')))),
      );
      a[key] = n;
      continue;
    }
    a[key] = value;
  }
  valid(!!a.fecha === !!a.evento);
  return a;
}
router.use(verificarToken);
for (const [get, schema] of [
  [true, reads],
  [false, required],
])
  for (const action of Object.keys(schema)) {
    router[get ? 'get' : 'post']('/' + action, async (req, res) => {
      try {
        const a = validate(action, get ? req.query : req.body, get);
        const live = req.app.locals.live;
        const perform = async () => {
          check(
            require('../services/Sessions').valid(req.sessionHash, req.usuario.id_usuario),
            401,
            'SESION_INVALIDA',
          );
          const data = await run(req.usuario.id_usuario, action, a, live?.online);
          if (!get) {
            try {
              await live?.publish(data);
            } catch {
              console.error('EMISION_FALLIDA');
            }
          }
          if (action === 'actual') res.set('X-Plakoro-Time', String(Date.now()));
          res.json({ estado: 'OK', datos: data });
        };
        await (live ? live.request(perform) : perform());
      } catch (e) {
        const status = e.publicCode ? e.status : 500;
        if (status === 500) console.error('SALAS', e.errno || 'INTERNO');
        res.status(status).json({ estado: 'ERROR', codigo: e.publicCode || 'ERROR_INTERNO' });
      }
    });
  }
module.exports = router;
