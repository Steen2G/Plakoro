const test = require('node:test');
const assert = require('node:assert/strict');

const {
    ErrorProfileGuard,
    usuarioEnPartidaActiva,
    verificarUsuarioSinPartidaActiva
} = require('../utils/ProfileGuard');

// Simulación de una conexión MySQL.
function crearConexion(partidas = []) {
    const consultas = [];

    return {
        consultas,

        async execute(sql, parametros) {
            consultas.push({ sql, parametros });

            const idUsuario = parametros[0];

            const resultados = partidas.filter(partida =>
                partida.id_usuario === idUsuario &&
                ['PREPARACION', 'EN_CURSO'].includes(
                    partida.estado
                )
            );

            return [
                resultados.slice(0, 1),
                []
            ];
        }
    };
}

// A01. Usuario sin partidas.
test('A01 - Usuario sin partidas', async () => {
    const conexion = crearConexion();

    assert.equal(
        await usuarioEnPartidaActiva(1, conexion),
        false
    );
});

// A02. Partida en preparación.
test('A02 - Partida PREPARACION', async () => {
    const conexion = crearConexion([
        {
            id_usuario: 1,
            estado: 'PREPARACION'
        }
    ]);

    assert.equal(
        await usuarioEnPartidaActiva(1, conexion),
        true
    );
});

// A03. Partida en curso.
test('A03 - Partida EN_CURSO', async () => {
    const conexion = crearConexion([
        {
            id_usuario: 1,
            estado: 'EN_CURSO'
        }
    ]);

    assert.equal(
        await usuarioEnPartidaActiva(1, conexion),
        true
    );
});

// A04. Partida finalizada.
test('A04 - Partida FINALIZADA', async () => {
    const conexion = crearConexion([
        {
            id_usuario: 1,
            estado: 'FINALIZADA'
        }
    ]);

    assert.equal(
        await usuarioEnPartidaActiva(1, conexion),
        false
    );
});

// A05. Partida cancelada.
test('A05 - Partida CANCELADA', async () => {
    const conexion = crearConexion([
        {
            id_usuario: 1,
            estado: 'CANCELADA'
        }
    ]);

    assert.equal(
        await usuarioEnPartidaActiva(1, conexion),
        false
    );
});

// A06. Usuario desconectado.
test('A06 - Usuario desconectado', async () => {
    const conexion = crearConexion([
        {
            id_usuario: 1,
            estado: 'EN_CURSO',
            conectado: 0
        }
    ]);

    assert.equal(
        await usuarioEnPartidaActiva(1, conexion),
        true
    );
});

// A07. Estado de participación DESCONEXION.
test('A07 - Participacion DESCONEXION', async () => {
    const conexion = crearConexion([
        {
            id_usuario: 1,
            estado: 'EN_CURSO',
            estado_participacion: 'DESCONEXION'
        }
    ]);

    assert.equal(
        await usuarioEnPartidaActiva(1, conexion),
        true
    );
});

// A08. Otro estado de participación.
test('A08 - Participacion ABANDONO', async () => {
    const conexion = crearConexion([
        {
            id_usuario: 1,
            estado: 'EN_CURSO',
            estado_participacion: 'ABANDONO'
        }
    ]);

    assert.equal(
        await usuarioEnPartidaActiva(1, conexion),
        true
    );
});

// A09. Varias partidas, una activa.
test('A09 - Multiples partidas con una activa', async () => {
    const conexion = crearConexion([
        { id_usuario: 1, estado: 'FINALIZADA' },
        { id_usuario: 1, estado: 'CANCELADA' },
        { id_usuario: 1, estado: 'EN_CURSO' }
    ]);

    assert.equal(
        await usuarioEnPartidaActiva(1, conexion),
        true
    );
});

// A10. Únicamente partidas terminadas.
test('A10 - Unicamente partidas terminadas', async () => {
    const conexion = crearConexion([
        { id_usuario: 1, estado: 'FINALIZADA' },
        { id_usuario: 1, estado: 'CANCELADA' }
    ]);

    assert.equal(
        await usuarioEnPartidaActiva(1, conexion),
        false
    );
});

// A11. Partida perteneciente a otro usuario.
test('A11 - Partida de otro usuario', async () => {
    const conexion = crearConexion([
        {
            id_usuario: 2,
            estado: 'EN_CURSO'
        }
    ]);

    assert.equal(
        await usuarioEnPartidaActiva(1, conexion),
        false
    );
});

// A12. Bloqueo independiente del perfil.
test('A12 - Bloqueo global por usuario', async () => {
    const conexion = crearConexion([
        {
            id_usuario: 1,
            id_perfil: 5,
            estado: 'EN_CURSO'
        }
    ]);

    assert.equal(
        await usuarioEnPartidaActiva(1, conexion),
        true
    );

    const { sql } = conexion.consultas[0];

    assert.doesNotMatch(sql, /\bid_perfil\b/i);
    assert.doesNotMatch(sql, /\bid_pj\b/i);
});

// A13. Consulta parametrizada.
test('A13 - Consulta SQL parametrizada', async () => {
    const conexion = crearConexion();

    await usuarioEnPartidaActiva(25, conexion);

    const consulta = conexion.consultas[0];

    assert.match(
        consulta.sql,
        /j\.id_usuario\s*=\s*\?/i
    );

    assert.deepEqual(
        consulta.parametros,
        [25]
    );

    assert.match(
        consulta.sql,
        /p\.estado\s+IN\s*\(\s*'PREPARACION'\s*,\s*'EN_CURSO'\s*\)/i
    );

    assert.match(
        consulta.sql,
        /JOIN\s+partidas\s+p/i
    );

    assert.match(
        consulta.sql,
        /FOR\s+UPDATE/i
    );
});

// A14. Uso de la conexión proporcionada.
test('A14 - Conexion proporcionada', async () => {
    const conexion = crearConexion();

    await usuarioEnPartidaActiva(1, conexion);

    assert.equal(
        conexion.consultas.length,
        1
    );
});

// A15. Ausencia de escrituras.
test('A15 - Sin operaciones de escritura', async () => {
    const conexion = crearConexion();

    await usuarioEnPartidaActiva(1, conexion);

    const { sql } = conexion.consultas[0];

    assert.match(sql, /^\s*SELECT\b/i);

    assert.doesNotMatch(
        sql,
        /\b(INSERT|DELETE|REPLACE|ALTER|DROP|TRUNCATE)\b/i
    );

    assert.doesNotMatch(
        sql.replace(/\bFOR\s+UPDATE\b/gi, ''),
        /\bUPDATE\b/i
    );
});

// A16. Sin gestión propia de transacciones.
test('A16 - Sin gestion de transacciones', async () => {
    const conexion = crearConexion();

    conexion.beginTransaction = async () => {
        assert.fail('No debe iniciar transacciones');
    };

    conexion.commit = async () => {
        assert.fail('No debe ejecutar COMMIT');
    };

    conexion.rollback = async () => {
        assert.fail('No debe ejecutar ROLLBACK');
    };

    await usuarioEnPartidaActiva(1, conexion);

    await verificarUsuarioSinPartidaActiva(
        1,
        conexion
    );
});

// A17. Sin liberar conexiones ajenas.
test('A17 - Sin liberar conexiones', async () => {
    const conexion = crearConexion();

    conexion.release = () => {
        assert.fail('No debe liberar la conexion');
    };

    conexion.end = async () => {
        assert.fail('No debe cerrar la conexion');
    };

    await usuarioEnPartidaActiva(1, conexion);

    await verificarUsuarioSinPartidaActiva(
        1,
        conexion
    );
});

// A18. Error de dominio.
test('A18 - Error USUARIO_EN_PARTIDA', async () => {
    const conexion = crearConexion([
        {
            id_usuario: 1,
            estado: 'EN_CURSO'
        }
    ]);

    await assert.rejects(
        verificarUsuarioSinPartidaActiva(
            1,
            conexion
        ),
        error => {
            assert.ok(
                error instanceof ErrorProfileGuard
            );

            assert.equal(
                error.code,
                'USUARIO_EN_PARTIDA'
            );

            assert.equal(
                error.message,
                'USUARIO_EN_PARTIDA'
            );

            return true;
        }
    );
});

// A19. Error de infraestructura.
test('A19 - Error de infraestructura', async () => {
    const errorOriginal = new Error('ECONNRESET');

    const conexion = {
        async execute() {
            throw errorOriginal;
        }
    };

    await assert.rejects(
        usuarioEnPartidaActiva(1, conexion),
        error => error === errorOriginal
    );

    await assert.rejects(
        verificarUsuarioSinPartidaActiva(
            1,
            conexion
        ),
        error => error === errorOriginal
    );
});

// A20. Independencia del estado de conexión.
test('A20 - Sin filtros de conectividad', async () => {
    const conexion = crearConexion();

    await usuarioEnPartidaActiva(1, conexion);

    const { sql } = conexion.consultas[0];

    assert.doesNotMatch(
        sql,
        /\bconectado\b/i
    );

    assert.doesNotMatch(
        sql,
        /\bestado_participacion\b/i
    );
});