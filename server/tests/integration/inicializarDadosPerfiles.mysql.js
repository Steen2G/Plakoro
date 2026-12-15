// Ejecutar en un proceso independiente desde server con --mysql-aislado.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { ejecutar } = require('../../scripts/inicializarDadosPerfiles');
const mysql = require('mysql2/promise');
const eq = assert.deepEqual;
const random = () => crypto.randomBytes(12).toString('hex');
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const query = async (c, sql, args = []) => (await c.query(sql, args))[0];
const catalogos = ['elementos', 'personajes', 'personaje_dado_cara_fija',
    'personaje_chip', 'personaje_chip_predeterminado'];
const tablas = [...catalogos, 'usuarios', 'usuario_personaje', 'perfil_personaje', 'perfil_chip',
    'ataques', 'personaje_ataque', 'perfil_ataque', 'usuario_ataque_favorito', 'salas',
    'partidas', 'partida_jugador','sala_participante','partida_jugador_activo'];
const esquema = 'test_perfiles_' + random();
const salida = { esquema, casos: [] };

async function verificar(c) {
    const [r] = await query(c, 'SELECT DATABASE() db, @@foreign_key_checks fk, @@transaction_isolation iso');
    assert(/^test_perfiles_[a-f0-9]{24}$/.test(esquema));
    eq(r, { db: esquema, fk: 1, iso: 'REPEATABLE-READ' });
}

async function preparar(dev, db) {
    await verificar(db);
    for (const tabla of tablas) {
        const [fila] = await query(dev, 'SHOW CREATE TABLE ' + tabla);
        const ddl = fila['Create Table'];
        assert(ddl.startsWith('CREATE TABLE `' + tabla + '` (') && !/plakoro|;/i.test(ddl));
        await query(db, ddl);
    }
    eq(await query(db, 'SELECT TABLE_NAME FROM information_schema.KEY_COLUMN_USAGE ' +
        'WHERE TABLE_SCHEMA=DATABASE() AND REFERENCED_TABLE_SCHEMA<>DATABASE()'), []);
    for (const tabla of catalogos) {
        const filas = await query(dev, 'SELECT * FROM ' + tabla);
        const campos = Object.keys(filas[0]);
        await query(db, 'INSERT INTO ' + tabla + ' (' + campos.join(',') + ') VALUES ?',
            [filas.map(f => campos.map(k => f[k]))]);
    }
}

async function main() {
    require('dotenv').config({ quiet: true });
    const config = require('../../config/database');
    eq(config.database, 'plakoro');
    const aislada = { ...config, database: esquema };
    let admin, db, pool, creado = false;
    const dev = await mysql.createConnection(config);
    const existe = async () => (await query(admin,
        'SELECT SCHEMA_NAME FROM information_schema.SCHEMATA WHERE SCHEMA_NAME=?', [esquema])).length;
    try {
        await query(dev, 'SET SESSION TRANSACTION READ ONLY');
        const [origen] = await query(dev, 'SELECT DATABASE() db, VERSION() version');
        eq(origen.db, 'plakoro');
        salida.version = origen.version;
        admin = await mysql.createConnection({ ...config, database: undefined });
        eq(await query(admin, 'SELECT DATABASE() db'), [{ db: null }]);
        eq(await existe(), 0);
        assert(/^test_perfiles_[a-f0-9]{24}$/.test(esquema));
        await query(admin, 'CREATE DATABASE ' + esquema + ' CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci');
        creado = true;
        db = await mysql.createConnection(aislada);
        await preparar(dev, db);
        pool = mysql.createPool(aislada);
        const ruta = require.resolve('../../database/connection');
        assert(!require.cache[ruta]);
        const observador = {};
        require.cache[ruta] = { loaded: true, exports: instrumentar(pool, observador) };
        await escenarios(db, pool, observador);
    } finally {
        await Promise.allSettled([pool?.end(), db?.end(), dev.end()]);
        try {
            if (creado) {
                assert(/^test_perfiles_[a-f0-9]{24}$/.test(esquema) && esquema !== 'plakoro');
                eq(await existe(), 1);
                eq(await query(admin, 'SELECT DATABASE() db'), [{ db: null }]);
                const lista = await query(admin,
                    'SELECT TABLE_NAME t FROM information_schema.TABLES WHERE TABLE_SCHEMA=?', [esquema]);
                assert(lista.every(r => tablas.includes(r.t)));
                await query(admin, 'DROP DATABASE ' + esquema);
                salida.retirado = await existe() === 0;
                assert(salida.retirado);
            }
        } finally { await admin?.end(); }
    }
}


// Envolver las conexiones reales para observar DML, sincronizar sesiones
// e interrumpir después de una actualización efectiva del perfil.
function instrumentar(pool, ctx = {}) {
    async function getConnection() {
        const c = await pool.getConnection();
        try { await verificar(c); } catch (e) { c.destroy(); throw e; }
        ctx.hilo = c.threadId;
        return {
            query: (...args) => c.query(...args),
            async execute(sql, args) {
                if (!/^\s*SELECT/i.test(sql)) ctx.dml = (ctx.dml || 0) + 1;
                const promesa = c.execute(sql, args);
                // Coordinar y el inicializador bloquean primero al usuario.
                if (/FROM usuarios .*FOR UPDATE/i.test(sql)) ctx.lectura?.();
                const res = await promesa.catch(e => {
                    salida.errorSQL = e.code;
                    throw e;
                });
                if (/UPDATE perfil_personaje/.test(sql)) {
                    ctx.cambios = (ctx.cambios || 0) + 1;
                    if (ctx.cambios === ctx.fallar) {
                        const [r] = await query(c, 'SELECT COUNT(*) n FROM perfil_chip');
                        ctx.filas = r.n;
                        throw new Error('FALLO_CONTROLADO');
                    }
                }
                return res;
            },
            beginTransaction: () => c.beginTransaction(),
            async commit() { await ctx.antes?.(); await c.commit(); },
            rollback: () => c.rollback(),
            release: () => c.release(),
            destroy: () => c.destroy()
        };
    }
    return {
        getConnection,
        async execute(...args) {
            const c = await getConnection();
            try { return await c.execute(...args); } finally { c.release(); }
        }
    };
}

async function escenarios(db, pool, observador) {
    const dice = require('../../services/DiceService');
    const sql = (s, p) => query(db, s, p);
    async function caso(nombre, fn) {
        salida.paso = nombre;
        await verificar(db);
        const inicio = Date.now();
        const r = { nombre };
        await fn(r);
        salida.casos.push({ ...r, ms: Date.now() - inicio });
    }
    async function huella(lista = tablas) {
        const sumas = [];
        for (const t of lista) {
            const filas = await sql('SELECT * FROM ' + t);
            sumas.push(sha(JSON.stringify(filas.map(f => JSON.stringify(f)).sort())));
        }
        return sha(sumas.join(''));
    }
    const personajes = await sql("SELECT id_pj,id_elemento FROM personajes WHERE activo=1 " +
        "AND nombre IN ('Venusaur','Charizard','Blastoise') ORDER BY id_pj");
    eq(personajes.length, 3);
    for (let i = 0; i < 3; i++) {
        const u = await sql('INSERT INTO usuarios(nombre_usuario,correo,password_hash) VALUES(?,?,?)',
            [random(), random() + '@example.invalid', random()]);
        for (const p of personajes) {
            await sql('INSERT INTO usuario_personaje(id_usuario,id_pj) VALUES(?,?)', [u.insertId, p.id_pj]);
            await sql('INSERT INTO perfil_personaje(id_usuario,id_pj,mote,fecha_actualizacion) ' +
                "VALUES(?,?,?,'2020-01-01')", [u.insertId, p.id_pj, 'Mote' + i]);
        }
    }
    const pp = await sql('SELECT id_perfil,id_usuario,id_pj FROM perfil_personaje ORDER BY id_perfil');
    eq(pp.length, 9);
    const { id_perfil: perfil, id_usuario: usuario, id_pj: pj } = pp[0];
    const ataque = await sql("INSERT INTO ataques(nombre,id_elemento,costo_energetico,tipo) " +
        "VALUES('Prueba',?,JSON_OBJECT('AGUA',1),'DANIO')", [personajes[0].id_elemento]);
    await sql('INSERT INTO personaje_ataque(id_pj,id_ataque) VALUES(?,?)', [pj, ataque.insertId]);
    await sql('INSERT INTO perfil_ataque(id_perfil,id_ataque,posicion) VALUES(?,?,1)', [perfil, ataque.insertId]);
    await sql('INSERT INTO usuario_ataque_favorito(id_usuario,id_ataque) VALUES(?,?)', [usuario, ataque.insertId]);
    const extras = () => huella(['usuarios', 'usuario_personaje', 'ataques',
        'personaje_ataque', 'perfil_ataque', 'usuario_ataque_favorito']);
    const motes = () => sql('SELECT id_perfil,mote,fecha_creacion FROM perfil_personaje ORDER BY id_perfil');
    const originales = await extras(), apodos = await motes(), catalogo = await huella(catalogos);
    const aplicar = ['--apply', '--database=' + esquema];
    const lote = (ctx = {}, args = aplicar) => ejecutar(args, instrumentar(pool, ctx), dice);
    async function bien(ctx, args) {
        const r = await lote(ctx, args);
        eq(r.resultado, 'OK', JSON.stringify(r.errores));
        return r;
    }
    const total = async () => (await sql('SELECT COUNT(*) n FROM perfil_chip'))[0].n;
    const vaciar = () => sql('DELETE FROM perfil_chip');
    const equipo = id => sql('SELECT numero_dado,id_chip FROM perfil_chip WHERE id_perfil=? ' +
        'ORDER BY numero_dado,id_chip', [id]);
    const plantilla = id => sql('SELECT numero_dado,id_chip FROM personaje_chip_predeterminado ' +
        'WHERE id_pj=? ORDER BY numero_dado,id_chip', [id]);
    const comparar = async () => {
        for (const p of pp) eq(await equipo(p.id_perfil), await plantilla(p.id_pj));
        eq(await total(), 108);
    };
    const fechas = () => sql('SELECT id_perfil,fecha_actualizacion FROM perfil_personaje ORDER BY id_perfil');
    const base = await huella();
    let plan;
    await caso('I01', async () => {
        const ctx = {};
        plan = await bien(ctx, ['--dry-run']);
        eq(plan.vacios, 9);
        eq(ctx.dml || 0, 0);
    });
    await caso('I02', async () => {
        eq(plan.asociacionesProyectadas, 108);
        eq(plan.enekoroCompletos, 27);
    });
    await caso('I03', async () => eq(await huella(), base));
    await caso('I04', async () => eq((await bien()).inicializados, 9));
    await caso('I05', async () => eq(await total(), 108));
    await caso('I06', async () => {
        for (const p of pp) {
            const d = await dice.obtenerDadosPerfil(p.id_usuario, p.id_perfil);
            assert(d.configuracion_completa);
            eq(d.dados.map(x => x.caras.length), [6, 6, 6]);
        }
    });
    await caso('I07', comparar);
    await caso('I08', async () => {
        const h = await huella(), ctx = {};
        eq((await bien(ctx)).conservados, 9);
        eq(ctx.dml || 0, 0);
        eq(await huella(), h);
    });
    const d = await dice.obtenerDadosPerfil(usuario, perfil);
    const personalizados = d.dados.map(x => ({ numero_dado: x.numero_dado,
        chips: x.caras.filter(f => f.id_chip !== null).map(f => f.id_chip) }));
    const tipo = d.dados[0].caras.find(f => f.id_chip !== null).tipo;
    personalizados[0].chips[0] = d.chips_sin_equipar.find(c => c.tipo_chip === tipo).id_chip;
    const personalizar = () => dice.configurarDadosPerfil(usuario, perfil, personalizados);
    let previos, fecha;
    await caso('I09', async () => {
        await personalizar();
        previos = await equipo(perfil);
        assert.notDeepEqual(previos, await plantilla(pj));
        await sql("UPDATE perfil_personaje SET fecha_actualizacion='2021-01-01' WHERE id_perfil=?", [perfil]);
        fecha = (await fechas())[0];
        await sql('DELETE FROM perfil_chip WHERE id_perfil<>?', [perfil]);
        const r = await bien();
        eq([r.inicializados, r.conservados], [8, 1]);
        eq(await total(), 108);
    });
    const conservado = async () => {
        eq(await equipo(perfil), previos);
        eq((await fechas())[0], fecha);
    };
    await caso('I10', conservado);
    const modelo = await plantilla(pj);
    const borrar = () => sql('DELETE FROM personaje_chip_predeterminado WHERE id_pj=?', [pj]);
    const restaurar = async () => {
        await borrar();
        await sql('INSERT INTO personaje_chip_predeterminado(id_pj,numero_dado,id_chip) VALUES ?',
            [modelo.map(f => [pj, f.numero_dado, f.id_chip])]);
    };
    await caso('I11', async () => {
        await borrar();
        const h = await huella();
        eq((await bien()).conservados, 9);
        await conservado();
        eq(await huella(), h);
        await restaurar();
    });
    async function rechazar(codigo, args) {
        const h = await huella(), ctx = {};
        const r = await lote(ctx, args);
        eq(r.resultado, 'ERROR');
        assert(r.errores.some(e => e.codigo === codigo));
        eq(ctx.dml || 0, 0);
        eq(await huella(), h);
    }
    await caso('I12', async () => {
        await sql('DELETE FROM perfil_chip WHERE id_perfil=? LIMIT 1', [perfil]);
        await rechazar('EQUIPO_INVALIDO');
    });
    await caso('I13', async () => {
        await vaciar();
        await bien();
        await sql('UPDATE perfil_chip SET numero_dado=2 WHERE id_perfil=? AND numero_dado=1 LIMIT 1', [perfil]);
        await rechazar('EQUIPO_INVALIDO');
    });
    await caso('I14', async () => {
        await vaciar();
        await borrar();
        await rechazar('PLANTILLA_AUSENTE');
        await restaurar();
    });
    await caso('I15', async () => {
        await sql('DELETE FROM personaje_chip_predeterminado WHERE id_pj=? LIMIT 1', [pj]);
        await rechazar('PLANTILLA_INVALIDA');
        await restaurar();
    });
    await caso('I16', async () => {
        const activo = n => sql('UPDATE personaje_chip SET activo=? WHERE id_chip=?', [n, modelo[0].id_chip]);
        await activo(0);
        await rechazar('PLANTILLA_INVALIDA');
        await activo(1);
    });
    await caso('I17', async () => {
        const sala = await sql("INSERT INTO salas(codigo_invitacion,id_host) VALUES('TESTABCDEFGH',?)", [usuario]);
        const juego = await sql('INSERT INTO partidas(id_sala,numero_partida) VALUES(?,1)', [sala.insertId]);
        await sql('INSERT INTO partida_jugador(id_partida,id_usuario,id_perfil,orden_jugador,ps_actual,ps_maximos,snapshot_version,snapshot_json) ' +
            'VALUES(?,?,?,1,10,10,1,?)', [juego.insertId, usuario, perfil,require('./snapshotSintetico')(usuario,perfil)]);
        await rechazar('USUARIO_EN_PARTIDA');
        await sql("UPDATE partidas SET estado='EN_CURSO'");
        await rechazar('USUARIO_EN_PARTIDA');
        await sql("UPDATE partidas SET estado='FINALIZADA'");
    });
    await sql("UPDATE perfil_personaje SET fecha_actualizacion='2022-01-01'");
    const antes = await fechas();
    for (const [i, fallar] of [1, 5, 9].entries()) {
        await caso('I' + (18 + i), async r => {
            const ctx = { fallar }, h = await huella();
            const res = await lote(ctx);
            eq(res.transaccion, 'ROLLBACK');
            eq(ctx.filas, fallar * 12);
            eq(await huella(), h);
            eq(await fechas(), antes);
            r.filas = ctx.filas;
        });
    }
    await caso('I21', async () => eq(await fechas(), antes));
    await caso('I22', async () => { eq(await extras(), originales); eq(await motes(), apodos); });
    await caso('I23', async () => eq(await huella(catalogos), catalogo));
    await caso('I24', async () => {
        const ctx = { antes: async () => {
            assert(ctx.hilo !== db.threadId);
            eq(await total(), 0);
            eq(await fechas(), antes);
            ctx.observado = true;
        } };
        await bien(ctx);
        assert(ctx.observado);
        await comparar();
    });
    await caso('I25', () => rechazar('BASE_DISTINTA', ['--apply', '--database=otro_esquema']));

    await caso('C01', async () => {
        await vaciar();
        const inicio = Promise.withResolvers();
        let segundo;
        const otro = { lectura: inicio.resolve };
        const primero = { antes: async () => {
            segundo = lote(otro);
            await Promise.race([inicio.promise, segundo]);
            assert(otro.hilo !== primero.hilo);
        } };
        const a = await bien(primero);
        const b = await segundo;
        eq([a.inicializados, b.inicializados, b.conservados], [9, 0, 9]);
        eq(b.resultado, 'OK');
        await comparar();
    });
    await caso('C02', async () => {
        await vaciar();
        const ver = () => dice.obtenerDadosPerfil(usuario, perfil);
        let observado;
        await bien({ antes: async () => { observado = (await ver()).total_equipados; } });
        eq(observado, 0);
        eq((await ver()).total_equipados, 12);
        await comparar();
    });
    await caso('C03', async () => {
        await vaciar();
        let tarea;
        const inicio = Promise.withResolvers();
        observador.lectura = inicio.resolve;
        const ctx = { antes: async () => {
            tarea = personalizar();
            await Promise.race([inicio.promise, tarea]);
            assert(ctx.hilo !== observador.hilo);
        } };
        await bien(ctx);
        assert((await tarea).configuracion_completa);
        eq(await equipo(perfil), previos);
        for (const p of pp.slice(1)) eq(await equipo(p.id_perfil), await plantilla(p.id_pj));
        eq(await total(), 108);
        eq(await extras(), originales);
        eq(await motes(), apodos);
        eq(await huella(catalogos), catalogo);
    });
}

if (require.main === module && process.argv.includes('--mysql-aislado')) {
    main().catch(e => {
        process.exitCode = 1;
        salida.error = { codigo: e.code || e.cause?.code,
            linea: e.stack?.split('\n').find(x => x.includes('inicializarDadosPerfiles.mysql.js:'))
                ?.match(/js:(\d+:\d+)/)?.[1],
            validacion: e.message?.match(/"codigo":"([A-Z_]+)"/)?.[1] };
    }).finally(() => console.log(JSON.stringify(salida)));
}
