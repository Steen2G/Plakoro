const express = require('express');

const {
    modificarMote,
    listarCatalogo
} = require('../controllers/characterController');

const {
    verificarToken
} = require('../middleware/authMiddleware');

const router = express.Router();

// Consultar catálogo completo de personajes
router.get(
    '/',
    verificarToken,
    listarCatalogo
);

// Actualizar o eliminar el mote de un personaje
router.put(
    '/:id_pj/mote',
    verificarToken,
    modificarMote
);

module.exports = router;