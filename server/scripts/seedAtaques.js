require('dotenv').config();

const fs = require('fs/promises');
const path = require('path');
const pool = require('../database/connection');

const DIRECTORIO_ATAQUES = path.resolve(
    __dirname,
    '../../database/ataques'
);

const ORIENTACIONES_VALIDAS = new Set([
    'DE_PIE',
    'DE_CABEZA',
    'LADO_IZQUIERDO',
    'LADO_DERECHO',
    'BOCA_ARRIBA',
    'BOCA_ABAJO'
]);

const TIPOS_ATAQUE = new Set([
    'DANIO',
    'EFECTO'
]);

const ESTADOS_VALIDOS = new Set([
    'PARALISIS',
    'QUEMADO',
    'ENVENENADO',
    'DORMIDO',
    'CONFUNDIDO',
    'DRENADORAS',
    'ACUAARO'
]);


// ==================================================
// FUNCIONES AUXILIARES
// ==================================================

function esObjeto(valor) {
    return valor !== null
        && typeof valor === 'object'
        && !Array.isArray(valor);
}


function esEnteroPositivo(valor) {
    return Number.isSafeInteger(valor) && valor > 0;
}


function normalizarNombre(nombre) {
    return nombre
        .trim()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();
}


function convertirJSON(valor) {
    return valor === null
        ? null
        : JSON.stringify(valor);
}


function validarTextoOpcional(valor, longitudMaxima) {
    return valor === null || (
        typeof valor === 'string'
        && [...valor].length <= longitudMaxima
    );
}


// ==================================================
// VALIDACION DE RESTRICCIONES
// ==================================================

function validarRestricciones(restricciones, nombre) {

    if (restricciones === null) {
        return;
    }

    if (
        !Array.isArray(restricciones)
        || restricciones.length === 0
    ) {
        throw new Error(
            `${nombre}: restricciones debe ser null o un arreglo no vacío.`
        );
    }

    const tiposRegistrados = new Set();

    for (const restriccion of restricciones) {

        if (
            !esObjeto(restriccion)
            || typeof restriccion.tipo !== 'string'
        ) {
            throw new Error(
                `${nombre}: restricción inválida.`
            );
        }

        if (tiposRegistrados.has(restriccion.tipo)) {
            throw new Error(
                `${nombre}: restricción duplicada: ${restriccion.tipo}`
            );
        }

        tiposRegistrados.add(restriccion.tipo);

        switch (restriccion.tipo) {

            case 'LIMITE_USOS':

                if (
                    !esEnteroPositivo(
                        restriccion.max_usos_por_partida
                    )
                    || restriccion.contabilizar_uso
                        !== 'EJECUCION_EXITOSA'
                ) {
                    throw new Error(
                        `${nombre}: límite de usos inválido.`
                    );
                }

                break;


            case 'RETROCESO':

                if (
                    restriccion.objetivo !== 'PROPIO'
                    || !esEnteroPositivo(restriccion.cantidad)
                ) {
                    throw new Error(
                        `${nombre}: retroceso inválido.`
                    );
                }

                break;


            default:

                if (ESTADOS_VALIDOS.has(restriccion.tipo)) {

                    if (
                        !['PROPIO', 'RIVAL'].includes(
                            restriccion.objetivo
                        )
                    ) {
                        throw new Error(
                            `${nombre}: objetivo de estado inválido.`
                        );
                    }

                } else {

                    throw new Error(
                        `${nombre}: restricción no reconocida: `
                        + restriccion.tipo
                    );

                }

        }

    }

}


// ==================================================
// VALIDACION GENERAL DE ATAQUES
// ==================================================

function validarAtaque(ataque, archivo) {

    if (!esObjeto(ataque)) {
        throw new Error(
            `${archivo}: se encontró un ataque inválido.`
        );
    }

    const nombre = ataque.nombre;

    if (
        typeof nombre !== 'string'
        || nombre.trim() === ''
        || [...nombre].length > 80
    ) {
        throw new Error(
            `${archivo}: nombre de ataque inválido.`
        );
    }

    if (
        typeof ataque.codigo_elemento !== 'string'
        || ataque.codigo_elemento.trim() === ''
    ) {
        throw new Error(
            `${nombre}: elemento inválido.`
        );
    }

    if (
        !Array.isArray(ataque.personajes)
        || ataque.personajes.length === 0
        || ataque.personajes.some(
            personaje =>
                typeof personaje !== 'string'
                || personaje.trim() === ''
        )
    ) {
        throw new Error(
            `${nombre}: personajes compatibles inválidos.`
        );
    }

    const personajesNormalizados =
        ataque.personajes.map(normalizarNombre);

    if (
        new Set(personajesNormalizados).size
        !== ataque.personajes.length
    ) {
        throw new Error(
            `${nombre}: personajes compatibles duplicados.`
        );
    }

    if (
        !Number.isSafeInteger(ataque.dano_base)
        || ataque.dano_base < 0
        || ataque.dano_base > 2147483647
    ) {
        throw new Error(
            `${nombre}: daño base inválido.`
        );
    }

    if (!TIPOS_ATAQUE.has(ataque.tipo)) {
        throw new Error(
            `${nombre}: tipo de ataque inválido.`
        );
    }

    if (
        ataque.tipo === 'EFECTO'
        && ataque.dano_base !== 0
    ) {
        throw new Error(
            `${nombre}: un ataque de efecto debe tener daño base 0.`
        );
    }

    if (
        !esObjeto(ataque.costo_energetico)
        || Object.keys(ataque.costo_energetico).length === 0
    ) {
        throw new Error(
            `${nombre}: coste energético inválido.`
        );
    }

    for (
        const [elemento, cantidad]
        of Object.entries(ataque.costo_energetico)
    ) {

        if (
            elemento.trim() === ''
            || !esEnteroPositivo(cantidad)
        ) {
            throw new Error(
                `${nombre}: cantidad de energía inválida.`
            );
        }

    }


    // Validar orientaciones y efecto principal

    const orientaciones = ataque.orientaciones_efecto;
    const efecto = ataque.configuracion_efecto;

    if (
        (orientaciones === null)
        !== (efecto === null)
    ) {
        throw new Error(
            `${nombre}: las orientaciones y el efecto deben coexistir.`
        );
    }

    if (orientaciones !== null) {

        if (
            !Array.isArray(orientaciones)
            || orientaciones.length === 0
            || orientaciones.some(
                orientacion =>
                    !ORIENTACIONES_VALIDAS.has(orientacion)
            )
        ) {
            throw new Error(
                `${nombre}: orientaciones inválidas.`
            );
        }

        if (
            new Set(orientaciones).size
            !== orientaciones.length
        ) {
            throw new Error(
                `${nombre}: orientaciones duplicadas.`
            );
        }

        if (
            !esObjeto(efecto)
            || typeof efecto.tipo !== 'string'
            || efecto.tipo.trim() === ''
        ) {
            throw new Error(
                `${nombre}: efecto principal inválido.`
            );
        }

    }


    // Validar restricciones independientes

    validarRestricciones(
        ataque.restricciones,
        nombre
    );


    // Validar atributos adicionales

    if (
        ataque.descripcion !== null
        && typeof ataque.descripcion !== 'string'
    ) {
        throw new Error(
            `${nombre}: descripción inválida.`
        );
    }

    if (!validarTextoOpcional(ataque.imagen, 255)) {
        throw new Error(
            `${nombre}: imagen inválida.`
        );
    }

    if (!validarTextoOpcional(ataque.animacion, 255)) {
        throw new Error(
            `${nombre}: animación inválida.`
        );
    }

    if (typeof ataque.activo !== 'boolean') {
        throw new Error(
            `${nombre}: atributo activo inválido.`
        );
    }

}


// ==================================================
// CARGAR CATALOGOS JSON
// ==================================================

async function cargarCatalogos() {

    const archivos = (
        await fs.readdir(DIRECTORIO_ATAQUES)
    )
        .filter(
            archivo => /^ataques_.+\.json$/i.test(archivo)
        )
        .sort();

    if (archivos.length === 0) {
        throw new Error(
            'No se encontraron catálogos de ataques.'
        );
    }

    const ataques = [];
    const nombresRegistrados = new Set();

    for (const archivo of archivos) {

        const ruta = path.join(
            DIRECTORIO_ATAQUES,
            archivo
        );

        const contenido = await fs.readFile(
            ruta,
            'utf8'
        );

        const catalogo = JSON.parse(
            contenido.replace(/^\uFEFF/, '')
        );

        if (!Array.isArray(catalogo)) {
            throw new Error(
                `${archivo}: el catálogo debe ser un arreglo.`
            );
        }

        const elementoArchivo = archivo
            .replace(/^ataques_/i, '')
            .replace(/\.json$/i, '')
            .toUpperCase();

        for (const ataque of catalogo) {

            validarAtaque(ataque, archivo);

            if (
                ataque.codigo_elemento !== elementoArchivo
            ) {
                throw new Error(
                    `${ataque.nombre}: elemento incorrecto `
                    + `para el archivo ${archivo}.`
                );
            }

            const nombreNormalizado =
                normalizarNombre(ataque.nombre);

            if (
                nombresRegistrados.has(nombreNormalizado)
            ) {
                throw new Error(
                    `Ataque duplicado: ${ataque.nombre}`
                );
            }

            nombresRegistrados.add(nombreNormalizado);

            ataques.push(ataque);

        }

        console.log(
            `Catálogo validado: ${archivo} `
            + `(${catalogo.length} ataques)`
        );

    }

    return ataques;

}


// ==================================================
// IMPORTAR ATAQUES A MYSQL
// ==================================================

async function importarAtaques() {

    let conexion;
    let transaccionIniciada = false;

    try {

        console.log(
            '\n===== IMPORTACION DE ATAQUES PLAKORO =====\n'
        );

        const ataques = await cargarCatalogos();

        conexion = await pool.getConnection();

        await conexion.beginTransaction();

        transaccionIniciada = true;


        // Obtener elementos activos

        const [elementos] = await conexion.query(`
            SELECT
                id_elemento,
                codigo
            FROM elementos
            WHERE activo = 1
        `);

        const mapaElementos = new Map(
            elementos.map(elemento => [
                elemento.codigo,
                elemento.id_elemento
            ])
        );


        // Obtener personajes activos

        const [personajes] = await conexion.query(`
            SELECT
                id_pj,
                nombre
            FROM personajes
            WHERE activo = 1
        `);

        const mapaPersonajes = new Map(
            personajes.map(personaje => [
                normalizarNombre(personaje.nombre),
                personaje.id_pj
            ])
        );


        // Contadores de importación

        let insertados = 0;
        let actualizados = 0;
        let asociacionesCreadas = 0;
        let ataquesConRestricciones = 0;


        // Procesar cada ataque

        for (const ataque of ataques) {

            const idElemento = mapaElementos.get(
                ataque.codigo_elemento
            );

            if (!idElemento) {
                throw new Error(
                    `${ataque.nombre}: elemento inexistente o inactivo.`
                );
            }


            // Validar elementos del coste energético

            for (
                const codigo
                of Object.keys(ataque.costo_energetico)
            ) {

                if (codigo === 'ELEMENTO_PROPIO') {
                    continue;
                }

                if (!mapaElementos.has(codigo)) {
                    throw new Error(
                        `${ataque.nombre}: energía desconocida: ${codigo}`
                    );
                }

            }


            // Validar personajes compatibles

            const idsPersonajes = ataque.personajes.map(
                nombre => {

                    const id = mapaPersonajes.get(
                        normalizarNombre(nombre)
                    );

                    if (!id) {
                        throw new Error(
                            `${ataque.nombre}: personaje no disponible: `
                            + nombre
                        );
                    }

                    return id;

                }
            );


            // Buscar ataque existente

            const [existentes] = await conexion.execute(`
                SELECT id_ataque
                FROM ataques
                WHERE nombre = ?
                FOR UPDATE
            `, [
                ataque.nombre
            ]);


            let idAtaque;

            const datosAtaque = [
                idElemento,
                ataque.dano_base,
                convertirJSON(ataque.costo_energetico),
                ataque.descripcion,
                ataque.tipo,
                convertirJSON(ataque.orientaciones_efecto),
                convertirJSON(ataque.configuracion_efecto),
                convertirJSON(ataque.restricciones),
                ataque.imagen,
                ataque.animacion,
                ataque.activo ? 1 : 0
            ];


            if (existentes.length > 0) {

                // Actualizar sin modificar el ID

                idAtaque = existentes[0].id_ataque;

                await conexion.execute(`
                    UPDATE ataques
                    SET
                        id_elemento = ?,
                        dano_base = ?,
                        costo_energetico = ?,
                        descripcion = ?,
                        tipo = ?,
                        orientaciones_efecto = ?,
                        configuracion_efecto = ?,
                        restricciones = ?,
                        imagen = ?,
                        animacion = ?,
                        activo = ?
                    WHERE id_ataque = ?
                `, [
                    ...datosAtaque,
                    idAtaque
                ]);

                actualizados++;

                console.log(
                    `Actualizado: ${ataque.nombre}`
                );

            } else {

                // Registrar nuevo ataque

                const [resultado] =
                    await conexion.execute(`
                        INSERT INTO ataques (
                            nombre,
                            id_elemento,
                            dano_base,
                            costo_energetico,
                            descripcion,
                            tipo,
                            orientaciones_efecto,
                            configuracion_efecto,
                            restricciones,
                            imagen,
                            animacion,
                            activo
                        )
                        VALUES (
                            ?, ?, ?, ?, ?, ?,
                            ?, ?, ?, ?, ?, ?
                        )
                    `, [
                        ataque.nombre,
                        ...datosAtaque
                    ]);

                idAtaque = resultado.insertId;

                insertados++;

                console.log(
                    `Insertado: ${ataque.nombre}`
                );

            }


            // Contabilizar restricciones

            if (ataque.restricciones !== null) {
                ataquesConRestricciones++;
            }


            // Registrar asociaciones con personajes

            for (const idPersonaje of idsPersonajes) {

                const [asociaciones] =
                    await conexion.execute(`
                        SELECT id_pj
                        FROM personaje_ataque
                        WHERE id_pj = ?
                        AND id_ataque = ?
                    `, [
                        idPersonaje,
                        idAtaque
                    ]);

                if (asociaciones.length === 0) {

                    await conexion.execute(`
                        INSERT INTO personaje_ataque (
                            id_pj,
                            id_ataque
                        )
                        VALUES (?, ?)
                    `, [
                        idPersonaje,
                        idAtaque
                    ]);

                    asociacionesCreadas++;

                }

            }

        }


        // Confirmar transacción

        await conexion.commit();

        transaccionIniciada = false;


        // Mostrar resultados

        console.log(
            '\n===== IMPORTACION COMPLETADA ====='
        );

        console.table({
            ataques_procesados: ataques.length,
            ataques_insertados: insertados,
            ataques_actualizados: actualizados,
            asociaciones_nuevas: asociacionesCreadas,
            ataques_con_restricciones: ataquesConRestricciones,
            ataques_sin_restricciones:
                ataques.length - ataquesConRestricciones
        });

    } catch (error) {

        if (conexion && transaccionIniciada) {
            await conexion.rollback();
        }

        console.error(
            '\nERROR DURANTE LA IMPORTACION:'
        );

        console.error(error.message);

        process.exitCode = 1;

    } finally {

        if (conexion) {
            conexion.release();
        }

        await pool.end();

    }

}


// ==================================================
// EJECUTAR IMPORTACION
// ==================================================

importarAtaques();