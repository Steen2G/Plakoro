if (require.main === module) require('dotenv').config({ quiet: true });

const express = require('express');
const { local, bounded, limiter } = require('./middleware/limits');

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
const runtime = require('./config/runtime');
if (runtime.beta) app.set('trust proxy', (ip, hop) => hop === 0 && ip === runtime.host);

// ==================================================
// MIDDLEWARES GENERALES
// ==================================================

app.disable('x-powered-by');
const sensitiveLimit = limiter(30),
  writes = limiter(300),
  reads = limiter(6000);
app.use((req, res, next) => {
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('Referrer-Policy', 'no-referrer');
  res.set('Cross-Origin-Resource-Policy', 'same-origin');
  res.set('Cache-Control', 'no-store');
  if (!local(req)) return res.status(403).json({ estado: 'ERROR', codigo: 'ORIGEN' });
  res.set(
    'Content-Security-Policy',
    "default-src 'self'; connect-src 'self' " +
      (runtime.beta && req.secure ? 'wss://' : 'ws://') +
      req.headers.host +
      "; frame-ancestors 'none'; object-src 'none'; base-uri 'none'" +
      (req.path.startsWith('/juego/') ? "; img-src 'self' data:" : ''),
  );
  const sensitive = /^\/api\/(salas\/ingresar|auth\/(login|register))\/?$/i.test(req.path);
  const limit = ['GET', 'HEAD'].includes(req.method) ? reads : sensitive ? sensitiveLimit : writes;
  if (!limit(runtime.client(req)))
    return res.status(429).json({ estado: 'ERROR', codigo: 'LIMITE' });
  next();
});
app.use(express.json({ limit: '32kb', inflate: false }));
app.use((req, res, next) =>
  bounded(req.body) ? next() : res.status(400).json({ estado: 'ERROR', codigo: 'DATOS_INVALIDOS' }),
);
app.get('/juego/phaser.js', (req, res) =>
  res.sendFile(require('path').join(__dirname, 'node_modules/phaser/dist/phaser.min.js')),
);
if (runtime.beta) {
  app.get('/', (req, res) => res.redirect('/juego/'));
  app.use('/juego', express.static(require('path').join(__dirname, 'public/juego')));
} else app.use(express.static(require('path').join(__dirname, 'public')));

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
  if (runtime.beta) throw Error('Usar scripts/ops/Start-Beta.ps1');
  const http = require('http').createServer(app);
  require('./services/Live')
    .attach(app, http)
    .then((stop) => {
      http.listen(runtime.port, runtime.host, () =>
        console.log('Plakoro local ' + http.address().port),
      );
      for (const signal of ['SIGINT', 'SIGTERM'])
        process.once(signal, () => stop().finally(() => process.exit()));
    })
    .catch((e) => {
      console.error('ARRANQUE', e.errno || 'ERROR');
      process.exit(1);
    });
}
