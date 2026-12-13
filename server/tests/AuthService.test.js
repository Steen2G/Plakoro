const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcrypt');

// Ambos servicios reales usan la misma base simulada, sin abrir sockets.
let db;
const ruta = require.resolve('../database/connection');
require.cache[ruta] = { loaded: true, exports: {
    getConnection: async () => { db.eventos.push('pool'); return db; },
    execute: (...args) => db.execute(...args)
} };
const auth = require('../services/AuthService');
const dice = require('../services/DiceService');
delete require.cache[ruta];

const datos = { nombre_usuario: ' Prueba ', correo: ' A@example.invalid ', password: 'sintetica' };
const registrar = (extra = {}) => auth.registrarUsuario({ ...datos, ...extra });
const ids = [697, 821, 933];
const personajes = [41, 52, 67];
const eq = assert.deepEqual;
const fallo = 'INICIALIZACION_DADOS_FALLIDA';

class Base {
    usuario = 395;
    perfiles = [];
    desbloqueos = [];
    eventos = [];
    equipos = new Map();
    cambios = [];
    query(sql) { assert.equal(sql,'SET TRANSACTION ISOLATION LEVEL READ COMMITTED'); }
    beginTransaction() { this.eventos.push('inicio'); }
    commit() { this.eventos.push('commit'); }
    rollback() { this.eventos.push('rollback'); }
    release() { this.eventos.push('release'); }

    async execute(sql, p) {
        const [id] = p;
        if (sql.includes('FROM roles')) {
            eq(p, ['JUGADOR']);
            return [[{ id_rol: 82 }]];
        }
        if (sql.includes('INSERT INTO usuarios')) {
            if (this.duplicado) throw Object.assign(new Error(), {
                code: 'ER_DUP_ENTRY', sqlMessage: this.duplicado
            });
            this.hash = p[2];
            return [{ insertId: this.usuario }];
        }
        if (sql.includes('INSERT INTO usuario_rol')) { this.rol = p; return []; }
        if (sql.includes('WHERE nombre IN')) {
            eq(p, ['Venusaur', 'Charizard', 'Blastoise']);
            assert.match(sql, /activo = 1/);
            return [personajes.map(id_pj => ({ id_pj }))];
        }
        if (sql.includes('INSERT INTO usuario_personaje')) return [this.desbloqueos.push(p)];
        if (sql.includes('INSERT INTO perfil_personaje')) {
            const insertId = ids[this.perfiles.length];
            this.perfiles.push({ id_perfil: insertId, id_usuario: id, id_pj: p[1] });
            return [{ insertId }];
        }
        if (sql.includes('FROM perfil_personaje')) {
            this.eventos.push(id);
            return [this.perfiles.filter(x => x.id_perfil === id && x.id_usuario === p[1])];
        }
        if (sql.includes('FROM partida_jugador')) return [[]];
        if (sql.includes('FROM personajes')) return [[{ id_pj: id, elemento_principal: 'AGUA' }]];
        if (sql.includes('FROM personaje_dado_cara_fija')) {
            return [[1, 2, 3].flatMap(numero_dado => [
                { numero_dado, numero_cara: 1, codigo: 'AGUA' },
                { numero_dado, numero_cara: 2, codigo: ['ACERO','FUEGO','LUCHA'][numero_dado - 1] }
            ])];
        }
        if (sql.includes('FROM personaje_chip_predeterminado')) {
            const filas = Array.from({ length: 12 }, (_, i) => ({
                id_chip: id * 100 + i, numero_dado: i % 3 + 1
            }));
            if (this.defecto === 'ausente') return [[]];
            if (this.defecto === 'incompleta') filas.pop();
            if (this.defecto === 'inválida') filas[0].numero_dado = 2;
            return [filas];
        }
        if (sql.includes('FROM personaje_chip')) {
            return [Array.from({ length: 12 }, (_, i) => ({
                id_chip: id * 100 + i, id_pj: id, tipo_chip: i < 6 ? 'CIRCULAR' : 'CUADRADO',
                activo: 1, activo1: 1, activo2: 1, energia1: 'AGUA',
                id_elemento_2: i < 6 ? null : 7, energia2: i < 6 ? null : 'LUCHA'
            }))];
        }
        if (sql.includes('FROM perfil_chip')) return [this.equipos.get(id) || []];
        if (sql.includes('INSERT INTO perfil_chip')) {
            if (id === this.fallarEn) throw new Error('fallo interno simulado');
            const filas = [];
            for (let i = 0; i < p.length; i += 3) {
                eq(p[i], id);
                filas.push({ id_chip: p[i + 1], numero_dado: p[i + 2] });
            }
            this.equipos.set(id, filas);
            return [];
        }
        if (sql.includes('UPDATE perfil_personaje')) {
            this.cambios.push(p);
            this.eventos.push('equipado');
            return [];
        }
        if (sql.includes('FROM usuarios')) return [[{ estado: 'ACTIVO', password_hash: this.hash }]];
        if (sql.includes('FROM usuario_rol')) return [[{ nombre_rol: 'JUGADOR' }]];
        assert.fail('SQL inesperado');
    }
}

beforeEach(t => {
    db = new Base();
    if (!/^A(19|23)/.test(t.name)) t.mock.method(bcrypt, 'hash', async () => 'simulado');
});

test('A01 tres desbloqueos', async () => {
    await registrar();
    eq(db.desbloqueos, personajes.map(id => [db.usuario, id]));
});
test('A02 tres perfiles', async () => {
    await registrar();
    eq(db.perfiles.map(p => [p.id_usuario, p.id_pj]), db.desbloqueos);
    eq(db.perfiles.length, 3);
});
test('A03 inicialización secuencial tras crear los perfiles', async () => {
    await registrar();
    eq(db.eventos.slice(2, -2), ids.flatMap(id => [id, 'equipado']));
});
test('A04 conexión externa única', async t => {
    const spy = t.mock.method(dice, 'inicializarDadosPerfil');
    await registrar();
    eq(spy.mock.callCount(), 3);
    for (const llamada of spy.mock.calls) assert.equal(llamada.arguments[2], db);
    eq(db.eventos.filter(x => x === 'pool').length, 1);
});
test('A05 doce por perfil', async () => {
    await registrar();
    eq(ids.map(id => db.equipos.get(id).length), [12, 12, 12]);
});
test('A06 total por alta', async () => {
    await registrar();
    eq([...db.equipos.values()].flat().length, 36);
});
test('A07 identificadores asignados por la base', async () => {
    db.usuario = 9071;
    await registrar();
    eq(db.cambios, ids.map(id => [id, db.usuario]));
    eq(ids.map(id => db.equipos.get(id)[0].id_chip), personajes.map(id => id * 100));
});
test('A08 confirmación única al final', async () => {
    await registrar();
    eq(db.eventos, ['pool', 'inicio', ...ids.flatMap(id => [id, 'equipado']), 'commit', 'release']);
});
test('A09 ninguna confirmación ante respuesta parcial', async t => {
    t.mock.method(dice, 'inicializarDadosPerfil', async () => ({ configuracion_completa: false }));
    await assert.rejects(registrar(), { message: fallo });
    eq(db.eventos, ['pool', 'inicio', 'rollback', 'release']);
});
ids.forEach((id, i) => test('A' + (10 + i) + ' reversión en perfil ' + (i + 1), async () => {
    db.fallarEn = id;
    await assert.rejects(registrar(), { message: fallo });
    eq(db.eventos, ['pool', 'inicio', ...ids.slice(0, i).flatMap(k => [k, 'equipado']),
        id, 'rollback', 'release']);
}));
['ausente', 'incompleta', 'inválida'].forEach((tipo, i) =>
    test('A' + (13 + i) + ' plantilla ' + tipo, async () => {
        db.defecto = tipo;
        await assert.rejects(registrar(), e => e.message === fallo &&
            e.cause.message === 'PLANTILLA_PREDETERMINADA_INVALIDA');
        eq(db.eventos.slice(-2), ['rollback', 'release']);
    }));
for (const [caso, campo] of [['A16', 'nombre_usuario'], ['A17', 'correo']]) {
    test(caso + ' duplicado de ' + campo, async () => {
        db.duplicado = campo;
        await assert.rejects(registrar(), { message: campo.toUpperCase() + '_EXISTENTE' });
        eq(db.eventos, ['pool', 'inicio', 'rollback', 'release']);
    });
}
test('A18 entradas inválidas', async () => {
    for (const [campo, valor, message] of [
        ['correo', null, 'DATOS_INVALIDOS'], ['nombre_usuario', '  ab ', 'NOMBRE_INVALIDO'],
        ['nombre_usuario', 'x'.repeat(31), 'NOMBRE_INVALIDO'], ['correo', 'x', 'CORREO_INVALIDO'],
        ['correo', 'a'.repeat(120) + '@x.mx', 'CORREO_INVALIDO'], ['password', '1234567', 'PASSWORD_INVALIDA']
    ]) await assert.rejects(registrar({ [campo]: valor }), { message });
    eq(db.eventos, []);
});
test('A19 bcrypt real', async () => {
    await registrar();
    eq(bcrypt.getRounds(db.hash), 12);
    assert(await bcrypt.compare(datos.password, db.hash));
});
test('A20 rol', async () => { await registrar(); eq(db.rol, [db.usuario, 82]); });
test('A21 respuesta normalizada', async () => {
    eq(await registrar(), { id_usuario: db.usuario, nombre_usuario: 'Prueba', correo: 'a@example.invalid' });
});
test('A22 perfiles ajenos intactos', async () => {
    db.equipos.set(909, [{ id_chip: 55 }]);
    await registrar();
    eq(db.equipos.get(909), [{ id_chip: 55 }]);
    eq(db.cambios, ids.map(id => [id, db.usuario]));
});
test('A23 login sin inicialización', async t => {
    db.hash = await bcrypt.hash(datos.password, 4);
    const spy = t.mock.method(dice, 'inicializarDadosPerfil');
    await auth.iniciarSesion({ identificador: 'Prueba', password: datos.password });
    eq(spy.mock.callCount(), 0);
    eq(db.eventos, []);
});
test('A24 liberar incluso si falla commit', async () => {
    db.commit = async () => { throw new Error('commit fallido'); };
    await assert.rejects(registrar(), { message: 'commit fallido' });
    eq(db.eventos.slice(-2), ['rollback', 'release']);
    eq(db.eventos.filter(e => e === 'release').length, 1);
});
test('A25 conservar causa sin exponer el mensaje técnico', async () => {
    db.fallarEn = ids[0];
    await assert.rejects(registrar(), e => e.message === fallo &&
        e.cause.cause.message === 'fallo interno simulado');
});
