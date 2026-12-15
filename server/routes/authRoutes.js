const express = require('express');
const router = express.Router();

const {
    verificarToken
} = require('../middleware/authMiddleware');

const {
    registrar,
    login,
    listarPersonajes
} = require('../controllers/authController');

// Registro de usuarios
router.post('/register', registrar);

// Inicio de sesión
router.post('/login', login);

// Verificar autenticación
router.get('/verify', verificarToken, (req, res) => {

    res.json({
        estado: 'OK',
        mensaje: 'Token válido. Usuario autenticado.',
        usuario: {
            id_usuario: req.usuario.id_usuario,
            nombre_usuario: req.usuario.nombre_usuario,
            roles: req.usuario.roles
        }
    });

});

// Consultar personajes desbloqueados del usuario
router.get('/personajes', verificarToken, listarPersonajes);

router.post(['/logout', '/logout-all'], verificarToken, require('../services/Sessions').revoke);

module.exports = router;
