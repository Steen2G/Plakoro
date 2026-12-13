const { isDeepStrictEqual } = require('node:util');

class ErrorLote extends Error {}

function exigir(ok, codigo) {
    if (!ok) throw new ErrorLote(codigo);
}

function argumentos(args) {
    let modo, base;
    for (const arg of args) {
        if (arg === '--dry-run' || arg === '--apply') {
            exigir(!modo, 'MODOS_INCOMPATIBLES');
            modo = arg.slice(2);
        } else if (/^--database=[a-zA-Z0-9_-]{1,64}$/.test(arg)) {
            exigir(!base, 'BASE_REPETIDA');
            base = arg.slice(11);
        } else throw new ErrorLote('ARGUMENTO_INVALIDO');
    }
    exigir(modo !== 'apply' || base, 'BASE_REQUERIDA');
    return { modo: modo || 'dry-run', base };
}

async function leer(c, sql, args = []) {
    return (await c.execute(sql, args))[0];
}

async function estructura(c) {
    const tablas = await leer(c, `SELECT TABLE_NAME nombre FROM information_schema.TABLES
        WHERE TABLE_SCHEMA=DATABASE() AND ENGINE='InnoDB'`);
    const necesarias = ['usuarios', 'usuario_personaje', 'personajes', 'perfil_personaje',
        'perfil_chip', 'personaje_chip', 'elementos', 'personaje_dado_cara_fija',
        'personaje_chip_predeterminado', 'partidas', 'partida_jugador'];
    exigir(necesarias.every(t => tablas.some(f => f.nombre === t)), 'TABLAS_INVALIDAS');

    const claves = await leer(c, `SELECT TABLE_NAME tabla, CONSTRAINT_NAME clave,
        GROUP_CONCAT(COLUMN_NAME ORDER BY ORDINAL_POSITION) columnas,
        REFERENCED_TABLE_NAME destino,
        GROUP_CONCAT(REFERENCED_COLUMN_NAME ORDER BY ORDINAL_POSITION) referencias
        FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA=DATABASE()
        AND (REFERENCED_TABLE_SCHEMA IS NULL OR REFERENCED_TABLE_SCHEMA=DATABASE())
        GROUP BY TABLE_NAME, CONSTRAINT_NAME, REFERENCED_TABLE_NAME`);
    const requeridas = [
        ['perfil_chip', 'id_perfil,id_chip'],
        ['perfil_personaje', 'id_perfil'],
        ['personaje_chip_predeterminado', 'id_pj,id_chip'],
        ['usuario_personaje', 'id_usuario,id_pj'],
        ['perfil_chip', 'id_perfil', 'perfil_personaje'],
        ['perfil_chip', 'id_chip', 'personaje_chip'],
        ['perfil_personaje', 'id_usuario,id_pj', 'usuario_personaje'],
        ['usuario_personaje', 'id_usuario', 'usuarios'],
        ['usuario_personaje', 'id_pj', 'personajes'],
        ['personaje_chip_predeterminado', 'id_pj,id_chip', 'personaje_chip'],
        ['partida_jugador', 'id_usuario', 'usuarios'],
        ['partida_jugador', 'id_partida', 'partidas']
    ];
    for (const [tabla, columnas, destino] of requeridas) {
        exigir(claves.some(k => k.tabla === tabla && k.columnas === columnas &&
            (destino ? k.destino === destino && k.referencias === columnas : k.clave === 'PRIMARY')),
        'CLAVES_INVALIDAS');
    }
    const checks = await leer(c, `SELECT CONSTRAINT_NAME nombre FROM information_schema.TABLE_CONSTRAINTS
        WHERE TABLE_SCHEMA=DATABASE() AND CONSTRAINT_TYPE='CHECK' AND ENFORCED='YES'`);
    exigir(['chk_perfil_chip_dado', 'chk_chip_predeterminado_dado'].every(
        nombre => checks.some(f => f.nombre === nombre)), 'RESTRICCIONES_INVALIDAS');
}

const consultas = {
    perfiles: `SELECT pp.id_perfil, pp.id_usuario, pp.id_pj, pp.fecha_actualizacion,
        u.id_usuario propietario, up.id_usuario desbloqueo, p.activo
        FROM perfil_personaje pp
        LEFT JOIN usuarios u ON u.id_usuario=pp.id_usuario
        LEFT JOIN usuario_personaje up ON up.id_usuario=pp.id_usuario AND up.id_pj=pp.id_pj
        LEFT JOIN personajes p ON p.id_pj=pp.id_pj ORDER BY pp.id_perfil`,
    partida: `SELECT j.id_partida FROM partida_jugador j JOIN partidas p USING(id_partida)
        WHERE j.id_usuario=? AND p.estado IN ('PREPARACION','EN_CURSO') LIMIT 1`,
    equipo: 'SELECT numero_dado,id_chip FROM perfil_chip WHERE id_perfil=? ORDER BY numero_dado,id_chip',
    plantilla: `SELECT numero_dado,id_chip FROM personaje_chip_predeterminado
        WHERE id_pj=? ORDER BY numero_dado,id_chip`
};

function agrupar(filas) {
    const grupos = new Map();
    for (const { numero_dado, id_chip } of filas) {
        if (!grupos.has(numero_dado)) grupos.set(numero_dado, []);
        grupos.get(numero_dado).push(id_chip);
    }
    return Array.from(grupos, ([numero_dado, chips]) => ({ numero_dado, chips }));
}

async function clasificar(c, dice, p, bloqueo) {
    const { id_perfil, id_usuario, id_pj } = p;
    const item = { id_perfil, id_pj, estado: 'BLOQUEADO' };
    if (p.propietario !== id_usuario) return { ...item, error: 'PROPIETARIO_INVALIDO' };
    if (p.desbloqueo !== id_usuario) return { ...item, error: 'SIN_DESBLOQUEO' };
    if (p.activo !== 1) return { ...item, error: 'PERSONAJE_INACTIVO' };
    if ((await leer(c, consultas.partida + bloqueo, [id_usuario])).length) {
        return { ...item, error: 'USUARIO_EN_PARTIDA' };
    }
    const equipo = await leer(c, consultas.equipo + bloqueo, [id_perfil]);
    const vacio = equipo.length === 0;
    const filas = vacio ? await leer(c, consultas.plantilla + bloqueo, [id_pj]) : equipo;
    item.estado = vacio ? 'VACIO' : 'PARCIAL_O_INVALIDO';
    if (!filas.length) return { ...item, error: 'PLANTILLA_AUSENTE' };
    const dados = agrupar(filas);
    try {
        const r = await dice.validarConfiguracionDados(id_pj, dados, c);
        exigir(r.configuracion_completa === true, 'VALIDACION_INCOMPLETA');
    } catch (e) {
        if (e.message === 'ERROR_INTERNO') throw e;
        if (['CARAS_FIJAS_INVALIDAS', 'PERSONAJE_NO_DISPONIBLE'].includes(e.message)) {
            return { ...item, estado: 'BLOQUEADO', error: 'CATALOGO_INVALIDO' };
        }
        return { ...item, error: vacio ? 'PLANTILLA_INVALIDA' : 'EQUIPO_INVALIDO' };
    }
    if (!vacio) item.estado = 'COMPLETO_VALIDO';
    item.dados = dados;
    return item;
}

async function aplicar(c, dice, perfiles, detalle, informe) {
    for (const [i, p] of perfiles.entries()) {
        informe.perfilEnProceso = p.id_perfil;
        if (detalle[i].estado === 'VACIO') {
            const r = await dice.inicializarDadosPerfil(p.id_usuario, p.id_perfil, c);
            exigir(r?.configuracion_completa === true, 'INICIALIZACION_INCOMPLETA');
        }
    }
    const finales = await leer(c, consultas.perfiles + ' FOR UPDATE OF pp');
    exigir(finales.length === perfiles.length, 'LOTE_MODIFICADO');
    for (const [i, p] of perfiles.entries()) {
        informe.perfilEnProceso = p.id_perfil;
        const filas = await leer(c, consultas.equipo + ' FOR UPDATE', [p.id_perfil]);
        exigir(isDeepStrictEqual(agrupar(filas), detalle[i].dados), 'ASOCIACIONES_DISTINTAS');
        if (detalle[i].estado === 'COMPLETO_VALIDO') {
            exigir(isDeepStrictEqual(finales[i], p), 'PERFIL_MODIFICADO');
        }
    }
    delete informe.perfilEnProceso;
}

async function ejecutar(args, pool, dice) {
    const r = { resultado: 'ERROR', transaccion: 'NO_INICIADA', errores: [],
        inicializados: 0, asociacionesCreadas: 0 };
    let c, abierta = false;
    try {
        const { modo, base } = argumentos(args);
        r.modo = modo;
        const aplicarCambios = modo === 'apply';
        c = await pool.getConnection();
        const [destino] = await leer(c, 'SELECT DATABASE() db, @@foreign_key_checks fk');
        exigir(/^[a-zA-Z0-9_-]{1,64}$/.test(destino.db || ''), 'BASE_INVALIDA');
        r.base = destino.db;
        exigir(!base || destino.db === base, 'BASE_DISTINTA');
        exigir(destino.fk === 1, 'RESTRICCIONES_DESACTIVADAS');
        await c.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');
        await c.query(aplicarCambios ? 'START TRANSACTION' :
            'START TRANSACTION WITH CONSISTENT SNAPSHOT, READ ONLY');
        abierta = true;
        if (aplicarCambios) {
            await leer(c,'SELECT id_usuario FROM usuarios ORDER BY id_usuario FOR UPDATE');
            await leer(c,'SELECT id_sala FROM sala_participante ORDER BY id_sala FOR UPDATE');
            await leer(c,'SELECT id_partida FROM partida_jugador ORDER BY id_partida FOR UPDATE');
        }
        await estructura(c);
        const bloqueo = aplicarCambios ? ' FOR SHARE' : '';
        const perfiles = await leer(c, consultas.perfiles + (aplicarCambios?' FOR UPDATE OF pp':''));
        r.encontrados = perfiles.length;
        r.detalle = [];
        for (const p of perfiles) {
            const item = await clasificar(c, dice, p, bloqueo);
            r.detalle.push(item);
            if (item.error) r.errores.push({ id_perfil: p.id_perfil, codigo: item.error });
        }
        const contar = estado => r.detalle.filter(x => x.estado === estado).length;
        r.vacios = contar('VACIO');
        r.conservados = r.completosValidos = contar('COMPLETO_VALIDO');
        r.parcialesOInvalidos = contar('PARCIAL_O_INVALIDO');
        r.bloqueados = contar('BLOQUEADO');
        r.enekoroCompletos = r.conservados * 3;
        if (r.errores.length) throw new ErrorLote('LOTE_RECHAZADO');
        if (aplicarCambios) {
            await aplicar(c, dice, perfiles, r.detalle, r);
            r.transaccion = 'COMMIT_EN_CURSO';
            await c.commit();
            r.transaccion = 'COMMIT';
            r.inicializados = r.vacios;
            r.asociacionesCreadas = r.vacios * 12;
        } else {
            await c.rollback();
            r.transaccion = 'LECTURA_FINALIZADA';
            r.proyectados = r.vacios;
            r.asociacionesProyectadas = r.vacios * 12;
        }
        abierta = false;
        r.enekoroCompletos += r.vacios * 3;
        r.resultado = 'OK';
    } catch (e) {
        r.errores.push({ codigo: e instanceof ErrorLote ? e.message : 'ERROR_INTERNO' });
        if (abierta) {
            const incierto = r.transaccion === 'COMMIT_EN_CURSO';
            try {
                await c.rollback();
                r.transaccion = incierto ? 'COMMIT_INCIERTO' : 'ROLLBACK';
            } catch {
                r.transaccion = 'INCIERTA';
                c.destroy();
                c = null;
            }
        }
    } finally {
        c?.release();
    }
    return r;
}

const codigoSalida = r => r.resultado === 'OK' ? 0 : 1;
module.exports = { ejecutar, argumentos, codigoSalida };

async function main() {
    require('dotenv').config({ quiet: true });
    const pool = require('../database/connection');
    try {
        const r = await ejecutar(process.argv.slice(2), pool, require('../services/DiceService'));
        console.log(JSON.stringify(r, null, 2));
        process.exitCode = codigoSalida(r);
    } finally {
        await pool.end();
    }
}

if (require.main === module) main().catch(() => {
    console.error('ERROR_INTERNO');
    process.exitCode = 1;
});
