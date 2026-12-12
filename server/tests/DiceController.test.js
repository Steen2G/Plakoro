/**
 * PLAKORO - DiceController.test.js
 *
 * Pruebas unitarias del controlador HTTP de Enekoro.
 *
 * No inicia Express.
 * No carga el DiceService real.
 * No establece conexiones con MySQL.
 */

const {
    test,
    beforeEach,
    afterEach
} = require('node:test');

const assert = require('node:assert/strict');


// ==================================================
// 1. SIMULACION DE DICESERVICE
// ==================================================

const MAX_ID = 2147483647;

const funcionesServicio = [
    'obtenerDadosPersonaje',
    'obtenerDadosPredeterminados',
    'obtenerDadosPerfil',
    'configurarDadosPerfil',
    'restablecerDadosPerfil'
];

let llamadas;
let resultadoServicio;
let comportamientoServicio;
let registrosError;

const servicioSimulado = Object.fromEntries(
    funcionesServicio.map(nombre => [
        nombre,
        async (...args) => {

            llamadas.push({
                funcion: nombre,
                argumentos: args
            });

            if (comportamientoServicio) {
                return comportamientoServicio(
                    nombre,
                    args
                );
            }

            return resultadoServicio;

        }
    ])
);


// Sustituir el servicio antes de cargar el controlador.

const rutaServicio = require.resolve(
    '../services/DiceService'
);

const cacheAnterior = require.cache[rutaServicio];

require.cache[rutaServicio] = {
    id: rutaServicio,
    filename: rutaServicio,
    loaded: true,
    exports: servicioSimulado
};

let controlador;

try {

    controlador = require(
        '../controllers/diceController'
    );

} finally {

    if (cacheAnterior) {
        require.cache[rutaServicio] = cacheAnterior;
    } else {
        delete require.cache[rutaServicio];
    }

}


// ==================================================
// 2. DATOS Y FUNCIONES AUXILIARES
// ==================================================

const configuracionValida = [
    {
        numero_dado: 1,
        chips: [1, 4, 10, 13]
    },
    {
        numero_dado: 2,
        chips: [2, 5, 11, 14]
    },
    {
        numero_dado: 3,
        chips: [3, 6, 12, 15]
    }
];

const operaciones = [
    {
        controlador: 'listarDadosPersonaje',
        servicio: 'obtenerDadosPersonaje',
        argumentos: [5]
    },
    {
        controlador: 'listarDadosPredeterminados',
        servicio: 'obtenerDadosPredeterminados',
        argumentos: [5]
    },
    {
        controlador: 'listarDadosPerfil',
        servicio: 'obtenerDadosPerfil',
        argumentos: [7, 8]
    },
    {
        controlador: 'modificarDadosPerfil',
        servicio: 'configurarDadosPerfil',
        argumentos: [7, 8, configuracionValida]
    },
    {
        controlador: 'restablecerDadosPerfil',
        servicio: 'restablecerDadosPerfil',
        argumentos: [7, 8]
    }
];

function crearSolicitud(cambios = {}) {

    return {
        usuario: {
            id_usuario: 7,
            nombre_usuario: 'UsuarioPrueba',
            roles: ['JUGADOR']
        },
        params: {
            id_pj: '5',
            id_perfil: '8'
        },
        body: {
            dados: structuredClone(configuracionValida)
        },
        query: {},
        headers: {},
        ...cambios
    };

}


function solicitudOperacion(nombre, cambios = {}) {

    const req = crearSolicitud();

    if (nombre !== 'modificarDadosPerfil') {
        req.body = undefined;
    }

    return {
        ...req,
        ...cambios
    };

}


function crearRespuesta() {

    return {
        codigoHttp: null,
        cuerpo: undefined,
        envios: 0,

        status(codigo) {
            this.codigoHttp = codigo;
            return this;
        },

        json(cuerpo) {
            this.cuerpo = cuerpo;
            this.envios++;
            return this;
        }
    };

}


async function ejecutar(nombre, cambios = {}) {

    const req = solicitudOperacion(
        nombre,
        cambios
    );

    const res = crearRespuesta();

    const retorno = await controlador[nombre](
        req,
        res
    );

    assert.equal(retorno, res);
    assert.equal(res.envios, 1);

    return res;

}


function comprobarExito(res, datos = resultadoServicio) {

    assert.equal(res.codigoHttp, 200);

    assert.deepEqual(res.cuerpo, {
        estado: 'OK',
        datos
    });

}


function comprobarError(
    res,
    status,
    codigo,
    mensaje
) {

    assert.equal(res.codigoHttp, status);

    assert.deepEqual(
        Object.keys(res.cuerpo).sort(),
        ['codigo', 'estado', 'mensaje']
    );

    assert.equal(res.cuerpo.estado, 'ERROR');
    assert.equal(res.cuerpo.codigo, codigo);
    assert.equal(typeof res.cuerpo.mensaje, 'string');

    assert.ok(res.cuerpo.mensaje.length > 0);

    if (mensaje !== undefined) {
        assert.equal(res.cuerpo.mensaje, mensaje);
    }

}


function comprobarLlamada(funcion, argumentos) {

    assert.deepEqual(llamadas, [
        {
            funcion,
            argumentos
        }
    ]);

}


function comprobarSinLlamadas() {

    assert.deepEqual(llamadas, []);

}


function simularError(codigo) {

    comportamientoServicio = async () => {
        throw new Error(codigo);
    };

}


// ==================================================
// 3. PREPARACION Y LIMPIEZA
// ==================================================

const consoleErrorOriginal = console.error;

beforeEach(() => {

    llamadas = [];
    registrosError = [];

    resultadoServicio = {
        marcador: 'RESULTADO_SIMULADO',
        configuracion_completa: true
    };

    comportamientoServicio = null;

    console.error = (...args) => {
        registrosError.push(args);
    };

});


afterEach(() => {

    console.error = consoleErrorOriginal;

});


// ==================================================
// GRUPO A - EXPORTACIONES
// ==================================================

test('A01 - Exporta exactamente cinco funciones', () => {

    assert.deepEqual(
        Object.keys(controlador).sort(),
        operaciones.map(
            op => op.controlador
        ).sort()
    );

    for (const op of operaciones) {

        assert.equal(
            typeof controlador[op.controlador],
            'function'
        );

    }

});


// ==================================================
// GRUPO B - RESPUESTAS EXITOSAS
// ==================================================

for (const op of operaciones) {

    test(`B - Exito de ${op.controlador}`, async () => {

        const res = await ejecutar(
            op.controlador
        );

        comprobarExito(res);

        comprobarLlamada(
            op.servicio,
            op.argumentos
        );

        assert.equal(
            res.cuerpo.datos,
            resultadoServicio
        );

    });

}


test('B - Consulta de perfil incompleto devuelve 200', async () => {

    resultadoServicio = {
        perfil: {
            id_perfil: 8,
            id_usuario: 7
        },
        configuracion_completa: false,
        total_equipados: 0,
        dados: []
    };

    const res = await ejecutar(
        'listarDadosPerfil'
    );

    comprobarExito(res);

    comprobarLlamada(
        'obtenerDadosPerfil',
        [7, 8]
    );

});


// ==================================================
// GRUPO C - IDENTIFICADORES DE RUTA
// ==================================================

const idsRutaInvalidos = [
    undefined,
    null,
    '',
    '0',
    '-1',
    '+1',
    '1.5',
    '1e3',
    '0x10',
    ' 5',
    '5 ',
    'abc',
    '5abc',
    '2147483648',
    '9007199254740992',
    5,
    true,
    [],
    {}
];

for (const op of operaciones) {

    const esPersonaje =
        op.controlador === 'listarDadosPersonaje' ||
        op.controlador === 'listarDadosPredeterminados';

    const campo = esPersonaje
        ? 'id_pj'
        : 'id_perfil';

    const codigo = esPersonaje
        ? 'ID_PERSONAJE_INVALIDO'
        : 'ID_PERFIL_INVALIDO';

    for (const [i, valor] of idsRutaInvalidos.entries()) {

        test(
            `C - ${op.controlador}: ID invalido ${i + 1}`,
            async () => {

                const res = await ejecutar(
                    op.controlador,
                    {
                        params: {
                            [campo]: valor
                        }
                    }
                );

                comprobarError(
                    res,
                    400,
                    codigo
                );

                comprobarSinLlamadas();

            }
        );

    }

}


for (const [entrada, esperado] of [
    ['0005', 5],
    ['1', 1],
    ['2147483647', MAX_ID]
]) {

    test(`C - Normaliza id_pj ${entrada}`, async () => {

        const res = await ejecutar(
            'listarDadosPersonaje',
            {
                params: {
                    id_pj: entrada
                }
            }
        );

        comprobarExito(res);

        comprobarLlamada(
            'obtenerDadosPersonaje',
            [esperado]
        );

    });


    test(`C - Normaliza id_perfil ${entrada}`, async () => {

        const res = await ejecutar(
            'listarDadosPerfil',
            {
                params: {
                    id_perfil: entrada
                }
            }
        );

        comprobarExito(res);

        comprobarLlamada(
            'obtenerDadosPerfil',
            [7, esperado]
        );

    });

}


// ==================================================
// GRUPO D - IDENTIDAD AUTENTICADA
// ==================================================

const usuariosInvalidos = [
    undefined,
    null,
    {},
    { id_usuario: 0 },
    { id_usuario: -1 },
    { id_usuario: 1.5 },
    { id_usuario: '7' },
    { id_usuario: true },
    { id_usuario: MAX_ID + 1 },
    { id_usuario: NaN },
    { id_usuario: Infinity }
];

for (const op of operaciones) {

    for (const [i, usuario] of usuariosInvalidos.entries()) {

        test(
            `D - ${op.controlador}: identidad invalida ${i + 1}`,
            async () => {

                const res = await ejecutar(
                    op.controlador,
                    { usuario }
                );

                comprobarError(
                    res,
                    400,
                    'ID_USUARIO_INVALIDO',
                    'Identificador de usuario inválido.'
                );

                comprobarSinLlamadas();

            }
        );

    }

}


test('D - Acepta el limite superior del ID de usuario', async () => {

    const res = await ejecutar(
        'listarDadosPerfil',
        {
            usuario: {
                id_usuario: MAX_ID
            }
        }
    );

    comprobarExito(res);

    comprobarLlamada(
        'obtenerDadosPerfil',
        [MAX_ID, 8]
    );

});


// ==================================================
// GRUPO E - CONFIGURACION PUT
// ==================================================

const cuerposInvalidos = [
    undefined,
    null,
    true,
    1,
    'texto',
    [],
    {},
    { dados: null },
    { dados: {} },
    { dados: 'texto' },
    {
        dados: configuracionValida,
        id_usuario: 99
    },
    {
        dados: configuracionValida,
        id_perfil: 99
    },
    {
        dados: configuracionValida,
        id_pj: 99
    },
    {
        dados: configuracionValida,
        extra: true
    },
    JSON.parse(
        '{"dados":[],"__proto__":{"admin":true}}'
    )
];

for (const [i, body] of cuerposInvalidos.entries()) {

    test(`E - Cuerpo PUT invalido ${i + 1}`, async () => {

        const res = await ejecutar(
            'modificarDadosPerfil',
            { body }
        );

        comprobarError(
            res,
            400,
            'CONFIGURACION_DADOS_INVALIDA'
        );

        comprobarSinLlamadas();

    });

}


for (const cantidad of [0, 1, 2, 4]) {

    test(`E - Rechaza ${cantidad} dados`, async () => {

        const dados = Array.from(
            { length: cantidad },
            () => structuredClone(configuracionValida[0])
        );

        const res = await ejecutar(
            'modificarDadosPerfil',
            {
                body: { dados }
            }
        );

        comprobarError(
            res,
            400,
            'CANTIDAD_DADOS_INVALIDA',
            'Debes configurar exactamente tres Enekoro.'
        );

        comprobarSinLlamadas();

    });

}


const dadosInvalidos = [
    null,
    [],
    'texto',
    {},
    { chips: [1, 4, 10, 13] },
    {
        numero_dado: '1',
        chips: [1, 4, 10, 13]
    },
    {
        numero_dado: 0,
        chips: [1, 4, 10, 13]
    },
    {
        numero_dado: 4,
        chips: [1, 4, 10, 13]
    },
    {
        numero_dado: 1.5,
        chips: [1, 4, 10, 13]
    },
    {
        numero_dado: 1,
        chips: [1, 4, 10, 13],
        id_usuario: 99
    },
    {
        numero_dado: 1,
        chips: [1, 4, 10, 13],
        energias: ['AGUA']
    }
];

for (const [i, dado] of dadosInvalidos.entries()) {

    test(`E - Estructura de dado invalida ${i + 1}`, async () => {

        const dados = structuredClone(
            configuracionValida
        );

        dados[0] = dado;

        const res = await ejecutar(
            'modificarDadosPerfil',
            {
                body: { dados }
            }
        );

        comprobarError(
            res,
            400,
            'CONFIGURACION_DADOS_INVALIDA'
        );

        comprobarSinLlamadas();

    });

}


const arreglosChipsInvalidos = [
    undefined,
    null,
    {},
    'texto',
    [],
    [1],
    [1, 4],
    [1, 4, 10],
    [1, 4, 10, 13, 16]
];

for (const [i, chips] of arreglosChipsInvalidos.entries()) {

    test(`E - Cantidad o arreglo de chips invalido ${i + 1}`, async () => {

        const dados = structuredClone(
            configuracionValida
        );

        dados[0].chips = chips;

        const res = await ejecutar(
            'modificarDadosPerfil',
            {
                body: { dados }
            }
        );

        comprobarError(
            res,
            400,
            'CANTIDAD_CHIPS_INVALIDA',
            'Cada Enekoro debe contener cuatro chips.'
        );

        comprobarSinLlamadas();

    });

}


const idsChipInvalidos = [
    undefined,
    null,
    0,
    -1,
    1.5,
    '1',
    true,
    {},
    [],
    NaN,
    Infinity,
    MAX_ID + 1,
    Number.MAX_SAFE_INTEGER
];

for (const [i, idChip] of idsChipInvalidos.entries()) {

    test(`E - Identificador de chip invalido ${i + 1}`, async () => {

        const dados = structuredClone(
            configuracionValida
        );

        dados[0].chips[0] = idChip;

        const res = await ejecutar(
            'modificarDadosPerfil',
            {
                body: { dados }
            }
        );

        comprobarError(
            res,
            400,
            'CONFIGURACION_DADOS_INVALIDA'
        );

        comprobarSinLlamadas();

    });

}


test('E - Acepta chip dentro del limite INT', async () => {

    const dados = structuredClone(
        configuracionValida
    );

    dados[0].chips[0] = MAX_ID;

    const res = await ejecutar(
        'modificarDadosPerfil',
        {
            body: { dados }
        }
    );

    comprobarExito(res);

    comprobarLlamada(
        'configurarDadosPerfil',
        [7, 8, dados]
    );

});


test('E - Conserva el orden de los dados y chips', async () => {

    const dados = structuredClone(
        configuracionValida
    ).reverse();

    dados[0].chips.reverse();

    const original = structuredClone(dados);

    const res = await ejecutar(
        'modificarDadosPerfil',
        {
            body: { dados }
        }
    );

    comprobarExito(res);

    comprobarLlamada(
        'configurarDadosPerfil',
        [7, 8, original]
    );

    assert.deepEqual(dados, original);

});


test('E - Delega dados duplicados a DiceService', async () => {

    const dados = structuredClone(
        configuracionValida
    );

    dados[1].numero_dado = 1;

    simularError('DADOS_DUPLICADOS');

    const res = await ejecutar(
        'modificarDadosPerfil',
        {
            body: { dados }
        }
    );

    comprobarError(
        res,
        400,
        'DADOS_DUPLICADOS'
    );

    comprobarLlamada(
        'configurarDadosPerfil',
        [7, 8, dados]
    );

});


test('E - Delega chips duplicados a DiceService', async () => {

    const dados = structuredClone(
        configuracionValida
    );

    dados[1].chips[0] = dados[0].chips[0];

    simularError('CHIPS_DUPLICADOS');

    const res = await ejecutar(
        'modificarDadosPerfil',
        {
            body: { dados }
        }
    );

    comprobarError(
        res,
        400,
        'CHIPS_DUPLICADOS'
    );

    comprobarLlamada(
        'configurarDadosPerfil',
        [7, 8, dados]
    );

});


// ==================================================
// GRUPO F - RESTABLECIMIENTO POST
// ==================================================

for (const [i, body] of [
    undefined,
    {}
].entries()) {

    test(`F - Cuerpo POST permitido ${i + 1}`, async () => {

        const res = await ejecutar(
            'restablecerDadosPerfil',
            { body }
        );

        comprobarExito(res);

        comprobarLlamada(
            'restablecerDadosPerfil',
            [7, 8]
        );

    });

}


const cuerposResetInvalidos = [
    null,
    [],
    true,
    false,
    0,
    1,
    '',
    'texto',
    { dados: [] },
    { id_usuario: 99 },
    { id_perfil: 99 },
    { extra: true },
    JSON.parse('{"__proto__":{}}')
];

for (const [i, body] of cuerposResetInvalidos.entries()) {

    test(`F - Cuerpo POST invalido ${i + 1}`, async () => {

        const res = await ejecutar(
            'restablecerDadosPerfil',
            { body }
        );

        comprobarError(
            res,
            400,
            'CONFIGURACION_DADOS_INVALIDA'
        );

        comprobarSinLlamadas();

    });

}


// ==================================================
// GRUPO G - CONTRATO DE ERRORES
// ==================================================

const erroresEsperados = [
    [
        'ID_USUARIO_INVALIDO',
        400,
        'Identificador de usuario inválido.'
    ],
    [
        'ID_PERSONAJE_INVALIDO',
        400,
        'Identificador de personaje inválido.'
    ],
    [
        'ID_PERFIL_INVALIDO',
        400,
        'Identificador de perfil inválido.'
    ],
    [
        'CONFIGURACION_DADOS_INVALIDA',
        400,
        'La configuración de Enekoro no es válida.'
    ],
    [
        'CANTIDAD_DADOS_INVALIDA',
        400,
        'Debes configurar exactamente tres Enekoro.'
    ],
    [
        'DADOS_DUPLICADOS',
        400,
        'No puedes repetir el número de dado.'
    ],
    [
        'CANTIDAD_CHIPS_INVALIDA',
        400,
        'Cada Enekoro debe contener cuatro chips.'
    ],
    [
        'CHIPS_DUPLICADOS',
        400,
        'No puedes equipar el mismo chip más de una vez.'
    ],
    [
        'PERSONAJE_NO_DISPONIBLE',
        404,
        'El personaje no está disponible.'
    ],
    [
        'PERFIL_NO_DISPONIBLE',
        404,
        'El perfil solicitado no está disponible.'
    ],
    [
        'USUARIO_EN_PARTIDA',
        409,
        'No puedes modificar los Enekoro durante una partida activa.'
    ],
    [
        'PERFIL_DADOS_INCOMPLETO',
        409,
        'No se pudo completar la configuración de Enekoro del perfil.'
    ],
    [
        'DISTRIBUCION_CHIPS_INVALIDA',
        422,
        'Cada Enekoro debe contener dos chips circulares y dos cuadrados.'
    ],
    [
        'CHIPS_NO_DISPONIBLES',
        422,
        'Uno o más chips seleccionados no están disponibles para este personaje.'
    ],
    [
        'CARAS_FIJAS_INVALIDAS',
        500,
        'No se pudo procesar la configuración de Enekoro.'
    ],
    [
        'PLANTILLA_PREDETERMINADA_INVALIDA',
        500,
        'No se pudo procesar la configuración de Enekoro.'
    ],
    [
        'ERROR_INTERNO',
        500,
        'Ocurrió un error interno al procesar la solicitud.'
    ]
];

for (const op of operaciones) {

    for (const [codigo, status, mensaje] of erroresEsperados) {

        test(
            `G - ${op.controlador}: ${codigo}`,
            async () => {

                simularError(codigo);

                const res = await ejecutar(
                    op.controlador
                );

                comprobarError(
                    res,
                    status,
                    status === 500
                        ? 'ERROR_INTERNO'
                        : codigo,
                    mensaje
                );

                comprobarLlamada(
                    op.servicio,
                    op.argumentos
                );

                if (status === 500) {

                    assert.deepEqual(
                        registrosError,
                        [[
                            '[DiceController]',
                            op.controlador,
                            codigo
                        ]]
                    );

                } else {

                    assert.deepEqual(
                        registrosError,
                        []
                    );

                }

            }
        );

    }

}


// ==================================================
// GRUPO H - SEGURIDAD
// ==================================================

test('H - Ignora identidad externa en consulta de perfil', async () => {

    const res = await ejecutar(
        'listarDadosPerfil',
        {
            params: {
                id_perfil: '8',
                id_usuario: '99'
            },
            query: {
                id_usuario: '99'
            },
            body: {
                id_usuario: 99
            },
            headers: {
                'x-user-id': '99'
            }
        }
    );

    comprobarExito(res);

    comprobarLlamada(
        'obtenerDadosPerfil',
        [7, 8]
    );

});


test('H - Ignora identidad externa en configuracion', async () => {

    const res = await ejecutar(
        'modificarDadosPerfil',
        {
            query: {
                id_usuario: '99'
            },
            headers: {
                'x-user-id': '99'
            }
        }
    );

    comprobarExito(res);

    comprobarLlamada(
        'configurarDadosPerfil',
        [7, 8, configuracionValida]
    );

});


test('H - Ignora identidad externa en restablecimiento', async () => {

    const res = await ejecutar(
        'restablecerDadosPerfil',
        {
            query: {
                id_usuario: '99'
            },
            headers: {
                'x-user-id': '99'
            }
        }
    );

    comprobarExito(res);

    comprobarLlamada(
        'restablecerDadosPerfil',
        [7, 8]
    );

});


test('H - Perfil ajeno e inexistente producen la misma respuesta', async () => {

    simularError('PERFIL_NO_DISPONIBLE');

    const ajeno = await ejecutar(
        'listarDadosPerfil',
        {
            params: {
                id_perfil: '9'
            }
        }
    );

    const inexistente = await ejecutar(
        'listarDadosPerfil',
        {
            params: {
                id_perfil: '999'
            }
        }
    );

    comprobarError(
        ajeno,
        404,
        'PERFIL_NO_DISPONIBLE'
    );

    assert.equal(
        ajeno.codigoHttp,
        inexistente.codigoHttp
    );

    assert.deepEqual(
        ajeno.cuerpo,
        inexistente.cuerpo
    );

    assert.deepEqual(llamadas, [
        {
            funcion: 'obtenerDadosPerfil',
            argumentos: [7, 9]
        },
        {
            funcion: 'obtenerDadosPerfil',
            argumentos: [7, 999]
        }
    ]);

});


const erroresDesconocidos = [
    new Error('ERROR_DESCONOCIDO'),
    new Error('constructor'),
    new Error('toString'),
    new Error('__proto__'),
    new Error('SELECT * FROM usuarios'),
    null,
    undefined,
    'USUARIO_EN_PARTIDA',
    {}
];

for (const [i, error] of erroresDesconocidos.entries()) {

    test(`H - Error desconocido ${i + 1}`, async () => {

        comportamientoServicio = async () => {
            throw error;
        };

        const res = await ejecutar(
            'listarDadosPerfil'
        );

        comprobarError(
            res,
            500,
            'ERROR_INTERNO',
            'Ocurrió un error interno al procesar la solicitud.'
        );

        assert.deepEqual(
            registrosError,
            [[
                '[DiceController]',
                'listarDadosPerfil',
                'ERROR_INTERNO'
            ]]
        );

    });

}


test('H - No expone detalles internos de MySQL', async () => {

    const secreto = 'SECRETO_SIMULADO_NO_PUBLICAR';

    const causa = new Error(secreto);

    causa.sql = 'SELECT * FROM usuarios';
    causa.code = 'ER_ACCESS_DENIED_ERROR';

    const error = new Error(
        'ERROR_INTERNO',
        { cause: causa }
    );

    error.detalles = {
        password: secreto
    };

    comportamientoServicio = async () => {
        throw error;
    };

    const res = await ejecutar(
        'modificarDadosPerfil'
    );

    comprobarError(
        res,
        500,
        'ERROR_INTERNO'
    );

    const respuesta = JSON.stringify(
        res.cuerpo
    );

    const registros = JSON.stringify(
        registrosError
    );

    for (const contenido of [
        respuesta,
        registros
    ]) {

        assert.ok(!contenido.includes(secreto));
        assert.ok(!contenido.includes('SELECT'));
        assert.ok(!contenido.includes('ER_ACCESS_DENIED_ERROR'));
        assert.ok(!contenido.includes('password'));
        assert.ok(!contenido.includes('stack'));

    }

});


test('H - No modifica el prototipo global', async () => {

    const body = JSON.parse(
        '{"dados":[],"__proto__":{"plakoroAdmin":true}}'
    );

    const res = await ejecutar(
        'modificarDadosPerfil',
        { body }
    );

    comprobarError(
        res,
        400,
        'CONFIGURACION_DADOS_INVALIDA'
    );

    comprobarSinLlamadas();

    assert.equal(
        Object.prototype.plakoroAdmin,
        undefined
    );

});


// ==================================================
// GRUPO I - COMPORTAMIENTO ASINCRONO
// ==================================================

for (const op of operaciones) {

    test(
        `I - ${op.controlador} espera al servicio`,
        async () => {

            let resolver;

            comportamientoServicio = () =>
                new Promise(resolve => {
                    resolver = resolve;
                });

            const req = solicitudOperacion(
                op.controlador
            );

            const res = crearRespuesta();

            const pendiente = controlador[op.controlador](
                req,
                res
            );

            assert.equal(res.envios, 0);
            assert.equal(res.codigoHttp, null);
            assert.equal(res.cuerpo, undefined);

            comprobarLlamada(
                op.servicio,
                op.argumentos
            );

            assert.equal(
                typeof resolver,
                'function'
            );

            resolver(resultadoServicio);

            await pendiente;

            comprobarExito(res);

            assert.equal(res.envios, 1);

        }
    );

}
