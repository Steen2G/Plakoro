
// ==================================================
// PLAKORO
// Etapa 18.8.7.8 - Entorno aislado de Postman
// prepararEntornoPostman.mysql.js
// ==================================================

'use strict';

const assert = require('node:assert/strict');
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

// El entorno Postman de dados conserva su contrato de 26 tablas.
const ORIGEN = [...TABLAS, 'partida_jugador_activo', 'servidor_estado', 'schema_migrations'];

const CATALOGOS = [
    'elementos',
    'roles',
    'personajes',
    'ataques',
    'personaje_debilidad',
    'personaje_ataque',
    'personaje_dado_cara_fija',
    'personaje_chip',
    'personaje_chip_predeterminado'
];

const random = (bytes = 16) =>
    crypto.randomBytes(bytes).toString('hex');

const sha256 = valor =>
    crypto.createHash('sha256')
        .update(valor)
        .digest('hex');

const query = async (conexion, sql, parametros = []) =>
    (await conexion.query(sql, parametros))[0];

const execute = async (conexion, sql, parametros = []) =>
    (await conexion.execute(sql, parametros))[0];


// ==================================================
// 1. VALIDACIONES GENERALES
// ==================================================

function exigir(condicion, codigo) {

    if (!condicion) {
        throw new Error(codigo);
    }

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

function obtenerModo() {

    const argumentos = process.argv.slice(2);

    exigir(
        argumentos.length === 1 &&
        [
            '--dry-run',
            '--mysql-aislado'
        ].includes(argumentos[0]),
        'MODO_DE_EJECUCION_NO_AUTORIZADO'
    );

    return argumentos[0];

}

function configuracionAdministrativa() {

    const config = {
        host: process.env.DB_HOST,
        port: Number(process.env.DB_PORT),
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        database: process.env.DB_NAME,
        multipleStatements: false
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


// ==================================================
// 2. PROTECCION DE ARCHIVOS LOCALES
// ==================================================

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

async function verificarManifiestoInexistente() {

    try {

        await fs.access(ARCHIVO_MANIFIESTO);

    } catch (error) {

        if (error.code === 'ENOENT') {
            return;
        }

        throw error;

    }

    throw new Error(
        'YA_EXISTE_UN_ENTORNO_POSTMAN_LOCAL'
    );

}


function ejecutarPowerShellAcl(script, objetivo) {

    try {

        execFileSync(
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
                    PLAKORO_ACL_TARGET: objetivo
                },
                stdio: 'ignore',
                windowsHide: true,
                timeout: 30000
            }
        );

    } catch (error) {

        throw new Error(
            'PROTECCION_ACL_WINDOWS_FALLIDA',
            { cause: error }
        );

    }

}


function protegerDirectorioWindows() {

    const script = `
$ErrorActionPreference = 'Stop'

$p = $env:PLAKORO_ACL_TARGET

$item = Get-Item -LiteralPath $p -Force

if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) {
    throw 'REPARSE_POINT'
}

$sids = @(
    [Security.Principal.WindowsIdentity]::GetCurrent().User.Value
    'S-1-5-18'
    'S-1-5-32-544'
) | Select-Object -Unique

$acl = Get-Acl -LiteralPath $p

$acl.SetAccessRuleProtection($true, $false)

foreach ($rule in @($acl.Access)) {
    $acl.RemoveAccessRuleSpecific($rule)
}

foreach ($sid in $sids) {

    $identity = New-Object Security.Principal.SecurityIdentifier($sid)

    $rule = New-Object Security.AccessControl.FileSystemAccessRule(
        $identity,
        'FullControl',
        'ContainerInherit,ObjectInherit',
        'None',
        'Allow'
    )

    $acl.AddAccessRule($rule)

}

Set-Acl -LiteralPath $p -AclObject $acl

$actual = Get-Acl -LiteralPath $p

if (-not $actual.AreAccessRulesProtected) {
    throw 'HERENCIA_ACTIVA'
}

$rules = @(
    $actual.GetAccessRules(
        $true,
        $true,
        [Security.Principal.SecurityIdentifier]
    )
)

if ($rules.Count -ne $sids.Count) {
    throw 'ACL_INCORRECTA'
}

foreach ($sid in $sids) {
    if (@($rules | Where-Object { $_.IdentityReference.Value -eq $sid }).Count -ne 1) {
        throw 'ACL_IDENTIDAD_INCORRECTA'
    }
}

foreach ($rule in $rules) {

    if (
        $rule.IdentityReference.Value -notin $sids -or
        $rule.IsInherited -or
        $rule.AccessControlType -ne 'Allow' -or
        $rule.FileSystemRights -ne 'FullControl' -or
        $rule.InheritanceFlags -ne 'ContainerInherit,ObjectInherit' -or
        $rule.PropagationFlags -ne 'None'
    ) {
        throw 'ACL_INCORRECTA'
    }

}
`;

    ejecutarPowerShellAcl(
        script,
        DIRECTORIO_LOCAL
    );

}


async function prepararDirectorioPrivado() {

    exigir(
        process.platform === 'win32',
        'PLATAFORMA_NO_AUTORIZADA'
    );

    // Creacion exclusiva.
    // No reutilizar directorios preexistentes.

    await fs.mkdir(
        DIRECTORIO_LOCAL,
        {
            mode: 0o700
        }
    );

    try {

        protegerDirectorioWindows();

    } catch (error) {

        await fs.rmdir(
            DIRECTORIO_LOCAL
        ).catch(() => {});

        throw error;

    }

}


async function guardarManifiesto(manifiesto) {

    const archivo = await fs.open(
        ARCHIVO_MANIFIESTO,
        'wx',
        0o600
    );

    try {

        await archivo.writeFile(
            JSON.stringify(manifiesto, null, 4),
            'utf8'
        );

        await archivo.sync();

        await archivo.close();

        ejecutarPowerShellAcl(`
$ErrorActionPreference = 'Stop'

$p = $env:PLAKORO_ACL_TARGET

$sids = @(
    [Security.Principal.WindowsIdentity]::GetCurrent().User.Value
    'S-1-5-18'
    'S-1-5-32-544'
) | Select-Object -Unique

if ((Get-Item -LiteralPath $p -Force).Attributes -band [IO.FileAttributes]::ReparsePoint) {
    throw 'REPARSE_POINT'
}
$acl = Get-Acl -LiteralPath $p

$rules = @(
    $acl.GetAccessRules(
        $true,
        $true,
        [Security.Principal.SecurityIdentifier]
    )
)

if ($rules.Count -ne $sids.Count) {
    throw 'ACL_ARCHIVO_INCORRECTA'
}

foreach ($sid in $sids) {
    if (@($rules | Where-Object { $_.IdentityReference.Value -eq $sid }).Count -ne 1) {
        throw 'ACL_IDENTIDAD_INCORRECTA'
    }
}

foreach ($rule in $rules) {

    if (
        $rule.IdentityReference.Value -notin $sids -or
        -not $rule.IsInherited -or
        $rule.AccessControlType -ne 'Allow' -or
        $rule.FileSystemRights -ne 'FullControl'
    ) {
        throw 'ACL_ARCHIVO_INCORRECTA'
    }

}
`, ARCHIVO_MANIFIESTO);

    } catch (error) {

        await archivo.close().catch(() => {});

        await fs.unlink(
            ARCHIVO_MANIFIESTO
        );

        throw error;

    }

}

// ==================================================
// 3. VERIFICACION DE CONEXIONES
// ==================================================


async function obtenerClavePublicaMysql(origen) {

    // Confirmar que la conexión corresponde
    // a la base de origen autorizada.

    await verificarConexion(
        origen,
        BASE_ORIGEN
    );

    // Obtener la clave pública directamente
    // desde el servidor MySQL.

    const filas = await query(
        origen,
        `SHOW GLOBAL STATUS
        LIKE 'Caching_sha2_password_rsa_public_key'`
    );

    exigir(
        filas.length === 1,
        'CLAVE_PUBLICA_MYSQL_NO_DISPONIBLE'
    );

    const contenido = filas[0].Value;

    exigir(
        typeof contenido === 'string' &&
        contenido.trim().length > 0,
        'CLAVE_PUBLICA_MYSQL_VACIA'
    );

    const contenidoPem = contenido.trim();

    exigir(
        !contenidoPem.includes('PRIVATE KEY') &&
        (
            contenidoPem.includes(
                '-----BEGIN PUBLIC KEY-----'
            ) ||
            contenidoPem.includes(
                '-----BEGIN RSA PUBLIC KEY-----'
            )
        ),
        'FORMATO_CLAVE_PUBLICA_MYSQL_INVALIDO'
    );

    let clave;

    try {

        clave = crypto.createPublicKey(
            contenidoPem
        );

    } catch (error) {

        throw new Error(
            'CLAVE_PUBLICA_MYSQL_INVALIDA',
            { cause: error }
        );

    }

    const bits =
        clave.asymmetricKeyDetails?.modulusLength;

    exigir(
        clave.asymmetricKeyType === 'rsa' &&
        Number.isInteger(bits) &&
        bits >= 2048,
        'CLAVE_RSA_MYSQL_NO_SEGURA'
    );

    const pem = clave.export({
        type: 'spki',
        format: 'pem'
    });

    const der = clave.export({
        type: 'spki',
        format: 'der'
    });

    const huella = sha256(der);

    return {
        pem,
        huella,
        bits
    };

}

async function verificarConexion(
    conexion,
    esquemaEsperado
) {

    const [estado] = await query(
        conexion,
        `SELECT
            DATABASE() AS db,
            @@foreign_key_checks AS fk,
            @@transaction_isolation AS iso`
    );

    exigir(
        estado.db === esquemaEsperado,
        'CONEXION_A_ESQUEMA_INCORRECTO'
    );

    exigir(
        Number(estado.fk) === 1,
        'CLAVES_FORANEAS_DESACTIVADAS'
    );

    exigir(
        estado.iso === 'REPEATABLE-READ',
        'AISLAMIENTO_MYSQL_INCORRECTO'
    );

    return estado;

}

async function verificarTablasOrigen(origen) {

    const filas = await query(
        origen,
        `SELECT TABLE_NAME AS tabla
         FROM information_schema.TABLES
         WHERE TABLE_SCHEMA = DATABASE()
           AND TABLE_TYPE = 'BASE TABLE'
         ORDER BY TABLE_NAME`
    );

    assert.deepEqual(
        filas.map(f => f.tabla).sort(),
        [...ORIGEN].sort(),
        'ESTRUCTURA_ORIGEN_NO_COINCIDE'
    );

    const referenciasExternas = await query(
        origen,
        `SELECT TABLE_NAME
         FROM information_schema.KEY_COLUMN_USAGE
         WHERE TABLE_SCHEMA = DATABASE()
           AND REFERENCED_TABLE_SCHEMA IS NOT NULL
           AND REFERENCED_TABLE_SCHEMA <> DATABASE()`
    );

    exigir(
        referenciasExternas.length === 0,
        'REFERENCIAS_EXTERNAS_EN_ORIGEN'
    );

    const triggers = await query(
        origen,
        `SELECT TRIGGER_NAME
         FROM information_schema.TRIGGERS
         WHERE TRIGGER_SCHEMA = DATABASE()`
    );

    exigir(
        triggers.length === 2 && ['proteger_host','proteger_snapshot'].every(
            nombre => triggers.some(t => t.TRIGGER_NAME === nombre)
        ),
        'TRIGGERS_NO_CONTEMPLADOS'
    );

    const motores = await query(
        origen,
        `SELECT TABLE_NAME, ENGINE
         FROM information_schema.TABLES
         WHERE TABLE_SCHEMA = DATABASE()
           AND TABLE_TYPE = 'BASE TABLE'
           AND ENGINE <> 'InnoDB'`
    );

    exigir(
        motores.length === 0,
        'MOTOR_NO_TRANSACCIONAL'
    );

}


// ==================================================
// 4. HUELLA DE INTEGRIDAD
// ==================================================

async function huellaEnTransaccion(conexion) {

    const resultado = {};

    for (const tabla of [...ORIGEN].sort()) {

        const filas = await query(
            conexion,
            'SELECT * FROM ' + identificador(tabla)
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

    return resultado;

}

async function obtenerHuella(conexion) {

    await query(
        conexion,
        'START TRANSACTION WITH CONSISTENT SNAPSHOT, READ ONLY'
    );

    try {

        return await huellaEnTransaccion(conexion);

    } finally {

        await conexion.rollback();

    }

}


// ==================================================
// 5. CAPTURA DE ESTRUCTURAS Y CATALOGOS
// ==================================================

async function capturarOrigen(origen) {

    await verificarConexion(origen, BASE_ORIGEN);
    await verificarTablasOrigen(origen);

    const estructuras = {};
    const catalogos = {};

    await query(
        origen,
        'START TRANSACTION WITH CONSISTENT SNAPSHOT, READ ONLY'
    );

    try {

        const huella = await huellaEnTransaccion(
            origen
        );

        for (const tabla of TABLAS) {

            const [fila] = await query(
                origen,
                'SHOW CREATE TABLE ' +
                identificador(tabla)
            );

            let ddl = fila['Create Table'];

            exigir(
                typeof ddl === 'string' &&
                ddl.startsWith(
                    'CREATE TABLE `' + tabla + '` ('
                ) &&
                !/plakoro|;/i.test(ddl),
                'DDL_ORIGEN_NO_AUTORIZADO'
            );

            // No conservar los contadores AUTO_INCREMENT
            // procedentes de los registros reales.
            ddl = ddl.replace(
                /\sAUTO_INCREMENT=\d+/gi,
                ''
            );

            estructuras[tabla] = ddl;

        }

        for (const tabla of CATALOGOS) {

            const filtro = tabla === 'roles'
                ? " WHERE nombre_rol = 'JUGADOR'"
                : '';

            catalogos[tabla] = await query(
                origen,
                'SELECT * FROM ' +
                identificador(tabla) +
                filtro
            );

        }

        exigir(
            catalogos.roles.length === 1,
            'ROL_JUGADOR_NO_DISPONIBLE'
        );

        exigir(
            catalogos.personaje_chip.length === 54,
            'CATALOGO_CHIPS_NO_COINCIDE'
        );

        exigir(
            catalogos.personaje_chip_predeterminado
                .length === 36,
            'PLANTILLAS_NO_COINCIDEN'
        );

        exigir(
            catalogos.personaje_dado_cara_fija
                .length === 18,
            'CARAS_FIJAS_NO_COINCIDEN'
        );

        const dependencias = await query(
            origen,
            `SELECT DISTINCT
                TABLE_NAME AS tabla,
                REFERENCED_TABLE_NAME AS referencia
             FROM information_schema.KEY_COLUMN_USAGE
             WHERE TABLE_SCHEMA = DATABASE()
               AND REFERENCED_TABLE_NAME IS NOT NULL`
        );

        return {
            huella,
            estructuras,
            catalogos,
            dependencias
        };

    } finally {

        await origen.rollback();

    }

}


// ==================================================
// 6. ORDEN DE CREACION DE TABLAS
// ==================================================

function ordenarTablas(dependencias) {

    const pendientes = new Set(TABLAS);
    const creadas = new Set();
    const orden = [];

    while (pendientes.size > 0) {

        let progreso = false;

        for (const tabla of [...pendientes]) {

            const requeridas = dependencias
                .filter(d =>
                    d.tabla === tabla &&
                    d.referencia !== tabla
                )
                .map(d => d.referencia);

            if (
                requeridas.every(r =>
                    creadas.has(r)
                )
            ) {

                orden.push(tabla);
                creadas.add(tabla);
                pendientes.delete(tabla);
                progreso = true;

            }

        }

        exigir(
            progreso,
            'DEPENDENCIAS_CIRCULARES_NO_CONTEMPLADAS'
        );

    }

    return orden;

}


// ==================================================
// 7. CREACION DE ESTRUCTURAS Y CATALOGOS
// ==================================================

async function crearEstructuras(
    conexion,
    esquema,
    captura
) {

    await verificarConexion(conexion, esquema);

    const orden = ordenarTablas(
        captura.dependencias
    );

    for (const tabla of orden) {

        await query(
            conexion,
            captura.estructuras[tabla]
        );

    }

    const referenciasExternas = await query(
        conexion,
        `SELECT TABLE_NAME
         FROM information_schema.KEY_COLUMN_USAGE
         WHERE TABLE_SCHEMA = DATABASE()
           AND REFERENCED_TABLE_SCHEMA IS NOT NULL
           AND REFERENCED_TABLE_SCHEMA <> DATABASE()`
    );

    exigir(
        referenciasExternas.length === 0,
        'REFERENCIAS_EXTERNAS_EN_ESQUEMA_TEMPORAL'
    );

    await conexion.beginTransaction();

    try {

        for (const tabla of orden) {

            if (!CATALOGOS.includes(tabla)) {
                continue;
            }

            const filas = captura.catalogos[tabla];

            if (filas.length === 0) {
                continue;
            }

            const campos = Object.keys(filas[0]);

            const columnas = campos
                .map(identificador)
                .join(', ');

            const valores = campos
                .map(() => '?')
                .join(', ');

            const sql =
                'INSERT INTO ' +
                identificador(tabla) +
                ' (' + columnas + ')' +
                ' VALUES (' + valores + ')';

            for (const fila of filas) {

                const parametros = campos.map(campo => {

                    const valor = fila[campo];

                    if (
                        valor !== null &&
                        typeof valor === 'object' &&
                        !(valor instanceof Date) &&
                        !Buffer.isBuffer(valor)
                    ) {
                        return JSON.stringify(valor);
                    }

                    return valor;

                });

                await execute(
                    conexion,
                    sql,
                    parametros
                );

            }

        }

        await conexion.commit();

    } catch (error) {

        await conexion.rollback();
        throw error;

    }

}


// ==================================================
// 8. CUENTA MYSQL RESTRINGIDA
// ==================================================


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


function ambitoPermisos(
    esquema,
    partialRevokes
) {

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


async function concederPermisos(admin, esquema, cuenta, partialRevokes) {
    verificarNombreEsquema(esquema);
    verificarNombreCuenta(cuenta);
    exigir(cuenta.slice(3) === esquema.slice(13), 'CUENTA_NO_CORRESPONDE');
    const cuentaSql = mysql.escape(cuenta) + "@'localhost'";
    await query(
        admin,
        'GRANT SELECT, INSERT, UPDATE, DELETE ON ' +
        ambitoPermisos(
            esquema,
            partialRevokes
        ) +
        ' TO ' +
        cuentaSql
    );
}

async function verificarCuentaRestringida(
    conexion,
    esquema,
    cuenta,
    partialRevokes
) {

    await verificarConexion(
        conexion,
        esquema
    );

    const [identidad] = await query(
        conexion,
        'SELECT CURRENT_USER() AS cuenta'
    );

    exigir(
        identidad.cuenta === cuenta + '@localhost',
        'CUENTA_MYSQL_INCORRECTA'
    );

    const permisos = await query(
        conexion,
        'SHOW GRANTS FOR CURRENT_USER'
    );

    const grants = permisos.map(fila =>
        Object.values(fila)[0]
    );

    verificarNombreCuenta(cuenta);

    exigir(
        await obtenerPartialRevokes(conexion) ===
            partialRevokes,
        'PARTIAL_REVOKES_MODIFICADO'
    );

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

    exigir(
        grants.length === esperados.length &&
        esperados.every(g =>
            grants.includes(g)
        ),
        'PRIVILEGIOS_INESPERADOS'
    );

    // Comprobar que la cuenta temporal
    // no puede leer la base principal.

    let accesoDenegado = false;

    try {

        await query(
            conexion,
            'SELECT 1 FROM `plakoro`.`usuarios` LIMIT 1'
        );

    } catch (error) {

        accesoDenegado = [
            'ER_TABLEACCESS_DENIED_ERROR',
            'ER_DBACCESS_DENIED_ERROR'
        ].includes(error.code);

    }

    exigir(
        accesoDenegado,
        'CUENTA_TEMPORAL_NO_ESTA_AISLADA'
    );

    return grants;

}

// ==================================================
// 9. GENERACION DE USUARIOS SINTETICOS
// ==================================================

async function crearUsuarios(pool) {

    // Inyectar exclusivamente el pool aislado.
    // Evita cargar el pool normal del backend.

    const moduloConexion = require.resolve(
        '../../database/connection'
    );

    exigir(
        !require.cache[moduloConexion],
        'POOL_PRINCIPAL_YA_CARGADO'
    );

    require.cache[moduloConexion] = {
        id: moduloConexion,
        filename: moduloConexion,
        loaded: true,
        exports: pool
    };

    const AuthService = require(
        '../../services/AuthService'
    );

    const DiceService = require(
        '../../services/DiceService'
    );

    const usuarios = [];

    for (const letra of ['a', 'b', 'c', 'd']) {

        const nombre =
            'postman_jugador_' + letra;

        const password = random(24);

        const usuario =
            await AuthService.registrarUsuario({
                nombre_usuario: nombre,
                correo: nombre + '@example.invalid',
                password
            });

        const perfiles = await execute(
            pool,
            `SELECT
                id_perfil,
                id_pj
             FROM perfil_personaje
             WHERE id_usuario = ?
             ORDER BY id_pj`,
            [usuario.id_usuario]
        );

        exigir(
            perfiles.length === 3,
            'PERFILES_SINTETICOS_INCOMPLETOS'
        );

        for (const perfil of perfiles) {

            const dados =
                await DiceService.obtenerDadosPerfil(
                    usuario.id_usuario,
                    perfil.id_perfil
                );

            exigir(
                dados.configuracion_completa === true &&
                dados.total_equipados === 12 &&
                dados.dados.length === 3,
                'ENEKORO_SINTETICOS_INVALIDOS'
            );

        }

        usuarios.push({
            letra,
            id_usuario: usuario.id_usuario,
            nombre_usuario: nombre,
            password,
            perfiles
        });

    }

    return usuarios;

}


// ==================================================
// 10. PARTIDAS SINTETICAS
// ==================================================

async function crearPartidas(
    pool,
    esquema,
    usuarios
) {

    const conexion = await pool.getConnection();

    const partidas = [];

    try {

        await verificarConexion(conexion, esquema);
        await conexion.beginTransaction();

        for (const escenario of [
            {
                letra: 'c',
                estado: 'PREPARACION',
                codigo: 'PMTESTCABCDE'
            },
            {
                letra: 'd',
                estado: 'EN_CURSO',
                codigo: 'PMTESTDABCDE'
            }
        ]) {

            const usuario = usuarios.find(
                u => u.letra === escenario.letra
            );

            const perfil = usuario.perfiles.find(
                p => p.id_pj === 1
            );

            exigir(
                Boolean(perfil),
                'PERFIL_DE_PARTIDA_NO_DISPONIBLE'
            );

            const sala = await execute(
                conexion,
                `INSERT INTO salas
                    (codigo_invitacion, id_host)
                 VALUES (?, ?)`,
                [
                    escenario.codigo,
                    usuario.id_usuario
                ]
            );

            const partida = await execute(
                conexion,
                `INSERT INTO partidas
                    (id_sala, numero_partida, estado)
                 VALUES (?, ?, ?)`,
                [
                    sala.insertId,
                    1,
                    escenario.estado
                ]
            );

            await execute(
                conexion,
                `INSERT INTO partida_jugador
                    (
                        id_partida,
                        id_usuario,
                        id_perfil,
                        orden_jugador,
                        ps_actual,
                        ps_maximos, snapshot_version, snapshot_json
                    )
                 VALUES (?, ?, ?, ?, ?, ?, 1, ?)`,
                [
                    partida.insertId,
                    usuario.id_usuario,
                    perfil.id_perfil,
                    1,
                    10,
                    10,
                    require('../integration/snapshotSintetico')(usuario.id_usuario, perfil.id_perfil)
                ]
            );

            partidas.push({
                id_sala: sala.insertId,
                id_partida: partida.insertId,
                id_usuario: usuario.id_usuario,
                id_perfil: perfil.id_perfil,
                estado: escenario.estado
            });

        }

        await conexion.commit();

        return partidas;

    } catch (error) {

        await conexion.rollback();
        throw error;

    } finally {

        conexion.release();

    }

}


// ==================================================
// 11. AUDITORIA DE DATOS SINTETICOS
// ==================================================

async function verificarInventario(
    conexion,
    esquema
) {

    await verificarConexion(conexion, esquema);

    const esperados = {
        usuarios: 4,
        usuario_rol: 4,
        usuario_personaje: 12,
        perfil_personaje: 12,
        perfil_chip: 144,
        personaje_chip: 54,
        personaje_chip_predeterminado: 36,
        personaje_dado_cara_fija: 18,
        salas: 2,
        partidas: 2,
        partida_jugador: 2
    };

    const resultado = {};

    for (const [tabla, esperado] of
        Object.entries(esperados)) {

        const [fila] = await query(
            conexion,
            'SELECT COUNT(*) AS total FROM ' +
            identificador(tabla)
        );

        const total = Number(fila.total);

        exigir(
            total === esperado,
            'INVENTARIO_INCORRECTO_' +
            tabla.toUpperCase()
        );

        resultado[tabla] = total;

    }

    const estados = await query(
        conexion,
        `SELECT
            u.nombre_usuario,
            p.estado
         FROM usuarios u
         LEFT JOIN partida_jugador j
            ON j.id_usuario = u.id_usuario
         LEFT JOIN partidas p
            ON p.id_partida = j.id_partida
         ORDER BY u.nombre_usuario`
    );

    assert.deepEqual(
        estados.map(fila => fila.estado),
        [
            null,
            null,
            'PREPARACION',
            'EN_CURSO'
        ],
        'ESTADOS_SINTETICOS_INCORRECTOS'
    );

    return {
        cantidades: resultado,
        estados
    };

}


// ==================================================
// 12. RETIRADA CONTROLADA ANTE ERROR
// ==================================================

async function limpiarRecursos(
    admin,
    esquema,
    cuenta,
    esquemaCreado,
    cuentaCreada
) {

    verificarNombreEsquema(esquema);
    verificarNombreCuenta(cuenta);

    exigir(cuenta.slice(3) === esquema.slice(13), 'CUENTA_NO_CORRESPONDE');
    const errores = [];

    if (cuentaCreada) {

        try {

            await query(
                admin,
                'DROP USER ' +
                mysql.escape(cuenta) +
                "@'localhost'"
            );

        } catch (error) {

            errores.push({
                recurso: 'cuenta',
                codigo: error.code || 'ERROR_INTERNO'
            });

        }

    }

    if (esquemaCreado) {

        try {

            await query(
                admin,
                'DROP DATABASE ' +
                identificador(esquema)
            );

        } catch (error) {

            errores.push({
                recurso: 'esquema',
                codigo: error.code || 'ERROR_INTERNO'
            });

        }

    }

    return errores;

}


// ==================================================
// 13. EJECUCION PRINCIPAL
// ==================================================

async function main() {

    let paso = 'VALIDACION_INICIAL';

    let origen;
    let admin;
    let destino;
    let restringida;
    let pool;

    let esquemaCreado = false;
    let cuentaCreada = false;
    let directorioCreado = false;

    const sufijo = random(12);

    const esquema = 'test_postman_' + sufijo;
    const cuenta = 'pm_' + sufijo;

    const passwordMysql = random(32);
    const jwtSecret = random(48);

    const salida = {
        resultado: 'ERROR',
        paso,
        errores: []
    };

    try {

        const modo = obtenerModo();

        salida.modo = modo;

        verificarNombreEsquema(esquema);
        verificarNombreCuenta(cuenta);

        await verificarGitignore();
        await verificarManifiestoInexistente();

        const config = configuracionAdministrativa();

        paso = 'LECTURA_ORIGEN';

        origen = await mysql.createConnection(config);

        await query(
            origen,
            'SET SESSION TRANSACTION READ ONLY'
        );

        paso = 'VALIDACION_CLAVE_PUBLICA_MYSQL';

        const clavePublicaMysql =
            await obtenerClavePublicaMysql(origen);

        salida.autenticacionMysql = {
            mecanismo: 'RSA_CLAVE_PUBLICA_FIJADA',
            bits: clavePublicaMysql.bits,
            huellaSha256: clavePublicaMysql.huella,
            recuperacionAutomatica: false
        };

        paso = 'LECTURA_ORIGEN';

        const captura = await capturarOrigen(origen);

        const orden = ordenarTablas(
            captura.dependencias
        );

        const existentes = await query(
            origen,
            `SELECT SCHEMA_NAME AS esquema
             FROM information_schema.SCHEMATA
             WHERE LEFT(SCHEMA_NAME, 13) =
                'test_postman_'`
        );

        exigir(
            existentes.length === 0,
            'EXISTEN_ESQUEMAS_POSTMAN_ANTERIORES'
        );

        salida.baseOrigen = BASE_ORIGEN;
        salida.tablas = TABLAS.length;
        salida.catalogos = CATALOGOS.length;
        salida.ordenCreacion = orden;

        salida.huellaOrigen = sha256(
            JSON.stringify(captura.huella)
        );

        if (modo === '--dry-run') {

            const huellaFinal =
                await obtenerHuella(origen);

            assert.deepEqual(
                huellaFinal,
                captura.huella,
                'ORIGEN_MODIFICADO_DURANTE_DIAGNOSTICO'
            );

            salida.resultado = 'OK';
            salida.paso = 'DIAGNOSTICO_FINALIZADO';
            salida.esquemasCreados = 0;
            salida.cuentasCreadas = 0;
            salida.origenIntacto = true;

            console.log(
                JSON.stringify(salida, null, 4)
            );

            return;

        }

        paso = 'PROTECCION_DIRECTORIO_LOCAL';

        await prepararDirectorioPrivado();

        directorioCreado = true;

        paso = 'CONEXION_ADMINISTRATIVA';

        // Conexion administrativa sin base predeterminada.
        // No se ejecutan escrituras sobre plakoro.

        admin = await mysql.createConnection({
            ...config,
            database: undefined
        });

        paso = 'CREACION_ESQUEMA';

        await query(
            admin,
            'CREATE DATABASE ' +
            identificador(esquema) +
            ' CHARACTER SET utf8mb4' +
            ' COLLATE utf8mb4_unicode_ci'
        );

        esquemaCreado = true;

        destino = await mysql.createConnection({
            ...config,
            database: esquema
        });

        paso = 'ESTRUCTURAS_Y_CATALOGOS';

        await crearEstructuras(
            destino,
            esquema,
            captura
        );

        paso = 'CREACION_CUENTA_RESTRINGIDA';

        const cuentaSql =
            mysql.escape(cuenta) + "@'localhost'";

        await query(
            admin,
            'CREATE USER ' +
            cuentaSql +
            ' IDENTIFIED BY ' +
            mysql.escape(passwordMysql)
        );

        cuentaCreada = true;

        const partialRevokes =
            await obtenerPartialRevokes(admin);

        await concederPermisos(admin, esquema, cuenta, partialRevokes);

        const configAislada = {
            host: config.host,
            port: config.port,
            user: cuenta,
            password: passwordMysql,
            database: esquema,

            multipleStatements: false,

            allowPublicKeyRetrieval: false,

            serverPublicKey: clavePublicaMysql.pem
        };

        paso = 'VERIFICACION_CUENTA';

        restringida = await mysql.createConnection(
            configAislada
        );

        await verificarCuentaRestringida(
            restringida,
            esquema,
            cuenta,
            partialRevokes
        );

        pool = mysql.createPool({
            ...configAislada,
            waitForConnections: true,
            connectionLimit: 4,
            queueLimit: 0
        });

        paso = 'USUARIOS_SINTETICOS';

        const usuarios = await crearUsuarios(pool);

        paso = 'PARTIDAS_SINTETICAS';

        const partidas = await crearPartidas(
            pool,
            esquema,
            usuarios
        );

        paso = 'AUDITORIA_FINAL';

        const inventario =
            await verificarInventario(
                restringida,
                esquema
            );

        const huellaFinal =
            await obtenerHuella(origen);

        assert.deepEqual(
            huellaFinal,
            captura.huella,
            'BASE_PRINCIPAL_MODIFICADA'
        );

        paso = 'MANIFIESTO_LOCAL';

        await guardarManifiesto({
            version: 1,
            proyecto: 'Plakoro',
            finalidad: 'Pruebas manuales Postman',
            creado: new Date().toISOString(),

            esquema,

            mysql: configAislada,

            autenticacionMysql: {
                mecanismo: 'RSA_CLAVE_PUBLICA_FIJADA',
                bits: clavePublicaMysql.bits,
                huellaSha256: clavePublicaMysql.huella,
                recuperacionAutomatica: false
            },

            servidor: {
                host: '127.0.0.1',
                port: PUERTO_HTTP,
                jwtSecret,
                jwtExpiresIn: '8h'
            },

            usuarios,
            partidas,
            inventario,

            huellaOrigen: captura.huella,

            huellaOrigenGlobal: sha256(
                JSON.stringify(captura.huella)
            )
        });

        salida.resultado = 'OK';
        salida.paso = 'ENTORNO_PREPARADO';
        salida.esquema = esquema;
        salida.cuentaMysql = cuenta;
        salida.esquemasCreados = 1;
        salida.cuentasCreadas = 1;
        salida.origenIntacto = true;
        salida.inventario = inventario;

        salida.usuarios = usuarios.map(u => ({
            nombre_usuario: u.nombre_usuario,
            id_usuario: u.id_usuario,
            perfiles: u.perfiles
        }));

        salida.partidas = partidas;

        salida.manifiesto =
            'tests/manual/.postman-local/entorno.json';

        console.log(
            JSON.stringify(salida, null, 4)
        );

    } catch (error) {

        salida.paso = paso;

        salida.errores.push({
            codigo: error.code ||
                (
                    /^[A-Z0-9_]+$/.test(
                        error.message || ''
                    )
                        ? error.message
                        : 'ERROR_INTERNO'
                )
        });

        // Cerrar las conexiones aisladas antes
        // de intentar retirar los recursos.

        if (pool) {
            await pool.end().catch(() => {});
            pool = null;
        }

        if (restringida) {
            await restringida.end().catch(() => {});
            restringida = null;
        }

        if (destino) {
            await destino.end().catch(() => {});
            destino = null;
        }

        if (
            admin &&
            (esquemaCreado || cuentaCreada)
        ) {

            const erroresLimpieza =
                await limpiarRecursos(
                    admin,
                    esquema,
                    cuenta,
                    esquemaCreado,
                    cuentaCreada
                );

            salida.limpieza = {
                esquema,
                cuenta,
                resultado:
                    erroresLimpieza.length === 0
                        ? 'OK'
                        : 'REQUIERE_REVISION',
                errores: erroresLimpieza
            };

        }

        
        if (directorioCreado) {

            try {

                await fs.rmdir(
                    DIRECTORIO_LOCAL
                );

            } catch (error) {

                salida.limpiezaLocal = {
                    resultado: 'REQUIERE_REVISION',
                    codigo:
                        error.code ||
                        'ERROR_INTERNO'
                };

            }

        }

        console.error(
            JSON.stringify(salida, null, 4)
        );

        process.exitCode = 1;


    } finally {

        for (const conexion of [
            pool,
            restringida,
            destino,
            admin,
            origen
        ]) {

            if (conexion) {

                await conexion.end().catch(() => {});

            }

        }

    }

}

module.exports = { ambitoPermisos, verificarCuentaRestringida, verificarInventario,
    verificarConexion, verificarNombreEsquema, verificarNombreCuenta, verificarGitignore,
    prepararDirectorioPrivado, guardarManifiesto, limpiarRecursos, concederPermisos };

if (require.main === module) main().catch(() => {

    console.error(JSON.stringify({
        resultado: 'ERROR',
        codigo: 'ERROR_FATAL_PREPARADOR'
    }));

    process.exitCode = 1;

});
