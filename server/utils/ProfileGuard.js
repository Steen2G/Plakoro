/**
 * PLAKORO - ProfileGuard
 *
 * Validación compartida de disponibilidad
 * para modificar configuraciones personales.
 */

class ErrorProfileGuard extends Error {
    constructor(codigo) {
        super(codigo);
        this.name = 'ErrorProfileGuard';
        this.code = codigo;
    }
}

/**
 * Determina si un usuario participa en una
 * partida que impide modificar sus perfiles.
 */
async function usuarioEnPartidaActiva(
    idUsuario,
    conexion
) {
    const [partidas] = await conexion.execute(`
        SELECT j.id_partida

        FROM partida_jugador j

        INNER JOIN partidas p
            ON p.id_partida = j.id_partida

        WHERE j.id_usuario = ?
            AND p.estado IN (
                'PREPARACION', 'EN_CURSO'
            )

        LIMIT 1
        FOR UPDATE
    `, [idUsuario]);

    return partidas.length > 0;
}

/**
 * Impide modificar configuraciones cuando
 * el usuario participa en una partida activa.
 */
async function verificarUsuarioSinPartidaActiva(
    idUsuario,
    conexion
) {
    const bloqueado = await usuarioEnPartidaActiva(
        idUsuario,
        conexion
    );

    if (bloqueado) {
        throw new ErrorProfileGuard(
            'USUARIO_EN_PARTIDA'
        );
    }
}

module.exports = {
    ErrorProfileGuard,
    usuarioEnPartidaActiva,
    verificarUsuarioSinPartidaActiva
};