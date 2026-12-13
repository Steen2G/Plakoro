const AttackService = require('../services/AttackService');


// ==================================================
// CATALOGO DE ERRORES
// ==================================================

const ERRORES = {

    ID_USUARIO_INVALIDO: {
        status: 400,
        mensaje: 'El identificador del usuario no es válido.'
    },

    ID_PERSONAJE_INVALIDO: {
        status: 400,
        mensaje: 'El identificador del personaje no es válido.'
    },

    ID_PERFIL_INVALIDO: {
        status: 400,
        mensaje: 'El identificador del perfil no es válido.'
    },

    ID_ATAQUE_INVALIDO: {
        status: 400,
        mensaje: 'El identificador del ataque no es válido.'
    },

    CANTIDAD_ATAQUES_INVALIDA: {
        status: 400,
        mensaje: 'Debes seleccionar exactamente cuatro ataques.'
    },

    ATAQUES_DUPLICADOS: {
        status: 400,
        mensaje: 'No puedes equipar ataques duplicados.'
    },

    PERSONAJE_NO_DISPONIBLE: {
        status: 404,
        mensaje: 'El personaje no existe o no está disponible.'
    },

    PERFIL_NO_DISPONIBLE: {
        status: 404,
        mensaje: 'El perfil no existe o no está disponible.'
    },

    ATAQUE_NO_DISPONIBLE: {
        status: 404,
        mensaje: 'El ataque no existe o no está disponible.'
    },

    ATAQUE_NO_ES_FAVORITO: {
        status: 404,
        mensaje: 'El ataque no se encuentra entre tus favoritos.'
    },

    USUARIO_EN_PARTIDA: {
        status: 409,
        mensaje: 'No puedes modificar tus ataques durante una partida.'
    },

    ATAQUE_YA_ES_FAVORITO: {
        status: 409,
        mensaje: 'El ataque ya se encuentra entre tus favoritos.'
    },

    ATAQUES_NO_DISPONIBLES: {
        status: 422,
        mensaje: 'Uno o más ataques no están disponibles para este personaje.'
    }

};


// ==================================================
// MANEJADOR CENTRALIZADO DE ERRORES
// ==================================================

function manejarError(res, error, contexto) {

    const errorControlado = Object.hasOwn(
        ERRORES,
        error.message
    ) ? ERRORES[error.message] : null;

    if (errorControlado) {

        const respuesta = {
            estado: 'ERROR',
            codigo: error.message,
            mensaje: errorControlado.mensaje
        };

        if (error.detalles) {
            respuesta.detalles = error.detalles;
        }

        return res
            .status(errorControlado.status)
            .json(respuesta);

    }

    console.error(
        `Error en ${contexto}:`,
        'ERROR_INTERNO'
    );

    return res.status(500).json({
        estado: 'ERROR',
        codigo: 'ERROR_INTERNO',
        mensaje: 'Ocurrió un error interno en el servidor.'
    });

}


// ==================================================
// 1. CONSULTAR CATALOGO GENERAL DE ATAQUES
// ==================================================

async function listarCatalogo(req, res) {

    try {

        const ataques =
            await AttackService.obtenerCatalogoAtaques();

        return res.status(200).json({
            estado: 'OK',
            total: ataques.length,
            ataques
        });

    } catch (error) {

        return manejarError(
            res,
            error,
            'listarCatalogo'
        );

    }

}


// ==================================================
// 2. CONSULTAR ATAQUES DE UN PERSONAJE
// ==================================================

async function listarAtaquesPersonaje(req, res) {

    try {

        const { id_pj } = req.params;

        const resultado =
            await AttackService.obtenerAtaquesPersonaje(
                id_pj
            );

        return res.status(200).json({
            estado: 'OK',
            ...resultado
        });

    } catch (error) {

        return manejarError(
            res,
            error,
            'listarAtaquesPersonaje'
        );

    }

}


// ==================================================
// 3. CONSULTAR ATAQUES EQUIPADOS EN UN PERFIL
// ==================================================

async function listarAtaquesPerfil(req, res) {

    try {

        const idUsuario = req.usuario.id_usuario;
        const { id_perfil } = req.params;

        const resultado =
            await AttackService.obtenerAtaquesPerfil(
                idUsuario,
                id_perfil
            );

        return res.status(200).json({
            estado: 'OK',
            ...resultado
        });

    } catch (error) {

        return manejarError(
            res,
            error,
            'listarAtaquesPerfil'
        );

    }

}


// ==================================================
// 4. CONFIGURAR ATAQUES DE UN PERFIL
// ==================================================

async function modificarAtaquesPerfil(req, res) {

    try {

        const idUsuario = req.usuario.id_usuario;
        const { id_perfil } = req.params;

        const { ataques } = req.body || {};

        const resultado =
            await AttackService.configurarAtaquesPerfil(
                idUsuario,
                id_perfil,
                ataques
            );

        return res.status(200).json({
            estado: 'OK',
            mensaje: 'Ataques configurados correctamente.',
            ...resultado
        });

    } catch (error) {

        return manejarError(
            res,
            error,
            'modificarAtaquesPerfil'
        );

    }

}


// ==================================================
// 5. CONSULTAR ATAQUES FAVORITOS
// ==================================================

async function listarFavoritos(req, res) {

    try {

        const idUsuario = req.usuario.id_usuario;

        const ataques =
            await AttackService.obtenerAtaquesFavoritos(
                idUsuario
            );

        return res.status(200).json({
            estado: 'OK',
            total: ataques.length,
            ataques
        });

    } catch (error) {

        return manejarError(
            res,
            error,
            'listarFavoritos'
        );

    }

}


// ==================================================
// 6. AGREGAR ATAQUE A FAVORITOS
// ==================================================

async function agregarFavorito(req, res) {

    try {

        const idUsuario = req.usuario.id_usuario;
        const { id_ataque } = req.params;

        const resultado =
            await AttackService.agregarAtaqueFavorito(
                idUsuario,
                id_ataque
            );

        return res.status(201).json({
            estado: 'OK',
            mensaje: 'Ataque agregado a favoritos.',
            ataque: resultado
        });

    } catch (error) {

        return manejarError(
            res,
            error,
            'agregarFavorito'
        );

    }

}


// ==================================================
// 7. ELIMINAR ATAQUE DE FAVORITOS
// ==================================================

async function eliminarFavorito(req, res) {

    try {

        const idUsuario = req.usuario.id_usuario;
        const { id_ataque } = req.params;

        const resultado =
            await AttackService.eliminarAtaqueFavorito(
                idUsuario,
                id_ataque
            );

        return res.status(200).json({
            estado: 'OK',
            mensaje: 'Ataque eliminado de favoritos.',
            ataque: resultado
        });

    } catch (error) {

        return manejarError(
            res,
            error,
            'eliminarFavorito'
        );

    }

}


// ==================================================
// EXPORTACIONES
// ==================================================

module.exports = {

    listarCatalogo,

    listarAtaquesPersonaje,

    listarAtaquesPerfil,

    modificarAtaquesPerfil,

    listarFavoritos,

    agregarFavorito,

    eliminarFavorito

};