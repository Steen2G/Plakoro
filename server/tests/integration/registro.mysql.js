// Ejecutar en un proceso independiente desde server con --mysql-aislado.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { AsyncLocalStorage } = require('node:async_hooks');
const { once } = require('node:events');
const mysql = require('mysql2/promise');
const express = require('express');
const jwt = require('jsonwebtoken');

const eq = assert.deepEqual;
const random = () => crypto.randomBytes(12).toString('hex');
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const query = async (c, sql, args = []) => (await c.query(sql, args))[0];
const catalogos = ['elementos', 'personajes', 'personaje_debilidad', 'personaje_dado_cara_fija',
    'personaje_chip', 'personaje_chip_predeterminado', 'roles'];
const altas = ['usuarios', 'usuario_rol', 'usuario_personaje', 'perfil_personaje', 'perfil_chip'];
const tablas = [...catalogos, ...altas, 'salas', 'partidas', 'partida_jugador','sala_participante','partida_jugador_activo'];
const esquema = 'test_authservice_' + random();
const contexto = new AsyncLocalStorage();
const salida = { esquema, casos: [] };

async function verificar(c) {
    const [r] = await query(c, 'SELECT DATABASE() db, @@foreign_key_checks fk, @@transaction_isolation iso');
    assert(/^test_authservice_[a-f0-9]{24}$/.test(esquema));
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
        const filtro = tabla === 'roles' ? " WHERE nombre_rol='JUGADOR'" : '';
        const filas = await query(dev, 'SELECT * FROM ' + tabla + filtro);
        const campos = Object.keys(filas[0]);
        await query(db, 'INSERT INTO ' + tabla + ' (' + campos.join(',') + ') VALUES ?',
            [filas.map(f => campos.map(k => f[k]))]);
    }
}

// Toda sentencia se ejecuta en MySQL. Los ganchos solo observan, sincronizan
// o interrumpen la transacción una vez persistido el lote indicado.
function instrumentar(pool) {
    async function obtener() {
        const c = await pool.getConnection();
        try {
            await verificar(c);
        } catch (e) {
            c.destroy();
            throw e;
        }
        const ctx = contexto.getStore() || {};
        ctx.hilo = c.threadId;
        return {
            query: (...args) => c.query(...args),
            async beginTransaction() {
                await c.beginTransaction();
                await ctx.barrera?.();
            },
            async execute(sql, args) {
                const inicio = performance.now();
                try {
                    const res = await c.execute(sql, args);
                    if (sql.includes('INSERT INTO usuarios')) ctx.id = res[0].insertId;
                    if (sql.includes('INSERT INTO perfil_chip')) {
                        ctx.lotes = (ctx.lotes || 0) + 1;
                        if (ctx.lotes === ctx.fallo) {
                            const [r] = await query(c, 'SELECT COUNT(*) n FROM perfil_chip ' +
                                'JOIN perfil_personaje USING(id_perfil) WHERE id_usuario=?', [ctx.id]);
                            ctx.filas = r.n;
                            throw new Error('FALLO_CONTROLADO');
                        }
                    }
                    return res;
                } finally {
                    if (/INSERT INTO usuarios|WHERE nombre IN/.test(sql)) {
                        ctx.tiempos?.push(+(performance.now() - inicio).toFixed(2));
                    }
                }
            },
            async commit() {
                await ctx.antes?.(ctx);
                await c.commit();
            },
            rollback: () => c.rollback(),
            release: () => c.release()
        };
    }
    return {
        getConnection: obtener,
        async execute(...args) {
            const c = await obtener();
            try { return await c.execute(...args); } finally { c.release(); }
        }
    };
}

async function main() {
    require('dotenv').config({ quiet: true });
    const config = require('../../config/database');
    eq(config.database, 'plakoro');
    const aislada = { ...config, database: esquema };
    let admin, db, pool, servidor, creado = false;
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
        assert(/^test_authservice_[a-f0-9]{24}$/.test(esquema));
        await query(admin, 'CREATE DATABASE ' + esquema + ' CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci');
        creado = true;
        db = await mysql.createConnection(aislada);
        await preparar(dev, db);
        pool = mysql.createPool(aislada);
        const ruta = require.resolve('../../database/connection');
        assert(!require.cache[ruta]);
        require.cache[ruta] = { loaded: true, exports: instrumentar(pool) };
        process.env.DB_NAME = 'plakoro_fixture22';
    process.env.JWT_SECRET = random() + random();
        const app = express();
        app.use(express.json());
        app.use('/api/auth', require('../../routes/authRoutes'));
        servidor = app.listen(0, '127.0.0.1');
        await once(servidor, 'listening');
        await escenarios(db, 'http://127.0.0.1:' + servidor.address().port + '/api/auth/');
    } finally {
        if (servidor) servidor.close();
        await Promise.allSettled([pool?.end(), db?.end(), dev.end()]);
        try {
            if (creado) {
                assert(/^test_authservice_[a-f0-9]{24}$/.test(esquema) && esquema !== 'plakoro');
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

async function escenarios(db, url) {
    const auth = require('../../services/AuthService');
    const dice = require('../../services/DiceService');
    const sql = (s, p) => query(db, s, p);
    const caso = async (nombre, fn) => {
        salida.paso = nombre;
        await verificar(db);
        const inicio = Date.now();
        const r = { nombre };
        await fn(r);
        salida.casos.push({ ...r, ms: Date.now() - inicio });
    };
    const nuevo = () => ({ nombre_usuario: random(), correo: random() + '@example.invalid', password: random() });
    async function http(ruta, cuerpo, codigo, bearer) {
        const res = await fetch(url + ruta, {
            method: cuerpo ? 'POST' : 'GET', body: JSON.stringify(cuerpo),
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (bearer || '') }
        });
        eq(res.status, codigo);
        const body = await res.json();
        if (ruta === 'login' && res.ok) token = require('./session22')(res,body);
        return body;
    }
    async function huella(lista = tablas) {
        const sumas = [];
        for (const t of lista) {
            const filas = await sql('SELECT * FROM ' + t);
            sumas.push(sha(JSON.stringify(filas.map(f => JSON.stringify(f)).sort())));
        }
        return sha(sumas.join(''));
    }
    const conteos = () => Promise.all(altas.map(async t => (await sql('SELECT COUNT(*) n FROM ' + t))[0].n));
    const delta = async base => (await conteos()).map((n, i) => n - base[i]);
    const incremento = [1, 1, 3, 3, 36];
    const perfiles = u => sql('SELECT id_perfil,id_pj FROM perfil_personaje WHERE id_usuario=? ORDER BY id_pj', [u]);
    const equipos = u => sql('SELECT id_perfil,numero_dado,id_chip FROM perfil_chip ' +
        'JOIN perfil_personaje USING(id_perfil) WHERE id_usuario=? ORDER BY id_perfil,id_chip', [u]);
    const plantilla = pj => sql('SELECT numero_dado,id_chip FROM personaje_chip_predeterminado ' +
        'WHERE id_pj=? ORDER BY id_chip', [pj]);
    const iniciales = (await sql("SELECT id_pj FROM personajes WHERE activo=1 AND nombre IN " +
        "('Venusaur','Charizard','Blastoise') ORDER BY id_pj")).map(x => x.id_pj);
    eq(iniciales.length, 3);
    async function comprobar(u) {
        const pp = await perfiles(u);
        eq(pp.map(p => p.id_pj), iniciales);
        const filas = await equipos(u);
        eq(filas.length, 36);
        for (const p of pp) {
            const esperadas = await plantilla(p.id_pj);
            eq(esperadas.length, 12);
            eq(filas.filter(f => f.id_perfil === p.id_perfil),
                esperadas.map(f => ({ ...f, id_perfil: p.id_perfil })));
        }
        eq(await sql('SELECT nombre_rol FROM roles JOIN usuario_rol USING(id_rol) WHERE id_usuario=?', [u]),
            [{ nombre_rol: 'JUGADOR' }]);
    }
    const originales = await huella(catalogos);
    const base = await conteos();
    const datos = nuevo();
    let u, v, pp, token, aumento;
    await caso('I01', async () => {
        const body = await http('register', datos, 201);
        u = body.usuario.id_usuario;
        assert(Number.isSafeInteger(u) && u > 0);
        eq(body, { estado: 'OK', mensaje: 'Usuario registrado correctamente.',
            usuario: { id_usuario: u, nombre_usuario: datos.nombre_usuario, correo: datos.correo } });
        aumento = await delta(base);
    });
    await caso('I02', async () => eq(await sql('SELECT id_usuario FROM usuarios'), [{ id_usuario: u }]));
    await caso('I03', async () => eq(await sql('SELECT nombre_rol FROM usuario_rol JOIN roles USING(id_rol) ' +
        'WHERE id_usuario=?', [u]), [{ nombre_rol: 'JUGADOR' }]));
    await caso('I04', async () => eq((await sql('SELECT id_pj FROM usuario_personaje WHERE id_usuario=? ' +
        'ORDER BY id_pj', [u])).map(x => x.id_pj), iniciales));
    await caso('I05', async () => { pp = await perfiles(u); eq(pp.map(p => p.id_pj), iniciales); });
    await caso('I06', async () => eq((await equipos(u)).length, 36));
    await caso('I07', async () => {
        for (const p of pp) {
            const d = await dice.obtenerDadosPerfil(u, p.id_perfil);
            assert(d.configuracion_completa);
            eq(d.dados.map(x => x.caras.length), [6, 6, 6]);
        }
    });
    await caso('I08', () => comprobar(u));
    const login = () => http('login', { identificador: datos.correo, password: datos.password }, 200);
    await caso('I09', async () => {
        const body = await login();
        eq(body.usuario.id_usuario, u);
        assert(token);
    });
    await caso('I10', async () => {
        const claims = jwt.verify(token, process.env.JWT_SECRET);
        eq(claims.id_usuario, u);
        eq(claims.roles, ['JUGADOR']);
        eq((await http('verify', undefined, 200, token)).usuario.id_usuario, u);
        eq((await http('personajes', undefined, 200, token)).total, 3);
    });
    await caso('I11', async () => {
        const antes = await equipos(u);
        v = (await auth.registrarUsuario(nuevo())).id_usuario;
        assert(v !== u);
        await comprobar(v);
        eq(await equipos(u), antes);
        eq(new Set([...pp, ...await perfiles(v)].map(x => x.id_perfil)).size, 6);
    });
    const { id_pj: pj, id_perfil: perfil } = pp[0];
    const filas = await plantilla(pj);
    await caso('I12', async () => {
        const antes = await equipos(u);
        const d = await dice.obtenerDadosPerfil(u, perfil);
        const lista = d.dados.map(x => ({ numero_dado: x.numero_dado,
            chips: x.caras.filter(f => f.id_chip !== null).map(f => f.id_chip) }));
        const tipo = d.dados[0].caras.find(f => f.id_chip !== null).tipo;
        lista[0].chips[0] = d.chips_sin_equipar.find(c => c.tipo_chip === tipo).id_chip;
        await dice.configurarDadosPerfil(u, perfil, lista);
        assert.notDeepEqual(await equipos(u), antes);
        await comprobar(v);
    });
    const sinCambios = async fn => {
        const h = await huella();
        await fn();
        eq(await huella(), h);
    };
    for (const [nombre, campo] of [['I13', 'nombre_usuario'], ['I14', 'correo']]) {
        await caso(nombre, () => sinCambios(async () => {
            const res = await http('register', { ...nuevo(), [campo]: datos[campo] }, 409);
            eq(res.estado, 'ERROR');
        }));
    }
    const borrar = () => sql('DELETE FROM personaje_chip_predeterminado WHERE id_pj=?', [pj]);
    const restaurar = async () => {
        await borrar();
        await sql('INSERT INTO personaje_chip_predeterminado(id_pj,numero_dado,id_chip) VALUES ?',
            [filas.map(f => [pj, f.numero_dado, f.id_chip])]);
    };
    const invalida = e => e.message === 'INICIALIZACION_DADOS_FALLIDA' &&
        e.cause.message === 'PLANTILLA_PREDETERMINADA_INVALIDA';
    await caso('I15', async () => {
        await borrar();
        await sinCambios(async () => {
            await assert.rejects(auth.registrarUsuario(nuevo()), invalida);
            eq(await http('register', nuevo(), 500), {
                estado: 'ERROR', mensaje: 'Ocurrió un error interno al registrar el usuario.'
            });
        });
        await restaurar();
    });
    await caso('I16', async () => {
        await sql('DELETE FROM personaje_chip_predeterminado WHERE id_pj=? AND id_chip=?', [pj, filas[0].id_chip]);
        await sinCambios(() => assert.rejects(auth.registrarUsuario(nuevo()), invalida));
        await restaurar();
    });
    await caso('I17', async () => {
        const cambiar = valor => sql('UPDATE personaje_chip SET activo=? WHERE id_chip=? AND id_pj=?',
            [valor, filas[0].id_chip, pj]);
        await cambiar(0);
        await sinCambios(() => assert.rejects(auth.registrarUsuario(nuevo()), invalida));
        await cambiar(1);
    });
    await caso('I18', async () => {
        const cambiar = valor => sql('UPDATE personajes SET activo=? WHERE id_pj=?', [valor, pj]);
        await cambiar(0);
        await sinCambios(() => assert.rejects(auth.registrarUsuario(nuevo()),
            { message: 'PERSONAJES_INICIALES_NO_CONFIGURADOS' }));
        await cambiar(1);
    });
    const controlado = e => e.message === 'INICIALIZACION_DADOS_FALLIDA' &&
        e.cause?.cause?.message === 'FALLO_CONTROLADO';
    for (const fallo of [1, 2, 3]) {
        await caso('I' + (18 + fallo), async r => {
            const ctx = { fallo };
            await sinCambios(() => assert.rejects(
                contexto.run(ctx, () => auth.registrarUsuario(nuevo())), controlado));
            eq(ctx.filas, 12 * fallo);
            r.filas = ctx.filas;
            r.idRevertido = ctx.id;
        });
    }
    await caso('I22', async r => {
        const h = await huella();
        const ctx = { antes: async c => {
            assert(c.hilo !== db.threadId);
            eq(c.lotes, 3);
            eq(await huella(), h);
            r.oculto = true;
        } };
        const alta = await contexto.run(ctx, () => auth.registrarUsuario(nuevo()));
        assert(r.oculto);
        r.idConfirmado = alta.id_usuario;
        await comprobar(alta.id_usuario);
    });
    await caso('I23', () => sinCambios(login));
    await caso('I24', async () => eq(await huella(catalogos), originales));
    await caso('I25', async r => { eq(aumento, incremento); r.delta = aumento; });

    // Dos transacciones distintas deben estar abiertas antes de iniciar las consultas.
    for (const n of [1, 2, 3, 4]) {
        await caso('C0' + n, async r => {
            const entradas = [nuevo(), nuevo()];
            if (n === 2) entradas[1].nombre_usuario = entradas[0].nombre_usuario;
            if (n === 3) entradas[1].correo = entradas[0].correo;
            const antes = await conteos();
            const previos = await sql('SELECT id_usuario FROM usuarios');
            const viejos = await Promise.all(previos.map(x => equipos(x.id_usuario)));
            let llegaron = 0;
            const puerta = Promise.withResolvers();
            const timer = setTimeout(() => puerta.reject(new Error('BARRERA')), 10000);
            const barrera = () => {
                if (++llegaron === 2) puerta.resolve();
                return puerta.promise;
            };
            const ctx = entradas.map((_, i) => ({ barrera, tiempos: [], fallo: n === 4 && i === 1 ? 2 : null }));
            const pendientes = Promise.allSettled(entradas.map((d, i) =>
                contexto.run(ctx[i], () => auth.registrarUsuario(d))));
            const bloqueos = new Set();
            let terminado = false;
            pendientes.then(() => { terminado = true; });
            while (!terminado) {
                await new Promise(resolve => setTimeout(resolve, 10));
                if (llegaron !== 2) continue;
                try {
                    const esperas = await sql(
                        'SELECT DISTINCT l.OBJECT_NAME tabla, l.INDEX_NAME indice, l.LOCK_MODE modo ' +
                        'FROM performance_schema.data_lock_waits w JOIN performance_schema.data_locks l ' +
                        'ON w.REQUESTING_ENGINE_LOCK_ID=l.ENGINE_LOCK_ID AND w.ENGINE=l.ENGINE ' +
                        'WHERE l.OBJECT_SCHEMA=?', [esquema]);
                    for (const f of esperas) bloqueos.add([f.tabla, f.indice, f.modo].join('/'));
                } catch (e) {
                    r.errorMuestreo = e.code;
                    break;
                }
            }
            r.esperas = [...bloqueos];
            const resultados = await pendientes;
            clearTimeout(timer);
            eq(llegaron, 2);
            assert(ctx[0].hilo !== ctx[1].hilo);
            r.tiemposSQL = ctx.map(c => c.tiempos);
            const exitos = resultados.filter(x => x.status === 'fulfilled');
            const errores = resultados.filter(x => x.status === 'rejected');
            for (const { reason } of errores) {
                const esperado = [null, null, 'NOMBRE_USUARIO_EXISTENTE', 'CORREO_EXISTENTE'][n];
                if (!(n === 4 ? controlado(reason) : reason.message === esperado)) throw reason;
                r.rechazo = reason.message;
            }
            eq(exitos.length, n === 1 ? 2 : 1);
            eq(await delta(antes), incremento.map(x => x * exitos.length));
            for (const x of exitos) await comprobar(x.value.id_usuario);
            eq(new Set(exitos.map(x => x.value.id_usuario)).size, exitos.length);
            if (n === 4) {
                eq(resultados[0].status, 'fulfilled');
                eq(ctx[1].filas, 24);
                eq(await sql('SELECT id_usuario FROM usuarios WHERE id_usuario=?', [ctx[1].id]), []);
            }
            eq(await Promise.all(previos.map(x => equipos(x.id_usuario))), viejos);
            eq(await huella(catalogos), originales);
        });
    }
    salida.final = await conteos();
}

if (require.main === module && process.argv.includes('--mysql-aislado')) {
    main().catch(e => {
        process.exitCode = 1;
        // Evitar que un error de consulta o de aserción imprima datos de las pruebas.
        salida.error = { codigo: e.code || e.cause?.code, linea: e.stack?.split('\n')
            .find(x => x.includes('registro.mysql.js:'))?.match(/js:(\d+:\d+)/)?.[1] };
    }).finally(() => console.log(JSON.stringify(salida)));
}
