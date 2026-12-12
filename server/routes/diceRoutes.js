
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
