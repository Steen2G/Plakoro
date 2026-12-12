const jwt = require('jsonwebtoken');

function verificarToken(req, res, next) {

    // Obtener encabezado Authorization
    const authorization = req.headers.authorization;

    if (!authorization || !authorization.startsWith('Bearer ')) {
        return res.status(401).json({
            estado: 'ERROR',
            mensaje: 'Se requiere un token de autenticación.'
        });
    }

    // Extraer token
    const token = authorization.split(' ')[1];

    try {

        // Verificar firma y expiración
        const datosUsuario = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        // Adjuntar información del usuario a la solicitud
        req.usuario = datosUsuario;

        // Continuar con la ruta
        next();

    } catch (error) {

        if (error.name === 'TokenExpiredError') {
            return res.status(401).json({
                estado: 'ERROR',
                mensaje: 'El token ha expirado. Inicia sesión nuevamente.'
            });
        }

        return res.status(401).json({
            estado: 'ERROR',
            mensaje: 'El token de autenticación no es válido.'
        });
    }
}

module.exports = {
    verificarToken
};
