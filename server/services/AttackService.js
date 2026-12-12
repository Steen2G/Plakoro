const pool = require('../database/connection');

// ==================================================
// CAMPOS GENERALES DE LOS ATAQUES
// ==================================================

const CAMPOS_ATAQUE = `
    a.id_ataque,
    a.nombre,
    a.id_elemento,
    e.nombre AS elemento,
    e.codigo AS codigo_elemento,
    a.dano_base,
    a.costo_energetico,
    a.descripcion,
    a.tipo,
    a.orientaciones_efecto,
    a.configuracion_efecto,
    a.restricciones,
    a.imagen,
    a.animacion,
    a.activo
`;

// ==================================================
// FUNCIONES AUXILIARES
// ==================================================

function validarId(valor, codigoError) {

    const id = Number(valor);

    if (
        !Number.isSafeInteger(id) ||
        id <= 0 ||
        id > 2147483647
    ) {
        throw new Error(codigoError);
    }

    return id;
}

function convertirJSON(valor) {

    if (valor === null || valor === undefined) {
        return null;
    }

    if (typeof valor === 'string') {
        return JSON.parse(valor);
    }

    return valor;
}

function formatearAtaque(ataque) {

    return {
        ...ataque,

        costo_energetico: convertirJSON(
            ataque.costo_energetico
        ),

        orientaciones_efecto: convertirJSON(
            ataque.orientaciones_efecto
        ),

        configuracion_efecto: convertirJSON(
            ataque.configuracion_efecto
        ),

        restricciones: convertirJSON(
            ataque.restricciones
        ),

        activo: Boolean(ataque.activo)
    };

}

// ==================================================
// 1. OBTENER CATÁLOGO GENERAL DE ATAQUES
// ==================================================

async function obtenerCatalogoAtaques() {

    const [ataques] = await pool.query(`
        SELECT
            ${CAMPOS_ATAQUE}
        FROM ataques a
        INNER JOIN elementos e
            ON a.id_elemento = e.id_elemento
        WHERE a.activo = 1
            AND e.activo = 1
        ORDER BY
            e.id_elemento,
            a.nombre
    `);

    // Consultar personajes compatibles

    const [asociaciones] = await pool.query(`
        SELECT
            pa.id_ataque,
            p.id_pj,
            p.nombre
        FROM personaje_ataque pa
        INNER JOIN personajes p
            ON pa.id_pj = p.id_pj
        INNER JOIN ataques a
            ON pa.id_ataque = a.id_ataque
        WHERE p.activo = 1
            AND a.activo = 1
        ORDER BY p.nombre
    `);

    const mapaPersonajes = new Map();

    for (const asociacion of asociaciones) {

        if (!mapaPersonajes.has(asociacion.id_ataque)) {

            mapaPersonajes.set(
                asociacion.id_ataque,
                []
            );
        }

        mapaPersonajes
            .get(asociacion.id_ataque)
            .push({
                id_pj: asociacion.id_pj,
                nombre: asociacion.nombre
            });
    }

    return ataques.map(ataque => ({

        ...formatearAtaque(ataque),

        personajes_compatibles:
            mapaPersonajes.get(ataque.id_ataque) || []

    }));
}

// ==================================================
// 2. OBTENER ATAQUES DISPONIBLES DE UN PERSONAJE
// ==================================================

async function obtenerAtaquesPersonaje(idPj) {

    const idPersonaje = validarId(
        idPj,
        'ID_PERSONAJE_INVALIDO'
    );

    // Verificar que el personaje existe

    const [personajes] = await pool.execute(`
        SELECT
            p.id_pj,
            p.nombre,
            p.id_elemento,
            e.nombre AS elemento,
            e.codigo AS codigo_elemento,
            ed.id_elemento AS id_debilidad,
            ed.nombre AS debilidad,
            ed.codigo AS codigo_debilidad

        FROM personajes p

        INNER JOIN elementos e
            ON p.id_elemento = e.id_elemento

        LEFT JOIN personaje_debilidad pd
            ON p.id_pj = pd.id_pj

        LEFT JOIN elementos ed
            ON pd.id_elemento = ed.id_elemento

        WHERE p.id_pj = ?
            AND p.activo = 1

    `, [idPersonaje]);

    if (personajes.length === 0) {
        throw new Error('PERSONAJE_NO_DISPONIBLE');
    }

    // Consultar ataques compatibles

    const [ataques] = await pool.execute(`
        SELECT
            ${CAMPOS_ATAQUE}
        FROM personaje_ataque pa
        INNER JOIN ataques a
            ON pa.id_ataque = a.id_ataque
        INNER JOIN elementos e
            ON a.id_elemento = e.id_elemento
        WHERE pa.id_pj = ?
            AND a.activo = 1
            AND e.activo = 1
        ORDER BY
            e.id_elemento,
            a.nombre
    `, [idPersonaje]);

    return {
        personaje: personajes[0],
        total: ataques.length,
        ataques: ataques.map(formatearAtaque)
    };
}

// ==================================================
// 3. OBTENER ATAQUES EQUIPADOS EN UN PERFIL
// ==================================================

async function obtenerAtaquesPerfil(
    idUsuario,
    idPerfil
) {

    const usuario = validarId(
        idUsuario,
        'ID_USUARIO_INVALIDO'
    );

    const perfil = validarId(
        idPerfil,
        'ID_PERFIL_INVALIDO'
    );

    // Verificar propiedad y desbloqueo

    const [perfiles] = await pool.execute(`
        SELECT
            pp.id_perfil,
            pp.id_usuario,
            pp.id_pj,
            pp.mote,
            p.nombre
        FROM perfil_personaje pp
        INNER JOIN personajes p
            ON pp.id_pj = p.id_pj
        INNER JOIN usuario_personaje up
            ON pp.id_usuario = up.id_usuario
            AND pp.id_pj = up.id_pj
        WHERE pp.id_perfil = ?
            AND pp.id_usuario = ?
            AND p.activo = 1
    `, [perfil, usuario]);

    if (perfiles.length === 0) {
        throw new Error('PERFIL_NO_DISPONIBLE');
    }

    // Consultar ataques equipados

    const [ataques] = await pool.execute(`
        SELECT
            pa.posicion,
            ${CAMPOS_ATAQUE},

            CASE
                WHEN a.activo = 1
                    AND e.activo = 1
                    AND EXISTS (
                        SELECT 1
                        FROM personaje_ataque pja
                        WHERE pja.id_pj = pp.id_pj
                            AND pja.id_ataque = a.id_ataque
                    )
                THEN 1
                ELSE 0
            END AS disponible

        FROM perfil_ataque pa

        INNER JOIN perfil_personaje pp
            ON pa.id_perfil = pp.id_perfil

        INNER JOIN ataques a
            ON pa.id_ataque = a.id_ataque

        INNER JOIN elementos e
            ON a.id_elemento = e.id_elemento

        WHERE pa.id_perfil = ?
            AND pp.id_usuario = ?

        ORDER BY pa.posicion

    `, [perfil, usuario]);

    const ataquesFormateados = ataques.map(ataque => ({

        ...formatearAtaque(ataque),

        disponible: Boolean(ataque.disponible)

    }));

    // Crear las cuatro posiciones del perfil

    const posiciones = Array.from(
        { length: 4 },
        (_, indice) => {

            const posicion = indice + 1;

            const ataque = ataquesFormateados.find(
                a => a.posicion === posicion
            );

            return {
                posicion,
                ataque: ataque || null
            };
        }
    );

    const totalDisponibles = ataquesFormateados.filter(
        ataque => ataque.disponible
    ).length;

    return {

        perfil: perfiles[0],

        total_equipados: ataquesFormateados.length,

        total_disponibles: totalDisponibles,

        configuracion_completa:
            totalDisponibles === 4,

        posiciones

    };
}

// ==================================================
// 4. CONFIGURAR ATAQUES DE UN PERFIL
// ==================================================

async function configurarAtaquesPerfil(
    idUsuario,
    idPerfil,
    ataques
) {

    const usuario = validarId(
        idUsuario,
        'ID_USUARIO_INVALIDO'
    );

    const perfil = validarId(
        idPerfil,
        'ID_PERFIL_INVALIDO'
    );

    // Validar cantidad de ataques

    if (
        !Array.isArray(ataques) ||
        ataques.length !== 4
    ) {
        throw new Error('CANTIDAD_ATAQUES_INVALIDA');
    }

    // Validar identificadores

    const idsAtaques = ataques.map(id => {

        if (typeof id !== 'number') {
            throw new Error('ID_ATAQUE_INVALIDO');
        }

        return validarId(
            id,
            'ID_ATAQUE_INVALIDO'
        );
    });

    // Validar ataques duplicados

    if (new Set(idsAtaques).size !== 4) {
        throw new Error('ATAQUES_DUPLICADOS');
    }

    const conexion = await pool.getConnection();

    try {

        await conexion.beginTransaction();

        // Verificar propiedad del perfil,
        // desbloqueo y disponibilidad del personaje

        const [perfiles] = await conexion.execute(`
            SELECT
                pp.id_perfil,
                pp.id_usuario,
                pp.id_pj,
                p.nombre
            FROM perfil_personaje pp

            INNER JOIN personajes p
                ON pp.id_pj = p.id_pj

            INNER JOIN usuario_personaje up
                ON pp.id_usuario = up.id_usuario
                AND pp.id_pj = up.id_pj

            WHERE pp.id_perfil = ?
                AND pp.id_usuario = ?
                AND p.activo = 1

            FOR UPDATE

        `, [perfil, usuario]);

        if (perfiles.length === 0) {
            throw new Error('PERFIL_NO_DISPONIBLE');
        }

        const datosPerfil = perfiles[0];

        // Comprobar participación activa

        const [partidasActivas] = await conexion.execute(`
            SELECT id_partida
            FROM partida_jugador
            WHERE id_usuario = ?
                AND estado_participacion = 'ACTIVO'
            LIMIT 1
        `, [usuario]);

        if (partidasActivas.length > 0) {
            throw new Error('USUARIO_EN_PARTIDA');
        }

        // Verificar que los cuatro ataques
        // sean compatibles con el personaje

        const [ataquesDisponibles] =
            await conexion.execute(`

                SELECT a.id_ataque

                FROM personaje_ataque pa

                INNER JOIN ataques a
                    ON pa.id_ataque = a.id_ataque

                INNER JOIN elementos e
                    ON a.id_elemento = e.id_elemento

                WHERE pa.id_pj = ?
                    AND a.activo = 1
                    AND e.activo = 1
                    AND a.id_ataque IN (?, ?, ?, ?)

            `, [
                datosPerfil.id_pj,
                ...idsAtaques
            ]);

        // Identificar ataques no disponibles

        const disponibles = new Set(
            ataquesDisponibles.map(
                ataque => ataque.id_ataque
            )
        );

        const noDisponibles = idsAtaques.filter(
            id => !disponibles.has(id)
        );

        if (noDisponibles.length > 0) {

            const error = new Error(
                'ATAQUES_NO_DISPONIBLES'
            );

            error.detalles = {
                ataques_no_disponibles: noDisponibles
            };

            throw error;
        }

        // Eliminar la configuración anterior

        await conexion.execute(`
            DELETE FROM perfil_ataque
            WHERE id_perfil = ?
        `, [perfil]);

        // Registrar la nueva configuración

        for (
            let indice = 0;
            indice < idsAtaques.length;
            indice++
        ) {

            const posicion = indice + 1;
            const idAtaque = idsAtaques[indice];

            await conexion.execute(`
                INSERT INTO perfil_ataque (
                    id_perfil,
                    posicion,
                    id_ataque
                )
                VALUES (?, ?, ?)
            `, [
                perfil,
                posicion,
                idAtaque
            ]);
        }

        // Actualizar fecha de modificación

        await conexion.execute(`
            UPDATE perfil_personaje
            SET fecha_actualizacion = CURRENT_TIMESTAMP
            WHERE id_perfil = ?
        `, [perfil]);

        // Confirmar cambios

        await conexion.commit();

    } catch (error) {

        await conexion.rollback();

        throw error;

    } finally {

        conexion.release();
    }

    // Devolver la configuración actualizada

    return obtenerAtaquesPerfil(
        usuario,
        perfil
    );
}

async function obtenerAtaquesFavoritos(idUsuario) {

    const usuario = validarId(
        idUsuario,
        'ID_USUARIO_INVALIDO'
    );

    const [ataques] = await pool.execute(`
        SELECT
            ${CAMPOS_ATAQUE},
            uaf.fecha_agregado

        FROM usuario_ataque_favorito uaf

        INNER JOIN ataques a
            ON uaf.id_ataque = a.id_ataque

        INNER JOIN elementos e
            ON a.id_elemento = e.id_elemento

        WHERE uaf.id_usuario = ?
            AND a.activo = 1
            AND e.activo = 1

        ORDER BY
            uaf.fecha_agregado DESC,
            a.nombre ASC

    `, [
        usuario
    ]);

    return ataques.map(formatearAtaque);

}

async function agregarAtaqueFavorito(
    idUsuario,
    idAtaque
) {

    const usuario = validarId(
        idUsuario,
        'ID_USUARIO_INVALIDO'
    );

    const ataque = validarId(
        idAtaque,
        'ID_ATAQUE_INVALIDO'
    );

    const [ataques] = await pool.execute(`
        SELECT
            a.id_ataque,
            a.nombre

        FROM ataques a

        INNER JOIN elementos e
            ON a.id_elemento = e.id_elemento

        WHERE a.id_ataque = ?
            AND a.activo = 1
            AND e.activo = 1

    `, [
        ataque
    ]);

    if (ataques.length === 0) {
        throw new Error(
            'ATAQUE_NO_DISPONIBLE'
        );
    }

    try {

        await pool.execute(`
            INSERT INTO usuario_ataque_favorito (
                id_usuario,
                id_ataque
            )
            VALUES (?, ?)

        `, [
            usuario,
            ataque
        ]);

    } catch (error) {

        if (error.code === 'ER_DUP_ENTRY') {

            throw new Error(
                'ATAQUE_YA_ES_FAVORITO'
            );

        }

        throw error;

    }

    return {
        id_ataque: ataque,
        nombre: ataques[0].nombre,
        favorito: true
    };

}

async function eliminarAtaqueFavorito(
    idUsuario,
    idAtaque
) {

    const usuario = validarId(
        idUsuario,
        'ID_USUARIO_INVALIDO'
    );

    const ataque = validarId(
        idAtaque,
        'ID_ATAQUE_INVALIDO'
    );

    const [resultado] = await pool.execute(`
        DELETE FROM usuario_ataque_favorito

        WHERE id_usuario = ?
            AND id_ataque = ?

    `, [
        usuario,
        ataque
    ]);

    if (resultado.affectedRows === 0) {

        throw new Error(
            'ATAQUE_NO_ES_FAVORITO'
        );

    }

    return {
        id_ataque: ataque,
        favorito: false
    };

}

// ==================================================
// EXPORTACIONES
// ==================================================

module.exports = {

    obtenerCatalogoAtaques,
    obtenerAtaquesPersonaje,
    obtenerAtaquesPerfil,
    configurarAtaquesPerfil,
    obtenerAtaquesFavoritos,
    agregarAtaqueFavorito,
    eliminarAtaqueFavorito

};