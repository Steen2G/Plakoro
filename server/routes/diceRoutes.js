
/**
 * PLAKORO - DiceRoutes
 *
 * Rutas HTTP para la consulta, configuracion
 * y restablecimiento de los Enekoro.
 */

const express = require('express');

const {
    listarDadosPersonaje,
    listarDadosPredeterminados,
    listarDadosPerfil,
    modificarDadosPerfil,
    restablecerDadosPerfil
} = require('../controllers/diceController');

const {
    verificarToken
} = require('../middleware/authMiddleware');

const router = express.Router();


// ==================================================
// AUTENTICACION OBLIGATORIA
// ==================================================

router.use(verificarToken);

// express.json omite tipos no JSON. No confundir un cuerpo omitido con un POST vacío.
router.use((req, res, next) => {
    const conCuerpo = req.headers['transfer-encoding'] !== undefined ||
        Number(req.headers['content-length']) > 0;
    if (conCuerpo && (req.method === 'POST' || req.method === 'PUT') &&
        (!req.is('application/json') || req.body === undefined)) {
        return res.status(415).json({
            estado: 'ERROR',
            codigo: 'CONFIGURACION_DADOS_INVALIDA',
            mensaje: 'El cuerpo debe utilizar application/json.'
        });
    }
    return next();
});


// ==================================================
// DADOS POR PERSONAJE
// ==================================================

router.get(
    '/personaje/:id_pj',
    listarDadosPersonaje
);

router.get(
    '/personaje/:id_pj/predeterminados',
    listarDadosPredeterminados
);


// ==================================================
// DADOS EQUIPADOS DEL PERFIL
// ==================================================

router.get(
    '/perfil/:id_perfil',
    listarDadosPerfil
);

router.put(
    '/perfil/:id_perfil',
    modificarDadosPerfil
);


// ==================================================
// RESTABLECIMIENTO DE DADOS
// ==================================================

router.post(
    '/perfil/:id_perfil/restablecer',
    restablecerDadosPerfil
);


// ==================================================
// EXPORTACION
// ==================================================

module.exports = router;
