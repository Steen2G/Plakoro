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

const esquema = 'test_bloqueo_' + random();
const salida = { esquema, casos: [] };

// ==================================================
// VERIFICACION DEL ESQUEMA AISLADO
// ==================================================

async function verificar(c) {
    const [r] = await query(
        c,
        'SELECT DATABASE() db, @@foreign_key_checks fk, @@transaction_isolation iso'
    );

    assert(/^test_bloqueo_[a-f0-9]{24}$/.test(esquema));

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

        assert(/^test_bloqueo_[a-f0-9]{24}$/.test(esquema));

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

        salida.casos.push({
            nombre: 'I30',
            intacto: true
        });

    } finally {
        await Promise.allSettled([
            pool?.end(),
            db?.end(),
            dev.end()
        ]);

        try {
            if (creado) {
                assert(
                    /^test_bloqueo_[a-f0-9]{24}$/.test(esquema) &&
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

    const {
        ejecutar
    } = require('../../scripts/inicializarDadosPerfiles');

    const sql = (s, p) => query(db, s, p);

    const nuevo = () => ({
        nombre_usuario: random(),
        correo: random() + '@example.invalid',
        password: random()
    });

    const u = (
        await auth.registrarUsuario(nuevo())
    ).id_usuario;

    const v = (
        await auth.registrarUsuario(nuevo())
    ).id_usuario;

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
    const q = pp[1];
    const r = vv[0];

    const ids = new Map();

    // Crear ataques sinteticos.

    for (const perfil of pp) {
        const a = [];

        for (let i = 0; i < 5; i++) {

            const x = await sql(
                "INSERT INTO ataques(nombre,id_elemento,costo_energetico,tipo) " +
                "SELECT ?,id_elemento,JSON_OBJECT('AGUA',1),'DANIO' " +
                "FROM personajes WHERE id_pj=?",
                [
                    'Prueba_' + perfil.id_pj + '_' + i,
                    perfil.id_pj
                ]
            );

            a.push(x.insertId);

            await sql(
                'INSERT INTO personaje_ataque(id_pj,id_ataque) VALUES(?,?)',
                [perfil.id_pj, x.insertId]
            );
        }

        ids.set(perfil.id_pj, a);
    }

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

        const x = entrada(d);

        x[0].chips[0] = d.chips_sin_equipar.find(
            c => c.tipo_chip === 'CIRCULAR'
        ).id_chip;

        return x;
    }

    const X = await variante(p);
    const Y = await variante(q);

    const ataque = (uid = u, perfil = p) =>
        A.configurarAtaquesPerfil(
            uid,
            perfil.id_perfil,
            ids.get(perfil.id_pj).slice(0, 4)
        );

    const dado = (uid = u, perfil = p, x = X) =>
        D.configurarDadosPerfil(
            uid,
            perfil.id_perfil,
            x
        );

    async function permitir(uid = u, perfil = p, x = X) {

        assert(
            (await ataque(uid, perfil)).configuracion_completa
        );

        assert(
            (await dado(uid, perfil, x)).configuracion_completa
        );
    }

    async function huella(ts = tablas) {
        const out = [];

        for (const t of ts) {
            out.push(
                sha(
                    JSON.stringify(
                        (await sql('SELECT * FROM ' + t))
                            .map(f => JSON.stringify(f))
                            .sort()
                    )
                )
            );
        }

        return out;
    }

    async function intacto(fn) {
        const antes = await huella();

        await fn();

        eq(await huella(), antes);
    }

    async function bloquear(uid = u, perfil = p, x = X) {

        await intacto(async () => {

            await assert.rejects(
                () => ataque(uid, perfil),
                { message: 'USUARIO_EN_PARTIDA' }
            );

            await assert.rejects(
                () => dado(uid, perfil, x),
                { message: 'USUARIO_EN_PARTIDA' }
            );
        });
    }

    async function caso(nombre, fn) {

        salida.paso = nombre;

        await verificar(db);

        const t = performance.now();

        await fn();

        salida.casos.push({
            nombre,
            ms: +(performance.now() - t).toFixed(2)
        });
    }

    // Crear sala sintetica.

    const sala = (
        await sql(
            'INSERT INTO salas(codigo_invitacion,id_host) VALUES(?,?)',
            ['TESTABCDEFGH', u]
        )
    ).insertId;

    let numero = 0;

    async function partida(uid, perfil, estado) {

        const id = (
            await sql(
                'INSERT INTO partidas(id_sala,numero_partida,estado) VALUES(?,?,?)',
                [sala, ++numero, estado]
            )
        ).insertId;

        await sql(
            'INSERT INTO partida_jugador' +
            '(id_partida,id_usuario,id_perfil,orden_jugador,ps_actual,ps_maximos,snapshot_version,snapshot_json) ' +
            'VALUES(?,?,?,1,10,10,1,?)',
            [id, uid, perfil.id_perfil,require('./snapshotSintetico')(uid,perfil.id_perfil,perfil.id_pj)]
        );

        return id;
    }

    let id;

    const estado = e => sql(
        'UPDATE partidas SET estado=? WHERE id_partida=?',
        [e, id]
    );

    const participacion = (e, c) => sql(
        'UPDATE partida_jugador ' +
        'SET estado_participacion=?,conectado=?,desconexion_desde=IF(?=0,UTC_TIMESTAMP(6),NULL) ' +
        'WHERE id_partida=? AND id_usuario=?',
        [e, c, c, id, u]
    );

    // ==================================================
    // I01 - USUARIO SIN PARTIDA
    // ==================================================

    await caso('I01', () => permitir());

    // ==================================================
    // I02 - PARTIDA EN PREPARACION
    // ==================================================

    await caso('I02', async () => {

        id = await partida(u, p, 'PREPARACION');

        await bloquear();
    });

    // ==================================================
    // I03 - PARTIDA EN CURSO
    // ==================================================

    await caso('I03', async () => {

        await estado('EN_CURSO');

        await bloquear();
    });

    // ==================================================
    // I04 - USUARIO DESCONECTADO
    // ==================================================

    await caso('I04', async () => {

        await participacion('ACTIVO', 0);

        await bloquear();
    });

    // ==================================================
    // I05 - PARTICIPACION DESCONEXION
    // ==================================================

    await caso('I05', async () => {

        await participacion('DESCONEXION', 0);

        await bloquear();
    });

    // ==================================================
    // I06 - PARTICIPACION ABANDONO
    // ==================================================

    await caso('I06', async () => {

        await participacion('ABANDONO', 0);

        await bloquear();
    });

    // ==================================================
    // I07 - PARTIDA FINALIZADA
    // ==================================================

    await caso('I07', async () => {

        await participacion('ACTIVO', 1);

        await estado('FINALIZADA');

        await permitir();
    });

    // ==================================================
    // I08 - PARTIDA CANCELADA
    // ==================================================

    await caso('I08', async () => {

        await estado('CANCELADA');

        await permitir();
    });

    // ==================================================
    // I09 - PARTIDA DE OTRO USUARIO
    // ==================================================

    await caso('I09', async () => {

        const otro = await partida(v, r, 'EN_CURSO');

        await permitir();

        await sql(
            "UPDATE partidas SET estado='FINALIZADA' WHERE id_partida=?",
            [otro]
        );
    });

    // ==================================================
    // I10 - OTRO PERFIL DEL MISMO USUARIO
    // ==================================================

    await caso('I10', async () => {

        await estado('EN_CURSO');

        await bloquear(u, q, Y);
    });

    // ==================================================
    // I11 - MULTIPLES PARTIDAS
    // ==================================================

    await caso('I11', async () => {

        await partida(u, p, 'FINALIZADA');

        await bloquear();
    });

    // ==================================================
    // I12 - USUARIO EN LOBBY
    // ==================================================

    await caso('I12', async () => {

        await estado('FINALIZADA');

        await sql(
            'INSERT INTO sala_participante' +
            '(id_sala,id_usuario,es_host,id_perfil,id_host,posicion) VALUES(?,?,1,?,?,1)',
            [sala, u, p.id_perfil, u]
        );

        await permitir();
    });

    await estado('EN_CURSO');

    // ==================================================
    // I13 - CONSULTA DE ATAQUES
    // ==================================================

    await caso('I13', () => intacto(async () => {

        assert(
            (await A.obtenerAtaquesPerfil(
                u,
                p.id_perfil
            )).configuracion_completa
        );
    }));

    // ==================================================
    // I14 - CONSULTA DE ENEKORO
    // ==================================================

    await caso('I14', () => intacto(async () => {

        assert(
            (await D.obtenerDadosPerfil(
                u,
                p.id_perfil
            )).configuracion_completa
        );
    }));

    const fav = ids.get(p.id_pj)[4];

    // ==================================================
    // I15 - AGREGAR FAVORITO
    // ==================================================

    await caso('I15', async () => {

        await A.agregarAtaqueFavorito(u, fav);

        eq(
            (
                await sql(
                    'SELECT id_ataque FROM usuario_ataque_favorito WHERE id_usuario=?',
                    [u]
                )
            ).map(x => x.id_ataque),
            [fav]
        );
    });

    // ==================================================
    // I16 - ELIMINAR FAVORITO
    // ==================================================

    await caso('I16', async () => {

        await A.eliminarAtaqueFavorito(u, fav);

        eq(
            await sql(
                'SELECT id_ataque FROM usuario_ataque_favorito WHERE id_usuario=?',
                [u]
            ),
            []
        );
    });

    // ==================================================
    // I17 - MODIFICAR MOTE
    // ==================================================

    await caso('I17', async () => {

        const fetchOriginal = global.fetch;

        try {
            global.fetch = async url => {

                assert(
                    String(url).startsWith(
                        'https://api.dedolist.com/'
                    )
                );

                return Response.json([
                    'terminoreservado'
                ]);
            };

            await require(
                '../../services/CharacterService'
            ).actualizarMote(
                u,
                p.id_pj,
                'Ejemplo'
            );

            eq(
                await sql(
                    'SELECT mote FROM perfil_personaje WHERE id_perfil=?',
                    [p.id_perfil]
                ),
                [{ mote: 'Ejemplo' }]
            );

        } finally {
            global.fetch = fetchOriginal;
        }
    });

    const reset = () =>
        D.restablecerDadosPerfil(u, p.id_perfil);

    // ==================================================
    // I18 - RESTABLECIMIENTO BLOQUEADO
    // ==================================================

    await caso('I18', () => intacto(() =>

        assert.rejects(
            reset,
            { message: 'USUARIO_EN_PARTIDA' }
        )
    ));

    // ==================================================
    // I19 - RESTABLECIMIENTO PERMITIDO
    // ==================================================

    await caso('I19', async () => {

        await estado('FINALIZADA');

        const d = await D.obtenerDadosPredeterminados(
            p.id_pj
        );

        eq(
            entrada(await reset()),
            entrada(d)
        );
    });

    // ==================================================
    // I20 - INICIALIZACION BLOQUEADA
    // ==================================================

    await caso('I20', async () => {

        await sql(
            'DELETE FROM perfil_chip WHERE id_perfil=?',
            [q.id_perfil]
        );

        await estado('PREPARACION');

        await intacto(() => assert.rejects(
            () => D.inicializarDadosPerfil(
                u,
                q.id_perfil
            ),
            { message: 'USUARIO_EN_PARTIDA' }
        ));
    });

    // ==================================================
    // I21 - INICIALIZACION PERMITIDA
    // ==================================================

    await caso('I21', async () => {

        await estado('FINALIZADA');

        assert(
            (
                await D.inicializarDadosPerfil(
                    u,
                    q.id_perfil
                )
            ).configuracion_completa
        );
    });

    // ==================================================
    // I22 - CONSERVAR PERFIL COMPLETO
    // ==================================================

    await caso('I22', async () => {

        await dado();

        await intacto(async () => {

            const n = obs.dml;

            await D.inicializarDadosPerfil(
                u,
                p.id_perfil
            );

            eq(obs.dml, n);
        });
    });

    // ==================================================
    // I23 - PERFIL AJENO
    // ==================================================

    await caso('I23', () => intacto(async () => {

        await assert.rejects(
            () => ataque(v, p),
            { message: 'PERFIL_NO_DISPONIBLE' }
        );

        await assert.rejects(
            () => dado(v, p),
            { message: 'PERFIL_NO_DISPONIBLE' }
        );
    }));

    // ==================================================
    // I24 - ERROR DE INFRAESTRUCTURA
    // ==================================================

    await caso('I24', () => intacto(async () => {

        obs.fallo = true;

        try {
            await assert.rejects(
                () => ataque(),
                { code: 'ECONNRESET' }
            );

            await assert.rejects(
                () => dado(),
                e =>
                    e.message === 'ERROR_INTERNO' &&
                    e.cause?.code === 'ECONNRESET'
            );

        } finally {
            obs.fallo = false;
        }
    }));

    await estado('EN_CURSO');

    // ==================================================
    // I25 - CONSERVACION DE ATAQUES
    // I26 - CONSERVACION DE CHIPS
    // I27 - CONSERVACION DE FECHAS
    // ==================================================

    for (const [nombre, t] of [
        ['I25', 'perfil_ataque'],
        ['I26', 'perfil_chip'],
        ['I27', 'perfil_personaje']
    ]) {

        await caso(nombre, async () => {

            const h = await huella([t]);

            await bloquear();

            eq(
                await huella([t]),
                h
            );
        });
    }

    // ==================================================
    // I28 - REGISTRO DE NUEVO USUARIO
    // ==================================================

    await caso('I28', async () => {

        const w = (
            await auth.registrarUsuario(nuevo())
        ).id_usuario;

        const ps = await perfiles(w);

        eq(ps.length, 3);

        for (const x of ps) {

            eq(
                (
                    await D.obtenerDadosPerfil(
                        w,
                        x.id_perfil
                    )
                ).total_equipados,
                12
            );
        }
    });

    // ==================================================
    // I29 - INICIALIZACION MASIVA CON BLOQUEO
    // ==================================================

    await caso('I29', () => intacto(async () => {

        const res = await ejecutar(
            [
                '--apply',
                '--database=' + esquema
            ],
            acceso,
            D
        );

        eq(res.resultado, 'ERROR');

        assert(res.bloqueados > 0);
    }));

    salida.consultasGuard = obs.guard;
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
                                    'bloqueoPerfiles.mysql.js:'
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
