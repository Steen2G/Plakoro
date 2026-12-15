// Ejecutar en un proceso independiente desde server con --mysql-aislado.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { ejecutar } = require('../../scripts/inicializarDadosPerfiles');
const mysql = require('mysql2/promise');
const eq = assert.deepEqual;
const random = () => crypto.randomBytes(12).toString('hex');
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const query = async (c, sql, args = []) => (await c.query(sql, args))[0];
const catalogos = ['elementos', 'personajes', 'roles', 'personaje_debilidad'];
const tablas = [...catalogos, 'personaje_dado_cara_fija', 'personaje_chip', 'personaje_chip_predeterminado',
    'usuarios', 'usuario_rol', 'usuario_personaje', 'perfil_personaje', 'perfil_chip', 'ataques',
    'personaje_ataque', 'perfil_ataque', 'usuario_ataque_favorito', 'salas', 'partidas', 'partida_jugador','sala_participante','partida_jugador_activo'];
const esquema = 'test_integral_' + random();
const salida = { esquema, casos: [] };

async function verificar(c) {
    const [r] = await query(c, 'SELECT DATABASE() db, @@foreign_key_checks fk, @@transaction_isolation iso');
    assert(/^test_integral_[a-f0-9]{24}$/.test(esquema));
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
        assert(/^test_integral_[a-f0-9]{24}$/.test(esquema));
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
                assert(/^test_integral_[a-f0-9]{24}$/.test(esquema) && esquema !== 'plakoro');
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


// Los servicios conservan sus transacciones. Solo interceptamos los fallos
// solicitados después del INSERT real en la conexión del servicio.
function instrumentar(pool, control) {
    async function getConnection() {
        const c = await pool.getConnection();
        try { await verificar(c); } catch (e) { c.destroy(); throw e; }
        return {
            async execute(sql, args) {
                const res = await c.execute(sql, args);
                if (control.restantes && /INSERT INTO perfil_chip/.test(sql) && --control.restantes === 0) {
                    const [f] = await query(c, 'SELECT COUNT(*) n FROM perfil_chip WHERE id_perfil=?', [args[0]]);
                    control.insertados = f.n;
                    throw new Error('FALLO_CONTROLADO');
                }
                return res;
            },
            query: (...args) => c.query(...args),
            beginTransaction: () => c.beginTransaction(),
            commit: () => c.commit(),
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

async function escenarios(db, pool, control) {
    const { importarDados } = require('../../scripts/seedDados');
    const dice = require('../../services/DiceService');
    const auth = require('../../services/AuthService');
    const jwt = require('jsonwebtoken');
    const express = require('express');
    const { once } = require('node:events');
    const acceso = instrumentar(pool, control);
    const sql = (s, p) => query(db, s, p);
    const importar = () => importarDados({ getConnection: acceso.getConnection, end: async () => {} });
    const nuevo = () => ({ nombre_usuario: random(), correo: random() + '@example.invalid', password: random() });
    async function caso(nombre, fn) {
        salida.paso = nombre;
        await verificar(db);
        const inicio = Date.now();
        await fn();
        salida.casos.push({ nombre, ms: Date.now() - inicio });
    }
    const cantidad = async t => (await sql('SELECT COUNT(*) n FROM ' + t))[0].n;
    async function huella(lista = tablas) {
        const sumas = [];
        for (const t of lista) {
            const filas = await sql('SELECT * FROM ' + t);
            sumas.push(sha(JSON.stringify(filas.map(f => JSON.stringify(f)).sort())));
        }
        return sha(sumas.join(''));
    }
    async function intacto(fn) {
        const antes = await huella();
        await fn();
        eq(await huella(), antes);
    }
    const rechazo = (fn, message) => intacto(() => assert.rejects(fn, { message }));
    const perfiles = u => sql('SELECT id_perfil,id_pj FROM perfil_personaje WHERE id_usuario=? ORDER BY id_pj', [u]);
    const equipo = id => sql('SELECT numero_dado,id_chip FROM perfil_chip WHERE id_perfil=? ORDER BY numero_dado,id_chip', [id]);
    const plantilla = pj => sql('SELECT numero_dado,id_chip FROM personaje_chip_predeterminado ' +
        'WHERE id_pj=? ORDER BY numero_dado,id_chip', [pj]);
    const entrada = d => d.dados.map(x => ({ numero_dado: x.numero_dado,
        chips: x.caras.filter(f => f.id_chip !== null).map(f => f.id_chip) }));
    const pares = lista => lista.flatMap(d => d.chips.slice().sort((a,b) => a-b)
        .map(id_chip => ({ numero_dado: d.numero_dado, id_chip })));
    const datos = nuevo();
    let estadisticas, u, v, pp, token, servidor, url, iniciales, basePlantillas;
    await caso('I01', async () => {
        for (const t of ['personaje_dado_cara_fija','personaje_chip','personaje_chip_predeterminado']) {
            eq(await cantidad(t), 0);
        }
        estadisticas = await importar();
        eq([estadisticas.carasInsertadas, estadisticas.chipsInsertados], [18, 54]);
        eq(await cantidad('personaje_chip'), 54);
        eq(await cantidad('personaje_dado_cara_fija'), 18);
    });
    await caso('I02', async () => {
        eq(estadisticas.asociacionesInsertadas, 36);
        eq(await cantidad('personaje_chip_predeterminado'), 36);
        basePlantillas = await huella(['personaje_chip_predeterminado']);
    });
    const repetir = () => intacto(async () => {
        const r = await importar();
        eq([r.carasInsertadas, r.chipsInsertados, r.asociacionesInsertadas], [0,0,0]);
        eq([r.carasConservadas, r.chipsConservados, r.asociacionesConservadas], [18,54,36]);
    });
    await caso('I03', repetir);
    await caso('I04', async () => {
        u = (await auth.registrarUsuario(datos)).id_usuario;
        eq(await cantidad('usuarios'), 1);
    });
    await caso('I05', async () => {
        iniciales = await auth.obtenerPersonajesUsuario(u);
        eq(iniciales.map(p => p.nombre).sort(), ['Blastoise','Charizard','Venusaur']);
    });
    await caso('I06', async () => {
        pp = await perfiles(u);
        eq(pp, iniciales.map(({ id_perfil, id_pj }) => ({ id_perfil, id_pj })));
    });
    await caso('I07', async () => {
        eq(await cantidad('perfil_chip'), 36);
        for (const p of pp) eq(await equipo(p.id_perfil), await plantilla(p.id_pj));
    });
    await caso('I08', async () => {
        for (const p of pp) {
            const d = await dice.obtenerDadosPerfil(u,p.id_perfil);
            assert(d.configuracion_completa);
            eq(d.dados.map(x => x.caras.length), [6,6,6]);
        }
    });
    try {
        await caso('I09', async () => {
            process.env.DB_NAME = 'plakoro_fixture22';
    process.env.JWT_SECRET = random() + random();
            const app = express();
            app.use(express.json());
            app.use('/api/auth', require('../../routes/authRoutes'));
            servidor = app.listen(0,'127.0.0.1');
            await once(servidor, 'listening');
            url = 'http://127.0.0.1:' + servidor.address().port + '/api/auth/';
            const res = await fetch(url + 'login', { method: 'POST', headers: {'Content-Type':'application/json'},
                body: JSON.stringify({ identificador: datos.correo, password: datos.password }) });
            eq(res.status, 200);
            const body = await res.json();
            eq(body.usuario.id_usuario, u);
            token = require('./session22')(res,body);
        });
        await caso('I10', async () => {
            const claims = jwt.verify(token, process.env.JWT_SECRET);
            eq(claims.id_usuario, u);
            eq(claims.roles, ['JUGADOR']);
            const res = await fetch(url + 'verify', { headers: { Authorization: 'Bearer ' + token } });
            eq(res.status, 200);
            eq((await res.json()).usuario.id_usuario,u);
        });
    } finally { servidor?.close(); }
    await caso('I11', async () => {
        for (const p of pp) {
            const d = await dice.obtenerDadosPersonaje(p.id_pj);
            eq([d.total_caras_fijas,d.total_chips,d.total_circulares,d.total_cuadrados],[6,18,9,9]);
            eq(d.chips, await dice.obtenerCatalogoChips(p.id_pj));
            eq(d.caras_fijas, await dice.obtenerCarasFijas(p.id_pj));
            eq(pares(entrada(d.configuracion_predeterminada)), await plantilla(p.id_pj));
        }
    });
    const {id_pj: pj,id_perfil: perfil} = pp[0];
    const guardar = lista => dice.configurarDadosPerfil(u,perfil,lista);
    const leer = () => dice.obtenerDadosPerfil(u,perfil);
    const reset = () => dice.restablecerDadosPerfil(u,perfil);
    const original = await dice.obtenerDadosPredeterminados(pj);
    const D = entrada(original);
    const reserva = original.chips_sin_equipar.filter(c => c.tipo_chip === 'CIRCULAR');
    const variante = chip => {
        const lista = structuredClone(D);
        lista[0].chips[0] = chip;
        return lista;
    };
    const X = variante(reserva[0].id_chip), Y = variante(reserva[1].id_chip);
    const extras = async () => [await huella(['ataques','personaje_ataque','perfil_ataque','usuario_ataque_favorito']),
        await sql('SELECT id_perfil,mote FROM perfil_personaje WHERE id_usuario=? ORDER BY id_perfil', [u])];
    let conservados;
    await caso('I12', async () => {
        await sql("UPDATE perfil_personaje SET mote='Ejemplo' WHERE id_perfil=?", [perfil]);
        const ataque = await sql("INSERT INTO ataques(nombre,id_elemento,costo_energetico,tipo) " +
            "SELECT 'Prueba',id_elemento,JSON_OBJECT('AGUA',1),'DANIO' FROM personajes WHERE id_pj=?", [pj]);
        await sql('INSERT INTO personaje_ataque(id_pj,id_ataque) VALUES(?,?)', [pj,ataque.insertId]);
        await sql('INSERT INTO perfil_ataque(id_perfil,id_ataque,posicion) VALUES(?,?,1)', [perfil,ataque.insertId]);
        await sql('INSERT INTO usuario_ataque_favorito(id_usuario,id_ataque) VALUES(?,?)', [u,ataque.insertId]);
        conservados = await extras();
        assert((await guardar(X)).configuracion_completa);
    });
    await caso('I13', async () => eq(await equipo(perfil), pares(X)));
    await caso('I14', async () => eq(pares(entrada(await leer())), pares(X)));
    await caso('I15', async () => {
        v = (await auth.registrarUsuario(nuevo())).id_usuario;
        assert(v !== u);
        eq(await cantidad('usuarios'), 2);
    });
    const segundo = async () => {
        const nuevos = await perfiles(v);
        eq(nuevos.length, 3);
        for (const p of nuevos) eq(await equipo(p.id_perfil),await plantilla(p.id_pj));
    };
    await caso('I16', segundo);
    await caso('I17', async () => eq(await equipo(perfil), pares(X)));
    await caso('I18', repetir);
    for (const [nombre,modo] of [['I19','--dry-run'],['I20','--apply']]) {
        await caso(nombre, () => intacto(async () => {
            const r = await ejecutar([modo,'--database=' + esquema], acceso, dice);
            eq([r.resultado,r.conservados,r.inicializados,r.asociacionesCreadas],['OK',6,0,0]);
        }));
    }
    await caso('I21', () => rechazo(() => dice.configurarDadosPerfil(v,perfil,Y),'PERFIL_NO_DISPONIBLE'));
    await caso('I22', async () => {
        const otro = (await plantilla(pp[1].id_pj))[0].id_chip;
        await rechazo(() => guardar(variante(otro)), 'CHIPS_NO_DISPONIBLES');
    });
    await caso('I23', () => rechazo(() => guardar(variante(D[0].chips[1])), 'CHIPS_DUPLICADOS'));
    await caso('I24', () => rechazo(() => guardar(D.slice(1)), 'CANTIDAD_DADOS_INVALIDA'));
    await caso('I25', async () => {
        const activo = n => sql('UPDATE personaje_chip SET activo=? WHERE id_chip=?', [n,reserva[1].id_chip]);
        await activo(0);
        await rechazo(() => guardar(Y),'CHIPS_NO_DISPONIBLES');
        await activo(1);
    });
    let partida;
    const estado = e => sql('UPDATE partidas SET estado=? WHERE id_partida=?', [e, partida]);
    await caso('I26', async () => {
        const sala = await sql("INSERT INTO salas(codigo_invitacion,id_host) VALUES('TESTABCDEFGH',?)", [u]);
        partida = (await sql('INSERT INTO partidas(id_sala,numero_partida) VALUES(?,1)', [sala.insertId])).insertId;
        await sql('INSERT INTO partida_jugador(id_partida,id_usuario,id_perfil,orden_jugador,ps_actual,ps_maximos,snapshot_version,snapshot_json) ' +
            'VALUES(?,?,?,1,10,10,1,?)', [partida,u,pp[1].id_perfil,require('./snapshotSintetico')(u,pp[1].id_perfil,pp[1].id_pj)]);
        for (const e of ['PREPARACION','EN_CURSO']) {
            await estado(e);
            await rechazo(() => guardar(Y),'USUARIO_EN_PARTIDA');
        }
        await estado('FINALIZADA');
    });
    const fallo = (fn, n = 1) => intacto(async () => {
        control.restantes = n;
        control.insertados = 0;
        await assert.rejects(fn, e => (n === 1 ? e.message === 'ERROR_INTERNO' &&
            e.cause?.message === 'FALLO_CONTROLADO' : e.message === 'INICIALIZACION_DADOS_FALLIDA' &&
            e.cause?.cause?.message === 'FALLO_CONTROLADO'));
        eq(control.insertados, 12);
    });
    await caso('I27', () => fallo(() => guardar(Y)));
    await caso('I28', () => fallo(() => auth.registrarUsuario(nuevo()), 2));
    const cambiarPlantilla = (anterior, siguiente) => sql(
        'UPDATE personaje_chip_predeterminado SET id_chip=? WHERE id_pj=? AND id_chip=?',
        [siguiente,pj,anterior]);
    await caso('I29', async () => {
        eq(await huella(['personaje_chip_predeterminado']), basePlantillas);
        await cambiarPlantilla(D[0].chips[0],Y[0].chips[0]);
        eq(await plantilla(pj), pares(Y));
        eq(await equipo(perfil), pares(X));
    });
    await caso('I30', async () => eq(await extras(), conservados));

    const otros = async () => [
        await sql('SELECT * FROM perfil_personaje WHERE id_perfil<>? ORDER BY id_perfil', [perfil]),
        await sql('SELECT * FROM perfil_chip WHERE id_perfil<>? ORDER BY id_perfil,id_chip', [perfil])
    ];
    const previos = await otros();
    await caso('R01', async () => {
        eq(pares(entrada(await reset())), pares(Y));
        eq(await equipo(perfil), pares(Y));
    });
    await caso('R02', async () => eq(await otros(), previos));
    await caso('R03', () => rechazo(() => dice.restablecerDadosPerfil(v,perfil),'PERFIL_NO_DISPONIBLE'));
    await caso('R04', async () => {
        await sql('DELETE FROM personaje_chip_predeterminado WHERE id_pj=? AND id_chip=?', [pj,Y[0].chips[0]]);
        await rechazo(reset, 'PLANTILLA_PREDETERMINADA_INVALIDA');
        await sql('INSERT INTO personaje_chip_predeterminado(id_pj,id_chip,numero_dado) VALUES(?,?,?)',
            [pj,D[0].chips[0],D[0].numero_dado]);
    });
    await caso('R05', () => fallo(reset));
    await caso('R06', async () => {
        for (const e of ['PREPARACION','EN_CURSO']) {
            await estado(e);
            await rechazo(reset,'USUARIO_EN_PARTIDA');
        }
        await estado('CANCELADA');
        await reset();
        eq(await equipo(perfil), pares(D));
        eq(await otros(), previos);
        eq(await extras(), conservados);
        eq(await huella(['personaje_chip_predeterminado']), basePlantillas);
    });
}

if (require.main === module && process.argv.includes('--mysql-aislado')) {
    main().catch(e => {
        process.exitCode = 1;
        salida.error = { codigo: e.code || e.cause?.code, linea: e.stack?.split('\n')
            .find(x => x.includes('integralDados.mysql.js:'))?.match(/js:(\d+:\d+)/)?.[1] };
    }).finally(() => console.log(JSON.stringify(salida)));
}
