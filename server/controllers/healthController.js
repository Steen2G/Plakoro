
const pool = require('../database/connection');

async function verificarEstado(req, res) {
    try {
        const [resultado] = await pool.query('SELECT 1 AS conexion');

        res.json({
            estado: 'OK',
            servidor: 'Plakoro API',
            baseDatos: resultado[0].conexion === 1
                ? 'Conectada'
                : 'Desconocida'
        });

    } catch (error) {
        console.error('Error en health check:', 'ERROR_INTERNO');

        res.status(500).json({
            estado: 'ERROR',
            mensaje: 'No se pudo consultar la base de datos.'
        });
    }
}

module.exports = {
    verificarEstado
};
