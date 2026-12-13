const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { ejecutar, argumentos, codigoSalida } = require('../scripts/inicializarDadosPerfiles');

const eq = assert.deepEqual;
const aplicar = ['--apply', '--database=prueba'];
const tablas = 'usuarios usuario_personaje personajes perfil_personaje perfil_chip personaje_chip elementos personaje_dado_cara_fija personaje_chip_predeterminado partidas partida_jugador';
const claves = [
    ['perfil_chip', 'id_perfil,id_chip'], ['perfil_personaje', 'id_perfil'],
    ['personaje_chip_predeterminado', 'id_pj,id_chip'], ['usuario_personaje', 'id_usuario,id_pj'],
    ['perfil_chip', 'id_perfil', 'perfil_personaje'], ['perfil_chip', 'id_chip', 'personaje_chip'],
    ['perfil_personaje', 'id_usuario,id_pj', 'usuario_personaje'],
    ['usuario_personaje', 'id_usuario', 'usuarios'], ['usuario_personaje', 'id_pj', 'personajes'],
    ['personaje_chip_predeterminado', 'id_pj,id_chip', 'personaje_chip'],
    ['partida_jugador', 'id_usuario', 'usuarios'], ['partida_jugador', 'id_partida', 'partidas']
].map(([tabla, columnas, destino]) => ({ tabla, columnas, destino,
    clave: destino ? 'fk' : 'PRIMARY', referencias: destino && columnas }));

const filas = (base = 40) => Array.from({ length: 12 }, (_, i) =>
    ({ numero_dado: Math.floor(i / 4) + 1, id_chip: base + i }));
const ids = [7, 19, 44];
let c, equipo, plantilla, eventos, llamadas, servicio, perfiles;
const correr = (args = []) => ejecutar(args, {
    async getConnection() { eventos.push('conexion'); return c; }
}, servicio);

beforeEach(() => {
    equipo = new Map();
    plantilla = filas();
    eventos = [];
    llamadas = [];
    perfiles = ids.map(id_perfil => ({ id_perfil, id_usuario: 55, id_pj: id_perfil + 1,
        propietario: 55, desbloqueo: 55, activo: 1, fecha_actualizacion: new Date() }));
    c = {
        query(sql) { eventos.push(sql); },
        commit() { eventos.push('commit'); },
        rollback() { eventos.push('rollback'); },
        release() { eventos.push('release'); },
        execute(sql, [id] = []) {
            eventos.push(sql);
            if(sql.includes('FROM usuarios') || sql.includes('FROM sala_participante')) return [[]];
            if (sql.includes('DATABASE() db')) return [[{ db: 'prueba', fk: 1, ck: 1 }]];
            if (sql.includes('information_schema.TABLES')) return [tablas.split(' ').map(nombre => ({ nombre }))];
            if (sql.includes('KEY_COLUMN_USAGE')) return [claves];
            if (sql.includes('TABLE_CONSTRAINTS')) return [[
                { nombre: 'chk_perfil_chip_dado' }, { nombre: 'chk_chip_predeterminado_dado' }
            ]];
            if (sql.includes('FROM perfil_personaje')) {
                assert.match(sql, /ORDER BY pp.id_perfil/);
                return [structuredClone(perfiles)];
            }
            if (sql.includes('FROM partida_jugador')) return [c.partida ? [{}] : []];
            if (sql.includes('FROM perfil_chip')) return [equipo.get(id) || []];
            if (sql.includes('FROM personaje_chip_predeterminado')) return [plantilla];
            assert.fail('consulta inesperada');
        }
    };
    servicio = {
        validarConfiguracionDados(pj, dados, db) {
            assert.equal(db, c);
            if (dados.length !== 3 || dados.some(d => d.chips.length !== 4 || d.chips.includes(-1))) {
                throw new Error('CHIPS_NO_DISPONIBLES');
            }
            return { configuracion_completa: true };
        },
        inicializarDadosPerfil(usuario, id, db) {
            llamadas.push({ usuario, id, db });
            if (c.fallo === id) throw new Error('secreto@example.invalid token password hash');
            equipo.set(id, structuredClone(plantilla));
            return { configuracion_completa: !c.incompleto };
        }
    };
});

test('A01 modo por defecto', async () => eq((await correr()).modo, 'dry-run'));
test('A02 argumento desconocido', () => assert.throws(() => argumentos(['--force']), /ARGUMENTO/));
test('A03 modos incompatibles', () => assert.throws(() => argumentos([...aplicar, '--dry-run']), /MODOS/));
test('A04 destino obligatorio', () => assert.throws(() => argumentos(['--apply']), /BASE_REQUERIDA/));
test('A05 destino exacto', async () => {
    eq((await correr(['--apply', '--database=Prueba'])).errores[0].codigo, 'BASE_DISTINTA');
    eq(llamadas.length, 0);
});
test('A06 vacíos', async () => eq((await correr()).vacios, 3));
test('A07 válidos', async () => {
    equipo.set(ids[0], filas());
    eq((await correr()).completosValidos, 1);
});
test('A08 parcial', async () => {
    equipo.set(ids[1], filas().slice(1));
    eq((await correr(aplicar)).parcialesOInvalidos, 1);
    eq(llamadas.length, 0);
});
test('A09 inválido', async () => {
    equipo.set(ids[2], filas(-1));
    eq((await correr()).detalle[2].error, 'EQUIPO_INVALIDO');
});
test('A10 sin plantilla', async () => {
    plantilla = [];
    eq((await correr()).detalle[0].error, 'PLANTILLA_AUSENTE');
});
test('A11 plantilla parcial', async () => {
    plantilla.pop();
    eq((await correr(aplicar)).detalle[0].error, 'PLANTILLA_INVALIDA');
});
test('A12 chip indisponible', async () => {
    plantilla[0].id_chip = -1;
    eq((await correr(aplicar)).resultado, 'ERROR');
    eq(llamadas.length, 0);
});
test('A13 lectura consistente sin DML', async () => {
    eq((await correr(['--dry-run'])).resultado, 'OK');
    assert(eventos.some(s => s.includes('CONSISTENT SNAPSHOT, READ ONLY')));
    assert(!eventos.some(s => /^(INSERT|UPDATE|DELETE)/i.test(s)));
    eq(llamadas.length, 0);
});
test('A14 proyección por perfil', async () => {
    const r = await correr();
    eq(r.asociacionesProyectadas, 36);
    for (const item of r.detalle) eq(item.dados.flatMap(d => d.chips).length, 12);
});
test('A15 lote', async () => eq((await correr(aplicar)).inicializados, 3));
test('A16 conservar personalización', async () => {
    equipo.set(ids[0], filas(200));
    eq((await correr(aplicar)).conservados, 1);
    eq(equipo.get(ids[0]), filas(200));
});
test('A17 conservar sin plantilla', async () => {
    for (const id of ids) equipo.set(id, filas(200));
    plantilla = [];
    eq((await correr(aplicar)).resultado, 'OK');
    assert(!eventos.some(s => s.includes('FROM personaje_chip_predeterminado')));
});
test('A18 orden de perfil', async () => {
    await correr(aplicar);
    eq(llamadas.map(x => x.id), ids);
});
test('A19 conexión compartida', async () => {
    await correr(aplicar);
    eq(eventos.filter(s => s === 'conexion').length, 1);
    eq(llamadas.length, 3);
    for (const x of llamadas) { assert.equal(x.db, c); eq(x.usuario, 55); }
});
test('A20 commit único', async () => {
    await correr(aplicar);
    eq(eventos.filter(s => s === 'commit').length, 1);
    eq(eventos.slice(-2), ['commit', 'release']);
});
ids.forEach((id, i) => test('A' + (21 + i) + ' fallo en posición ' + (i + 1), async () => {
    c.fallo = id;
    const r = await correr(aplicar);
    eq(r.transaccion, 'ROLLBACK');
    eq(r.perfilEnProceso, id);
    eq(llamadas.length, i + 1);
    assert(!eventos.includes('commit'));
}));
test('A24 inicialización parcial', async () => {
    c.incompleto = true;
    eq((await correr(aplicar)).errores[0].codigo, 'INICIALIZACION_INCOMPLETA');
});
test('A25 partida activa y otros bloqueos', async () => {
    c.partida = true;
    eq((await correr(aplicar)).bloqueados, 3);
    c.partida = false;
    perfiles[0].propietario = null;
    perfiles[1].desbloqueo = null;
    perfiles[2].activo = 0;
    eq((await correr(aplicar)).bloqueados, 3);
    eq(llamadas.length, 0);
});
test('A26 segunda ejecución', async () => {
    await correr(aplicar);
    llamadas = [];
    eq((await correr(aplicar)).asociacionesCreadas, 0);
    eq(llamadas.length, 0);
});
test('A27 liberación', async () => {
    await correr();
    c.fallo = ids[0];
    await correr(aplicar);
    eq(eventos.filter(s => s === 'release').length, 2);
});
test('A28 código de salida', async () => {
    eq(codigoSalida(await correr()), 0);
    eq(codigoSalida(await correr(['--apply'])), 1);
});
test('A29 no filtrar excepciones', async () => {
    c.fallo = ids[2];
    assert.doesNotMatch(JSON.stringify(await correr(aplicar)), /secreto|@|token|password|hash/i);
});
test('A30 regresión AuthService, DiceService y seedDados', () => {
    const env = { ...process.env };
    delete env.NODE_TEST_CONTEXT;
    const r = spawnSync(process.execPath, ['--test', 'AuthService.test.js', 'DiceService.test.js',
        'seedDados.test.js'], { cwd: __dirname, env, encoding: 'utf8' });
    eq(r.status, 0, r.stdout);
});
