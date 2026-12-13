
if (require.main === module) require('dotenv').config();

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

app.use(cors({
    origin: process.env.CLIENT_ORIGIN
}));

app.use(express.json());


// ==================================================
// MANEJO DE ERRORES JSON PARA ENEKORO
// ==================================================

const erroresJsonDados = Object.freeze({

    'entity.parse.failed': [
        400,
        'El cuerpo de la solicitud no contiene JSON válido.'
    ],

    'request.aborted': [
        400,
        'La solicitud fue interrumpida antes de completarse.'
    ],

    'request.size.invalid': [
        400,
        'La longitud del cuerpo de la solicitud no es válida.'
    ],

    'entity.too.large': [
        413,
        'El cuerpo de la solicitud supera el tamaño permitido.'
    ],

    'encoding.unsupported': [
        415,
        'La codificación del cuerpo de la solicitud no está permitida.'
    ],

    'charset.unsupported': [
        415,
        'El conjunto de caracteres de la solicitud no está permitido.'
    ]

});


function manejarErrorJsonDados(error, req, res, next) {

    if (res.headersSent) {
        return next(error);
    }

    const tipo = error?.type;

    if (
        typeof tipo === 'string' &&
        Object.hasOwn(erroresJsonDados, tipo)
    ) {

        const [estadoHttp, mensaje] =
            erroresJsonDados[tipo];

        return res.status(estadoHttp).json({

            estado: 'ERROR',

            codigo: 'CONFIGURACION_DADOS_INVALIDA',

            mensaje

        });

    }

    console.error(
        '[Plakoro]',
        'Procesamiento JSON de Enekoro',
        'ERROR_INTERNO'
    );

    return res.status(500).json({

        estado: 'ERROR',

        codigo: 'ERROR_INTERNO',

        mensaje: 'Ocurrió un error interno al procesar la solicitud.'

    });

}


app.use(
    '/api/dados',
    manejarErrorJsonDados
);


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

if (require.main === module) app.listen(PORT, () => {

    console.log(
        `Servidor Plakoro activo en http://localhost:${PORT}`
    );

});
