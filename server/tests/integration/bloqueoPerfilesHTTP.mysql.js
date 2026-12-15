// Ejecutar en un proceso independiente desde server con --mysql-aislado.

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const express = require('express');
const jwt = require('jsonwebtoken');
const { once } = require('node:events');
const mysql = require('mysql2/promise');

const eq = assert.deepEqual;
const random = () => crypto.randomBytes(12).toString('hex');
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const query = async (c, sql, args = []) => (await c.query(sql, args))[0];

const catalogos = [
    'elementos',
    'personajes',
    'roles',
    'personaje_debilidad'
];

const tablas = [
    ...catalogos,
    'personaje_dado_cara_fija',
    'personaje_chip',
    'personaje_chip_predeterminado',
    'usuarios',
    'usuario_rol',
    'usuario_personaje',
    'perfil_personaje',
    'perfil_chip',
    'ataques',
    'personaje_ataque',
    'perfil_ataque',
    'usuario_ataque_favorito',
    'salas',
    'sala_participante',
    'partidas',
    'partida_jugador'
];

const esquema = 'test_bloqueo_http_' + random();
const salida = { esquema, casos: [] };

// ==================================================
// VERIFICACION DEL ESQUEMA AISLADO
// ==================================================

async function verificar(c) {
    const [r] = await query(
        c,
        'SELECT DATABASE() db, @@foreign_key_checks fk, @@transaction_isolation iso'
    );

    assert(/^test_bloqueo_http_[a-f0-9]{24}$/.test(esquema));

    eq(r, {
        db: esquema,
        fk: 1,
        iso: 'REPEATABLE-READ'
    });
}

// ==================================================
// PREPARACION DE TABLAS Y CATALOGOS
// ==================================================

async function preparar(dev, db) {
    await verificar(db);

    for (const tabla of tablas) {
        const [fila] = await query(
            dev,
            'SHOW CREATE TABLE ' + tabla
        );

        const ddl = fila['Create Table'];

        assert(
            ddl.startsWith('CREATE TABLE `' + tabla + '` (') &&
            !/plakoro|;/i.test(ddl)
        );

        await query(db, ddl);
    }

    eq(
        await query(
            db,
            'SELECT TABLE_NAME FROM information_schema.KEY_COLUMN_USAGE ' +
            'WHERE TABLE_SCHEMA=DATABASE() AND REFERENCED_TABLE_SCHEMA<>DATABASE()'
        ),
        []
    );

    for (const tabla of [
        ...catalogos,
        'personaje_dado_cara_fija',
        'personaje_chip',
        'personaje_chip_predeterminado'
    ]) {
        const filtro = tabla === 'roles'
            ? " WHERE nombre_rol='JUGADOR'"
            : '';

        const filas = await query(
            dev,
            'SELECT * FROM ' + tabla + filtro
        );

        const campos = Object.keys(filas[0]);

        await query(
            db,
            'INSERT INTO ' + tabla +
            ' (' + campos.join(',') + ') VALUES ?',
            [filas.map(f => campos.map(k => f[k]))]
        );
    }
}

// ==================================================
// FUNCION PRINCIPAL
// ==================================================

async function main() {
    require('dotenv').config({ quiet: true });

    const config = require('../../config/database');

    eq(config.database, 'plakoro');

    const aislada = {
        ...config,
        database: esquema
    };

    let admin;
    let db;
    let pool;
    let creado = false;

    const dev = await mysql.createConnection(config);

    const existe = async () => (
        await query(
            admin,
            'SELECT SCHEMA_NAME FROM information_schema.SCHEMATA WHERE SCHEMA_NAME=?',
            [esquema]
        )
    ).length;

    try {
        await query(
            dev,
            'SET SESSION TRANSACTION READ ONLY'
        );

        const [origen] = await query(
            dev,
            'SELECT DATABASE() db, VERSION() version'
        );

        eq(origen.db, 'plakoro');

        salida.version = origen.version;
        salida.antes = await huellaReal(dev);

        admin = await mysql.createConnection({
            ...config,
            database: undefined
        });

        eq(
            await query(admin, 'SELECT DATABASE() db'),
            [{ db: null }]
        );

        eq(await existe(), 0);

        assert(/^test_bloqueo_http_[a-f0-9]{24}$/.test(esquema));

        await query(
            admin,
            'CREATE DATABASE ' + esquema +
            ' CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci'
        );

        creado = true;

        db = await mysql.createConnection(aislada);

        await preparar(dev, db);

        pool = mysql.createPool(aislada);

        const ruta = require.resolve('../../database/connection');

        assert(!require.cache[ruta]);

        const observador = {};

        require.cache[ruta] = {
            loaded: true,
            exports: instrumentar(pool, observador)
        };

        await escenarios(
            db,
            observador,
            instrumentar(pool, observador)
        );

        salida.despues = await huellaReal(dev);

        eq(salida.despues, salida.antes);

        salida.integridadPrincipal = {
            intacto: true,
            tablasVerificadas: Object.keys(salida.antes).length,
            registrosVerificados: Object.values(salida.antes)
                .reduce((total, tabla) => total + tabla.filas, 0)
        };

    } finally {
        await Promise.allSettled([
            pool?.end(),
            db?.end(),
            dev.end()
        ]);

        try {
            if (creado) {
                assert(
                    /^test_bloqueo_http_[a-f0-9]{24}$/.test(esquema) &&
                    esquema !== 'plakoro'
                );

                eq(await existe(), 1);

                eq(
                    await query(admin, 'SELECT DATABASE() db'),
                    [{ db: null }]
                );

                const lista = await query(
                    admin,
                    'SELECT TABLE_NAME t FROM information_schema.TABLES WHERE TABLE_SCHEMA=?',
                    [esquema]
                );

                assert(
                    lista.every(r => tablas.includes(r.t))
                );

                await query(
                    admin,
                    'DROP DATABASE ' + esquema
                );

                salida.retirado = await existe() === 0;

                assert(salida.retirado);
            }
        } finally {
            await admin?.end();
        }
    }
}

// ==================================================
// HUELLA DIGITAL DE LA BASE PRINCIPAL
// ==================================================

async function huellaReal(c) {
    eq(
        await query(c, 'SELECT DATABASE() db'),
        [{ db: 'plakoro' }]
    );

    await query(
        c,
        'START TRANSACTION WITH CONSISTENT SNAPSHOT, READ ONLY'
    );

    try {
        const lista = await query(
            c,
            "SELECT TABLE_NAME t " +
            "FROM information_schema.TABLES " +
            "WHERE TABLE_SCHEMA=DATABASE() " +
            "AND TABLE_TYPE='BASE TABLE' " +
            "ORDER BY TABLE_NAME"
        );

        const resultado = {};

        for (const { t } of lista) {
            assert(/^[a-z_]+$/.test(t));

            const filas = await query(
                c,
                'SELECT * FROM `' + t + '`'
            );

            resultado[t] = {
                filas: filas.length,
                sha256: sha(
                    JSON.stringify(
                        filas.map(f => JSON.stringify(f)).sort()
                    )
                )
            };
        }

        return resultado;

    } finally {
        await c.rollback();
    }
}

// ==================================================
// INSTRUMENTACION DE CONEXIONES
// ==================================================

function instrumentar(pool, obs) {

    async function getConnection() {
        const c = await pool.getConnection();

        try {
            await verificar(c);
        } catch (e) {
            c.destroy();
            throw e;
        }

        return {
            async execute(sql, args) {

                if (/FROM partida_jugador j/.test(sql)) {
                    obs.guard = (obs.guard || 0) + 1;

                    if (obs.fallo) {
                        throw Object.assign(
                            new Error('FALLO_CONTROLADO'),
                            { code: 'ECONNRESET' }
                        );
                    }
                }

                if (/^\s*(INSERT|UPDATE|DELETE)/i.test(sql)) {
                    obs.dml = (obs.dml || 0) + 1;
                }

                return c.execute(sql, args);
            },

            query: (...a) => c.query(...a),

            beginTransaction: () => c.beginTransaction(),

            commit: () => c.commit(),

            rollback: () => c.rollback(),

            release: () => c.release(),

            destroy: () => c.destroy()
        };
    }

    return {
        getConnection,

        async execute(...a) {
            const c = await getConnection();

            try {
                return await c.execute(...a);
            } finally {
                c.release();
            }
        },

        async query(...a) {
            const c = await getConnection();

            try {
                return await c.query(...a);
            } finally {
                c.release();
            }
        }
    };
}

// ==================================================
// ESCENARIOS DE INTEGRACION
// ==================================================

async function escenarios(db, obs, acceso) {

    const A = require('../../services/AttackService');
    const D = require('../../services/DiceService');
    const auth = require('../../services/AuthService');

    const sql = (s, p) => query(db, s, p);

    process.env.DB_NAME = 'plakoro_fixture22';
    process.env.JWT_SECRET = random() + random();
    process.env.JWT_EXPIRES_IN = '1h';

    const nuevo = () => ({
        nombre_usuario: random(),
        correo: random() + '@example.invalid',
        password: random()
    });

    const usuario1 = await auth.registrarUsuario(nuevo());
    const usuario2 = await auth.registrarUsuario(nuevo());

    const u = usuario1.id_usuario;
    const v = usuario2.id_usuario;

    const perfiles = uid => sql(
        'SELECT id_perfil,id_pj FROM perfil_personaje ' +
        'WHERE id_usuario=? ORDER BY id_pj',
        [uid]
    );

    const pp = await perfiles(u);
    const vv = await perfiles(v);

    eq(pp.length, 3);
    eq(vv.length, 3);

    const p = pp[0];
    const r = vv[1];

    // ==================================================
    // ATAQUES SINTETICOS
    // ==================================================

    const ids = new Map();

    for (const perfil of pp) {

        const ataques = [];

        for (let i = 0; i < 5; i++) {

            const resultado = await sql(
                "INSERT INTO ataques" +
                "(nombre,id_elemento,costo_energetico,tipo) " +
                "SELECT ?,id_elemento,JSON_OBJECT('AGUA',1)," +
                "'DANIO' FROM personajes WHERE id_pj=?",
                [
                    'PruebaHTTP_' + perfil.id_pj + '_' + i,
                    perfil.id_pj
                ]
            );

            ataques.push(resultado.insertId);

            await sql(
                'INSERT INTO personaje_ataque' +
                '(id_pj,id_ataque) VALUES(?,?)',
                [perfil.id_pj, resultado.insertId]
            );
        }

        ids.set(perfil.id_pj, ataques);
    }

    const ataquesA = ids.get(p.id_pj).slice(0, 4);
    const ataquesB = ids.get(p.id_pj).slice(1, 5);

    const ataquesR = ids.get(r.id_pj).slice(0, 4);

    const favorito1 = ids.get(p.id_pj)[0];
    const favorito2 = ids.get(p.id_pj)[4];

    // ==================================================
    // CONFIGURACIONES DE ENEKORO
    // ==================================================

    const entrada = d => d.dados.map(x => ({
        numero_dado: x.numero_dado,
        chips: x.caras
            .filter(f => f.id_chip !== null)
            .map(f => f.id_chip)
    }));

    async function variante(perfil) {

        const d = await D.obtenerDadosPredeterminados(
            perfil.id_pj
        );

        const configuracion = entrada(d);

        configuracion[0].chips[0] =
            d.chips_sin_equipar.find(
                c => c.tipo_chip === 'CIRCULAR'
            ).id_chip;

        return configuracion;
    }

    const dadosA = entrada(
        await D.obtenerDadosPredeterminados(p.id_pj)
    );

    const dadosB = await variante(p);
    const dadosR = await variante(r);

    // ==================================================
    // GENERACION DE JWT SINTETICOS
    // ==================================================

    function token(usuario) {

        return require('../../services/Sessions').register(jwt.sign(
            {
                id_usuario: usuario.id_usuario,
                nombre_usuario: usuario.nombre_usuario,
                roles: ['JUGADOR']
            },
            process.env.JWT_SECRET,
            {
                algorithm: 'HS256',
                expiresIn: '1h'
            }
        ));
    }

    const tokenU = token(usuario1);
    const tokenV = token(usuario2);

    // ==================================================
    // SERVIDOR HTTP AISLADO
    // ==================================================

    const app = express();

    app.use(express.json());

    app.use(
        '/api/ataques',
        require('../../routes/attackRoutes')
    );

    const servidor = app.listen(0, '127.0.0.1');

    try {

        await once(servidor, 'listening');

        const origen =
            'http://127.0.0.1:' +
            servidor.address().port;

        async function http(
            ruta,
            codigo,
            jwtActual,
            metodo = 'GET',
            cuerpo
        ) {

            const headers = {
                'Content-Type': 'application/json'
            };

            if (jwtActual) {
                headers.Authorization =
                    'Bearer ' + jwtActual;
            }

            const respuesta = await fetch(
                origen + ruta,
                {
                    method: metodo,
                    headers,
                    body: JSON.stringify(cuerpo)
                }
            );

            const body = await respuesta.json();

            if (respuesta.status !== codigo) {

                salida.falloHTTP = {
                    ruta,
                    metodo,
                    esperado: codigo,
                    recibido: respuesta.status
                };
            }

            eq(respuesta.status, codigo);

            eq(
                body.estado,
                codigo >= 400 ? 'ERROR' : 'OK'
            );

            return body;
        }

        const rutaPerfil =
            '/api/ataques/perfil/' + p.id_perfil;

        const rutaFavorito = id =>
            '/api/ataques/favoritos/' + id;

        const configurarHTTP = (
            codigo,
            jwtActual = tokenU,
            ataques = ataquesA
        ) => http(
            rutaPerfil,
            codigo,
            jwtActual,
            'PUT',
            { ataques }
        );

        // ==================================================
        // FUNCIONES DE VERIFICACION
        // ==================================================

        async function huella(lista = tablas) {

            const resultado = [];

            for (const t of lista) {

                const filas = await sql(
                    'SELECT * FROM ' + t
                );

                resultado.push(
                    sha(
                        JSON.stringify(
                            filas.map(
                                f => JSON.stringify(f)
                            ).sort()
                        )
                    )
                );
            }

            return resultado;
        }

        async function intacto(fn) {

            const antes = await huella();

            await fn();

            eq(await huella(), antes);
        }

        async function caso(nombre, fn) {

            salida.paso = nombre;

            await verificar(db);

            const inicio = performance.now();

            await fn();

            salida.casos.push({
                nombre,
                ms: +(
                    performance.now() - inicio
                ).toFixed(2)
            });
        }

        async function verificarAtaques(
            perfil,
            esperados
        ) {

            const filas = await sql(
                'SELECT id_ataque FROM perfil_ataque ' +
                'WHERE id_perfil=? ORDER BY posicion',
                [perfil.id_perfil]
            );

            eq(
                filas.map(f => f.id_ataque),
                esperados
            );
        }

        async function verificarDados(
            uid,
            perfil,
            esperados
        ) {

            const resultado =
                await D.obtenerDadosPerfil(
                    uid,
                    perfil.id_perfil
                );

            assert(resultado.configuracion_completa);

            const normalizar = dados => dados.map(d => ({
                numero_dado: d.numero_dado,
                chips: d.chips.slice().sort((a, b) => a - b)
            }));

            eq(
                normalizar(entrada(resultado)),
                normalizar(esperados)
            );
        }

        // ==================================================
        // SALA Y PARTIDA SINTETICAS
        // ==================================================

        const sala = (
            await sql(
                'INSERT INTO salas' +
                '(codigo_invitacion,id_host) VALUES(?,?)',
                ['TESTABCDEFGH', u]
            )
        ).insertId;

        let idPartida;

        async function crearPartida() {

            idPartida = (
                await sql(
                    'INSERT INTO partidas' +
                    '(id_sala,numero_partida,estado) ' +
                    'VALUES(?,?,?)',
                    [sala, 1, 'PREPARACION']
                )
            ).insertId;

            await sql(
                'INSERT INTO partida_jugador' +
                '(id_partida,id_usuario,id_perfil,' +
                'orden_jugador,ps_actual,ps_maximos,snapshot_version,snapshot_json) ' +
                'VALUES(?,?,?,1,10,10,1,?)',
                [idPartida, u, p.id_perfil,require('./snapshotSintetico')(u,p.id_perfil,p.id_pj)]
            );
        }

        async function estadoPartida(estado) {

            await sql(
                'UPDATE partidas SET estado=? ' +
                'WHERE id_partida=?',
                [estado, idPartida]
            );

            eq(
                await sql(
                    'SELECT estado FROM partidas ' +
                    'WHERE id_partida=?',
                    [idPartida]
                ),
                [{ estado }]
            );
        }

        // ==================================================
        // H01 - CONFIGURACION SIN PARTIDA
        // ==================================================

        await caso('H01', async () => {

            await configurarHTTP(200);

            await verificarAtaques(p, ataquesA);
        });

        // ==================================================
        // H02 - PARTIDA EN PREPARACION
        // ==================================================

        await caso('H02', async () => {

            await crearPartida();

            await intacto(async () => {

                const body = await configurarHTTP(
                    409,
                    tokenU,
                    ataquesB
                );

                eq(
                    body.codigo,
                    'USUARIO_EN_PARTIDA'
                );
            });
        });

        // ==================================================
        // H03 - PARTIDA EN CURSO
        // ==================================================

        await caso('H03', async () => {

            await estadoPartida('EN_CURSO');

            await intacto(async () => {

                const body = await configurarHTTP(
                    409,
                    tokenU,
                    ataquesB
                );

                eq(
                    body.codigo,
                    'USUARIO_EN_PARTIDA'
                );
            });
        });

        // ==================================================
        // H04 - JUGADOR DESCONECTADO
        // ==================================================

        await caso('H04', async () => {

            await sql(
                'UPDATE partida_jugador ' +
                "SET conectado=0,desconexion_desde=UTC_TIMESTAMP(6)," +
                "estado_participacion='DESCONEXION' " +
                'WHERE id_partida=? AND id_usuario=?',
                [idPartida, u]
            );

            await intacto(async () => {

                const body = await configurarHTTP(
                    409,
                    tokenU,
                    ataquesB
                );

                eq(
                    body.codigo,
                    'USUARIO_EN_PARTIDA'
                );
            });
        });

        // ==================================================
        // H05 - PARTIDA FINALIZADA
        // ==================================================

        await caso('H05', async () => {

            await estadoPartida('FINALIZADA');

            await configurarHTTP(
                200,
                tokenU,
                ataquesB
            );

            await verificarAtaques(p, ataquesB);
        });

        // ==================================================
        // H06 - CONSULTAR DURANTE PARTIDA
        // ==================================================

        await caso('H06', async () => {

            await estadoPartida('EN_CURSO');

            await intacto(async () => {

                await http(
                    rutaPerfil,
                    200,
                    tokenU
                );
            });
        });

        // ==================================================
        // H07 - FAVORITOS DURANTE PARTIDA
        // ==================================================

        await caso('H07', async () => {

            const antes = await huella([
                'perfil_ataque',
                'perfil_chip',
                'perfil_personaje'
            ]);

            await http(
                rutaFavorito(favorito1),
                201,
                tokenU,
                'POST'
            );

            eq(
                await sql(
                    'SELECT id_ataque ' +
                    'FROM usuario_ataque_favorito ' +
                    'WHERE id_usuario=?',
                    [u]
                ),
                [{ id_ataque: favorito1 }]
            );

            eq(
                await huella([
                    'perfil_ataque',
                    'perfil_chip',
                    'perfil_personaje'
                ]),
                antes
            );
        });

        // ==================================================
        // H08 - SIN JWT
        // ==================================================

        await caso('H08', () => intacto(async () => {

            await configurarHTTP(
                401,
                null,
                ataquesA
            );
        }));

        // ==================================================
        // H09 - USUARIO SUSPENDIDO
        // ==================================================

        await caso('H09', async () => {

            await sql(
                "UPDATE usuarios SET estado='SUSPENDIDO' " +
                'WHERE id_usuario=?',
                [u]
            );

            try {

                await intacto(async () => {

                    await configurarHTTP(
                        403,
                        tokenU,
                        ataquesA
                    );
                });

            } finally {

                await sql(
                    "UPDATE usuarios SET estado='ACTIVO' " +
                    'WHERE id_usuario=?',
                    [u]
                );
            }
        });

        // ==================================================
        // H10 - PERFIL AJENO
        // ==================================================

        await caso('H10', () => intacto(async () => {

            const body = await configurarHTTP(
                404,
                tokenV,
                ataquesA
            );

            eq(
                body.codigo,
                'PERFIL_NO_DISPONIBLE'
            );
        }));

        // ==================================================
        // OPERACIONES CONCURRENTES
        // ==================================================

        const ataque = (
            uid = u,
            perfil = p,
            seleccion = ataquesA
        ) => A.configurarAtaquesPerfil(
            uid,
            perfil.id_perfil,
            seleccion
        );

        const dado = (
            uid = u,
            perfil = p,
            seleccion = dadosB
        ) => D.configurarDadosPerfil(
            uid,
            perfil.id_perfil,
            seleccion
        );

        async function simultaneas(...operaciones) {

            const resultados =
                await Promise.allSettled(
                    operaciones.map(
                        fn => Promise.resolve().then(fn)
                    )
                );

            return resultados;
        }

        function aprobadas(resultados) {

            for (const resultado of resultados) {

                if (resultado.status === 'rejected') {
                    throw resultado.reason;
                }

                eq(resultado.status, 'fulfilled');

                assert(
                    resultado.value.configuracion_completa
                );
            }
        }

        function bloqueadas(resultados) {

            for (const resultado of resultados) {

                eq(resultado.status, 'rejected');

                eq(
                    resultado.reason.message,
                    'USUARIO_EN_PARTIDA'
                );
            }
        }

        // ==================================================
        // C01 - MISMO PERFIL
        // ==================================================

        await caso('C01', async () => {

            await estadoPartida('FINALIZADA');

            const resultados = await simultaneas(
                () => ataque(u, p, ataquesA),
                () => dado(u, p, dadosB)
            );

            aprobadas(resultados);

            await verificarAtaques(p, ataquesA);
            await verificarDados(u, p, dadosB);
        });

        // ==================================================
        // C02 - USUARIOS DIFERENTES
        // ==================================================

        await caso('C02', async () => {

            const resultados = await simultaneas(
                () => ataque(u, p, ataquesB),
                () => ataque(v, r, ataquesR),
                () => dado(u, p, dadosA),
                () => dado(v, r, dadosR)
            );

            aprobadas(resultados);

            await verificarAtaques(p, ataquesB);
            await verificarAtaques(r, ataquesR);

            await verificarDados(u, p, dadosA);
            await verificarDados(v, r, dadosR);
        });

        // ==================================================
        // C03 - PREPARACION CONFIRMADA
        // ==================================================

        await caso('C03', async () => {

            await estadoPartida('PREPARACION');

            await intacto(async () => {

                const resultados = await simultaneas(
                    () => ataque(u, p, ataquesA),
                    () => dado(u, p, dadosB)
                );

                bloqueadas(resultados);
            });
        });

        // ==================================================
        // C04 - FINALIZACION CONFIRMADA
        // ==================================================

        await caso('C04', async () => {

            await estadoPartida('FINALIZADA');

            const resultados = await simultaneas(
                () => ataque(u, p, ataquesA),
                () => dado(u, p, dadosB)
            );

            aprobadas(resultados);

            await verificarAtaques(p, ataquesA);
            await verificarDados(u, p, dadosB);
        });

        // ==================================================
        // C05 - FAVORITOS Y CONFIGURACION BLOQUEADA
        // ==================================================

        await caso('C05', async () => {

            await estadoPartida('EN_CURSO');

            const antes = await huella([
                'perfil_ataque',
                'perfil_chip',
                'perfil_personaje'
            ]);

            const resultados = await simultaneas(
                () => A.agregarAtaqueFavorito(
                    u,
                    favorito2
                ),
                () => ataque(u, p, ataquesB),
                () => dado(u, p, dadosA)
            );

            if (resultados[0].status === 'rejected') {
                throw resultados[0].reason;
            }

            eq(
                resultados[0].status,
                'fulfilled'
            );

            bloqueadas(resultados.slice(1));

            eq(
                await huella([
                    'perfil_ataque',
                    'perfil_chip',
                    'perfil_personaje'
                ]),
                antes
            );

            const favoritos = await sql(
                'SELECT id_ataque ' +
                'FROM usuario_ataque_favorito ' +
                'WHERE id_usuario=? ORDER BY id_ataque',
                [u]
            );

            eq(
                favoritos.map(f => f.id_ataque),
                [favorito1, favorito2].sort(
                    (a, b) => a - b
                )
            );
        });

        salida.consultasGuard = obs.guard;

        salida.httpAprobadas =
            salida.casos.filter(
                c => c.nombre.startsWith('H')
            ).length;

        salida.concurrenciaAprobadas =
            salida.casos.filter(
                c => c.nombre.startsWith('C')
            ).length;

        eq(salida.httpAprobadas, 10);
        eq(salida.concurrenciaAprobadas, 5);

    } finally {

        if (servidor.listening) {

            await new Promise((resolve, reject) => {

                servidor.close(error => {

                    if (error) {
                        reject(error);
                    } else {
                        resolve();
                    }
                });
            });

            salida.httpCerrado = true;
        }
    }
}

// ==================================================
// PUNTO DE ENTRADA
// ==================================================

if (require.main === module) {

    if (
        process.argv.length !== 3 ||
        process.argv[2] !== '--mysql-aislado'
    ) {

        console.error('Requiere --mysql-aislado');

        process.exitCode = 1;

    } else {

        main()
            .catch(e => {

                process.exitCode = 1;

                salida.error = {
                    codigo:
                        e.code ||
                        e.cause?.code ||
                        'FALLO',

                    linea:
                        e.stack
                            ?.split('\n')
                            .find(x =>
                                x.includes(
                                    'bloqueoPerfilesHTTP.mysql.js:'
                                )
                            )
                            ?.match(/js:(\d+:\d+)/)?.[1]
                };
            })
            .finally(() => {

                console.log(
                    JSON.stringify(salida)
                );
            });
    }
}
