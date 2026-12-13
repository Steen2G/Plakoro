'use strict';
const assert = require('node:assert/strict');
const { once } = require('node:events');
const mysql = require('mysql2/promise');
const control = require('./retirarEntornoPostman.mysql');

async function abrir() {
    await control.verificarArchivosLocales();
    control.verificarAclWindows();
    const { datos: m } = await control.leerManifiesto();
    const { host, port, user, password, database, serverPublicKey } = m.mysql;
    assert(['localhost','127.0.0.1','::1'].includes(host));
    assert(Number.isInteger(port) && port > 0 && port <= 65535);
    assert(/^[a-f0-9]{64}$/.test(password));
    assert(/^[a-f0-9]{96}$/.test(m.servidor.jwtSecret));
    assert(typeof serverPublicKey === 'string' && serverPublicKey.startsWith('-----BEGIN PUBLIC KEY-----'));
    const pool = mysql.createPool({host, port, user, password, database, serverPublicKey,
        allowPublicKeyRetrieval: false, multipleStatements: false, connectionLimit: 4});
    try {
        const [rows] = await pool.query('SELECT DATABASE() db, CURRENT_USER() cuenta, @@foreign_key_checks fk');
        assert(rows[0].db === database && rows[0].cuenta === user + '@localhost' && rows[0].fk === 1);
        const [grants] = await pool.query('SHOW GRANTS FOR CURRENT_USER');
        const [[{pr}]] = await pool.query('SELECT @@GLOBAL.partial_revokes pr');
        assert(pr === 0 || pr === 1);
        const destinatario = ' TO `' + user + '`@`localhost`';
        const permisos = grants.map(f => Object.values(f)[0]);
        assert(permisos.length === 2 && permisos.includes('GRANT USAGE ON *.*' + destinatario) &&
            permisos.includes('GRANT SELECT, INSERT, UPDATE, DELETE ON ' +
                control.ambitoPermisos(database, Boolean(pr)) + destinatario));
        const ruta = require.resolve('../../database/connection');
        assert(!require.cache[ruta] && !require.cache[require.resolve('../../server')]);
        require.cache[ruta] = {loaded:true, exports: pool};
        process.env.JWT_SECRET = m.servidor.jwtSecret;
        process.env.JWT_EXPIRES_IN = '8h';
        return {pool, usuarios:m.usuarios};
    } catch (error) {
        await pool.end();
        throw error;
    }
}

async function iniciar() {
    const entorno = await abrir();
    try {
        const app = require('../../server');
        const server = app.listen(3001, '127.0.0.1');
        await once(server,'listening');
        assert(server.address().address === '127.0.0.1' && server.address().port === 3001);
        return { ...entorno, server, async cerrar() {
            await new Promise(resolve => server.close(resolve));
            await entorno.pool.end();
        }};
    } catch (error) {
        await entorno.pool.end();
        throw error;
    }
}

module.exports = { abrir, iniciar };
if (require.main === module) iniciar().then(({ cerrar }) => {
    console.log('Servidor aislado en http://127.0.0.1:3001');
    process.once('SIGINT', cerrar);
    process.once('SIGTERM', cerrar);
}).catch(() => {
    console.error('INICIO_AISLADO_RECHAZADO');
    process.exitCode = 1;
});
