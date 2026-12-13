const {
    actualizarMote,
    obtenerCatalogoPersonajes
} = require('../services/CharacterService');

// Modificar el mote de un personaje
async function modificarMote(req, res) {

    try {

        const idUsuario = req.usuario.id_usuario;
        const idPersonaje = req.params.id_pj;
        const { mote } = req.body ?? {};

        const perfil = await actualizarMote(
            idUsuario,
            idPersonaje,
            mote
        );

        return res.status(200).json({
            estado: 'OK',
            mensaje: mote === null
                ? 'Mote eliminado correctamente.'
                : 'Mote actualizado correctamente.',
            perfil
        });

    } catch (error) {

        switch (error.message) {

            case 'PERSONAJE_INVALIDO':
                return res.status(400).json({
                    estado: 'ERROR',
                    mensaje: 'Identificador de personaje inválido.'
                });

            case 'MOTE_INVALIDO':
                return res.status(400).json({
                    estado: 'ERROR',
                    mensaje: 'El mote debe ser una cadena de texto o null.'
                });

            case 'LONGITUD_MOTE_INVALIDA':
                return res.status(400).json({
                    estado: 'ERROR',
                    mensaje: 'El mote debe contener entre 1 y 60 caracteres.'
                });

            case 'PERSONAJE_NO_DISPONIBLE':
                return res.status(404).json({
                    estado: 'ERROR',
                    mensaje: 'El personaje no está disponible para este usuario.'
                });

            case 'MOTE_PROHIBIDO':
                return res.status(422).json({
                    estado: 'ERROR',
                    mensaje: 'El mote contiene palabras no permitidas.'
                });

            case 'MODERACION_NO_DISPONIBLE':
                return res.status(503).json({
                    estado: 'ERROR',
                    mensaje: 'El servicio de moderación no está disponible. Intenta nuevamente más tarde.'
                });

            default:

                console.error(
                    'Error al modificar mote:',
                    'ERROR_INTERNO'
                );

                return res.status(500).json({
                    estado: 'ERROR',
                    mensaje: 'No fue posible actualizar el mote.'
                });
        }
    }
}

// Consultar catálogo completo de personajes
async function listarCatalogo(req, res) {

    try {

        const idUsuario = req.usuario.id_usuario;

        const personajes = await obtenerCatalogoPersonajes(
            idUsuario
        );

        const desbloqueados = personajes.filter(
            personaje => personaje.desbloqueado
        ).length;

        const bloqueados = personajes.length - desbloqueados;

        return res.status(200).json({
            estado: 'OK',
            total: personajes.length,
            desbloqueados,
            bloqueados,
            personajes
        });

    } catch (error) {

        console.error(
            'Error al consultar catálogo:',
            'ERROR_INTERNO'
        );

        return res.status(500).json({
            estado: 'ERROR',
            mensaje: 'No fue posible consultar el catálogo de personajes.'
        });
    }
}

module.exports = {
    modificarMote,
    listarCatalogo
};