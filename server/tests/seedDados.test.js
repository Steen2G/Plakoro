const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const seed = require('../scripts/seedDados');
const catalogos = ['blastoise', 'charizard', 'venusaur'].map(nombre =>
    require('../../database/dados/' + nombre + '.json'));
const codigos = new Set(catalogos.flatMap(p =>
    p.chips.flatMap(c => [c.elemento_1, c.elemento_2]).filter(Boolean)));
const elementos = new Map([...codigos].map((codigo, i) =>
    [codigo, { codigo, id_elemento: i + 101 }]));
const base = catalogos[2];

function validar(p) {
    const principal = elementos.get(p.elemento_principal);
    const chips = seed.validarChips(p, principal, elementos);
    return seed.validarConfiguracionPredeterminada(p, chips, elementos);
}

test('P02 tres catálogos', () => {
    for (const p of catalogos) assert.equal(validar(p).length, 12);
});

function invalida(cambio, patron) {
    const p = structuredClone(base);
    cambio(p.configuracion_predeterminada, p.configuracion_predeterminada[0].chips, p);
    assert.throws(() => validar(p), patron);
}

test('P03 ausente', () => invalida((d, c, p) => delete p.configuracion_predeterminada, /tres dados/));
test('P04 cantidad de dados', () => invalida(d => d.pop(), /tres dados/));
test('P05 dado duplicado', () => invalida(d => d[1].numero_dado = 1, /dado 1: número duplicado/));
test('P06 cantidad de chips', () => invalida((d, c) => c.pop(), /cuatro referencias/));
test('P07 distribución', () => invalida((d, c) => {
    c[3] = { ...c[1], elemento_1: 'AGUA' };
}, /dos circulares/));
test('P08 repetición entre dados', () => invalida((d, c) => d[2].chips[0] = c[0],
    /Venusaur, dado 3, referencia 1: Referencia duplicada/));
test('P09 ejemplar excedido', () => invalida((d, c) => c[0].ejemplar = 4, /fuera de rango/));
test('P10 ejemplar inválido', () => {
    for (const n of [0, -1, 1.5, '1']) invalida((d, c) => c[0].ejemplar = n, /entero positivo/);
});
test('P11 composición inexistente', () => invalida((d, c) => c[2].elemento_2 = 'AGUA', /Composición inexistente/));
test('P12 NORMAL', () => invalida((d, c) => c[2].elemento_2 = 'NORMAL', /NORMAL/));
test('P13 orden de cuadrados mixtos', () => {
    const p = structuredClone(base);
    const c = p.configuracion_predeterminada[2].chips[3];
    [c.elemento_1, c.elemento_2] = [c.elemento_2, c.elemento_1];
    assert.deepEqual(validar(p), validar(base));
});
test('Formato de referencias y números', () => {
    invalida((d, c) => c[0].id_chip = null, /id_chip/);
    invalida((d, c) => c[0].tipo_chip = 'OTRO', /Tipo/);
    invalida((d, c) => c[0].elemento_2 = 'AGUA', /null/);
    invalida((d, c) => delete c[2].elemento_2, /Código/);
    invalida(d => d[0].numero_dado = 4, /número de dado/);
});

// El orden de entrega de las filas es deliberadamente inverso.
function resolver(filas, referencias, activos = elementos) {
    const conexion = {
        async execute(sql, params) {
            assert.deepEqual(params, [88]);
            assert.match(sql, /FROM personaje_chip\s+WHERE id_pj = \?\s+FOR UPDATE/);
            return [filas];
        }
    };
    return seed.resolverChipsPredeterminados(conexion, 88, referencias, activos);
}

const filas = [940, 810, 705].map(id_chip => ({
    id_chip, id_pj: 88, tipo_chip: 'CIRCULAR',
    id_elemento_1: elementos.get('PLANTA').id_elemento, id_elemento_2: null, activo: 1
}));
const referencias = validar(base);
const refs = referencias.filter(r => r.clave === referencias[0].clave);
test('P14 identificadores alternativos', async () => {
    assert.deepEqual([...await resolver(filas, refs)], [[705, 1], [810, 2], [940, 3]]);
});
test('P15 seleccionado inactivo', async () => {
    const datos = structuredClone(filas);
    datos[1].activo = 0;
    await assert.rejects(resolver(datos, refs), /810 está desactivado/);
});
test('P16 energía inactiva', async () => {
    const activos = new Map(elementos);
    activos.delete('PLANTA');
    await assert.rejects(resolver(filas, refs, activos), /elemento inactivo/);
    invalida((d, c) => c[0].elemento_1 = 'AUSENTE', /inexistente o inactivo/);
});
test('P17 sin desplazamiento', async () => {
    const datos = structuredClone(filas);
    datos[2].activo = 0;
    assert.deepEqual([...await resolver(datos, refs.slice(1))], [[810, 2], [940, 3]]);
});

function simular(existentes = [], fallo = '') {
    let siguienteChip = 3000;
    const eventos = [];
    const pendientes = [];
    const confirmadas = [];
    const conexion = {
        async beginTransaction() { eventos.push('begin'); },
        async execute(sql, params = []) {
            assert.doesNotMatch(sql, /perfil_chip|INSERT IGNORE|REPLACE INTO|DELETE FROM/i);
            const [id] = params;
            if (sql.includes('FROM elementos')) return [[...elementos.values()]];
            if (sql.includes('FROM personajes')) {
                const p = catalogos.find(p => p.personaje === id);
                return [[{ id_pj: 80 + catalogos.indexOf(p), nombre: id,
                    id_elemento: elementos.get(p.elemento_principal).id_elemento }]];
            }
            if (sql.includes('FROM personaje_dado_cara_fija')) {
                return [existentes.filter(x => x.tabla === 'cara' && x.id_pj === id)];
            }
            if (sql.includes('FROM personaje_chip_predeterminado')) {
                assert.match(sql, /FOR UPDATE/);
                return [existentes.filter(x => x.tabla === 'plantilla' && x.id_pj === id)];
            }
            if (sql.includes('FROM personaje_chip')) {
                return [[...existentes, ...pendientes].filter(x =>
                    x.tabla === 'personaje_chip' && x.id_pj === id)];
            }
            if (sql.includes('INSERT INTO personaje_chip_predeterminado')) {
                if (fallo === 'insert' && id === 82) throw new Error('fallo de escritura');
                pendientes.push({ tabla: 'plantilla', id_pj: id, id_chip: params[1], numero_dado: params[2] });
            } else if (sql.includes('INSERT INTO personaje_chip ')) {
                pendientes.push({ tabla: 'personaje_chip', id_pj: id, id_chip: siguienteChip++,
                    tipo_chip: params[1], id_elemento_1: params[2], id_elemento_2: params[3], activo: 1 });
            } else {
                assert.match(sql, /INSERT INTO personaje_dado_cara_fija/);
                pendientes.push({ tabla: 'cara', id_pj: id, numero_dado: params[1],
                    numero_cara: params[2], id_elemento: params[3] });
            }
        },
        async commit() {
            if (fallo === 'commit') throw new Error('fallo de commit');
            confirmadas.push(...pendientes);
            eventos.push('commit');
        },
        async rollback() {
            eventos.push('rollback');
            pendientes.length = 0;
        },
        release() { eventos.push('release'); }
    };
    const pool = {
        async getConnection() { eventos.push('get'); return conexion; },
        async end() { eventos.push('end'); }
    };
    return { pool, eventos, pendientes, confirmadas };
}

async function ejecutar(sim) {
    const log = console.log;
    console.log = (...args) => {
        if (/^\[OK\]|IMPORTACIÓN COMPLETADA/.test(args[0])) sim.eventos.push('ok');
    };
    try {
        return await seed.importarDados(sim.pool);
    } finally {
        console.log = log;
    }
}

async function primeraCarga() {
    const sim = simular();
    const stats = await ejecutar(sim);
    assert.deepEqual(sim.eventos, ['get', 'begin', 'commit', 'ok', 'ok', 'ok', 'ok', 'release', 'end']);
    assert.equal(stats.asociacionesInsertadas, 36);
    assert.equal(stats.configuracionesProcesadas, 3);
    assert.equal(stats.configuracionesValidadas, 3);
    return sim.confirmadas.filter(x => x.tabla === 'plantilla');
}

test('P18 plantilla vacía', async () => {
    const filas = await primeraCarga();
    assert.equal(filas.length, 36);
    assert.equal(new Set(filas.map(x => x.id_chip)).size, 36);
});
test('P19 idéntica', async () => {
    const inicio = simular();
    await ejecutar(inicio);
    const sim = simular(inicio.confirmadas);
    const stats = await ejecutar(sim);
    assert.equal(stats.carasConservadas, 18);
    assert.equal(stats.chipsConservados, 54);
    assert.equal(stats.asociacionesConservadas, 36);
    assert.equal(sim.confirmadas.length, 0);
});
test('Se conserva el rechazo original de chips inactivos sin equipar', async () => {
    const inicio = simular();
    await ejecutar(inicio);
    const filas = inicio.confirmadas;
    const usados = new Set(filas.filter(x => x.tabla === 'plantilla').map(x => x.id_chip));
    filas.find(x => x.tabla === 'personaje_chip' && !usados.has(x.id_chip)).activo = 0;
    await assert.rejects(ejecutar(simular(filas)), /desactivado/);
});
test('P20 parcial', async () => {
    const filas = await primeraCarga();
    const sim = simular(filas.slice(5));
    const stats = await ejecutar(sim);
    assert.equal(stats.asociacionesConservadas, 31);
    assert.deepEqual(sim.confirmadas.filter(x => x.tabla === 'plantilla'), filas.slice(0, 5));
});
test('P21 dado incompatible', async () => {
    const filas = await primeraCarga();
    filas[0].numero_dado = 3;
    await assert.rejects(ejecutar(simular(filas)), /se esperaba el dado/);
});
test('P22 asociación extra', async () => {
    const filas = await primeraCarga();
    filas.push({ ...filas[0], id_chip: 9999 });
    await assert.rejects(ejecutar(simular(filas)), /asociación adicional/);
});
test('P23 reversión global sin anunciar éxito', async () => {
    for (const fallo of ['insert', 'commit']) {
        const sim = simular([], fallo);
        await assert.rejects(ejecutar(sim), /fallo de/);
        assert.deepEqual(sim.eventos, ['get', 'begin', 'rollback', 'release', 'end']);
        assert.equal(sim.confirmadas.length + sim.pendientes.length, 0);
    }
});
test('P24 validaciones originales', () => {
    const p = structuredClone(base);
    const principal = elementos.get('PLANTA');
    p.dados[0].caras_fijas[1].elemento = 'ACERO';
    assert.throws(() => seed.validarCarasFijas(p, principal, elementos), /complementarios/);
    p.chips[0].cantidad--;
    assert.throws(() => seed.validarChips(p, principal, elementos), /9 chips circulares/);
    p.chips[0].cantidad++;
    p.chips.find(c => c.cantidad === 5).cantidad--;
    p.chips.find(c => c.tipo_chip === 'CUADRADO' && c.elemento_2 === 'LUCHA').cantidad++;
    assert.throws(() => seed.validarChips(p, principal, elementos), /5 cuadrados/);
});
test('P25 sin acceso a perfil_chip', () => {
    assert.doesNotMatch(fs.readFileSync(require.resolve('../scripts/seedDados'), 'utf8'), /perfil_chip/i);
});
