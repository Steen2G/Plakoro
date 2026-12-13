
// ==================================================
// PLAKORO
// Etapa 18.8.7.8 - Entorno aislado de Postman
// retirarEntornoPostman.mysql.js
// ==================================================

'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const mysql = require('mysql2/promise');

const RAIZ_SERVER = path.resolve(__dirname, '../..');

if (require.main === module) require('dotenv').config({
    path: path.join(RAIZ_SERVER, '.env'),
    quiet: true
});

const BASE_ORIGEN = 'plakoro';
const PUERTO_HTTP = 3001;

const DIRECTORIO_LOCAL = path.join(
    __dirname,
    '.postman-local'
);

const ARCHIVO_MANIFIESTO = path.join(
    DIRECTORIO_LOCAL,
    'entorno.json'
);

const TABLAS = [
    'elementos',
    'roles',
    'personajes',
    'ataques',
    'personaje_debilidad',
    'personaje_ataque',
    'personaje_dado_cara_fija',
    'personaje_chip',
    'personaje_chip_predeterminado',
    'usuarios',
    'usuario_rol',
    'usuario_personaje',
    'perfil_personaje',
    'perfil_ataque',
    'perfil_chip',
    'usuario_ataque_favorito',
    'salas',
    'sala_participante',
    'partidas',
    'partida_jugador',
    'partida_turno',
    'partida_tirada_dado',
    'partida_ataque',
    'partida_estado',
    'partida_efecto_temporal',
    'partida_evento'
];

const ORIGEN = [...TABLAS, 'partida_jugador_activo', 'servidor_estado', 'schema_migrations'];

const sha256 = valor =>
    crypto.createHash('sha256')
        .update(valor)
        .digest('hex');

const query = async (
    conexion,
    sql,
    parametros = []
) => (
    await conexion.query(sql, parametros)
)[0];


// ==================================================
// 1. VALIDACIONES GENERALES
// ==================================================

function exigir(condicion, codigo) {

    if (!condicion) {
        throw new Error(codigo);
    }

}

function esObjeto(valor) {

    return (
        valor !== null &&
        typeof valor === 'object' &&
        !Array.isArray(valor)
    );

}

function identificador(valor) {

    exigir(
        typeof valor === 'string' &&
        /^[a-zA-Z0-9_]+$/.test(valor),
        'IDENTIFICADOR_SQL_INVALIDO'
    );

    return '`' + valor + '`';

}

function verificarNombreEsquema(esquema) {

    exigir(
        typeof esquema === 'string' &&
        /^test_postman_[a-f0-9]{24}$/.test(esquema) &&
        esquema !== BASE_ORIGEN,
        'ESQUEMA_TEMPORAL_INVALIDO'
    );

}

function verificarNombreCuenta(cuenta) {

    exigir(
        typeof cuenta === 'string' &&
        /^pm_[a-f0-9]{24}$/.test(cuenta),
        'CUENTA_TEMPORAL_INVALIDA'
    );

}

function verificarCorrespondencia(esquema, cuenta) {

    verificarNombreEsquema(esquema);
    verificarNombreCuenta(cuenta);

    exigir(
        esquema.slice('test_postman_'.length) ===
        cuenta.slice('pm_'.length),
        'ESQUEMA_Y_CUENTA_NO_COINCIDEN'
    );

}

function obtenerModo(argumentos = process.argv.slice(2)) {

    if (
        argumentos.length === 1 &&
        argumentos[0] === '--dry-run'
    ) {

        return {
            modo: '--dry-run',
            efectivo: false,
            esquemaConfirmado: null
        };

    }

    exigir(
        argumentos.length === 2 &&
        argumentos[0] === '--retirar' &&
        argumentos[1].startsWith('--confirmar-esquema='),
        'MODO_DE_EJECUCION_NO_AUTORIZADO'
    );

    const esquemaConfirmado = argumentos[1].slice(
        '--confirmar-esquema='.length
    );

    verificarNombreEsquema(esquemaConfirmado);

    return {
        modo: '--retirar',
        efectivo: true,
        esquemaConfirmado
    };

}

function configuracionAdministrativa() {

    const config = {
        host: process.env.DB_HOST,
        port: Number(process.env.DB_PORT),
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        database: process.env.DB_NAME,
        multipleStatements: false,
        connectTimeout: 10000
    };

    exigir(
        config.database === BASE_ORIGEN,
        'BASE_ORIGEN_NO_AUTORIZADA'
    );

    exigir(
        ['localhost', '127.0.0.1', '::1']
            .includes(config.host),
        'MYSQL_NO_ES_LOCAL'
    );

    exigir(
        Number.isInteger(config.port) &&
        config.port > 0 &&
        config.port <= 65535,
        'PUERTO_MYSQL_INVALIDO'
    );

    exigir(
        typeof config.user === 'string' &&
        config.user.length > 0,
        'USUARIO_MYSQL_NO_CONFIGURADO'
    );

    return config;

}

function codigoError(error) {

    for (const valor of [
        error?.code,
        error?.message
    ]) {

        if (
            typeof valor === 'string' &&
            /^[A-Z][A-Z0-9_]{2,100}$/.test(valor)
        ) {
            return valor;
        }

    }

    return 'ERROR_INTERNO';

}


// ==================================================
// 2. VALIDACION DE ARCHIVOS Y ACL
// ==================================================

function ejecutarPowerShell(script, variables = {}) {

    exigir(
        process.platform === 'win32',
        'PLATAFORMA_NO_AUTORIZADA'
    );

    try {

        return execFileSync(
            'powershell.exe',
            [
                '-NoProfile',
                '-NonInteractive',
                '-EncodedCommand',
                Buffer.from(
                    script,
                    'utf16le'
                ).toString('base64')
            ],
            {
                env: {
                    SystemRoot: process.env.SystemRoot,
                    WINDIR: process.env.WINDIR,
                    PATH: process.env.PATH,
                    TEMP: process.env.TEMP,
                    ...variables
                },
                encoding: 'utf8',
                windowsHide: true,
                timeout: 30000,
                stdio: ['ignore', 'pipe', 'pipe']
            }
        ).trim();

    } catch (error) {

        throw new Error(
            'COMPROBACION_WINDOWS_FALLIDA',
            { cause: error }
        );

    }

}

async function verificarGitignore() {

    const contenido = await fs.readFile(
        path.join(RAIZ_SERVER, '.gitignore'),
        'utf8'
    );

    exigir(
        contenido.split(/\r?\n/).some(linea =>
            linea.trim() ===
            '/tests/manual/.postman-local/'
        ),
        'DIRECTORIO_PRIVADO_NO_EXCLUIDO'
    );

}

async function verificarArchivosLocales() {

    const directorio = await fs.lstat(
        DIRECTORIO_LOCAL
    );

    exigir(
        directorio.isDirectory() &&
        !directorio.isSymbolicLink(),
        'DIRECTORIO_LOCAL_INVALIDO'
    );

    const archivo = await fs.lstat(
        ARCHIVO_MANIFIESTO
    );

    exigir(
        archivo.isFile() &&
        !archivo.isSymbolicLink() &&
        archivo.nlink === 1,
        'MANIFIESTO_LOCAL_INVALIDO'
    );

    exigir(
        archivo.size > 0 &&
        archivo.size <= 1024 * 1024,
        'TAMANO_MANIFIESTO_INVALIDO'
    );

    const entradas = await fs.readdir(
        DIRECTORIO_LOCAL
    );

    exigir(
        entradas.length === 1 &&
        entradas[0] === 'entorno.json',
        'DIRECTORIO_CONTIENE_ARCHIVOS_INESPERADOS'
    );

    const rutaReal = await fs.realpath(
        DIRECTORIO_LOCAL
    );

    exigir(
        path.normalize(rutaReal).toLowerCase() ===
        path.normalize(DIRECTORIO_LOCAL).toLowerCase(),
        'RUTA_REAL_DIRECTORIO_INCORRECTA'
    );

}

function verificarAclWindows() {

    const script = `
$ErrorActionPreference = 'Stop'

$sids = @(
    [Security.Principal.WindowsIdentity]::GetCurrent().User.Value
    'S-1-5-18'
    'S-1-5-32-544'
) | Select-Object -Unique

$rutas = @(
    $env:PLAKORO_DIRECTORIO
    $env:PLAKORO_MANIFIESTO
)

foreach ($ruta in $rutas) {

    $item = Get-Item -LiteralPath $ruta -Force

    if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) {
        throw 'REPARSE_POINT'
    }

    $acl = Get-Acl -LiteralPath $ruta

    $reglas = @(
        $acl.GetAccessRules(
            $true,
            $true,
            [Security.Principal.SecurityIdentifier]
        )
    )

    if ($reglas.Count -ne $sids.Count) {
        throw 'ACL_CANTIDAD_INCORRECTA'
    }

    foreach ($sid in $sids) {

        $coincidencias = @(
            $reglas | Where-Object {
                $_.IdentityReference.Value -eq $sid
            }
        )

        if ($coincidencias.Count -ne 1) {
            throw 'ACL_IDENTIDAD_INCORRECTA'
        }

    }

    foreach ($regla in $reglas) {

        if (
            $regla.IdentityReference.Value -notin $sids -or
            $regla.AccessControlType -ne 'Allow' -or
            $regla.FileSystemRights -ne 'FullControl'
        ) {
            throw 'ACL_PERMISOS_INCORRECTOS'
        }

    }

    if (
        $item.PSIsContainer -and
        -not $acl.AreAccessRulesProtected
    ) {
        throw 'ACL_DIRECTORIO_HEREDADA'
    }

}

Write-Output 'ACL_OK'
`;

    const resultado = ejecutarPowerShell(
        script,
        {
            PLAKORO_DIRECTORIO: DIRECTORIO_LOCAL,
            PLAKORO_MANIFIESTO: ARCHIVO_MANIFIESTO
        }
    );

    exigir(
        resultado === 'ACL_OK',
        'ACL_NO_VERIFICADA'
    );

}


// ==================================================
// 3. VALIDACION DEL MANIFIESTO
// ==================================================

async function leerManifiesto() {

    const contenido = await fs.readFile(
        ARCHIVO_MANIFIESTO,
        'utf8'
    );

    let manifiesto;

    try {

        manifiesto = JSON.parse(contenido);

    } catch {

        throw new Error(
            'MANIFIESTO_JSON_INVALIDO'
        );

    }

    exigir(
        esObjeto(manifiesto) &&
        manifiesto.version === 1 &&
        manifiesto.proyecto === 'Plakoro' &&
        manifiesto.finalidad ===
            'Pruebas manuales Postman',
        'MANIFIESTO_NO_AUTORIZADO'
    );

    exigir(
        esObjeto(manifiesto.mysql) &&
        esObjeto(manifiesto.servidor),
        'MANIFIESTO_INCOMPLETO'
    );

    verificarCorrespondencia(
        manifiesto.esquema,
        manifiesto.mysql.user
    );

    exigir(
        manifiesto.mysql.database ===
            manifiesto.esquema,
        'BASE_MANIFIESTO_INCORRECTA'
    );

    exigir(
        manifiesto.servidor.host === '127.0.0.1' &&
        manifiesto.servidor.port === PUERTO_HTTP,
        'SERVIDOR_MANIFIESTO_INCORRECTO'
    );

    exigir(
        Array.isArray(manifiesto.usuarios) &&
        manifiesto.usuarios.length === 4,
        'USUARIOS_MANIFIESTO_INVALIDOS'
    );

    exigir(
        Array.isArray(manifiesto.partidas) &&
        manifiesto.partidas.length === 2,
        'PARTIDAS_MANIFIESTO_INVALIDAS'
    );

    exigir(
        esObjeto(manifiesto.huellaOrigen) &&
        typeof manifiesto.huellaOrigenGlobal === 'string' &&
        /^[a-f0-9]{64}$/.test(
            manifiesto.huellaOrigenGlobal
        ),
        'HUELLA_MANIFIESTO_INVALIDA'
    );

    const esperadas = Object.keys(manifiesto.huellaOrigen).length === TABLAS.length ? TABLAS : ORIGEN;
    exigir(
        Object.keys(manifiesto.huellaOrigen).length === esperadas.length &&
        esperadas.every(tabla => {

            const dato = manifiesto.huellaOrigen[tabla];

            return (
                esObjeto(dato) &&
                Number.isInteger(dato.filas) &&
                dato.filas >= 0 &&
                typeof dato.sha256 === 'string' &&
                /^[a-f0-9]{64}$/.test(dato.sha256)
            );

        }),
        'INVENTARIO_HUELLAS_INVALIDO'
    );

    exigir(
        sha256(
            JSON.stringify(manifiesto.huellaOrigen)
        ) === manifiesto.huellaOrigenGlobal,
        'HUELLA_MANIFIESTO_INCONSISTENTE'
    );

    return {
        datos: manifiesto,
        huellaArchivo: sha256(contenido)
    };

}

function verificarConfiguracionManifiesto(
    manifiesto,
    config
) {

    exigir(
        manifiesto.mysql.host === config.host &&
        manifiesto.mysql.port === config.port,
        'INSTANCIA_MYSQL_NO_COINCIDE'
    );

    exigir(
        manifiesto.mysql.user !== config.user,
        'CUENTA_TEMPORAL_ES_ADMINISTRATIVA'
    );

}


// ==================================================
// 4. VERIFICACION DEL SERVIDOR DETENIDO
// ==================================================

function verificarServidorDetenido() {

    const script = `
$ErrorActionPreference = 'Stop'

$puerto = [int]$env:PLAKORO_PUERTO

$conexiones = @(
    Get-NetTCPConnection -ErrorAction Stop |
    Where-Object {
        $_.LocalPort -eq $puerto -and
        $_.State -eq 'Listen'
    }
)

if ($conexiones.Count -gt 0) {
    Write-Output 'PUERTO_OCUPADO'
} else {
    Write-Output 'PUERTO_LIBRE'
}
`;

    const resultado = ejecutarPowerShell(
        script,
        {
            PLAKORO_PUERTO: String(PUERTO_HTTP)
        }
    );

    exigir(
        resultado === 'PUERTO_LIBRE',
        'SERVIDOR_AISLADO_ACTIVO_O_PUERTO_OCUPADO'
    );

}


// ==================================================
// 5. INTEGRIDAD DE LA BASE PRINCIPAL
// ==================================================

async function verificarOrigen(conexion) {

    const [fila] = await query(
        conexion,
        `SELECT
            DATABASE() AS base,
            @@foreign_key_checks AS fk,
            @@transaction_isolation AS aislamiento`
    );

    exigir(
        fila.base === BASE_ORIGEN,
        'CONEXION_ORIGEN_INCORRECTA'
    );

    exigir(
        Number(fila.fk) === 1,
        'CLAVES_FORANEAS_DESACTIVADAS'
    );

    exigir(
        fila.aislamiento === 'REPEATABLE-READ',
        'AISLAMIENTO_ORIGEN_INCORRECTO'
    );

    const tablas = await query(
        conexion,
        `SELECT
            TABLE_NAME AS tabla,
            ENGINE AS motor
         FROM information_schema.TABLES
         WHERE TABLE_SCHEMA = ?
           AND TABLE_TYPE = 'BASE TABLE'`,
        [BASE_ORIGEN]
    );

    exigir(
        tablas.length === ORIGEN.length &&
        tablas.every(fila =>
            ORIGEN.includes(fila.tabla) &&
            fila.motor === 'InnoDB'
        ),
        'ESTRUCTURA_ORIGEN_INCORRECTA'
    );

}

async function obtenerHuella(conexion) {

    await query(
        conexion,
        'START TRANSACTION WITH CONSISTENT SNAPSHOT, READ ONLY'
    );

    try {

        const resultado = {};

        for (const tabla of [...ORIGEN].sort()) {

            const filas = await query(
                conexion,
                'SELECT * FROM ' +
                identificador(tabla)
            );

            resultado[tabla] = {
                filas: filas.length,
                sha256: sha256(
                    JSON.stringify(
                        filas.map(fila =>
                            JSON.stringify(fila)
                        ).sort()
                    )
                )
            };

        }

        return {
            tablas: resultado,
            global: sha256(
                JSON.stringify(resultado)
            )
        };

    } finally {

        await conexion.rollback();

    }

}


// ==================================================
// 6. VERIFICACION DE RECURSOS MYSQL
// ==================================================

async function obtenerEstadoRecursos(
    conexion,
    esquema,
    cuenta
) {

    verificarCorrespondencia(esquema, cuenta);

    const esquemas = await query(
        conexion,
        `SELECT SCHEMA_NAME AS nombre
         FROM information_schema.SCHEMATA
         WHERE BINARY SCHEMA_NAME = BINARY ?`,
        [esquema]
    );

    const cuentas = await query(
        conexion,
        `SELECT User AS usuario, Host AS host
         FROM mysql.user
         WHERE BINARY User = BINARY ?`,
        [cuenta]
    );

    exigir(
        esquemas.length <= 1,
        'ESQUEMA_TEMPORAL_AMBIGUO'
    );

    exigir(
        cuentas.length <= 1 &&
        cuentas.every(fila =>
            fila.host === 'localhost'
        ),
        'CUENTA_TEMPORAL_AMBIGUA'
    );

    return {
        esquemaExiste: esquemas.length === 1,
        cuentaExiste: cuentas.length === 1
    };

}

async function verificarEsquemaTemporal(
    conexion,
    esquema
) {

    verificarNombreEsquema(esquema);

    const tablas = await query(
        conexion,
        `SELECT
            TABLE_NAME AS tabla,
            TABLE_TYPE AS tipo,
            ENGINE AS motor
         FROM information_schema.TABLES
         WHERE TABLE_SCHEMA = ?`,
        [esquema]
    );

    exigir(
        tablas.length === TABLAS.length &&
        tablas.every(fila =>
            TABLAS.includes(fila.tabla) &&
            fila.tipo === 'BASE TABLE' &&
            fila.motor === 'InnoDB'
        ),
        'ESTRUCTURA_TEMPORAL_INCORRECTA'
    );

    const referencias = await query(
        conexion,
        `SELECT
            TABLE_SCHEMA,
            TABLE_NAME,
            REFERENCED_TABLE_SCHEMA
         FROM information_schema.KEY_COLUMN_USAGE
         WHERE REFERENCED_TABLE_SCHEMA IS NOT NULL
           AND (
                (
                    TABLE_SCHEMA = ?
                    AND REFERENCED_TABLE_SCHEMA <> ?
                )
                OR
                (
                    REFERENCED_TABLE_SCHEMA = ?
                    AND TABLE_SCHEMA <> ?
                )
           )`,
        [esquema, esquema, esquema, esquema]
    );

    exigir(
        referencias.length === 0,
        'REFERENCIAS_EXTERNAS_DETECTADAS'
    );

    const triggers = await query(
        conexion,
        `SELECT TRIGGER_NAME
         FROM information_schema.TRIGGERS
         WHERE TRIGGER_SCHEMA = ?`,
        [esquema]
    );

    const rutinas = await query(
        conexion,
        `SELECT ROUTINE_NAME
         FROM information_schema.ROUTINES
         WHERE ROUTINE_SCHEMA = ?`,
        [esquema]
    );

    const eventos = await query(
        conexion,
        `SELECT EVENT_NAME
         FROM information_schema.EVENTS
         WHERE EVENT_SCHEMA = ?`,
        [esquema]
    );

    exigir(
        triggers.length === 0 &&
        rutinas.length === 0 &&
        eventos.length === 0,
        'OBJETOS_TEMPORALES_INESPERADOS'
    );

}

async function obtenerPartialRevokes(conexion) {

    const [fila] = await query(
        conexion,
        'SELECT @@GLOBAL.partial_revokes AS valor'
    );

    exigir(
        [0, 1, '0', '1'].includes(fila?.valor),
        'PARTIAL_REVOKES_INVALIDO'
    );

    return Number(fila.valor) === 1;

}

function ambitoPermisos(esquema, partialRevokes) {

    verificarNombreEsquema(esquema);

    exigir(
        typeof partialRevokes === 'boolean',
        'PARTIAL_REVOKES_INVALIDO'
    );

    const nombre = partialRevokes
        ? esquema
        : esquema.replace(/_/g, '\\_');

    return '`' + nombre + '`.*';

}

async function verificarPrivilegios(
    conexion,
    esquema,
    cuenta
) {

    verificarCorrespondencia(esquema, cuenta);

    const partialRevokes =
        await obtenerPartialRevokes(conexion);

    const destinatario =
        ' TO `' + cuenta + '`@`localhost`';

    const esperados = [
        'GRANT USAGE ON *.*' +
            destinatario,

        'GRANT SELECT, INSERT, UPDATE, DELETE ON ' +
            ambitoPermisos(
                esquema,
                partialRevokes
            ) +
            destinatario
    ];

    const filas = await query(
        conexion,
        'SHOW GRANTS FOR ' +
        identificador(cuenta) +
        '@`localhost`'
    );

    const grants = filas.map(
        fila => Object.values(fila)[0]
    );

    exigir(
        grants.length === esperados.length &&
        esperados.every(
            grant => grants.includes(grant)
        ),
        'PRIVILEGIOS_TEMPORALES_INESPERADOS'
    );

    return partialRevokes;

}

async function verificarSesiones(
    conexion,
    esquema,
    cuenta
) {

    const sesiones = await query(
        conexion,
        `SELECT ID
         FROM information_schema.PROCESSLIST
         WHERE USER = ?
            OR DB = ?`,
        [cuenta, esquema]
    );

    exigir(
        sesiones.length === 0,
        'SESIONES_MYSQL_TEMPORALES_ACTIVAS'
    );

}

async function verificarRecursos(
    conexion,
    esquema,
    cuenta
) {

    const estado = await obtenerEstadoRecursos(
        conexion,
        esquema,
        cuenta
    );

    if (estado.esquemaExiste) {

        await verificarEsquemaTemporal(
            conexion,
            esquema
        );

    }

    if (estado.cuentaExiste) {

        await verificarPrivilegios(
            conexion,
            esquema,
            cuenta
        );

    }

    await verificarSesiones(
        conexion,
        esquema,
        cuenta
    );

    return estado;

}


// ==================================================
// 7. RETIRADA CONTROLADA
// ==================================================

async function retirarCuenta(
    conexion,
    esquema,
    cuenta
) {

    verificarCorrespondencia(esquema, cuenta);

    await verificarPrivilegios(
        conexion,
        esquema,
        cuenta
    );

    await verificarSesiones(
        conexion,
        esquema,
        cuenta
    );

    await query(
        conexion,
        'DROP USER ' +
        identificador(cuenta) +
        '@`localhost`'
    );

    const estado = await obtenerEstadoRecursos(
        conexion,
        esquema,
        cuenta
    );

    exigir(
        !estado.cuentaExiste,
        'CUENTA_NO_RETIRADA'
    );

}

async function retirarEsquema(
    conexion,
    esquema,
    cuenta
) {

    verificarCorrespondencia(esquema, cuenta);

    const estado = await obtenerEstadoRecursos(
        conexion,
        esquema,
        cuenta
    );

    exigir(
        !estado.cuentaExiste,
        'CUENTA_TEMPORAL_TODAVIA_EXISTE'
    );

    exigir(
        estado.esquemaExiste,
        'ESQUEMA_TEMPORAL_NO_ENCONTRADO'
    );

    await verificarEsquemaTemporal(
        conexion,
        esquema
    );

    await verificarSesiones(
        conexion,
        esquema,
        cuenta
    );

    await query(
        conexion,
        'DROP DATABASE ' +
        identificador(esquema)
    );

    const final = await obtenerEstadoRecursos(
        conexion,
        esquema,
        cuenta
    );

    exigir(
        !final.esquemaExiste,
        'ESQUEMA_NO_RETIRADO'
    );

}

async function retirarArchivos(huellaEsperada) {

    await verificarArchivosLocales();

    verificarAclWindows();

    const contenido = await fs.readFile(
        ARCHIVO_MANIFIESTO,
        'utf8'
    );

    exigir(
        sha256(contenido) === huellaEsperada,
        'MANIFIESTO_MODIFICADO_DURANTE_RETIRADA'
    );

    await fs.unlink(
        ARCHIVO_MANIFIESTO
    );

    // No utilizar eliminacion recursiva.

    await fs.rmdir(
        DIRECTORIO_LOCAL
    );

}


// ==================================================
// 8. EJECUCION PRINCIPAL
// ==================================================

async function main() {

    let paso = 'VALIDACION_INICIAL';

    let conexion = null;
    let manifiesto = null;
    let bloqueoAdquirido = false;

    let esquema = null;
    let cuenta = null;

    let huellaAntes = null;
    let huellaDespues = null;

    const salida = {
        resultado: 'PENDIENTE',
        paso,
        errores: [],
        modo: null,
        baseOrigen: BASE_ORIGEN,
        esquema: null,
        cuentaMysql: null,
        estadoInicial: null,
        estadoFinal: null,
        cuentaRetirada: false,
        esquemaRetirado: false,
        archivosRetirados: false,
        origenIntacto: null
    };

    try {

        const modo = obtenerModo();

        salida.modo = modo.modo;

        const config =
            configuracionAdministrativa();

        paso = 'VALIDACION_ARCHIVOS';

        await verificarGitignore();

        await verificarArchivosLocales();

        verificarAclWindows();

        paso = 'VALIDACION_MANIFIESTO';

        const lectura = await leerManifiesto();

        manifiesto = lectura.datos;

        esquema = manifiesto.esquema;
        cuenta = manifiesto.mysql.user;

        salida.esquema = esquema;
        salida.cuentaMysql = cuenta;

        verificarConfiguracionManifiesto(
            manifiesto,
            config
        );

        if (modo.efectivo) {

            exigir(
                modo.esquemaConfirmado === esquema,
                'CONFIRMACION_ESQUEMA_INCORRECTA'
            );

        }

        paso = 'VERIFICACION_SERVIDOR';

        verificarServidorDetenido();

        salida.servidorDetenido = true;

        paso = 'CONEXION_ADMINISTRATIVA';

        conexion = await mysql.createConnection(
            config
        );

        await verificarOrigen(conexion);

        // Bloqueo cooperativo entre instancias
        // de este retirador.

        if (modo.efectivo) {

            paso = 'BLOQUEO_RETIRADA';

            const [fila] = await query(
                conexion,
                'SELECT GET_LOCK(?, 0) AS adquirido',
                ['plakoro:retirar:' + esquema]
            );

            exigir(
                Number(fila.adquirido) === 1,
                'RETIRADA_SIMULTANEA_DETECTADA'
            );

            bloqueoAdquirido = true;

        }

        paso = 'HUELLA_ORIGEN_INICIAL';

        huellaAntes = await obtenerHuella(
            conexion
        );

        salida.huellaOrigenAntes =
            huellaAntes.global;

        salida.coincideHuellaPreparacion =
            huellaAntes.global ===
            manifiesto.huellaOrigenGlobal;

        paso = 'VERIFICACION_RECURSOS';

        const estado = await verificarRecursos(
            conexion,
            esquema,
            cuenta
        );

        salida.estadoInicial = estado;

        salida.recuperacionParcial =
            !estado.esquemaExiste ||
            !estado.cuentaExiste;

        // ------------------------------------------
        // MODO DE LECTURA
        // ------------------------------------------

        if (!modo.efectivo) {

            paso = 'HUELLA_ORIGEN_FINAL';

            huellaDespues = await obtenerHuella(
                conexion
            );

            salida.huellaOrigenDespues =
                huellaDespues.global;

            salida.origenIntacto =
                huellaAntes.global ===
                huellaDespues.global;

            exigir(
                salida.origenIntacto,
                'HUELLA_ORIGEN_MODIFICADA'
            );

            salida.estadoFinal =
                await obtenerEstadoRecursos(
                    conexion,
                    esquema,
                    cuenta
                );

            exigir(
                salida.estadoFinal.esquemaExiste ===
                    estado.esquemaExiste &&
                salida.estadoFinal.cuentaExiste ===
                    estado.cuentaExiste,
                'RECURSOS_MODIFICADOS_DURANTE_DIAGNOSTICO'
            );

            salida.resultado = 'OK';
            salida.paso = 'DIAGNOSTICO_FINALIZADO';

            console.log(
                JSON.stringify(salida, null, 4)
            );

            return;

        }

        // ------------------------------------------
        // MODO DE RETIRADA EFECTIVA
        // ------------------------------------------

        paso = 'REVALIDACION_SEGURIDAD';

        verificarServidorDetenido();

        await verificarArchivosLocales();

        verificarAclWindows();

        const relectura = await leerManifiesto();

        exigir(
            relectura.huellaArchivo ===
                lectura.huellaArchivo,
            'MANIFIESTO_MODIFICADO'
        );

        const estadoActual =
            await verificarRecursos(
                conexion,
                esquema,
                cuenta
            );

        exigir(
            estadoActual.esquemaExiste ===
                estado.esquemaExiste &&
            estadoActual.cuentaExiste ===
                estado.cuentaExiste,
            'ESTADO_RECURSOS_MODIFICADO'
        );

        if (estadoActual.cuentaExiste) {

            paso = 'RETIRADA_CUENTA';

            await retirarCuenta(
                conexion,
                esquema,
                cuenta
            );

            salida.cuentaRetirada = true;

        }

        if (estadoActual.esquemaExiste) {

            paso = 'RETIRADA_ESQUEMA';

            await retirarEsquema(
                conexion,
                esquema,
                cuenta
            );

            salida.esquemaRetirado = true;

        }

        paso = 'VERIFICACION_RETIRADA';

        salida.estadoFinal =
            await obtenerEstadoRecursos(
                conexion,
                esquema,
                cuenta
            );

        exigir(
            !salida.estadoFinal.esquemaExiste &&
            !salida.estadoFinal.cuentaExiste,
            'RETIRADA_MYSQL_INCOMPLETA'
        );

        paso = 'HUELLA_ORIGEN_FINAL';

        huellaDespues = await obtenerHuella(
            conexion
        );

        salida.huellaOrigenDespues =
            huellaDespues.global;

        salida.origenIntacto =
            huellaAntes.global ===
            huellaDespues.global;

        exigir(
            salida.origenIntacto,
            'HUELLA_ORIGEN_MODIFICADA'
        );

        paso = 'RETIRADA_ARCHIVOS_LOCALES';

        await retirarArchivos(
            lectura.huellaArchivo
        );

        salida.archivosRetirados = true;

        salida.resultado = 'OK';
        salida.paso = 'ENTORNO_RETIRADO';

        console.log(
            JSON.stringify(salida, null, 4)
        );

    } catch (error) {

        salida.resultado = 'ERROR';
        salida.paso = paso;

        salida.errores.push({
            codigo: codigoError(error)
        });

        // Consultar el estado real de los recursos.
        // No intentar nuevas operaciones destructivas.

        if (conexion && esquema && cuenta) {

            try {

                salida.estadoFinal =
                    await obtenerEstadoRecursos(
                        conexion,
                        esquema,
                        cuenta
                    );

            } catch (errorEstado) {

                salida.errores.push({
                    codigo: codigoError(errorEstado),
                    contexto: 'VERIFICACION_ESTADO_FINAL'
                });

            }

        }

        if (conexion && huellaAntes) {

            try {

                huellaDespues =
                    await obtenerHuella(conexion);

                salida.huellaOrigenDespues =
                    huellaDespues.global;

                salida.origenIntacto =
                    huellaAntes.global ===
                    huellaDespues.global;

            } catch (errorHuella) {

                salida.errores.push({
                    codigo: codigoError(errorHuella),
                    contexto: 'HUELLA_ORIGEN_FINAL'
                });

            }

        }

        try {

            await fs.access(ARCHIVO_MANIFIESTO);

            salida.manifiestoConservado = true;

        } catch {

            salida.manifiestoConservado = false;

        }

        salida.requiereRevision = true;

        console.error(
            JSON.stringify(salida, null, 4)
        );

        process.exitCode = 1;

    } finally {

        if (conexion) {

            if (bloqueoAdquirido) {

                await query(
                    conexion,
                    'SELECT RELEASE_LOCK(?)',
                    ['plakoro:retirar:' + esquema]
                ).catch(() => {});

            }

            await conexion.end().catch(() => {});

        }

    }

}


// ==================================================
// 9. EXPORTACIONES PARA PRUEBAS UNITARIAS
// ==================================================

module.exports = {
    verificarArchivosLocales,
    verificarAclWindows,
    leerManifiesto,
    verificarPrivilegios,
    obtenerModo,
    verificarNombreEsquema,
    verificarNombreCuenta,
    verificarCorrespondencia,
    identificador,
    ambitoPermisos,
    codigoError
};


// ==================================================
// 10. PUNTO DE ENTRADA
// ==================================================

if (require.main === module) {

    main().catch(() => {

        console.error(JSON.stringify({
            resultado: 'ERROR',
            codigo: 'ERROR_FATAL_RETIRADOR'
        }));

        process.exitCode = 1;

    });

}
