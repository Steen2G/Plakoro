if (require.main === module) require('dotenv').config({ quiet: true });

const express = require('express');
const cors = require('cors');

// ==================================================
// IMPORTAR RUTAS
// ==================================================

const healthRoutes = require('./routes/healthRoutes');
const authRoutes = require('./routes/authRoutes');
const characterRoutes = require('./routes/characterRoutes');
const attackRoutes = require('./routes/attackRoutes');
const diceRoutes = require('./routes/diceRoutes');

// ==================================================
// CONFIGURACION DEL SERVIDOR
// ==================================================

const app = express();
const PORT = process.env.PORT || 3000;

// ==================================================
// MIDDLEWARES GENERALES
// ==================================================

app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN,
  }),
);

app.disable('x-powered-by');
app.use((req, res, next) => {
  if (!/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(req.headers.host || ''))
    return res.sendStatus(403);
  next();
});
const attempts = new Map();
app.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  res.set(
    'Content-Security-Policy',
    "default-src 'self'; connect-src 'self' ws://127.0.0.1:* ws://localhost:*; frame-ancestors 'none'; object-src 'none'; base-uri 'none'" +
      (req.path.startsWith('/juego/') ? "; img-src 'self' data:" : ''),
  );
  if (req.method !== 'GET') {
    const sensitive = ['/api/salas/ingresar', '/api/auth/login', '/api/auth/register'].includes(
      req.path.toLowerCase().replace(/\/$/, ''),
    );
    const key = req.ip + ':' + sensitive;
    const now = Date.now();
    const list = (attempts.get(key) || []).filter((t) => t > now - 60000);
    if (list.length >= (sensitive ? 30 : 300))
      return res.status(429).json({ estado: 'ERROR', codigo: 'LIMITE' });
    list.push(now);
    attempts.set(key, list);
  }
  next();
});
app.use(express.json({ limit: '32kb' }));
app.get('/juego/phaser.js', (req, res) =>
  res.sendFile(require('path').join(__dirname, 'node_modules/phaser/dist/phaser.min.js')),
);
app.use(express.static(require('path').join(__dirname, 'public')));

// ==================================================
// MANEJO DE ERRORES JSON PARA ENEKORO
// ==================================================

const erroresJsonDados = Object.freeze({
  'entity.parse.failed': [400, 'El cuerpo de la solicitud no contiene JSON válido.'],

  'request.aborted': [400, 'La solicitud fue interrumpida antes de completarse.'],

  'request.size.invalid': [400, 'La longitud del cuerpo de la solicitud no es válida.'],

  'entity.too.large': [413, 'El cuerpo de la solicitud supera el tamaño permitido.'],

  'encoding.unsupported': [415, 'La codificación del cuerpo de la solicitud no está permitida.'],

  'charset.unsupported': [415, 'El conjunto de caracteres de la solicitud no está permitido.'],
});

function manejarErrorJsonDados(error, req, res, next) {
  if (res.headersSent) {
    return next(error);
  }

  const tipo = error?.type;

  if (typeof tipo === 'string' && Object.hasOwn(erroresJsonDados, tipo)) {
    const [estadoHttp, mensaje] = erroresJsonDados[tipo];

    return res.status(estadoHttp).json({
      estado: 'ERROR',

      codigo: 'CONFIGURACION_DADOS_INVALIDA',

      mensaje,
    });
  }

  console.error('[Plakoro]', 'Procesamiento JSON de Enekoro', 'ERROR_INTERNO');

  return res.status(500).json({
    estado: 'ERROR',

    codigo: 'ERROR_INTERNO',

    mensaje: 'Ocurrió un error interno al procesar la solicitud.',
  });
}

app.use('/api/dados', manejarErrorJsonDados);

// ==================================================
// REGISTRO DE RUTAS
// ==================================================

app.use('/api/health', healthRoutes);

app.use('/api/auth', authRoutes);

app.use('/api/personajes', characterRoutes);

app.use('/api/ataques', attackRoutes);

app.use('/api/dados', diceRoutes);

// ==================================================
// INICIAR SERVIDOR
// ==================================================

module.exports = app;

app.use('/api/salas', require('./routes/salas'));
app.use((err, req, res, next) => {
  res
    .status(err.status === 413 ? 413 : err.status === 400 ? 400 : 500)
    .json({ estado: 'ERROR', codigo: 'SOLICITUD_INVALIDA' });
});
if (require.main === module) {
  const http = require('http').createServer(app);
  require('./services/Live')
    .attach(app, http)
    .then((stop) => {
      http.listen(Number(PORT), '127.0.0.1', () => console.log('Plakoro local ' + http.address().port));
      for (const signal of ['SIGINT', 'SIGTERM'])
        process.once(signal, () => stop().finally(() => process.exit()));
    })
    .catch((e) => {
      console.error('ARRANQUE', e.errno || 'ERROR');
      process.exit(1);
    });
}
