const { test, beforeEach, after } = require('node:test');
const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const jwt = require('jsonwebtoken');

const anterior = process.env.JWT_SECRET;
const secreto = randomBytes(32).toString('hex');
process.env.JWT_SECRET = secreto;
after(() => {
    if (anterior === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = anterior;
});

const ruta = require.resolve('../database/connection');
let consultas, filas, fallo;
require.cache[ruta] = { loaded: true, exports: {
    async execute(sql, args) {
        consultas.push({ sql, args });
        if (fallo) throw fallo;
        return [filas];
    }
} };
const { verificarToken } = require('../middleware/authMiddleware');
delete require.cache[ruta];

const eq = assert.deepEqual;
const identidad = { id_usuario: 73, nombre_usuario: 'Inicial', roles: ['ADMIN'] };
const firma = (cambios = {}, opciones = {}, clave = secreto) =>
    jwt.sign({ ...identidad, ...cambios }, clave, { expiresIn: '1h', ...opciones });
process.env.DB_NAME = 'plakoro_unit22';
const active = claims => require('../services/Sessions').register(firma(claims,{jwtid:require('node:crypto').randomUUID()}));
const vigente = 'Bearer ' + active();
const usuario = { id_usuario: 73, nombre_usuario: 'Actual', roles: ['JUGADOR'] };
function asignar(...roles) {
    filas = (roles.length ? roles : [null]).map(nombre_rol => ({
        id_usuario: usuario.id_usuario, nombre_usuario: usuario.nombre_usuario, estado: 'ACTIVO', nombre_rol
    }));
}
beforeEach(() => {
    consultas = [];
    fallo = null;
    asignar('JUGADOR');
});

async function pedir(authorization = vigente, cambios = {}) {
    const req = { headers: { authorization }, ...cambios };
    const res = {
        status(n) { this.codigo = n; return this; },
        json(body) { this.body = body; }
    };
    let llamadas = 0;
    await verificarToken(req, res, () => { llamadas++; });
    return { llamadas, usuario: req.usuario, codigo: res.codigo, body: res.body };
}
async function rechazar(authorization, codigo = 401, cambios) {
    const r = await pedir(authorization, cambios);
    eq(r.llamadas, 0);
    eq(r.usuario, undefined);
    eq(r.codigo, codigo);
    eq(r.body.estado, 'ERROR');
    return r.body;
}

test('A01 sin cabecera', () => rechazar(null, 401, { headers: {} }));
test('A02 vacía', () => rechazar(''));
test('A03 esquema incorrecto', () => rechazar('Basic abc'));
test('A04 Bearer sin token', async () => {
    await rechazar('Bearer');
    await rechazar('Bearer ');
});
test('A05 formato y multiplicidad', async () => {
    for (const h of ['Bearer abc', vigente + ' extra', vigente + ',' + vigente, [vigente], 'Bearer  ' + firma()]) {
        await rechazar(h);
    }
    await rechazar(vigente, 401, { headersDistinct: { authorization: [vigente, vigente] } });
    eq(consultas.length, 0);
});
test('A06 firma inválida', () => rechazar('Bearer ' + firma({}, {}, randomBytes(32))));
test('A07 expiración', async () => {
    const body = await rechazar('Bearer ' + firma({}, { expiresIn: -1 }));
    assert.match(body.mensaje, /expirado/);
});
test('A08 algoritmo distinto del emisor', async () => {
    await rechazar('Bearer ' + firma({}, { algorithm: 'HS384' }));
    await rechazar('Bearer ' + jwt.sign(identidad, null, { algorithm: 'none', expiresIn: 60 }));
    eq(consultas.length, 0);
});
test('A09 sin identificador', () => rechazar('Bearer ' + firma({ id_usuario: undefined })));
test('A10 INT positivo y estructura del JWT', async () => {
    for (const id_usuario of [true,false,0,-2,1.5,[],[73],{},null,'73',2147483648,Number.MAX_SAFE_INTEGER]) {
        await rechazar('Bearer ' + firma({ id_usuario }));
    }
    for (const datos of [{ roles: null }, { roles: [1] }, { nombre_usuario: '' }, { nombre_usuario: {} }]) {
        await rechazar('Bearer ' + firma(datos));
    }
    await rechazar('Bearer ' + jwt.sign(identidad, secreto));
    eq(consultas.length, 0);
    filas[0].id_usuario = 2147483647;
    eq((await pedir('Bearer ' + active({ id_usuario: 2147483647 }))).llamadas, 1);
});
test('A11 inexistente', async () => { filas = []; await rechazar(vigente); });
test('A12 suspendido', async () => { filas[0].estado = 'SUSPENDIDO'; await rechazar(vigente,403); });
test('A13 activo', async () => eq((await pedir()).usuario, usuario));
test('A14 estado desconocido', async () => {
    for (const estado of ['OTRO', '', null]) { filas[0].estado = estado; await rechazar(vigente,403); }
});
test('A15 nombre actualizado', async () => eq((await pedir()).usuario.nombre_usuario, 'Actual'));
test('A16 roles actuales', async () => {
    asignar('JUGADOR','OTRO');
    eq((await pedir()).usuario.roles, ['JUGADOR','OTRO']);
});
test('A17 baja de ADMIN', async () => {
    asignar('ADMIN');
    eq((await pedir()).usuario.roles, ['ADMIN']);
    asignar('JUGADOR');
    eq((await pedir()).usuario.roles, ['JUGADOR']);
});
test('A18 alta posterior de rol', async () => {
    const token = 'Bearer ' + active({ roles: [] });
    asignar();
    eq((await pedir(token)).usuario.roles, []);
    asignar('ADMIN');
    eq((await pedir(token)).usuario.roles, ['ADMIN']);
});
test('A19 sin roles', async () => { asignar(); eq((await pedir()).usuario.roles, []); });
test('A20 cuerpo ajeno', async () => {
    eq((await pedir(vigente, { body: { id_usuario: 5, roles: ['ADMIN'] } })).usuario, usuario);
});
test('A21 parámetros y encabezados ajenos', async () => {
    const r = await pedir(vigente, { params: { id_usuario: 8 }, query: { id_usuario: 2 },
        headers: { authorization: vigente, 'x-user-id': '5', 'x-roles': 'ADMIN' } });
    eq(r.usuario, usuario);
});
test('A22 SELECT parametrizado único y mínimo', async () => {
    await pedir();
    eq(consultas.length, 1);
    const [{ sql, args }] = consultas;
    assert.match(sql.replace(/\s+/g,' '), /^SELECT .*FROM usuarios u .*WHERE u\.id_usuario = \?/i);
    assert.match(sql, /LEFT JOIN usuario_rol/);
    assert.doesNotMatch(sql, /password|correo|\*/i);
    eq(args, [73]);
});
test('A23 JWT inválido sin consulta', async () => {
    await rechazar('Bearer ' + firma({}, {}, randomBytes(32)));
    await rechazar('Bearer inválido');
    eq(consultas.length, 0);
});
test('A24 JWT expirado sin consulta', async () => {
    await rechazar('Bearer ' + firma({}, { expiresIn: -10 }));
    eq(consultas.length, 0);
});
test('A25 indisponibilidad de MySQL', async () => {
    for (const code of ['ECONNREFUSED','ETIMEDOUT','PROTOCOL_CONNECTION_LOST']) {
        fallo = Object.assign(new Error(), { code });
        await rechazar(vigente, 503);
    }
});
test('A26 fallo inesperado', async () => {
    fallo = new Error('inesperado');
    await rechazar(vigente, 500);
});
test('A27 información sensible excluida', async () => {
    Object.assign(filas[0], { correo: 'privado', password_hash: 'oculto' });
    eq((await pedir()).usuario, usuario);
    fallo = new Error('SELECT privado oculto ' + vigente);
    const body = await rechazar(vigente, 500);
    eq(Object.keys(body).sort(), ['estado','mensaje']);
    assert.doesNotMatch(body.mensaje, /SELECT|privado|oculto|Bearer|stack/);
    assert(!body.mensaje.includes(vigente.slice(7)));
});
test('A28 next una vez aun con varios roles', async () => {
    asignar('ADMIN','JUGADOR');
    eq((await pedir()).llamadas, 1);
});
test('A29 ningún next tras fallo', async () => {
    filas = [];
    await rechazar(vigente);
    fallo = new Error();
    await rechazar(vigente,500);
    await rechazar('Bearer incompleto');
});
test('A30 mismo JWT en tres solicitudes consecutivas', async () => {
    eq((await pedir()).usuario, usuario);
    filas[0].estado = 'SUSPENDIDO';
    await rechazar(vigente,403);
    filas[0].estado = 'ACTIVO';
    eq((await pedir()).usuario, usuario);
    eq(consultas.length, 3);
});
