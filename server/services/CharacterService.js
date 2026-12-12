const pool = require('../database/connection');

const {
    validarTexto
} = require('./ModerationService');

// Actualizar el mote de un personaje
async function actualizarMote(idUsuario, idPersonaje, mote) {

    idPersonaje = Number(idPersonaje);

    // Validar identificador del personaje
    if (
        !Number.isSafeInteger(idPersonaje) ||
        idPersonaje <= 0
    ) {
        throw new Error('PERSONAJE_INVALIDO');
    }

    // Validar el mote
    if (mote !== null) {

        if (typeof mote !== 'string') {
            throw new Error('MOTE_INVALIDO');
        }

        mote = mote.trim();

        if (
            Array.from(mote).length < 1 ||
            Array.from(mote).length > 60
        ) {
            throw new Error('LONGITUD_MOTE_INVALIDA');
        }
    }

    // Comprobar propiedad y disponibilidad del personaje
    const [perfiles] = await pool.execute(
        `SELECT
            pp.id_perfil,
            pp.id_pj,
            p.nombre,
            pp.mote
         FROM perfil_personaje pp
         INNER JOIN personajes p
            ON pp.id_pj = p.id_pj
         INNER JOIN usuario_personaje up
            ON up.id_usuario = pp.id_usuario
            AND up.id_pj = pp.id_pj
         WHERE pp.id_usuario = ?
           AND pp.id_pj = ?
           AND p.activo = 1`,
        [idUsuario, idPersonaje]
    );

    if (perfiles.length === 0) {
        throw new Error('PERSONAJE_NO_DISPONIBLE');
    }

    const perfil = perfiles[0];

    // Consultar el servicio de moderación
    if (mote !== null) {

        const permitido = await validarTexto(mote);

        if (!permitido) {
            throw new Error('MOTE_PROHIBIDO');
        }
    }

    // Actualizar el mote
    const [resultado] = await pool.execute(
        `UPDATE perfil_personaje pp
         INNER JOIN personajes p
            ON pp.id_pj = p.id_pj
         INNER JOIN usuario_personaje up
            ON up.id_usuario = pp.id_usuario
            AND up.id_pj = pp.id_pj
         SET pp.mote = ?
         WHERE pp.id_perfil = ?
           AND pp.id_usuario = ?
           AND p.activo = 1`,
        [
            mote,
            perfil.id_perfil,
            idUsuario
        ]
    );

    if (resultado.affectedRows === 0) {
        throw new Error('PERSONAJE_NO_DISPONIBLE');
    }

    // Devolver información actualizada
    return {
        id_perfil: perfil.id_perfil,
        id_pj: perfil.id_pj,
        nombre: perfil.nombre,
        mote: mote,
        nombre_visible: mote ?? perfil.nombre
    };
}

async function obtenerCatalogoPersonajes(idUsuario) {

    const [personajes] = await pool.execute(`
        SELECT
            p.id_pj,
            p.nombre,
            p.descripcion,
            p.imagen,
            p.sprite,

            e.id_elemento,
            e.nombre AS elemento,
            e.codigo AS codigo_elemento,

            ed.id_elemento AS id_debilidad,
            ed.nombre AS debilidad,
            ed.codigo AS codigo_debilidad,

            CASE
                WHEN up.id_usuario IS NOT NULL THEN 1
                ELSE 0
            END AS desbloqueado,

            pp.id_perfil,
            pp.mote,

            COALESCE(
                pp.mote,
                p.nombre
            ) AS nombre_visible

        FROM personajes p

        INNER JOIN elementos e
            ON p.id_elemento = e.id_elemento

        LEFT JOIN personaje_debilidad pd
            ON p.id_pj = pd.id_pj

        LEFT JOIN elementos ed
            ON pd.id_elemento = ed.id_elemento

        LEFT JOIN usuario_personaje up
            ON p.id_pj = up.id_pj
            AND up.id_usuario = ?

        LEFT JOIN perfil_personaje pp
            ON pp.id_pj = up.id_pj
            AND pp.id_usuario = up.id_usuario

        WHERE p.activo = 1

        ORDER BY p.nombre

    `, [
        idUsuario
    ]);

    return personajes.map(personaje => ({
        ...personaje,
        desbloqueado: Boolean(personaje.desbloqueado)
    }));

}

module.exports = {
    actualizarMote,
    obtenerCatalogoPersonajes
};