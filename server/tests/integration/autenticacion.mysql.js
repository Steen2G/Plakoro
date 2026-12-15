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
const catalogos = ['elementos', 'personajes', 'roles', 'personaje_debilidad'];
const tablas = [...catalogos, 'personaje_dado_cara_fija', 'personaje_chip', 'personaje_chip_predeterminado',
    'usuarios', 'usuario_rol', 'usuario_personaje', 'perfil_personaje', 'perfil_chip', 'ataques',
    'personaje_ataque', 'perfil_ataque', 'usuario_ataque_favorito', 'salas', 'partidas', 'partida_jugador','sala_participante','partida_jugador_activo'];
const esquema = 'test_autenticacion_' + random();
const salida = { esquema, casos: [] };

async function verificar(c) {
    const [r] = await query(c, 'SELECT DATABASE() db, @@foreign_key_checks fk, @@transaction_isolation iso');
    assert(/^test_autenticacion_[a-f0-9]{24}$/.test(esquema));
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
    for (const tabla of [...catalogos, 'personaje_dado_cara_fija', 'personaje_chip',
        'personaje_chip_predeterminado']) {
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
        assert(/^test_autenticacion_[a-f0-9]{24}$/.test(esquema));
        await query(admin, 'CREATE DATABASE ' + esquema + ' CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci');
        creado = true;
        db = await mysql.createConnection(aislada);
        await preparar(dev, db);
        pool = mysql.createPool(aislada);
        const ruta = require.resolve('../../database/connection');
        assert(!require.cache[ruta]);
        const observador = { consultas: 0, tiempos: [], sentencias: 0, controladores: 0 };
        require.cache[ruta] = { loaded: true, exports: instrumentar(pool, observador) };
        await probarHTTP(db, observador);
    } finally {
        await Promise.allSettled([pool?.end(), db?.end(), dev.end()]);
        try {
            if (creado) {
                assert(/^test_autenticacion_[a-f0-9]{24}$/.test(esquema) && esquema !== 'plakoro');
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


// Las consultas de verificación del esquema son exclusivas del banco de pruebas.
function instrumentar(pool, observador) {
    async function getConnection() {
        const c = await pool.getConnection();
        try { await verificar(c); } catch (error) { c.destroy(); throw error; }
        return c;
    }
    return {
        getConnection,
        async query(sql, args) {
            const c = await getConnection();
            try {
                observador.sentencias++;
                return await c.query(sql, args);
            } finally { c.release(); }
        },
        async execute(sql, args) {
            const c = await getConnection();
            try {
                observador.sentencias++;
                const identidad = /FROM usuarios u\s+LEFT JOIN usuario_rol/.test(sql);
                if (identidad) {
                    observador.consultas++;
                    if (observador.fallo) {
                        throw Object.assign(new Error('Fallo controlado de conexión'), { code: 'ECONNRESET' });
                    }
                }
                const inicio = performance.now();
                const resultado = await c.execute(sql, args);
                if (identidad) observador.tiempos.push(performance.now() - inicio);
                return resultado;
            } finally { c.release(); }
        }
    };
}

async function probarHTTP(db, obs) {
    process.env.DB_NAME = 'plakoro_fixture22';
    process.env.JWT_SECRET = random() + random();
    process.env.JWT_EXPIRES_IN = '1h';
    const app = express();
    const { verificarToken } = require('../../middleware/authMiddleware');
    const solicitar = global.fetch;
    // Respuesta sintética del proveedor externo de moderación, sin tráfico externo.
    global.fetch = (url, opciones) => {
        if (String(url).startsWith('https://api.dedolist.com/')) {
            return Promise.resolve(Response.json(['terminoreservado']));
        }
        assert(String(url).startsWith('http://127.0.0.1:'));
        return solicitar(url, opciones);
    };
    let servidor;
    try {
        app.use(express.json());
        app.use('/api/auth', require('../../routes/authRoutes'));
        app.use('/api/personajes', require('../../routes/characterRoutes'));
        app.use('/api/ataques', require('../../routes/attackRoutes'));
        app.get('/prueba', verificarToken, (req, res) => {
            obs.controladores++;
            res.json(req.usuario);
        });
        servidor = app.listen(0, '127.0.0.1');
        await once(servidor, 'listening');
        await escenarios(db, obs, 'http://127.0.0.1:' + servidor.address().port);
    } finally {
        global.fetch = solicitar;
        if (servidor?.listening) {
            await new Promise(resolve => servidor.close(resolve));
            salida.httpCerrado = true;
        }
    }
}

async function escenarios(db, obs, origen) {
    const sql = (s, args) => query(db, s, args);
    const errores = [];
    const nuevo = () => ({ nombre_usuario: random(), correo: random() + '@example.invalid', password: random() });
    const datos = nuevo();
    let alta, sesion, token, u, perfil, personaje, adminToken;
    const ataques = [];
    const rutaPerfil = () => '/api/ataques/perfil/' + perfil;
    const rutaMote = () => '/api/personajes/' + personaje + '/mote';
    const favorito = () => '/api/ataques/favoritos/' + ataques[0];
    async function caso(nombre, fn) {
        salida.paso = nombre;
        await verificar(db);
        const inicio = performance.now();
        const consultas = obs.consultas;
        const r = { nombre };
        await fn(r);
        r.ms = +(performance.now() - inicio).toFixed(2);
        r.consultas = obs.consultas - consultas;
        salida.casos.push(r);
    }
    async function http(ruta, codigo, jwtActual, metodo = 'GET', cuerpo) {
        const headers = { 'Content-Type': 'application/json' };
        if (jwtActual) headers.Authorization = 'Bearer ' + jwtActual;
        const res = await fetch(origen + ruta, { method: metodo, headers, body: JSON.stringify(cuerpo) });
        if (res.status !== codigo) salida.falloHTTP = { metodo, ruta, recibido: res.status, codigo };
        eq(res.status, codigo);
        const body = await res.json();
        if (ruta === '/api/auth/login' && res.ok)
            Object.defineProperty(body,'token',{value:require('./session22')(res,body)});
        if (codigo >= 400) {
            eq(Object.keys(body).sort(), ['estado','mensaje']);
            eq(body.estado,'ERROR');
            errores.push(body.mensaje);
        } else if (ruta !== '/prueba') eq(body.estado, 'OK');
        return body;
    }
    const registrar = d => http('/api/auth/register',201,null,'POST',d);
    const login = d => http('/api/auth/login',200,null,'POST',{ identificador: d.correo, password: d.password });
    const verificarJWT = async (t, codigo = 200) => (await http('/api/auth/verify',codigo,t)).usuario;
    const identidad = roles => ({ id_usuario: u, nombre_usuario: datos.nombre_usuario, roles });
    const estado = valor => sql('UPDATE usuarios SET estado=? WHERE id_usuario=?', [valor,u]);
    const agregar = rol => sql('INSERT INTO usuario_rol(id_usuario,id_rol) ' +
        'SELECT ?,id_rol FROM roles WHERE nombre_rol=?', [u,rol]);
    const retirar = rol => sql('DELETE FROM usuario_rol WHERE id_usuario=? AND ' +
        'id_rol=(SELECT id_rol FROM roles WHERE nombre_rol=?)', [u,rol]);
    async function huella() {
        const hashes = [];
        for (const tabla of tablas) {
            hashes.push(sha(JSON.stringify((await sql('SELECT * FROM ' + tabla))
                .map(x => JSON.stringify(x)).sort())));
        }
        return sha(hashes.join(''));
    }
    let suspendido;
    await caso('I01', async () => {
        alta = await registrar(datos);
        u = alta.usuario.id_usuario;
        assert(Number.isSafeInteger(u) && u > 0);
        const [p] = await sql('SELECT id_perfil,id_pj FROM perfil_personaje WHERE id_usuario=? ORDER BY id_perfil', [u]);
        perfil = p.id_perfil;
        personaje = p.id_pj;
        await sql("INSERT INTO roles(nombre_rol) VALUES('ADMIN')");
        for (let i = 0; i < 4; i++) {
            const r = await sql("INSERT INTO ataques(nombre,id_elemento,costo_energetico,tipo) " +
                "SELECT ?,id_elemento,JSON_OBJECT('AGUA',1),'DANIO' FROM personajes WHERE id_pj=?", ['Prueba' + i,personaje]);
            ataques.push(r.insertId);
            await sql('INSERT INTO personaje_ataque(id_pj,id_ataque) VALUES(?,?)', [personaje,r.insertId]);
        }
    });
    await caso('I02', async () => {
        sesion = await login(datos);
        token = sesion.token;
        eq(jwt.verify(token,process.env.JWT_SECRET).id_usuario,u);
    });
    await caso('I03', async () => eq(await verificarJWT(token), identidad(['JUGADOR'])));
    await caso('I04', async () => {
        eq((await estado('SUSPENDIDO')).affectedRows,1);
        suspendido = await huella();
    });
    await caso('I05', () => verificarJWT(token,403));
    await caso('I06', async () => {
        await http('/api/auth/personajes',403,token);
        await http('/api/personajes',403,token);
    });
    await caso('I07', () => http(rutaMote(),403,token,'PUT',{ mote: 'Ejemplo' }));
    await caso('I08', async () => {
        await http('/api/ataques',403,token);
        await http('/api/ataques/personaje/' + personaje,403,token);
        await http(rutaPerfil(),403,token);
    });
    await caso('I09', () => http(rutaPerfil(),403,token,'PUT',{ ataques }));
    await caso('I10', async () => {
        await http('/api/ataques/favoritos',403,token);
        await http(favorito(),403,token,'POST');
        await http(favorito(),403,token,'DELETE');
        eq(await huella(),suspendido);
    });
    await caso('I11', async () => eq((await estado('ACTIVO')).affectedRows,1));
    await caso('I12', async () => eq(await verificarJWT(token), identidad(['JUGADOR'])));
    await caso('I13', async () => {
        await agregar('ADMIN');
        adminToken = (await login(datos)).token;
        assert(jwt.verify(adminToken,process.env.JWT_SECRET).roles.includes('ADMIN'));
        eq((await retirar('ADMIN')).affectedRows,1);
    });
    await caso('I14', async () => eq(await http('/prueba',200,adminToken),identidad(['JUGADOR'])));
    await caso('I15', async () => {
        await agregar('ADMIN');
        eq(await verificarJWT(token), identidad(['JUGADOR','ADMIN']));
    });
    await caso('I16', async () => {
        await retirar('ADMIN');
        await retirar('JUGADOR');
        eq(await verificarJWT(adminToken), identidad([]));
        await agregar('JUGADOR');
    });
    const firmado = (id_usuario, expiresIn = 60) =>
        require('../../services/Sessions').register(jwt.sign({ ...identidad(['ADMIN']), id_usuario },process.env.JWT_SECRET,{ expiresIn }));
    await caso('I17', async () => {
        const [fila] = await sql('SELECT MAX(id_usuario)+1 id FROM usuarios');
        await verificarJWT(firmado(fila.id),401);
    });
    const sinConsulta = async t => {
        const n = obs.sentencias;
        await verificarJWT(t,401);
        eq(obs.sentencias,n);
    };
    await caso('I18', async () => {
        const partes = token.split('.');
        partes[2] = (partes[2][0] === 'a' ? 'b' : 'a') + partes[2].slice(1);
        await sinConsulta(partes.join('.'));
    });
    await caso('I19', () => sinConsulta(firmado(u,-1)));
    await caso('I20', async () => {
        obs.fallo = true;
        try { await http('/prueba',503,token); } finally { obs.fallo = false; }
    });
    await caso('I21', async () => {
        eq(obs.controladores,1);
        await http('/prueba',401,firmado(u,-1));
        eq(obs.controladores,1);
    });
    await caso('I22', async () => {
        const publico = { id_usuario: u, nombre_usuario: datos.nombre_usuario, correo: datos.correo };
        eq(alta, { estado: 'OK', mensaje: 'Usuario registrado correctamente.', usuario: publico });
        eq(Object.keys(sesion).sort(), ['estado','mensaje','usuario']);
        eq(sesion.usuario, { ...publico, roles: ['JUGADOR'] });
        eq(sesion.mensaje,'Inicio de sesión correcto.');
        await http('/api/auth/register',409,null,'POST',datos);
        await http('/api/auth/login',401,null,'POST',{ identificador: datos.correo, password: random() });
    });
    await caso('I23', async () => {
        const n = obs.consultas;
        eq(await verificarJWT(token),identidad(['JUGADOR']));
        eq((await http('/api/auth/personajes',200,token)).total,3);
        eq((await http('/api/personajes',200,token)).desbloqueados,3);
        eq((await http(rutaMote(),200,token,'PUT',{ mote: 'Ejemplo' })).perfil.mote,'Ejemplo');
        eq((await http('/api/ataques',200,token)).total,4);
        await http('/api/ataques/personaje/' + personaje,200,token);
        eq((await http(rutaPerfil(),200,token,'PUT',{ ataques })).configuracion_completa,true);
        eq((await http(rutaPerfil(),200,token)).total_equipados,4);
        await http(favorito(),201,token,'POST');
        eq((await http('/api/ataques/favoritos',200,token)).total,1);
        await http(favorito(),200,token,'DELETE');
        eq(obs.consultas - n,11);
    });
    await caso('I24', async r => {
        const h = await huella();
        const n = obs.sentencias;
        const tiempos = [];
        for (let i = 0; i < 10; i++) {
            const inicio = performance.now();
            eq(await http('/prueba',200,token),identidad(['JUGADOR']));
            tiempos.push(performance.now() - inicio);
        }
        eq(obs.sentencias - n,10);
        eq(await huella(),h);
        const resumen = a => [Math.min(...a),a.reduce((x,y) => x+y,0)/a.length,Math.max(...a)]
            .map(x => +x.toFixed(3));
        r.http = resumen(tiempos);
        r.sql = resumen(obs.tiempos.slice(-10));
    });
    await caso('I25', async () => {
        assert(errores.length > 0);
        for (const mensaje of errores) {
            assert(typeof mensaje === 'string' && !/SELECT|INSERT|hash|stack|mysql|ECONN|Bearer|controlado/i.test(mensaje));
            for (const valor of [token,adminToken,datos.correo,datos.password,process.env.JWT_SECRET]) {
                assert(!mensaje.includes(valor));
            }
        }
    });

    const simultaneas = async (lista, codigo = 200) => {
        const n = obs.consultas;
        const respuestas = await Promise.all(lista.map(t => http('/prueba',codigo,t)));
        eq(obs.consultas - n,lista.length);
        return respuestas;
    };
    async function confirmar(fn) {
        await db.beginTransaction();
        try {
            const resultado = await fn();
            eq(resultado.affectedRows,1);
            await db.commit();
        } catch (e) {
            await db.rollback();
            throw e;
        }
    }
    const lote = Array(8).fill(token);
    await caso('C01', async () => {
        for (const x of await simultaneas(lote)) eq(x,identidad(['JUGADOR']));
    });
    await verificar(db);
    const otros = nuevo();
    const segundo = (await registrar(otros)).usuario;
    const otroToken = (await login(otros)).token;
    const otraIdentidad = { id_usuario: segundo.id_usuario, nombre_usuario: otros.nombre_usuario, roles: ['JUGADOR'] };
    assert(segundo.id_usuario !== u);
    await caso('C02', async () => {
        const peticiones = lote.map((t,i) => i % 2 ? otroToken : t);
        const resultados = await simultaneas(peticiones);
        resultados.forEach((x,i) => eq(x,i % 2 ? otraIdentidad : identidad(['JUGADOR'])));
    });
    await caso('C03', async () => {
        await confirmar(() => estado('SUSPENDIDO'));
        await simultaneas(lote,403);
        await confirmar(() => estado('ACTIVO'));
    });
    await caso('C04', async () => {
        await confirmar(() => agregar('ADMIN'));
        eq(await verificarJWT(adminToken),identidad(['JUGADOR','ADMIN']));
        await confirmar(() => retirar('ADMIN'));
        for (const x of await simultaneas(Array(8).fill(adminToken))) eq(x,identidad(['JUGADOR']));
    });
}

if (require.main === module && process.argv.includes('--mysql-aislado')) {
    main().catch(e => {
        process.exitCode = 1;
        salida.error = { codigo: e.code || e.cause?.code, linea: e.stack?.split('\n')
            .find(x => x.includes('autenticacion.mysql.js:'))?.match(/js:(\d+:\d+)/)?.[1] };
    }).finally(() => console.log(JSON.stringify(salida)));
}
