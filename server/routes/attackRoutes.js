const express = require('express');

const {
    listarCatalogo,
    listarAtaquesPersonaje,
    listarAtaquesPerfil,
    modificarAtaquesPerfil,
    listarFavoritos,
    agregarFavorito,
    eliminarFavorito
} = require('../controllers/attackController');

const {
    verificarToken
} = require('../middleware/authMiddleware');

const router = express.Router();


// ==================================================
// AUTENTICACION OBLIGATORIA
// ==================================================

router.use(verificarToken);


// ==================================================
// CATALOGO GENERAL
// ==================================================

router.get(
    '/',
    listarCatalogo
);


// ==================================================
// ATAQUES POR PERSONAJE
// ==================================================

router.get(
    '/personaje/:id_pj',
    listarAtaquesPersonaje
);


// ==================================================
// ATAQUES EQUIPADOS
// ==================================================

router.get(
    '/perfil/:id_perfil',
    listarAtaquesPerfil
);

router.put(
    '/perfil/:id_perfil',
    modificarAtaquesPerfil
);


// ==================================================
// ATAQUES FAVORITOS
// ==================================================

router.get(
    '/favoritos',
    listarFavoritos
);

router.post(
    '/favoritos/:id_ataque',
    agregarFavorito
);

router.delete(
    '/favoritos/:id_ataque',
    eliminarFavorito
);


// ==================================================
// EXPORTACION
// ==================================================

module.exports = router;