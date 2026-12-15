const bcrypt = require('bcrypt');
const pool = require('../database/connection');
const DiceService = require('./DiceService');

// Registrar un nuevo usuario
async function registrarUsuario(datos) {

    const { nombre_usuario, correo, password } = datos ?? {};

    // Validar que los campos sean cadenas
    if (
        typeof nombre_usuario !== 'string' ||
        typeof correo !== 'string' ||
        typeof password !== 'string'
    ) {
        throw new Error('DATOS_INVALIDOS');
    }

    // Normalizar datos
    const nombre = nombre_usuario.trim();
    const email = correo.trim().toLowerCase();

    // Validar nombre de usuario
    if (nombre.length < 3 || nombre.length > 30) {
        throw new Error('NOMBRE_INVALIDO');
    }

    // Validar correo
    const expresionCorreo = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (
        email.length === 0 ||
        email.length > 120 ||
        !expresionCorreo.test(email)
    ) {
        throw new Error('CORREO_INVALIDO');
    }

    // Validar contraseña
    if (password.length < 8 || Buffer.byteLength(password) > 72) {
        throw new Error('PASSWORD_INVALIDA');
    }

    let conexion;
    let transaccionIniciada = false;

    try {

        conexion = await pool.getConnection();

        await conexion.query('SET TRANSACTION ISOLATION LEVEL READ COMMITTED');
        await conexion.beginTransaction();
        transaccionIniciada = true;

        // Buscar el rol JUGADOR
        const [roles] = await conexion.execute(
            `SELECT id_rol
             FROM roles
             WHERE nombre_rol = ?`,
            ['JUGADOR']
        );

        if (roles.length === 0) {
            throw new Error('ROL_JUGADOR_NO_EXISTE');
        }

        // Generar hash de contraseña
        const passwordHash = await bcrypt.hash(password, 12);

        // Insertar usuario
        const [resultadoUsuario] = await conexion.execute(
            `INSERT INTO usuarios
                (nombre_usuario, correo, password_hash)
             VALUES (?, ?, ?)`,
            [nombre, email, passwordHash]
        );

        const idUsuario = resultadoUsuario.insertId;
        const idRol = roles[0].id_rol;

        // Asignar rol JUGADOR
        await conexion.execute(
            `INSERT INTO usuario_rol
                (id_usuario, id_rol)
             VALUES (?, ?)`,
            [idUsuario, idRol]
        );


        // Bloquear antes de los desbloqueos para evitar convertir bloqueos
        // compartidos de las claves foráneas en exclusivos al inicializar.
        const [personajes] = await conexion.execute(
            `SELECT id_pj
            FROM personajes
            WHERE nombre IN (?, ?, ?)
            AND activo = 1
            ORDER BY id_pj FOR SHARE`,
            ['Venusaur', 'Charizard', 'Blastoise']
        );

        // Comprobar que los tres personajes estén disponibles
        if (personajes.length !== 3) {
            throw new Error('PERSONAJES_INICIALES_NO_CONFIGURADOS');
        }

        // Desbloquear los personajes y crear sus perfiles
        const perfiles = [];
        for (const personaje of personajes) {

            // Registrar el personaje desbloqueado
            await conexion.execute(
                `INSERT INTO usuario_personaje
                    (id_usuario, id_pj)
                VALUES (?, ?)`,
                [idUsuario, personaje.id_pj]
            );

            // Crear el perfil inicial del personaje
            const [resultadoPerfil] = await conexion.execute(
                `INSERT INTO perfil_personaje
                    (id_usuario, id_pj)
                VALUES (?, ?)`,
                [idUsuario, personaje.id_pj]
            );
            perfiles.push(resultadoPerfil.insertId);
        }

        try {
            for (const idPerfil of perfiles) {
                const resultado = await DiceService.inicializarDadosPerfil(
                    idUsuario, idPerfil, conexion
                );
                if (resultado?.configuracion_completa !== true) {
                    throw new Error('PERFIL_DADOS_INCOMPLETO');
                }
            }
        } catch (cause) {
            throw new Error('INICIALIZACION_DADOS_FALLIDA', { cause });
        }

        // Confirmar transacción
        await conexion.commit();
        transaccionIniciada = false;

        return {
            id_usuario: idUsuario,
            nombre_usuario: nombre,
            correo: email
        };

    } catch (error) {

        if (transaccionIniciada && conexion) {
            await conexion.rollback();
        }

        // Identificar registros duplicados
        if (error.code === 'ER_DUP_ENTRY') {

            const mensaje = error.sqlMessage || '';

            if (mensaje.includes('nombre_usuario')) {
                throw new Error('NOMBRE_USUARIO_EXISTENTE');
            }

            if (mensaje.includes('correo')) {
                throw new Error('CORREO_EXISTENTE');
            }

            throw new Error('REGISTRO_DUPLICADO');
        }

        throw error;

    } finally {

        if (conexion) {
            conexion.release();
        }
    }
}


// Iniciar sesión
async function iniciarSesion(datos) {

    const { identificador, password } = datos ?? {};

    // Validar datos recibidos
    if (
        typeof identificador !== 'string' ||
        typeof password !== 'string' ||
        identificador.trim() === '' ||
        identificador.length > 120 || password.length === 0 || Buffer.byteLength(password) > 72
    ) {
        throw new Error('CREDENCIALES_INVALIDAS');
    }

    const valor = identificador.trim();

    // Buscar usuario por nombre o correo
    const [usuarios] = await pool.execute(
        `SELECT
            id_usuario,
            nombre_usuario,
            correo,
            password_hash,
            estado
         FROM usuarios
         WHERE nombre_usuario = ? OR correo = ?
         LIMIT 1`,
        [valor, valor.toLowerCase()]
    );

    // No revelar si el usuario existe
    if (usuarios.length === 0) {
        throw new Error('CREDENCIALES_INVALIDAS');
    }

    const usuario = usuarios[0];

    // Verificar contraseña
    const passwordCorrecta = await bcrypt.compare(
        password,
        usuario.password_hash
    );

    if (!passwordCorrecta) {
        throw new Error('CREDENCIALES_INVALIDAS');
    }

    // Verificar estado de la cuenta
    if (usuario.estado !== 'ACTIVO') {
        throw new Error('USUARIO_SUSPENDIDO');
    }

    // Consultar roles del usuario
    const [roles] = await pool.execute(
        `SELECT r.nombre_rol
         FROM usuario_rol ur
         INNER JOIN roles r
            ON ur.id_rol = r.id_rol
         WHERE ur.id_usuario = ?`,
        [usuario.id_usuario]
    );

    return {
        id_usuario: usuario.id_usuario,
        nombre_usuario: usuario.nombre_usuario,
        correo: usuario.correo,
        roles: roles.map(rol => rol.nombre_rol)
    };
}


 // Consultar personajes desbloqueados de un usuario
async function obtenerPersonajesUsuario(idUsuario) {

    const [personajes] = await pool.execute(
        `SELECT
            p.id_pj,
            p.nombre,
            p.descripcion,
            p.imagen,
            p.sprite,
            e.id_elemento,
            e.nombre AS elemento,
            e.codigo AS codigo_elemento,
            pp.id_perfil,
            pp.mote,
            ed.id_elemento AS id_debilidad,
            ed.nombre AS debilidad,
            ed.codigo AS codigo_debilidad
        FROM usuario_personaje up
        INNER JOIN personajes p
            ON up.id_pj = p.id_pj
        INNER JOIN elementos e
            ON p.id_elemento = e.id_elemento
        INNER JOIN perfil_personaje pp
            ON pp.id_usuario = up.id_usuario
            AND pp.id_pj = up.id_pj
        LEFT JOIN personaje_debilidad pd
            ON p.id_pj = pd.id_pj
        LEFT JOIN elementos ed
            ON pd.id_elemento = ed.id_elemento
        WHERE up.id_usuario = ?
            AND p.activo = 1
        ORDER BY p.id_pj`,
        [idUsuario]
    );

    return personajes;
}

module.exports = {
    registrarUsuario,
    iniciarSesion,
    obtenerPersonajesUsuario
};
