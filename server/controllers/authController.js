const sessions = require('../services/Sessions');
const runtime = require('../config/runtime');
function denied(req,res) {
    if (!runtime.beta || runtime.invited(req.headers['x-plakoro-invite'])) return false;
    res.status(403).json({ estado: 'ERROR', mensaje: 'Invitación requerida o incorrecta.' });
    return true;
}
const jwt = require('jsonwebtoken');

const {
    registrarUsuario,
    iniciarSesion: autenticarUsuario,
    obtenerPersonajesUsuario
} = require('../services/AuthService');

async function registrar(req, res) {
    if (denied(req,res)) return;

    try {

        const usuario = await registrarUsuario(req.body);

        return res.status(201).json({
            estado: 'OK',
            mensaje: 'Usuario registrado correctamente.',
            usuario
        });

    } catch (error) {

        const errores = {
            DATOS_INVALIDOS: [400, 'Los datos enviados no son válidos.'],
            NOMBRE_INVALIDO: [400, 'El nombre de usuario debe tener entre 3 y 30 caracteres.'],
            CORREO_INVALIDO: [400, 'El correo electrónico no es válido.'],
            PASSWORD_INVALIDA: [400, 'La contraseña debe tener al menos 8 caracteres y como máximo 72 bytes.'],
            NOMBRE_USUARIO_EXISTENTE: [409, 'El nombre de usuario ya está registrado.'],
            CORREO_EXISTENTE: [409, 'El correo electrónico ya está registrado.'],
            REGISTRO_DUPLICADO: [409, 'El nombre de usuario o correo ya está registrado.'],
            ROL_JUGADOR_NO_EXISTE: [500, 'No está configurado el rol de jugador.']
        };

        const respuesta = errores[error.message];

        if (respuesta) {
            return res.status(respuesta[0]).json({
                estado: 'ERROR',
                mensaje: respuesta[1]
            });
        }

        console.error('Error al registrar usuario:', 'ERROR_INTERNO');

        return res.status(500).json({
            estado: 'ERROR',
            mensaje: 'Ocurrió un error interno al registrar el usuario.'
        });
    }
}


async function login(req, res) {
    if (denied(req,res)) return;

    try {

        const usuario = await autenticarUsuario(req.body);
        
        // Generar token JWT
        const token = jwt.sign(
            {
                id_usuario: usuario.id_usuario,
                nombre_usuario: usuario.nombre_usuario,
                roles: usuario.roles
            },
            process.env.JWT_SECRET,
            {
                jwtid: require('node:crypto').randomUUID(),
                expiresIn: process.env.JWT_EXPIRES_IN || '8h'
            }
        );

        sessions.register(token, sessions.cookie(req.headers));
        res.cookie(sessions.name, token, {
            ...sessions.options(req),
            expires: new Date(jwt.decode(token).exp * 1000)
        });
        return res.status(200).json({
            estado: 'OK',
            mensaje: 'Inicio de sesión correcto.',
            usuario
        });

    } catch (error) {

        if (error.message === 'CREDENCIALES_INVALIDAS') {
            return res.status(401).json({
                estado: 'ERROR',
                mensaje: 'Credenciales incorrectas.'
            });
        }

        if (error.message === 'USUARIO_SUSPENDIDO') {
            return res.status(403).json({
                estado: 'ERROR',
                mensaje: 'La cuenta se encuentra suspendida.'
            });
        }

        console.error('Error al iniciar sesión:', 'ERROR_INTERNO');

        return res.status(500).json({
            estado: 'ERROR',
            mensaje: 'Ocurrió un error interno al iniciar sesión.'
        });
    }
}

async function listarPersonajes(req, res) {

    try {

        const personajes = await obtenerPersonajesUsuario(
            req.usuario.id_usuario
        );

        return res.status(200).json({
            estado: 'OK',
            total: personajes.length,
            personajes
        });

    } catch (error) {

        console.error('Error al consultar personajes:', 'ERROR_INTERNO');

        return res.status(500).json({
            estado: 'ERROR',
            mensaje: 'No fue posible consultar los personajes.'
        });
    }
}

module.exports = {
    registrar,
    login,
    listarPersonajes
};
