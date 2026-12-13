// Diagnóstico de la instancia aprobada en H.1. Ejecutar desde server.
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { readFileSync } = require('node:fs');
const mysql = require('mysql2/promise');
const eq = assert.deepEqual;
const archivo = nombre => readFileSync(__dirname + '/../../../' + nombre, 'utf8');
const sha = s => createHash('sha256').update(s).digest('hex').toUpperCase();
const clave = c => [c.tipo_chip, ...[c.elemento_1, c.elemento_2].filter(Boolean).sort()].join('/');
const numeros = [1, 2, 3];
const salida = { casos: [] };

async function main() {
    require('dotenv').config({ quiet: true });
    const db = await mysql.createConnection(require('../../config/database'));
    const query = async (sql, args = []) => (await db.query(sql, args))[0];
    try {
        await query('START TRANSACTION WITH CONSISTENT SNAPSHOT, READ ONLY');
        const [meta] = await query('SELECT DATABASE() db, SHA2(@@server_uuid,256) instancia, @@foreign_key_checks fk');
        eq(meta.db, 'plakoro');
        eq(meta.fk, 1);
        const historial = archivo('docs/tasks/history/018_7_9_H_1.md');
        assert(historial.includes(meta.instancia));
        const ruta = require.resolve('../../database/connection');
        assert(!require.cache[ruta]);
        require.cache[ruta] = { loaded: true, exports: {
            execute(sql, args) {
                assert(/^\s*SELECT\b/i.test(sql));
                return db.execute(sql, args);
            }
        } };
        const dice = require('../../services/DiceService');
        const columnas = await query('SELECT TABLE_NAME t,COLUMN_NAME col FROM information_schema.COLUMNS ' +
            'WHERE TABLE_SCHEMA=DATABASE() ORDER BY TABLE_NAME,ORDINAL_POSITION');
        const tablas = Object.groupBy(columnas, x => x.t);
        eq(Object.keys(tablas).length, 29);
        const ddl = archivo('database/schema.sql');
        const normalizar = s => s.replace(/ AUTO_INCREMENT=\d+/g, '')
            .replaceAll(' CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci', ' COLLATE utf8mb4_unicode_ci')
            .replace(/\s+/g, ' ').trim();
        salida.diferenciasDDL = [];
        const huellas = {};
        for (const [t, cols] of Object.entries(tablas)) {
            assert(/^\w+$/.test(t) && cols.every(x => /^\w+$/.test(x.col)));
            const [def] = await query('SHOW CREATE TABLE ' + t);
            if (!normalizar(ddl).includes(normalizar(def['Create Table']) + ';')) salida.diferenciasDDL.push(t);
            const hashes = await query('SELECT SHA2(CAST(JSON_ARRAY(' + cols.map(x => '`' + x.col + '`').join(',') +
                ') AS CHAR CHARACTER SET utf8mb4),256) h FROM ' + t);
            const linea = historial.split('\n').find(x => x.startsWith('| ' + t + ' | `'));
            if (!linea && ['partida_jugador_activo','schema_migrations','servidor_estado'].includes(t)) continue;
            const previa = linea.match(/[A-F0-9]{64}/g).at(-1);
            huellas[t] = { n: hashes.length, igual: previa === sha(hashes.map(x => x.h).sort().join('')) };
        }
        salida.cambios = Object.keys(huellas).filter(t => !huellas[t].igual);
        const personajes = await query('SELECT p.id_pj,p.nombre,e.codigo principal FROM personajes p ' +
            'JOIN elementos e USING(id_elemento) WHERE p.activo=1 AND e.activo=1');
        const fijas = await query('SELECT f.*,e.codigo,e.activo FROM personaje_dado_cara_fija f ' +
            'JOIN elementos e USING(id_elemento) ORDER BY numero_dado,numero_cara');
        const chips = await query('SELECT c.*,a.codigo elemento_1,b.codigo elemento_2,a.activo a1,b.activo a2 ' +
            'FROM personaje_chip c JOIN elementos a ON a.id_elemento=c.id_elemento_1 ' +
            'LEFT JOIN elementos b ON b.id_elemento=c.id_elemento_2 ORDER BY id_chip');
        const plantilla = await query('SELECT * FROM personaje_chip_predeterminado ORDER BY numero_dado,id_chip');
        const perfiles = await query('SELECT pp.id_perfil, pp.id_usuario, pp.id_pj, up.id_usuario desbloqueo, ' +
            'u.id_usuario propietario FROM perfil_personaje pp LEFT JOIN usuario_personaje up ' +
            'USING(id_usuario,id_pj) LEFT JOIN usuarios u ON u.id_usuario=pp.id_usuario');
        const equipos = await query('SELECT * FROM perfil_chip ORDER BY numero_dado,id_chip');
        const catalogos = [];
        for (const p of personajes) {
            const json = JSON.parse(archivo('database/dados/' + p.nombre.toLowerCase() + '.json'));
            const delPj = x => x.id_pj === p.id_pj;
            const inventario = chips.filter(delPj);
            const circulares = inventario.filter(x => x.tipo_chip === 'CIRCULAR');
            const cuadrados = inventario.filter(x => x.tipo_chip === 'CUADRADO');
            const referencia = json.configuracion_predeterminada.flatMap(d => d.chips.map(c => ({
                numero_dado: d.numero_dado,
                id_chip: inventario.filter(x => clave(x) === clave(c))[c.ejemplar - 1]?.id_chip
            }))).sort((a,b) => a.numero_dado - b.numero_dado || a.id_chip - b.id_chip);
            const seleccion = await dice.obtenerDadosPredeterminados(p.id_pj);
            const caras = seleccion.dados.flatMap(x => x.caras);
            const energias = caras.flatMap(x => x.energias);
            const filas = plantilla.filter(delPj).map(({ numero_dado, id_chip }) => ({ numero_dado, id_chip }));
            catalogos.push({ ...p, json, inventario, circulares, cuadrados, referencia, filas, seleccion,
                caras, energias, fijas: fijas.filter(delPj), grupos: numeros.map(n => filas
                    .filter(x => x.numero_dado === n).map(x => inventario.find(c => c.id_chip === x.id_chip))) });
        }
        const ver = (n, ok) => {
            salida.paso = 'V' + String(n).padStart(2, '0');
            assert(ok);
            salida.casos.push(salida.paso);
        };
        const todos = fn => catalogos.length === 3 && catalogos.every(fn);
        const grupos = fn => todos(p => p.grupos.every(fn));
        ver(1, todos(p => ['Venusaur','Charizard','Blastoise'].includes(p.nombre)) &&
            new Set(personajes.map(p => p.nombre)).size === 3);
        ver(2, fijas.length === 18);
        ver(3, todos(p => p.fijas.length === 6));
        ver(4, chips.length === 54 && chips.every(x => x.activo === 1));
        ver(5, todos(p => p.inventario.length === 18));
        ver(6, todos(p => p.circulares.length === 9));
        ver(7, todos(p => p.cuadrados.length === 9));
        ver(8, todos(p => p.circulares.filter(c => c.elemento_1 === p.principal).length === 3));
        ver(9, todos(p => new Set(p.circulares.map(c => c.elemento_1).filter(e => e !== p.principal)).size === 6));
        const doble = (p,c) => c.elemento_1 === p.principal && c.elemento_2 === p.principal;
        ver(10, todos(p => p.cuadrados.filter(c => doble(p,c)).length === 5));
        ver(11, todos(p => p.cuadrados.filter(c => !doble(p,c)).length === 4));
        ver(12, fijas.every(f => f.codigo !== 'NORMAL') &&
            chips.every(c => ![c.elemento_1,c.elemento_2].includes('NORMAL')));
        ver(13, fijas.every(f => f.activo) && chips.every(c => c.a1 && (c.id_elemento_2 === null || c.a2)));
        ver(14, todos(p => {
            eq(p.json.personaje, p.nombre);
            eq(p.json.elemento_principal, p.principal);
            eq(p.json.chips.flatMap(c => Array(c.cantidad).fill(clave(c))).sort(), p.inventario.map(clave).sort());
            eq(p.json.dados.flatMap(d => d.caras_fijas.map(f => [d.numero_dado,f.numero_cara,f.elemento])),
                p.fijas.map(f => [f.numero_dado,f.numero_cara,f.codigo]));
            return true;
        }));
        ver(15, todos(p => { eq(p.referencia, p.filas); return true; }));
        ver(16, plantilla.length === 36);
        ver(17, todos(p => p.filas.length === 12));
        ver(18, todos(p => new Set(p.filas.map(x => x.numero_dado)).size === 3));
        ver(19, grupos(g => g.length === 4));
        ver(20, grupos(g => g.filter(c => c.tipo_chip === 'CIRCULAR').length === 2));
        ver(21, grupos(g => g.filter(c => c.tipo_chip === 'CUADRADO').length === 2));
        ver(22, todos(p => new Set(p.filas.map(x => x.id_chip)).size === 12));
        ver(23, todos(p => p.seleccion.chips_sin_equipar.length === 6));
        ver(24, grupos(g => g.every(Boolean)));
        const decisiones = archivo('docs/DECISIONS.md');
        ver(25, todos(p => decisiones.includes('| ' + p.nombre + ' | ' +
            p.grupos.map(g => g.map(c => c.id_chip).join(', ')).join(' | ') + ' |')));
        ver(26, todos(p => p.seleccion.configuracion_completa && p.seleccion.dados.every(d =>
            d.completo && d.caras.length === 6 && d.caras.every((f,i) => f.numero_cara === i + 1 &&
                f.energias.length === (i < 4 ? 1 : 2)))));
        ver(27, todos(p => p.energias.filter(e => e === p.principal).length === 17));
        ver(28, todos(p => p.energias.filter(e => e !== p.principal).length === 7));
        ver(29, todos(p => p.energias.length === 24 && p.caras.length === 18));
        for (const p of catalogos) {
            eq((await dice.obtenerDadosPredeterminados(p.id_pj)).dados, p.seleccion.dados);
            for (const d of p.seleccion.dados) {
                const g = p.grupos[d.numero_dado - 1];
                const esperadas = p.fijas.filter(f => f.numero_dado === d.numero_dado)
                    .map(f => ['FIJA',null,[f.codigo]]);
                for (const tipo of ['CIRCULAR','CUADRADO']) {
                    for (const c of g.filter(x => x.tipo_chip === tipo)) {
                        esperadas.push([tipo,c.id_chip,[c.elemento_1,c.elemento_2].filter(Boolean)]);
                    }
                }
                eq(d.caras.map(f => [f.tipo,f.id_chip,f.energias]), esperadas);
            }
        }
        ver(30, true);
        ver(31, perfiles.length === 9);
        ver(32, perfiles.every(p => p.propietario === p.id_usuario && p.desbloqueo === p.id_usuario));
        ver(33, equipos.length === 108);
        const equipo = p => equipos.filter(f => f.id_perfil === p.id_perfil);
        ver(34, perfiles.every(p => equipo(p).length === 12));
        const leidos = [];
        for (const p of perfiles) leidos.push(await dice.obtenerDadosPerfil(p.id_usuario,p.id_perfil));
        ver(35, leidos.every(x => x.configuracion_completa && x.dados.length === 3));
        const dados = leidos.flatMap(x => x.dados);
        ver(36, dados.length === 27 && dados.every(d => d.completo && d.caras.length === 6));
        ver(37, perfiles.every(p => new Set(equipo(p).map(x => x.id_chip)).size === 12));
        ver(38, perfiles.every(p => equipo(p).every(f => chips.some(c =>
            c.id_chip === f.id_chip && c.id_pj === p.id_pj))));
        ver(39, huellas.perfil_ataque.igual && huellas.perfil_ataque.n === 4);
        ver(40, huellas.usuario_ataque_favorito.igual && huellas.usuario_ataque_favorito.n === 4);
        ver(41, huellas.perfil_personaje.igual && huellas.usuarios.igual && huellas.usuario_personaje.igual);
        ver(42, perfiles.every((p,i) => {
            const esperado = catalogos.find(c => c.id_pj === p.id_pj);
            eq(leidos[i].dados, esperado.seleccion.dados);
            eq(equipo(p).map(f => [f.numero_dado,f.id_chip]), esperado.filas.map(f => [f.numero_dado,f.id_chip]));
            return true;
        }));
        await db.rollback();
    } finally { await db.end(); }
}

if (require.main === module && process.argv.includes('--solo-lectura')) {
    main().catch(e => {
        process.exitCode = 1;
        salida.error = { codigo: e.code, linea: e.stack?.split('\n')
            .find(x => x.includes('auditoriaDados.mysql.js:'))?.match(/js:(\d+:\d+)/)?.[1] };
    }).finally(() => console.log(JSON.stringify(salida)));
}
