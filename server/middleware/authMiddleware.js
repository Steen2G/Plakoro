const sessions = require('../services/Sessions');
const jwt = require('jsonwebtoken');
const pool = require('../database/connection');

const errores = {
    TOKEN_REQUERIDO: [401, 'Se requiere un token de autenticación.'],
    TOKEN_INVALIDO: [401, 'Token de autenticación no válido.'],
    TOKEN_EXPIRADO: [401, 'El token ha expirado. Inicia sesión nuevamente.'],
    USUARIO_NO_AUTENTICADO: [401, 'Token de autenticación no válido.'],
    USUARIO_SUSPENDIDO: [403, 'La cuenta se encuentra suspendida.'],
    ESTADO_NO_PERMITIDO: [403, 'Acceso no permitido.'],
    AUTENTICACION_NO_DISPONIBLE: [503, 'El servicio de autenticación no está disponible.'],
    ERROR_INTERNO: [500, 'Ocurrió un error interno de autenticación.']
};

const erroresConexion = new Set([
    'ECONNREFUSED', 'ECONNRESET', 'ETIMEDOUT', 'EPIPE', 'EHOSTUNREACH', 'ENETUNREACH',
    'ENOTFOUND', 'EAI_AGAIN', 'PROTOCOL_CONNECTION_LOST', 'PROTOCOL_SEQUENCE_TIMEOUT',
    'ER_CON_COUNT_ERROR', 'ER_TOO_MANY_USER_CONNECTIONS', 'ER_SERVER_SHUTDOWN',
    'ER_ACCESS_DENIED_ERROR', 'ER_DBACCESS_DENIED_ERROR', 'ER_BAD_DB_ERROR'
]);

function denegar(res, codigo) {
    const [estado, mensaje] = errores[codigo];
    return res.status(estado).json({ estado: 'ERROR', mensaje });
}

function contenidoValido(datos) {
    return datos !== null && typeof datos === 'object' && !Array.isArray(datos) &&
        Number.isInteger(datos.id_usuario) && datos.id_usuario > 0 && datos.id_usuario <= 2147483647 &&
        typeof datos.nombre_usuario === 'string' && datos.nombre_usuario.trim().length > 0 &&
        Array.isArray(datos.roles) && datos.roles.every(rol => typeof rol === 'string' && rol.trim()) &&
        Number.isSafeInteger(datos.exp);
}

async function verificarToken(req, res, next) {
    const cookie = sessions.cookie(req.headers);
    if (cookie === null || (cookie && req.headers.authorization !== undefined)) return denegar(res, 'TOKEN_INVALIDO');
    const authorization = cookie ? 'Bearer ' + cookie : req.headers.authorization;
    // Node puede conservar solo la primera cabecera Authorization en req.headers.
    if (req.headersDistinct?.authorization?.length > 1) {
        return denegar(res, 'TOKEN_INVALIDO');
    }
    if (!authorization) return denegar(res, 'TOKEN_REQUERIDO');
    if (typeof authorization !== 'string' || authorization.length > 4103 || !/^Bearer [^\s,]+$/.test(authorization)) {
        return denegar(res, 'TOKEN_INVALIDO');
    }

    if (!process.env.JWT_SECRET) return denegar(res, 'ERROR_INTERNO');
    let datos;
    try {
        datos = jwt.verify(authorization.slice(7), process.env.JWT_SECRET, { algorithms: ['HS256'] });
    } catch (error) {
        if (error instanceof jwt.TokenExpiredError) return denegar(res, 'TOKEN_EXPIRADO');
        if (error instanceof jwt.JsonWebTokenError) return denegar(res, 'TOKEN_INVALIDO');
        return denegar(res, 'ERROR_INTERNO');
    }
    if (!contenidoValido(datos)) return denegar(res, 'TOKEN_INVALIDO');

    try {
        const hash = sessions.digest(authorization.slice(7));
        if (!sessions.valid(hash, datos.id_usuario)) return denegar(res, 'TOKEN_INVALIDO');
        // LEFT JOIN conserva las cuentas activas sin roles asignados.
        const [filas] = await pool.execute(
            `SELECT u.id_usuario, u.nombre_usuario, u.estado, r.nombre_rol
             FROM usuarios u
             LEFT JOIN usuario_rol ur ON ur.id_usuario = u.id_usuario
             LEFT JOIN roles r ON r.id_rol = ur.id_rol
             WHERE u.id_usuario = ?
             ORDER BY r.id_rol`,
            [datos.id_usuario]
        );

        const usuario = filas[0];
        if (!usuario) return denegar(res, 'USUARIO_NO_AUTENTICADO');
        if (usuario.estado === 'SUSPENDIDO') return denegar(res, 'USUARIO_SUSPENDIDO');
        if (usuario.estado !== 'ACTIVO') return denegar(res, 'ESTADO_NO_PERMITIDO');

        if (!sessions.valid(hash, usuario.id_usuario) ||
            (req.headers['x-plakoro-user'] && req.headers['x-plakoro-user'] !== String(usuario.id_usuario)))
            return denegar(res, 'TOKEN_INVALIDO');
        req.sessionHash = hash;
        req.expires = datos.exp * 1000;
        req.usuario = {
            id_usuario: usuario.id_usuario,
            nombre_usuario: usuario.nombre_usuario,
            roles: filas.map(fila => fila.nombre_rol).filter(rol => rol !== null)
        };
    } catch (error) {
        const codigo = erroresConexion.has(error.code) || error.fatal === true
            ? 'AUTENTICACION_NO_DISPONIBLE' : 'ERROR_INTERNO';
        return denegar(res, codigo);
    }

    return next();
}

module.exports = { verificarToken };
