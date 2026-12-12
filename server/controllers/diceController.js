
/**
 * PLAKORO - DiceController
 *
 * Controlador HTTP para la consulta y configuración
 * de los Enekoro de personajes y perfiles.
 */

const DiceService = require('../services/DiceService');


// ==================================================
// CONSTANTES
// ==================================================

const MAX_ID = 2147483647;

const ERRORES = Object.freeze({

    ID_USUARIO_INVALIDO: {
        status: 400,
        mensaje: 'Identificador de usuario inválido.'
    },

    ID_PERSONAJE_INVALIDO: {
        status: 400,
        mensaje: 'Identificador de personaje inválido.'
    },

    ID_PERFIL_INVALIDO: {
        status: 400,
        mensaje: 'Identificador de perfil inválido.'
    },

    CONFIGURACION_DADOS_INVALIDA: {
        status: 400,
        mensaje: 'La configuración de Enekoro no es válida.'
    },

    CANTIDAD_DADOS_INVALIDA: {
        status: 400,
        mensaje: 'Debes configurar exactamente tres Enekoro.'
    },

    DADOS_DUPLICADOS: {
        status: 400,
        mensaje: 'No puedes repetir el número de dado.'
    },

    CANTIDAD_CHIPS_INVALIDA: {
        status: 400,
        mensaje: 'Cada Enekoro debe contener cuatro chips.'
    },

    CHIPS_DUPLICADOS: {
        status: 400,
        mensaje: 'No puedes equipar el mismo chip más de una vez.'
    },

    PERSONAJE_NO_DISPONIBLE: {
        status: 404,
        mensaje: 'El personaje no está disponible.'
    },

    PERFIL_NO_DISPONIBLE: {
        status: 404,
        mensaje: 'El perfil solicitado no está disponible.'
    },

    USUARIO_EN_PARTIDA: {
        status: 409,
        mensaje: 'No puedes modificar los Enekoro durante una partida activa.'
    },

    PERFIL_DADOS_INCOMPLETO: {
        status: 409,
        mensaje: 'No se pudo completar la configuración de Enekoro del perfil.'
    },

    DISTRIBUCION_CHIPS_INVALIDA: {
        status: 422,
        mensaje: 'Cada Enekoro debe contener dos chips circulares y dos cuadrados.'
    },

    CHIPS_NO_DISPONIBLES: {
        status: 422,
        mensaje: 'Uno o más chips seleccionados no están disponibles para este personaje.'
    },

    CARAS_FIJAS_INVALIDAS: {
        status: 500,
        mensaje: 'No se pudo procesar la configuración de Enekoro.'
    },

    PLANTILLA_PREDETERMINADA_INVALIDA: {
        status: 500,
        mensaje: 'No se pudo procesar la configuración de Enekoro.'
    },

    ERROR_INTERNO: {
        status: 500,
        mensaje: 'Ocurrió un error interno al procesar la solicitud.'
    }

});


// ==================================================
// FUNCIONES AUXILIARES
// ==================================================

function exigir(condicion, codigo) {

    if (!condicion) {
        throw new Error(codigo);
    }

}


function esIdValido(valor) {

    return Number.isSafeInteger(valor) &&
        valor > 0 &&
        valor <= MAX_ID;

}


function validarParametroId(valor, codigo) {

    exigir(
        typeof valor === 'string' &&
        /^[0-9]+$/.test(valor),
        codigo
    );

    const numero = Number(valor);

    exigir(
        esIdValido(numero),
        codigo
    );

    return numero;

}


function obtenerIdUsuario(req) {

    const idUsuario = req.usuario?.id_usuario;

    exigir(
        esIdValido(idUsuario),
        'ID_USUARIO_INVALIDO'
    );

    return idUsuario;

}


function esObjetoPlano(valor) {

    if (
        valor === null ||
        typeof valor !== 'object' ||
        Array.isArray(valor)
    ) {
        return false;
    }

    const prototipo = Object.getPrototypeOf(valor);

    return prototipo === Object.prototype ||
        prototipo === null;

}


function contieneSoloCampos(objeto, permitidos) {

    return Object.keys(objeto).every(
        campo => permitidos.includes(campo)
    );

}


// ==================================================
// VALIDACION DEL CUERPO PUT
// ==================================================

function validarCuerpoConfiguracion(body) {

    exigir(
        esObjetoPlano(body) &&
        contieneSoloCampos(body, ['dados']) &&
        Object.hasOwn(body, 'dados') &&
        Array.isArray(body.dados),
        'CONFIGURACION_DADOS_INVALIDA'
    );

    const dados = body.dados;

    exigir(
        dados.length === 3,
        'CANTIDAD_DADOS_INVALIDA'
    );

    for (const dado of dados) {

        exigir(
            esObjetoPlano(dado) &&
            contieneSoloCampos(
                dado,
                ['numero_dado', 'chips']
            ) &&
            Object.hasOwn(dado, 'numero_dado') &&
            [1, 2, 3].includes(dado.numero_dado),
            'CONFIGURACION_DADOS_INVALIDA'
        );

        exigir(
            Object.hasOwn(dado, 'chips') &&
            Array.isArray(dado.chips) &&
            dado.chips.length === 4,
            'CANTIDAD_CHIPS_INVALIDA'
        );

        for (const idChip of dado.chips) {

            exigir(
                esIdValido(idChip),
                'CONFIGURACION_DADOS_INVALIDA'
            );

        }

    }

    return dados;

}


// ==================================================
// VALIDACION DEL CUERPO POST
// ==================================================

function validarCuerpoRestablecimiento(body) {

    exigir(
        body === undefined ||
        (
            esObjetoPlano(body) &&
            Object.keys(body).length === 0
        ),
        'CONFIGURACION_DADOS_INVALIDA'
    );

}


// ==================================================
// RESPUESTAS HTTP
// ==================================================

function responderExito(res, datos) {

    return res.status(200).json({
        estado: 'OK',
        datos
    });

}


function manejarError(res, error, operacion) {

    const codigoOriginal = error?.message;

    const conocido =
        typeof codigoOriginal === 'string' &&
        Object.hasOwn(ERRORES, codigoOriginal);

    const codigo = conocido
        ? codigoOriginal
        : 'ERROR_INTERNO';

    const respuesta = ERRORES[codigo];

    if (respuesta.status === 500) {

        // Registrar únicamente información controlada.
        // No exponer SQL, credenciales, tokens ni trazas.

        console.error(
            '[DiceController]',
            operacion,
            codigo
        );

    }

    return res.status(respuesta.status).json({
        estado: 'ERROR',
        codigo: respuesta.status === 500
            ? 'ERROR_INTERNO'
            : codigo,
        mensaje: respuesta.mensaje
    });

}


// ==================================================
// 1. CONSULTAR DADOS DE UN PERSONAJE
// ==================================================

async function listarDadosPersonaje(req, res) {

    try {

        obtenerIdUsuario(req);

        const idPj = validarParametroId(
            req.params?.id_pj,
            'ID_PERSONAJE_INVALIDO'
        );

        const resultado =
            await DiceService.obtenerDadosPersonaje(
                idPj
            );

        return responderExito(res, resultado);

    } catch (error) {

        return manejarError(
            res,
            error,
            'listarDadosPersonaje'
        );

    }

}


// ==================================================
// 2. CONSULTAR DADOS PREDETERMINADOS
// ==================================================

async function listarDadosPredeterminados(req, res) {

    try {

        obtenerIdUsuario(req);

        const idPj = validarParametroId(
            req.params?.id_pj,
            'ID_PERSONAJE_INVALIDO'
        );

        const resultado =
            await DiceService.obtenerDadosPredeterminados(
                idPj
            );

        return responderExito(res, resultado);

    } catch (error) {

        return manejarError(
            res,
            error,
            'listarDadosPredeterminados'
        );

    }

}


// ==================================================
// 3. CONSULTAR DADOS DE UN PERFIL
// ==================================================

async function listarDadosPerfil(req, res) {

    try {

        const idUsuario = obtenerIdUsuario(req);

        const idPerfil = validarParametroId(
            req.params?.id_perfil,
            'ID_PERFIL_INVALIDO'
        );

        const resultado =
            await DiceService.obtenerDadosPerfil(
                idUsuario,
                idPerfil
            );

        return responderExito(res, resultado);

    } catch (error) {

        return manejarError(
            res,
            error,
            'listarDadosPerfil'
        );

    }

}


// ==================================================
// 4. CONFIGURAR DADOS DE UN PERFIL
// ==================================================

async function modificarDadosPerfil(req, res) {

    try {

        const idUsuario = obtenerIdUsuario(req);

        const idPerfil = validarParametroId(
            req.params?.id_perfil,
            'ID_PERFIL_INVALIDO'
        );

        const dados = validarCuerpoConfiguracion(
            req.body
        );

        const resultado =
            await DiceService.configurarDadosPerfil(
                idUsuario,
                idPerfil,
                dados
            );

        return responderExito(res, resultado);

    } catch (error) {

        return manejarError(
            res,
            error,
            'modificarDadosPerfil'
        );

    }

}


// ==================================================
// 5. RESTABLECER DADOS DE UN PERFIL
// ==================================================

async function restablecerDadosPerfil(req, res) {

    try {

        const idUsuario = obtenerIdUsuario(req);

        const idPerfil = validarParametroId(
            req.params?.id_perfil,
            'ID_PERFIL_INVALIDO'
        );

        validarCuerpoRestablecimiento(req.body);

        const resultado =
            await DiceService.restablecerDadosPerfil(
                idUsuario,
                idPerfil
            );

        return responderExito(res, resultado);

    } catch (error) {

        return manejarError(
            res,
            error,
            'restablecerDadosPerfil'
        );

    }

}


// ==================================================
// EXPORTACIONES
// ==================================================

module.exports = {

    listarDadosPersonaje,

    listarDadosPredeterminados,

    listarDadosPerfil,

    modificarDadosPerfil,

    restablecerDadosPerfil

};
