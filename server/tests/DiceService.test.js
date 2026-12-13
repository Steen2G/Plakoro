const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');

// Sustituir el módulo antes de cargar el servicio. Nunca se crea el pool real.
let db;
const ruta = require.resolve('../database/connection');
require.cache[ruta] = { loaded: true, exports: {
    execute: (...args) => db.execute(...args),
    getConnection: async () => { db.eventos.push('obtener'); return db; }
} };
const servicio = require('../services/DiceService');
delete require.cache[ruta];

const numeros = [1, 2, 3];
const dados = numeros.map(n => ({
    numero_dado: n, chips: [n, n + 3, n + 9, n + 12]
}));
const personalizados = structuredClone(dados);
personalizados[0].chips[0] = 9;
const filas = lista => lista.flatMap(d => d.chips.map(id_chip =>
    ({ numero_dado: d.numero_dado, id_chip })));
const consultar = () => servicio.obtenerDadosPerfil(7, 8);
const configurar = (lista = personalizados) => servicio.configurarDadosPerfil(7, 8, lista);
const iniciar = conexion => servicio.inicializarDadosPerfil(7, 8, conexion);
const reset = () => servicio.restablecerDadosPerfil(7, 8);
const validar = lista => servicio.validarConfiguracionDados(5, lista, db);
const rechazo = (promesa, message) => assert.rejects(promesa, { message });

class Conexion {
    eventos = [];
    escrituras = [];
    perfil = { id_usuario: 7, id_perfil: 8, id_pj: 5, nombre: 'Test', mote: 'Uno' };
    activo = true;
    desbloqueado = true;
    fijas = numeros.flatMap(n => [
        { numero_dado: n, numero_cara: 1, codigo: 'AGUA' },
        { numero_dado: n, numero_cara: 2, codigo: ['ACERO', 'LUCHA', 'FUEGO'][n - 1] }
    ]);
    chips = Array.from({ length: 18 }, (_, i) => ({
        id_chip: i + 1, id_pj: 5, tipo_chip: i < 9 ? 'CIRCULAR' : 'CUADRADO',
        activo: 1, activo1: 1, activo2: i < 9 ? null : 1,
        energia1: i < 3 || (i >= 9 && i < 14) ? 'AGUA' : 'LUCHA',
        id_elemento_2: i < 9 ? null : 2, energia2: i < 9 ? null : 'AGUA'
    }));
    plantilla = filas(dados);
    lecturasPlantilla = 0;
    equipados = [];

    query(sql) { assert.equal(sql,'SET TRANSACTION ISOLATION LEVEL READ COMMITTED'); }
    async beginTransaction() {
        this.eventos.push('inicio');
        this.antes = structuredClone(this.equipados);
    }
    async commit() {
        this.eventos.push('commit');
        if (this.fallo === 'commit') throw new Error('fallo simulado');
    }
    async rollback() {
        this.eventos.push('rollback');
        this.equipados = this.antes;
    }
    release() { this.eventos.push('release'); }

    async execute(sql, params) {
        assert.equal((sql.match(/\?/g) || []).length, params.length);
        if(sql.includes('FROM usuarios')) { this.usuarioBloqueado=params[0]; return [[{estado:'ACTIVO'}]]; }
        if(sql.includes('FROM sala_participante')) return [[]];
        if (sql.includes('FROM perfil_personaje')) {
            assert.match(sql, /JOIN usuario_personaje/);
            assert.match(sql, /p\.activo = 1/);
            assert.match(sql, /pp\.id_perfil = \? AND pp\.id_usuario = \?/);
            if (this.antes) assert.match(sql, /FOR UPDATE/);
            return [this.desbloqueado && this.activo && params[0] === 8 &&
                params[1] === 7 ? [this.perfil] : []];
        }
        if (sql.includes('FROM partida_jugador')) {
            assert.deepEqual(params, [this.usuarioBloqueado ?? 7]);
            assert.match(sql, /JOIN partidas/);
            assert.match(sql, /p\.estado\s+IN\s*\(\s*'PREPARACION'\s*,\s*'EN_CURSO'\s*\)/i);
            assert.doesNotMatch(sql, /conectado|estado_participacion/);
            return [['PREPARACION', 'EN_CURSO'].includes(this.estado) ? [{ id_partida: 3 }] : []];
        }
        if (sql.includes('FROM personajes')) {
            assert.match(sql, /p\.activo = 1/);
            return [this.activo && params[0] === 5 ?
                [{ id_pj: 5, nombre: 'Test', elemento_principal: 'AGUA' }] : []];
        }
        if (sql.includes('FROM personaje_dado_cara_fija')) return [this.fijas];
        if (sql.includes('FROM personaje_chip_predeterminado')) {
            this.lecturasPlantilla++;
            return [this.plantilla];
        }
        if (sql.includes('FROM personaje_chip')) return [this.chips];
        if (sql.startsWith('SELECT') && sql.includes('FROM perfil_chip')) {
            assert.deepEqual(params, [8]);
            return [this.equipados];
        }
        this.escrituras.push(sql);
        if (sql === 'DELETE FROM perfil_chip WHERE id_perfil = ?') {
            assert.deepEqual(params, [8]);
            this.equipados = [];
        } else if (sql.startsWith('INSERT INTO perfil_chip ')) {
            if (this.fallo === 'insert') throw new Error('fallo simulado');
            for (let i = 0; i < params.length; i += 3) {
                assert.equal(params[i], 8);
                this.equipados.push({ id_chip: params[i + 1], numero_dado: params[i + 2] });
            }
        } else {
            assert.match(sql, /^UPDATE perfil_personaje SET fecha_actualizacion = CURRENT_TIMESTAMP\s+WHERE id_perfil = \? AND id_usuario = \?$/);
            assert.deepEqual(params, [8, 7]);
        }
        return [{ affectedRows: 1 }];
    }
}
beforeEach(() => { db = new Conexion(); });

test('P01 identificadores estrictos', async () => {
    for (const v of [0, -1, 1.5, true, false, [5], {}, '', ' ', '5 ', '1e2', '+1',
        '0x5', '1.1', null, undefined, 2 ** 53, '9007199254740992']) {
        await rechazo(servicio.obtenerCarasFijas(v), 'ID_PERSONAJE_INVALIDO');
        await rechazo(servicio.obtenerDadosPerfil(v, 8), 'ID_USUARIO_INVALIDO');
        await rechazo(servicio.obtenerDadosPerfil(7, v), 'ID_PERFIL_INVALIDO');
    }
    assert.equal((await servicio.obtenerDadosPerfil('7', '8')).perfil.id_perfil, 8);
    const lista = structuredClone(dados);
    lista[0].chips[0] = '1';
    await rechazo(configurar(lista), 'CONFIGURACION_DADOS_INVALIDA');
    assert.deepEqual(db.eventos, []);
});
test('P02 caras fijas', async () => {
    const f = await servicio.obtenerCarasFijas('5');
    assert.equal(f.length, 6);
    assert.ok(f.every(x => x.id_chip === null && x.tipo === 'FIJA'));
    db.fijas.pop();
    await rechazo(validar(dados), 'CARAS_FIJAS_INVALIDAS');
});
test('P03 catálogo público', async () => {
    db.desbloqueado = false;
    const r = await servicio.obtenerDadosPersonaje(5);
    assert.deepEqual([r.total_chips, r.total_circulares, r.total_cuadrados], [18,9,9]);
    assert.equal(r.chips[9].cantidad_energia, 2);
    assert.equal(r.perfil, undefined);
    assert.ok(r.configuracion_predeterminada.configuracion_completa);
});
test('P04 exclusión de inactivos', async () => {
    db.chips[0].activo = db.chips[10].activo2 = 0;
    assert.equal((await servicio.obtenerCatalogoChips(5)).length, 16);
});
test('P05 plantilla', async () => {
    const r = await servicio.obtenerDadosPredeterminados(5);
    assert.deepEqual(r.dados.map(d => d.numero_dado), numeros);
    assert.ok(r.dados.every(d => d.completo && d.caras.length === 6));
});
test('P06 orden determinista', async () => {
    const lista = structuredClone(dados).reverse();
    lista.forEach(d => d.chips.reverse());
    assert.deepEqual((await validar(lista)).dados[0].caras.map(c => c.id_chip),
        [null, null, 1, 4, 10, 13]);
});
test('P07 energías dobles', async () => {
    assert.deepEqual((await validar(dados)).dados[0].caras[4].energias, ['AGUA','AGUA']);
});
test('P08 perfil vacío', async () => {
    const r = await consultar();
    assert.equal(r.total_equipados, 0);
    assert.equal(r.chips_sin_equipar.length, 18);
    assert.ok(!r.configuracion_completa && r.dados.every(d => !d.completo && d.caras.length === 6));
    assert.deepEqual(r.dados[0].caras[2], { numero_cara: 3, tipo: null, id_chip: null, energias: null });
});
test('P09 perfil completo', async () => {
    db.equipados = filas(dados);
    const r = await consultar();
    assert.ok(r.configuracion_completa);
    assert.deepEqual([r.total_equipados,r.total_disponibles,r.chips_sin_equipar.length],[12,18,6]);
});
test('P10 perfil parcial', async () => {
    db.equipados = filas(dados).slice(0, 5);
    assert.deepEqual((await consultar()).dados.map(d => d.completo), [true,false,false]);
});
test('P11 equipado inactivo', async () => {
    db.equipados = filas(dados);
    db.chips[0].activo = 0;
    const r = await consultar();
    assert.equal(r.configuracion_completa, false);
    assert.deepEqual(r.chips_no_disponibles, [db.equipados[0]]);
    assert.equal(r.dados[0].caras[2].tipo, null);
    assert.equal(db.equipados.length, 12);
});
test('P12 perfil ajeno', async () => {
    await rechazo(servicio.obtenerDadosPerfil(9, 8), 'PERFIL_NO_DISPONIBLE');
    await rechazo(servicio.configurarDadosPerfil(9, 8, dados), 'PERFIL_NO_DISPONIBLE');
    assert.equal(db.usuarioBloqueado,9);
});
test('P13 sin desbloqueo', async () => {
    db.desbloqueado = false;
    await rechazo(configurar(), 'PERFIL_NO_DISPONIBLE');
});
test('P14 personaje inactivo', async () => {
    db.activo = false;
    await rechazo(servicio.obtenerDadosPersonaje(5), 'PERSONAJE_NO_DISPONIBLE');
    await rechazo(reset(), 'PERFIL_NO_DISPONIBLE');
});
test('P15 selección válida', async () => assert.ok((await validar(dados)).configuracion_completa));

for (const [caso, cambio, codigo] of [
    ['P16 cantidad de dados', d => d.pop(), 'CANTIDAD_DADOS_INVALIDA'],
    ['P17 dado duplicado', d => d[0].numero_dado = 2, 'DADOS_DUPLICADOS'],
    ['P18 cantidad de chips', d => d[0].chips.pop(), 'CANTIDAD_CHIPS_INVALIDA'],
    ['P19 distribución', d => d[0].chips[2] = 9, 'DISTRIBUCION_CHIPS_INVALIDA'],
    ['P20 duplicados', d => d[0].chips[0] = 2, 'CHIPS_DUPLICADOS'],
    ['P21 inexistente', d => d[0].chips[0] = 100, 'CHIPS_NO_DISPONIBLES'],
    ['P22 ajeno', () => db.chips[0].id_pj = 6, 'CHIPS_NO_DISPONIBLES'],
    ['P23 inactivo', () => db.chips[0].activo = 0, 'CHIPS_NO_DISPONIBLES'],
    ['P24 elemento inactivo', () => db.chips[9].activo2 = 0, 'CHIPS_NO_DISPONIBLES'],
    ['P25 NORMAL', () => db.chips[0].energia1 = 'NORMAL', 'CHIPS_NO_DISPONIBLES']
]) {
    test(caso, async () => {
        const lista = structuredClone(dados);
        cambio(lista);
        await rechazo(validar(lista), codigo);
    });
}
test('P26 balance libre', async () => {
    const r = await validar(personalizados);
    const energias = r.dados.flatMap(d => d.caras.flatMap(c => c.energias));
    assert.equal(energias.filter(e => e === 'AGUA').length, 16);
    assert.equal(energias.length, 24);
    assert.ok(r.configuracion_completa);
});

test('P27 sustitución', async () => {
    db.equipados = filas(dados);
    assert.ok((await configurar()).configuracion_completa);
    assert.deepEqual(db.equipados, filas(personalizados));
    assert.deepEqual(db.eventos, ['obtener','inicio','commit','release']);
    assert.equal(db.escrituras.length, 3);
});
test('P28 idéntica en otro orden', async () => {
    db.equipados = filas(personalizados).reverse();
    await configurar();
    assert.deepEqual(db.escrituras, []);
});
async function falloEscritura(operacion) {
    db.equipados = filas(operacion === reset ? personalizados : dados);
    const antes = structuredClone(db.equipados);
    db.fallo = 'insert';
    await rechazo(operacion(), 'ERROR_INTERNO');
    assert.deepEqual(db.eventos, ['obtener','inicio','rollback','release']);
    assert.deepEqual(db.equipados, antes);
}
test('P29 rollback al guardar', () => falloEscritura(configurar));
test('P30 partida activa', async () => {
    for (db.estado of ['PREPARACION', 'EN_CURSO']) {
        await rechazo(configurar(), 'USUARIO_EN_PARTIDA');
        await rechazo(reset(), 'USUARIO_EN_PARTIDA');
        await rechazo(iniciar(), 'USUARIO_EN_PARTIDA');
    }
    assert.deepEqual(db.escrituras, []);
});
test('P31 desconexión', async () => {
    db.estado = 'EN_CURSO';
    db.conectado = false;
    await rechazo(configurar(), 'USUARIO_EN_PARTIDA');
});
test('P32 partidas cerradas', async () => {
    db.estado = 'FINALIZADA';
    await configurar();
    db.estado = 'CANCELADA';
    await reset();
    assert.equal(db.eventos.filter(x => x === 'commit').length, 2);
});
test('P33 inicialización', async () => {
    await iniciar();
    assert.deepEqual(db.equipados, filas(dados));
    assert.deepEqual(db.eventos, ['obtener','inicio','commit','release']);
});
test('P34 preservar personalización', async () => {
    db.equipados = filas(personalizados);
    await iniciar();
    assert.deepEqual(db.escrituras, []);
    assert.deepEqual(db.equipados, filas(personalizados));
});
test('P35 inicialización parcial o inválida', async () => {
    for (db.equipados of [filas(dados).slice(1), [...filas(dados).slice(1), { id_chip: 99, numero_dado: 1 }]]) {
        await rechazo(iniciar(), 'PERFIL_DADOS_INCOMPLETO');
    }
    assert.deepEqual(db.escrituras, []);
});
test('P36 plantilla ausente o inválida', async () => {
    for (db.plantilla of [[], filas(dados).slice(1), filas(dados).map(x => ({...x, numero_dado: 1}))]) {
        await rechazo(iniciar(), 'PLANTILLA_PREDETERMINADA_INVALIDA');
        await rechazo(reset(), 'PLANTILLA_PREDETERMINADA_INVALIDA');
    }
    assert.deepEqual(db.escrituras, []);
});
test('P37 conexión externa', async () => {
    const otra = new Conexion();
    await iniciar(otra);
    assert.deepEqual(otra.equipados, filas(dados));
    assert.deepEqual(otra.eventos, []);
    assert.deepEqual(db.eventos, []);
    assert.deepEqual(db.escrituras, []);
});
test('P38 sin finalizar conexión externa ante error', async () => {
    db.fallo = 'insert';
    await rechazo(iniciar(db), 'ERROR_INTERNO');
    assert.deepEqual(db.eventos, []);
});
test('P39 restablecimiento', async () => {
    db.equipados = filas(personalizados);
    await reset();
    assert.deepEqual(db.equipados, filas(dados));
});
test('P40 atributos ajenos', async () => {
    const antes = structuredClone(db.perfil);
    await configurar();
    await reset();
    assert.deepEqual(db.perfil, antes);
    assert.ok(db.escrituras.every(s => /perfil_chip|SET fecha_actualizacion/.test(s)));
});
test('P41 rollback al restablecer', () => falloEscritura(reset));
test('P42 plantilla intacta', async () => {
    await iniciar();
    await configurar();
    await reset();
    assert.deepEqual(db.plantilla, filas(dados));
    assert.ok(db.escrituras.every(s => !s.includes('predeterminado')));
});
test('P43 restablecimiento idéntico', async () => {
    db.equipados = filas(dados);
    await reset();
    assert.deepEqual(db.escrituras, []);
});
test('P44 consultas sin escritura', async () => {
    for (db.equipados of [[], filas(dados).slice(1), filas(dados)]) await consultar();
    assert.deepEqual(db.escrituras, []);
    assert.deepEqual(db.eventos, []);
});
test('No entregar éxito si falla commit', async () => {
    db.fallo = 'commit';
    await rechazo(configurar(), 'ERROR_INTERNO');
    assert.deepEqual(db.eventos, ['obtener','inicio','commit','rollback','release']);
    assert.deepEqual(db.equipados, []);
});
test('No exponer el mensaje de MySQL al consultar', async () => {
    db.execute = async () => { throw new Error('SELECT privado'); };
    await rechazo(consultar(), 'ERROR_INTERNO');
});

const incompleta = filas(dados).slice(1);
test('A01 vacío copia la plantilla válida', async () => {
    assert.ok((await iniciar()).configuracion_completa);
    assert.deepEqual(db.equipados, filas(dados));
    assert.equal(db.lecturasPlantilla, 1);
});
for (const [caso, plantilla] of [
    ['A02 vacío sin plantilla', []],
    ['A03 vacío con plantilla inválida', incompleta]
]) {
    test(caso, async () => {
        db.plantilla = plantilla;
        await rechazo(iniciar(), 'PLANTILLA_PREDETERMINADA_INVALIDA');
        assert.deepEqual(db.escrituras, []);
    });
}
for (const [caso, plantilla] of [
    ['A04 conservar con plantilla válida', filas(dados)],
    ['A05 conservar sin plantilla', []],
    ['A06 conservar con plantilla inválida', incompleta]
]) {
    test(caso, async () => {
        db.equipados = filas(personalizados);
        db.plantilla = plantilla;
        const antes = await consultar();
        assert.deepEqual(await iniciar(), antes);
        assert.equal(db.lecturasPlantilla, 0);
        assert.deepEqual(db.equipados, filas(personalizados));
    });
}
test('A07 parcial se rechaza con cualquier plantilla', async () => {
    db.equipados = filas(personalizados).slice(2);
    for (db.plantilla of [[], incompleta, filas(dados)]) {
        await rechazo(iniciar(), 'PERFIL_DADOS_INCOMPLETO');
    }
    assert.equal(db.lecturasPlantilla, 0);
    assert.deepEqual(db.escrituras, []);
});
test('A08 restablecer exige una plantilla válida', async () => {
    db.equipados = filas(personalizados);
    db.plantilla = incompleta;
    await rechazo(reset(), 'PLANTILLA_PREDETERMINADA_INVALIDA');
    assert.equal(db.lecturasPlantilla, 1);
    assert.deepEqual(db.escrituras, []);
});
test('A09 conservar sin escrituras ni actualización de fecha', async () => {
    db.equipados = filas(personalizados);
    await iniciar();
    assert.deepEqual(db.escrituras, []);
    assert.deepEqual(db.eventos, ['obtener', 'inicio', 'commit', 'release']);
});
test('A10 transacción externa en conservación y rechazo', async () => {
    const externa = new Conexion();
    externa.plantilla = [];
    externa.equipados = filas(personalizados);
    assert.ok((await iniciar(externa)).configuracion_completa);
    externa.equipados.pop();
    await rechazo(iniciar(externa), 'PERFIL_DADOS_INCOMPLETO');
    assert.deepEqual(externa.eventos, []);
    assert.deepEqual(externa.escrituras, []);
    assert.deepEqual(db.eventos, []);
});
