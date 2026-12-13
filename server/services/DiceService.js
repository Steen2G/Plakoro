const pool = require('../database/connection');

const {
    usuarioEnPartidaActiva
} = require('../utils/ProfileGuard');

const NUMEROS = [1, 2, 3];
const TIPOS = ['CIRCULAR', 'CUADRADO'];

class ErrorDados extends Error {}

function exigir(condicion, codigo) {
    if (!condicion) throw new ErrorDados(codigo);
}

// Mantener los detalles del controlador de MySQL fuera del mensaje público.
function proteger(operacion) {
    return async (...args) => {
        try {
            return await operacion(...args);
        } catch (error) {
            if (error instanceof ErrorDados) throw error;
            throw new Error('ERROR_INTERNO', { cause: error });
        }
    };
}

function entero(valor) {
    return Number.isSafeInteger(valor) && valor > 0;
}

function identificador(valor, error) {
    const numero = typeof valor === 'string' && /^[0-9]+$/.test(valor)
        ? Number(valor) : valor;
    exigir(entero(numero), error);
    return numero;
}

function validarEntrada(dados) {
    exigir(Array.isArray(dados), 'CONFIGURACION_DADOS_INVALIDA');
    exigir(dados.length === 3, 'CANTIDAD_DADOS_INVALIDA');
    const numeros = new Set();
    const usados = new Set();
    const filas = [];

    for (const dado of dados) {
        exigir(NUMEROS.includes(dado?.numero_dado), 'CONFIGURACION_DADOS_INVALIDA');
        const { numero_dado, chips } = dado;
        exigir(!numeros.has(numero_dado), 'DADOS_DUPLICADOS');
        numeros.add(numero_dado);
        exigir(Array.isArray(chips) && chips.length === 4, 'CANTIDAD_CHIPS_INVALIDA');

        for (const id_chip of chips) {
            exigir(entero(id_chip), 'CONFIGURACION_DADOS_INVALIDA');
            exigir(!usados.has(id_chip), 'CHIPS_DUPLICADOS');
            usados.add(id_chip);
            filas.push({ numero_dado, id_chip });
        }
    }
    return filas;
}

async function consultar(db, sql, parametros, bloqueo = '') {
    const [filas] = await db.execute(sql + bloqueo, parametros);
    return filas;
}

async function leerPersonaje(db, idPj, bloqueo) {
    const [personaje] = await consultar(db, `
        SELECT p.id_pj, p.nombre, p.id_elemento, e.codigo AS elemento_principal
        FROM personajes p
        JOIN elementos e ON e.id_elemento = p.id_elemento AND e.activo = 1
        WHERE p.id_pj = ? AND p.activo = 1`, [idPj], bloqueo);
    exigir(personaje, 'PERSONAJE_NO_DISPONIBLE');
    return personaje;
}

async function leerPerfil(db, usuario, perfil, bloqueo) {
    const [fila] = await consultar(db, `
        SELECT pp.id_perfil, pp.id_usuario, pp.id_pj, pp.mote, p.nombre
        FROM perfil_personaje pp
        JOIN usuario_personaje up ON up.id_usuario = pp.id_usuario AND up.id_pj = pp.id_pj
        JOIN personajes p ON p.id_pj = pp.id_pj AND p.activo = 1
        WHERE pp.id_perfil = ? AND pp.id_usuario = ?`, [perfil, usuario], bloqueo);
    exigir(fila && fila.id_usuario === usuario && fila.id_perfil === perfil,
        'PERFIL_NO_DISPONIBLE');
    return fila;
}

async function comprobarPartida(db, usuario) {
    const bloqueado = await usuarioEnPartidaActiva(
        usuario,
        db
    );

    exigir(!bloqueado, 'USUARIO_EN_PARTIDA');
}

function energiaValida(codigo) {
    return typeof codigo === 'string' && codigo.trim() !== '' &&
        codigo.trim().toUpperCase() !== 'NORMAL';
}

async function leerFijas(db, personaje, bloqueo) {
    const caras = await consultar(db, `
        SELECT f.numero_dado, f.numero_cara, e.codigo
        FROM personaje_dado_cara_fija f
        JOIN elementos e ON e.id_elemento = f.id_elemento AND e.activo = 1
        WHERE f.id_pj = ? ORDER BY f.numero_dado, f.numero_cara`,
        [personaje.id_pj], bloqueo);
    const complementos = new Set();
    exigir(caras.length === 6, 'CARAS_FIJAS_INVALIDAS');
    return caras.map(({ numero_dado, numero_cara, codigo }, i) => {
        const principal = personaje.elemento_principal;
        exigir(numero_dado === Math.floor(i / 2) + 1 && numero_cara === i % 2 + 1 &&
            energiaValida(codigo) && (numero_cara === 1
                ? codigo === principal
                : codigo !== principal && !complementos.has(codigo)), 'CARAS_FIJAS_INVALIDAS');
        if (numero_cara === 2) complementos.add(codigo);
        return { numero_dado, numero_cara, tipo: 'FIJA', id_chip: null, energias: [codigo] };
    });
}

async function leerChips(db, idPj, bloqueo) {
    const filas = await consultar(db, `
        SELECT c.id_pj, c.id_chip, c.tipo_chip, c.activo, c.id_elemento_2,
               e1.codigo AS energia1, e1.activo AS activo1,
               e2.codigo AS energia2, e2.activo AS activo2
        FROM personaje_chip c
        JOIN elementos e1 ON e1.id_elemento = c.id_elemento_1
        LEFT JOIN elementos e2 ON e2.id_elemento = c.id_elemento_2
        WHERE c.id_pj = ? ORDER BY c.id_chip`, [idPj], bloqueo);

    const chips = new Map();
    for (const c of filas) {
        if (c.id_pj !== idPj || !TIPOS.includes(c.tipo_chip)) continue;
        const circular = c.tipo_chip === 'CIRCULAR';
        const energias = circular ? [c.energia1] : [c.energia1, c.energia2];
        const disponible = c.activo === 1 && c.activo1 === 1 &&
            (circular ? c.id_elemento_2 === null : c.activo2 === 1) &&
            energias.every(energiaValida);
        chips.set(c.id_chip, {
            id_chip: c.id_chip, tipo_chip: c.tipo_chip, energias,
            cantidad_energia: energias.length, disponible
        });
    }
    return chips;
}

async function cargarCatalogo(db, idPj, bloqueo) {
    const personaje = await leerPersonaje(db, idPj, bloqueo);
    const fijas = await leerFijas(db, personaje, bloqueo);
    const chips = await leerChips(db, idPj, bloqueo);
    const disponibles = [...chips.values()].filter(c => c.disponible);
    return { personaje, fijas, chips, disponibles };
}

function reconstruir(catalogo, filas) {
    const { chips, fijas, disponibles } = catalogo;
    const usados = new Set(filas.map(f => f.id_chip));
    const invalidos = filas.filter(f => !chips.get(f.id_chip)?.disponible);
    const dados = NUMEROS.map(numero_dado => {
        const caras = fijas.filter(f => f.numero_dado === numero_dado)
            .map(({ numero_cara, tipo, id_chip, energias }) =>
                ({ numero_cara, tipo, id_chip, energias }));
        const seleccion = filas.filter(f => f.numero_dado === numero_dado)
            .map(f => chips.get(f.id_chip));
        let completo = seleccion.length === 4 && new Set(seleccion).size === 4;
        for (const tipo of TIPOS) {
            // Reservar el lugar de los chips conocidos aunque estén inactivos.
            const grupo = seleccion.filter(c => c?.tipo_chip === tipo)
                .sort((a, b) => a.id_chip - b.id_chip);
            if (grupo.length !== 2) completo = false;
            for (let i = 0; i < 2; i++) {
                const chip = grupo[i];
                const numero_cara = caras.length + 1;
                if (chip?.disponible) {
                    caras.push({ numero_cara, tipo, id_chip: chip.id_chip, energias: chip.energias });
                } else {
                    completo = false;
                    caras.push({ numero_cara, tipo: null, id_chip: null, energias: null });
                }
            }
        }
        return { numero_dado, completo, caras };
    });
    return {
        dados,
        configuracion_completa: filas.length === 12 && usados.size === 12 &&
            dados.every(d => d.completo),
        total_equipados: filas.length,
        total_disponibles: disponibles.length,
        chips_sin_equipar: disponibles.filter(c => !usados.has(c.id_chip)),
        chips_no_disponibles: invalidos
    };
}

function validarSeleccion(catalogo, filas, error) {
    const resultado = reconstruir(catalogo, filas);
    exigir(!resultado.chips_no_disponibles.length, error || 'CHIPS_NO_DISPONIBLES');
    exigir(resultado.configuracion_completa, error || 'DISTRIBUCION_CHIPS_INVALIDA');
    return resultado;
}

async function leerPlantilla(db, catalogo, bloqueo) {
    const filas = await consultar(db, `
        SELECT numero_dado, id_chip FROM personaje_chip_predeterminado
        WHERE id_pj = ?`, [catalogo.personaje.id_pj], bloqueo);
    const resultado = validarSeleccion(catalogo, filas, 'PLANTILLA_PREDETERMINADA_INVALIDA');
    return { filas, resultado };
}

function leerEquipados(db, perfil, bloqueo) {
    return consultar(db, `SELECT numero_dado, id_chip FROM perfil_chip
        WHERE id_perfil = ?`, [perfil], bloqueo);
}

async function obtenerCarasFijas(idPj) {
    const id = identificador(idPj, 'ID_PERSONAJE_INVALIDO');
    return leerFijas(pool, await leerPersonaje(pool, id));
}

async function obtenerCatalogoChips(idPj) {
    const id = identificador(idPj, 'ID_PERSONAJE_INVALIDO');
    await leerPersonaje(pool, id);
    return [...(await leerChips(pool, id)).values()].filter(c => c.disponible);
}

async function obtenerDadosPersonaje(idPj) {
    const id = identificador(idPj, 'ID_PERSONAJE_INVALIDO');
    const catalogo = await cargarCatalogo(pool, id);
    const { resultado } = await leerPlantilla(pool, catalogo);
    const chips = catalogo.disponibles;
    const circulares = chips.filter(c => c.tipo_chip === 'CIRCULAR').length;
    return {
        personaje: catalogo.personaje, caras_fijas: catalogo.fijas, chips,
        configuracion_predeterminada: resultado,
        total_caras_fijas: catalogo.fijas.length, total_chips: chips.length,
        total_circulares: circulares, total_cuadrados: chips.length - circulares
    };
}

async function obtenerDadosPredeterminados(idPj) {
    const id = identificador(idPj, 'ID_PERSONAJE_INVALIDO');
    const catalogo = await cargarCatalogo(pool, id);
    const { resultado } = await leerPlantilla(pool, catalogo);
    return { personaje: catalogo.personaje, ...resultado };
}

async function obtenerDadosPerfil(idUsuario, idPerfil) {
    const usuario = identificador(idUsuario, 'ID_USUARIO_INVALIDO');
    const id = identificador(idPerfil, 'ID_PERFIL_INVALIDO');
    const perfil = await leerPerfil(pool, usuario, id);
    const catalogo = await cargarCatalogo(pool, perfil.id_pj);
    const filas = await leerEquipados(pool, id);
    return { perfil, ...reconstruir(catalogo, filas) };
}

async function validarConfiguracionDados(idPj, dados, conexion = pool) {
    const id = identificador(idPj, 'ID_PERSONAJE_INVALIDO');
    const filas = validarEntrada(dados);
    return validarSeleccion(await cargarCatalogo(conexion, id), filas);
}

function coinciden(actuales, destino) {
    return actuales.length === destino.length && destino.every(d =>
        actuales.some(a => a.id_chip === d.id_chip && a.numero_dado === d.numero_dado));
}

async function guardar(db, perfil, actuales, destino) {
    if (coinciden(actuales, destino)) return actuales;
    const id = perfil.id_perfil;
    if (actuales.length) {
        await db.execute('DELETE FROM perfil_chip WHERE id_perfil = ?', [id]);
    }
    const valores = destino.map(() => '(?, ?, ?)').join(', ');
    await db.execute(
        `INSERT INTO perfil_chip (id_perfil, id_chip, numero_dado) VALUES ${valores}`,
        destino.flatMap(d => [id, d.id_chip, d.numero_dado])
    );
    await db.execute(`UPDATE perfil_personaje SET fecha_actualizacion = CURRENT_TIMESTAMP
        WHERE id_perfil = ? AND id_usuario = ?`, [id, perfil.id_usuario]);
    const filas = await leerEquipados(db, id, ' FOR UPDATE');
    exigir(coinciden(filas, destino), 'PERFIL_DADOS_INCOMPLETO');
    return filas;
}

async function modificar(db, usuario, id, operacion, entrada, externo=false) {
    const miembro = externo ? null : await require('../utils/Coordinar').perfil(db,usuario);
    await comprobarPartida(db, usuario);
    const perfil = await leerPerfil(db, usuario, id, ' FOR UPDATE OF pp FOR SHARE OF up,p');
    const catalogo = await cargarCatalogo(db, perfil.id_pj, ' FOR SHARE');
    const actuales = await leerEquipados(db, id, ' FOR UPDATE');
    let destino;
    if (operacion === 'configurar') {
        validarSeleccion(catalogo, entrada);
        destino = entrada;
    } else if (operacion === 'inicializar' && actuales.length) {
        return { perfil, ...validarSeleccion(catalogo, actuales, 'PERFIL_DADOS_INCOMPLETO') };
    } else {
        destino = (await leerPlantilla(db, catalogo, ' FOR SHARE')).filas;
    }
    const filas = await guardar(db, perfil, actuales, destino);
    if (!coinciden(actuales,destino)) await require('../utils/Coordinar').invalidar(db,miembro,id);
    return { perfil, ...validarSeleccion(catalogo, filas, 'PERFIL_DADOS_INCOMPLETO') };
}

async function cambiarPerfil(idUsuario, idPerfil, operacion, dados, conexion) {
    const usuario = identificador(idUsuario, 'ID_USUARIO_INVALIDO');
    const id = identificador(idPerfil, 'ID_PERFIL_INVALIDO');
    const entrada = operacion === 'configurar' ? validarEntrada(dados) : null;
    if (conexion !== undefined) return modificar(conexion, usuario, id, operacion, entrada,true);

    const db = await pool.getConnection();
    try {
        await db.query('SET TRANSACTION ISOLATION LEVEL READ COMMITTED');
        await db.beginTransaction();
        const resultado = await modificar(db, usuario, id, operacion, entrada);
        await db.commit();
        return resultado;
    } catch (error) {
        await db.rollback();
        throw error;
    } finally {
        db.release();
    }
}

function configurarDadosPerfil(idUsuario, idPerfil, dados) {
    return cambiarPerfil(idUsuario, idPerfil, 'configurar', dados);
}

function inicializarDadosPerfil(idUsuario, idPerfil, conexion) {
    return cambiarPerfil(idUsuario, idPerfil, 'inicializar', null, conexion);
}

function restablecerDadosPerfil(idUsuario, idPerfil) {
    return cambiarPerfil(idUsuario, idPerfil, 'restablecer');
}

module.exports = {
    async congelar(db,pj,id){
        return validarSeleccion(await cargarCatalogo(db,pj,' FOR SHARE'),await leerEquipados(db,id,' FOR SHARE')).dados;
    },
    obtenerCarasFijas: proteger(obtenerCarasFijas),
    obtenerCatalogoChips: proteger(obtenerCatalogoChips),
    obtenerDadosPersonaje: proteger(obtenerDadosPersonaje),
    obtenerDadosPredeterminados: proteger(obtenerDadosPredeterminados),
    obtenerDadosPerfil: proteger(obtenerDadosPerfil),
    validarConfiguracionDados: proteger(validarConfiguracionDados),
    configurarDadosPerfil: proteger(configurarDadosPerfil),
    inicializarDadosPerfil: proteger(inicializarDadosPerfil),
    restablecerDadosPerfil: proteger(restablecerDadosPerfil)
};
