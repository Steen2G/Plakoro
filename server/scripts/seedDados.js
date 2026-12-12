
const fs = require('node:fs/promises');
const path = require('node:path');

const DIRECTORIO_DADOS = path.resolve(
    __dirname,
    '../../database/dados'
);

// ==================================================
// FUNCIONES AUXILIARES
// ==================================================

function validar(condicion, mensaje) {
    if (!condicion) {
        throw new Error(mensaje);
    }
}

function normalizarCodigo(codigo) {
    validar(
        typeof codigo === 'string' && codigo.trim().length > 0,
        'Código de elemento inválido.'
    );

    return codigo.trim().toUpperCase();
}

function obtenerElemento(codigo, elementos) {
    const codigoNormalizado = normalizarCodigo(codigo);

    validar(
        codigoNormalizado !== 'NORMAL',
        'NORMAL no puede utilizarse como símbolo energético.'
    );

    const elemento = elementos.get(codigoNormalizado);

    validar(
        elemento,
        `Elemento inexistente o inactivo: ${codigoNormalizado}`
    );

    return elemento;
}

function claveChip(tipo, elemento1, elemento2) {
    if (tipo === 'CIRCULAR') {
        return `${tipo}:${elemento1}`;
    }

    const energias = [elemento1, elemento2]
        .sort((a, b) => a - b);

    return `${tipo}:${energias[0]}:${energias[1]}`;
}

// ==================================================
// LEER ARCHIVOS JSON
// ==================================================

async function cargarArchivos() {
    const entradas = await fs.readdir(
        DIRECTORIO_DADOS,
        { withFileTypes: true }
    );

    const archivos = entradas
        .filter(entrada =>
            entrada.isFile() &&
            entrada.name.toLowerCase().endsWith('.json')
        )
        .map(entrada => entrada.name)
        .sort();

    validar(
        archivos.length > 0,
        'No se encontraron archivos JSON de dados.'
    );

    const catalogos = [];

    for (const archivo of archivos) {
        const ruta = path.join(DIRECTORIO_DADOS, archivo);

        try {
            const contenido = await fs.readFile(ruta, 'utf8');

            const datos = JSON.parse(
                contenido.replace(/^\uFEFF/, '')
            );

            validar(
                datos !== null &&
                typeof datos === 'object' &&
                !Array.isArray(datos),
                'El catálogo debe ser un objeto JSON.'
            );

            catalogos.push({
                archivo,
                datos
            });

        } catch (error) {
            throw new Error(`${archivo}: ${error.message}`);
        }
    }

    return catalogos;
}

// ==================================================
// VALIDAR CARAS FIJAS
// ==================================================

function validarCarasFijas(datos, principal, elementos) {
    validar(
        Array.isArray(datos.dados) &&
        datos.dados.length === 3,
        'El personaje debe tener exactamente tres Enekoro.'
    );

    const numerosDados = new Set();
    const complementarios = new Set();
    const caras = [];

    for (const dado of datos.dados) {
        validar(
            Number.isInteger(dado.numero_dado) &&
            dado.numero_dado >= 1 &&
            dado.numero_dado <= 3,
            'Número de Enekoro inválido.'
        );

        validar(
            !numerosDados.has(dado.numero_dado),
            'Número de Enekoro duplicado.'
        );

        numerosDados.add(dado.numero_dado);

        validar(
            Array.isArray(dado.caras_fijas) &&
            dado.caras_fijas.length === 2,
            `El dado ${dado.numero_dado} debe tener dos caras fijas.`
        );

        const numerosCaras = new Set();

        for (const cara of dado.caras_fijas) {
            validar(
                Number.isInteger(cara.numero_cara) &&
                [1, 2].includes(cara.numero_cara),
                'Número de cara fija inválido.'
            );

            validar(
                !numerosCaras.has(cara.numero_cara),
                'Número de cara fija duplicado.'
            );

            numerosCaras.add(cara.numero_cara);

            const elemento = obtenerElemento(
                cara.elemento,
                elementos
            );

            if (cara.numero_cara === 1) {
                validar(
                    elemento.id_elemento === principal.id_elemento,
                    'La cara 1 debe contener el elemento principal.'
                );
            }

            if (cara.numero_cara === 2) {
                validar(
                    elemento.id_elemento !== principal.id_elemento,
                    'La cara 2 debe contener un elemento complementario.'
                );

                validar(
                    !complementarios.has(elemento.id_elemento),
                    'Los elementos complementarios deben ser diferentes.'
                );

                complementarios.add(elemento.id_elemento);
            }

            caras.push({
                numero_dado: dado.numero_dado,
                numero_cara: cara.numero_cara,
                id_elemento: elemento.id_elemento
            });
        }
    }

    return caras;
}

// ==================================================
// VALIDAR CUSTOM CHIPS Y REGLA 3 + 5
// ==================================================

function validarChips(datos, principal, elementos) {
    validar(
        Array.isArray(datos.chips) &&
        datos.chips.length > 0,
        'El catálogo de chips es inválido.'
    );

    let circulares = 0;
    let cuadrados = 0;
    let circularesPrincipales = 0;
    let cuadradosPrincipales = 0;

    const secundarios = new Set();
    const composiciones = new Map();

    for (const chip of datos.chips) {
        validar(
            ['CIRCULAR', 'CUADRADO'].includes(chip.tipo_chip),
            'Tipo de chip inválido.'
        );

        validar(
            Number.isInteger(chip.cantidad) &&
            chip.cantidad >= 1 &&
            chip.cantidad <= 9,
            'Cantidad de chips inválida.'
        );

        const elemento1 = obtenerElemento(
            chip.elemento_1,
            elementos
        );

        let elemento2 = null;

        if (chip.tipo_chip === 'CIRCULAR') {
            validar(
                chip.elemento_2 === null,
                'Un chip circular solo puede contener una energía.'
            );

            circulares += chip.cantidad;

            if (elemento1.id_elemento === principal.id_elemento) {
                circularesPrincipales += chip.cantidad;
            } else {
                validar(
                    chip.cantidad === 1,
                    'Los chips circulares secundarios deben ser únicos.'
                );

                validar(
                    !secundarios.has(elemento1.id_elemento),
                    'Elemento circular secundario duplicado.'
                );

                secundarios.add(elemento1.id_elemento);
            }

        } else {
            elemento2 = obtenerElemento(
                chip.elemento_2,
                elementos
            );

            cuadrados += chip.cantidad;

            if (
                elemento1.id_elemento === principal.id_elemento &&
                elemento2.id_elemento === principal.id_elemento
            ) {
                cuadradosPrincipales += chip.cantidad;
            }
        }

        const idElemento1 = elemento1.id_elemento;
        const idElemento2 = elemento2?.id_elemento ?? null;

        const clave = claveChip(
            chip.tipo_chip,
            idElemento1,
            idElemento2
        );

        if (composiciones.has(clave)) {
            composiciones.get(clave).cantidad += chip.cantidad;
        } else {
            composiciones.set(clave, {
                tipo_chip: chip.tipo_chip,
                id_elemento_1: idElemento1,
                id_elemento_2: idElemento2,
                cantidad: chip.cantidad
            });
        }
    }

    validar(
        circulares === 9,
        'El personaje debe tener exactamente 9 chips circulares.'
    );

    validar(
        cuadrados === 9,
        'El personaje debe tener exactamente 9 chips cuadrados.'
    );

    validar(
        circularesPrincipales === 3,
        'La regla 3 + 5 exige 3 circulares principales.'
    );

    validar(
        secundarios.size === 6,
        'Deben existir 6 elementos circulares secundarios diferentes.'
    );

    validar(
        cuadradosPrincipales === 5,
        'La regla 3 + 5 exige 5 cuadrados dobles principales.'
    );

    validar(
        cuadrados - cuadradosPrincipales === 4,
        'Deben existir 4 chips cuadrados de cobertura.'
    );

    return composiciones;
}

// ==================================================
// IMPORTAR CARAS FIJAS
// ==================================================

async function importarCarasFijas(
    conexion,
    idPj,
    caras,
    estadisticas
) {
    const [existentes] = await conexion.execute(
        `SELECT
            numero_dado,
            numero_cara,
            id_elemento
         FROM personaje_dado_cara_fija
         WHERE id_pj = ?
         FOR UPDATE`,
        [idPj]
    );

    const mapaExistentes = new Map();

    for (const cara of existentes) {
        const clave = `${cara.numero_dado}:${cara.numero_cara}`;
        mapaExistentes.set(clave, cara);
    }

    for (const cara of caras) {
        const clave = `${cara.numero_dado}:${cara.numero_cara}`;
        const existente = mapaExistentes.get(clave);

        if (existente) {
            validar(
                existente.id_elemento === cara.id_elemento,
                `La cara fija ${clave} difiere del catálogo JSON.`
            );

            estadisticas.carasConservadas++;
            continue;
        }

        await conexion.execute(
            `INSERT INTO personaje_dado_cara_fija (
                id_pj,
                numero_dado,
                numero_cara,
                id_elemento
             ) VALUES (?, ?, ?, ?)`,
            [
                idPj,
                cara.numero_dado,
                cara.numero_cara,
                cara.id_elemento
            ]
        );

        estadisticas.carasInsertadas++;
    }
}

// ==================================================
// IMPORTAR CUSTOM CHIPS
// ==================================================

async function importarChips(
    conexion,
    idPj,
    composiciones,
    estadisticas
) {
    const [existentes] = await conexion.execute(
        `SELECT
            id_chip,
            tipo_chip,
            id_elemento_1,
            id_elemento_2,
            activo
         FROM personaje_chip
         WHERE id_pj = ?
         FOR UPDATE`,
        [idPj]
    );

    const cantidadesExistentes = new Map();

    for (const chip of existentes) {
        const clave = claveChip(
            chip.tipo_chip,
            chip.id_elemento_1,
            chip.id_elemento_2
        );

        validar(
            composiciones.has(clave),
            `El chip ${chip.id_chip} no pertenece al catálogo JSON.`
        );

        cantidadesExistentes.set(
            clave,
            (cantidadesExistentes.get(clave) || 0) + 1
        );
    }

    for (const [clave, cantidad] of cantidadesExistentes) {
        validar(
            cantidad <= composiciones.get(clave).cantidad,
            `Existen chips sobrantes para la composición ${clave}.`
        );
    }

    for (const [clave, chip] of composiciones) {
        const cantidadExistente =
            cantidadesExistentes.get(clave) || 0;

        const faltantes = chip.cantidad - cantidadExistente;

        estadisticas.chipsConservados += cantidadExistente;

        for (let i = 0; i < faltantes; i++) {
            await conexion.execute(
                `INSERT INTO personaje_chip (
                    id_pj,
                    tipo_chip,
                    id_elemento_1,
                    id_elemento_2,
                    activo
                 ) VALUES (?, ?, ?, ?, 1)`,
                [
                    idPj,
                    chip.tipo_chip,
                    chip.id_elemento_1,
                    chip.id_elemento_2
                ]
            );

            estadisticas.chipsInsertados++;
        }
    }
    return existentes;
}

function validarConfiguracionPredeterminada(datos, composiciones, elementos) {
    const dados = datos.configuracion_predeterminada;
    const nombre = datos.personaje;
    validar(Array.isArray(dados) && dados.length === 3,
        `${nombre}: configuracion_predeterminada debe contener tres dados.`);

    const numeros = new Set();
    const usadas = new Set();
    const referencias = [];

    for (const [indice, dado] of dados.entries()) {
        const numero = dado?.numero_dado;
        validar([1, 2, 3].includes(numero),
            `${nombre}: número de dado inválido en posición ${indice + 1}.`);
        const contexto = `${nombre}, dado ${numero}`;
        validar(!numeros.has(numero), `${contexto}: número duplicado.`);
        numeros.add(numero);
        validar(Array.isArray(dado.chips) && dado.chips.length === 4,
            `${contexto}: se requieren cuatro referencias.`);

        let circulares = 0;
        for (const [posicion, chip] of dado.chips.entries()) {
            const origen = `${contexto}, referencia ${posicion + 1}`;
            try {
                validar(chip && typeof chip === 'object' && !Array.isArray(chip),
                    'Referencia inválida.');
                validar(!Object.hasOwn(chip, 'id_chip'), 'No se permite id_chip.');
                const { tipo_chip: tipo, ejemplar } = chip;
                validar(['CIRCULAR', 'CUADRADO'].includes(tipo), 'Tipo inválido.');
                validar(Number.isInteger(ejemplar) && ejemplar > 0,
                    'ejemplar debe ser un entero positivo.');

                const primero = obtenerElemento(chip.elemento_1, elementos);
                let segundo = null;
                if (tipo === 'CIRCULAR') {
                    validar(chip.elemento_2 === null, 'elemento_2 debe ser null.');
                    circulares++;
                } else {
                    segundo = obtenerElemento(chip.elemento_2, elementos);
                }

                const clave = claveChip(tipo, primero.id_elemento, segundo?.id_elemento);
                const composicion = composiciones.get(clave);
                validar(composicion, 'Composición inexistente en el catálogo.');
                validar(ejemplar <= composicion.cantidad,
                    `Ejemplar ${ejemplar} fuera de rango.`);
                const identidad = `${clave}#${ejemplar}`;
                validar(!usadas.has(identidad), 'Referencia duplicada.');
                usadas.add(identidad);
                referencias.push({ numero, clave, ejemplar, origen });
            } catch (error) {
                throw new Error(`${origen}: ${error.message}`);
            }
        }
        validar(circulares === 2,
            `${contexto}: se requieren dos circulares y dos cuadrados.`);
    }
    return referencias;
}

async function resolverChipsPredeterminados(conexion, idPj, referencias, elementos) {
    const [chips] = await conexion.execute(
        `SELECT id_chip, id_pj, tipo_chip, id_elemento_1, id_elemento_2, activo
         FROM personaje_chip
         WHERE id_pj = ?
         FOR UPDATE`,
        [idPj]
    );

    // Los inactivos también ocupan su posición dentro de la composición.
    const grupos = new Map();
    for (const chip of chips) {
        const clave = claveChip(chip.tipo_chip, chip.id_elemento_1, chip.id_elemento_2);
        if (!grupos.has(clave)) grupos.set(clave, []);
        grupos.get(clave).push(chip);
    }
    for (const grupo of grupos.values()) {
        grupo.sort((a, b) => a.id_chip - b.id_chip);
    }

    const activos = new Set(Array.from(elementos.values(), e => e.id_elemento));
    const plantilla = new Map();
    for (const { numero, clave, ejemplar, origen } of referencias) {
        const chip = grupos.get(clave)?.[ejemplar - 1];
        validar(chip, `${origen}: falta el ejemplar ${ejemplar} en el catálogo registrado.`);
        validar(chip.id_pj === idPj, `${origen}: chip de otro personaje.`);
        validar(Number(chip.activo) === 1,
            `${origen}: el chip ${chip.id_chip} está desactivado.`);
        validar(activos.has(chip.id_elemento_1) &&
            (chip.tipo_chip === 'CIRCULAR' || activos.has(chip.id_elemento_2)),
            `${origen}: elemento inactivo.`);
        validar(!plantilla.has(chip.id_chip), `${origen}: chip resuelto duplicado.`);
        plantilla.set(chip.id_chip, numero);
    }
    return plantilla;
}

async function importarConfiguracionPredeterminada(conexion, idPj, plantilla, estadisticas) {
    validar(plantilla.size === 12, 'Se requieren 12 chips predeterminados distintos.');
    const [existentes] = await conexion.execute(
        `SELECT id_chip, numero_dado
         FROM personaje_chip_predeterminado
         WHERE id_pj = ?
         FOR UPDATE`,
        [idPj]
    );

    const faltantes = new Map(plantilla);
    for (const { id_chip, numero_dado } of existentes) {
        const esperado = plantilla.get(id_chip);
        validar(esperado !== undefined,
            `Dado ${numero_dado}: asociación adicional para el chip ${id_chip}.`);
        validar(esperado === numero_dado,
            `Chip ${id_chip} asignado al dado ${numero_dado}, se esperaba el dado ${esperado}.`);
        faltantes.delete(id_chip);
    }

    for (const [idChip, numero] of faltantes) {
        await conexion.execute(
            `INSERT INTO personaje_chip_predeterminado (id_pj, id_chip, numero_dado)
             VALUES (?, ?, ?)`,
            [idPj, idChip, numero]
        );
    }
    estadisticas.asociacionesInsertadas += faltantes.size;
    estadisticas.asociacionesConservadas += existentes.length;
    estadisticas.configuracionesProcesadas++;
}

// ==================================================
// PROCESO PRINCIPAL
// ==================================================

async function importarDados(pool) {
    let conexion;

    const estadisticas = {
        personajesProcesados: 0,
        carasInsertadas: 0,
        carasConservadas: 0,
        chipsInsertados: 0,
        chipsConservados: 0,
        configuracionesProcesadas: 0,
        asociacionesInsertadas: 0,
        asociacionesConservadas: 0,
        configuracionesValidadas: 0
    };

    try {
        console.log('========================================');
        console.log(' IMPORTADOR DE ENEKORO - PLAKORO');
        console.log('========================================');

        const catalogos = await cargarArchivos();

        conexion = await pool.getConnection();

        await conexion.beginTransaction();

        const [filasElementos] = await conexion.execute(
            `SELECT id_elemento, codigo
             FROM elementos
             WHERE activo = 1
             FOR SHARE`
        );

        const elementos = new Map(
            filasElementos.map(elemento => [
                elemento.codigo,
                elemento
            ])
        );

        const personajesProcesados = new Map();

        for (const catalogo of catalogos) {
            const { archivo, datos } = catalogo;

            try {
                validar(
                    typeof datos.personaje === 'string' &&
                    datos.personaje.trim().length > 0,
                    'Nombre de personaje inválido.'
                );

                const [personajes] = await conexion.execute(
                    `SELECT
                        id_pj,
                        nombre,
                        id_elemento
                     FROM personajes
                     WHERE nombre = ?
                       AND activo = 1
                     FOR UPDATE`,
                    [datos.personaje.trim()]
                );

                validar(
                    personajes.length === 1,
                    `Personaje inexistente o inactivo: ${datos.personaje}`
                );

                const personaje = personajes[0];

                validar(
                    !personajesProcesados.has(personaje.id_pj),
                    'El personaje aparece en más de un archivo JSON.'
                );

                personajesProcesados.set(personaje.id_pj, personaje.nombre);

                const principal = obtenerElemento(
                    datos.elemento_principal,
                    elementos
                );

                validar(
                    principal.id_elemento === personaje.id_elemento,
                    'El elemento principal no coincide con MySQL.'
                );

                const caras = validarCarasFijas(
                    datos,
                    principal,
                    elementos
                );

                const chips = validarChips(
                    datos,
                    principal,
                    elementos
                );

                const referencias = validarConfiguracionPredeterminada(datos, chips, elementos);

                await importarCarasFijas(
                    conexion,
                    personaje.id_pj,
                    caras,
                    estadisticas
                );

                const existentes = await importarChips(
                    conexion,
                    personaje.id_pj,
                    chips,
                    estadisticas
                );

                const plantilla = await resolverChipsPredeterminados(
                    conexion, personaje.id_pj, referencias, elementos
                );
                // Conservar también el rechazo original de chips no seleccionados.
                for (const chip of existentes) {
                    validar(Number(chip.activo) === 1,
                        `El chip ${chip.id_chip} está desactivado.`);
                }
                estadisticas.configuracionesValidadas++;
                await importarConfiguracionPredeterminada(
                    conexion, personaje.id_pj, plantilla, estadisticas
                );
                estadisticas.personajesProcesados++;

            } catch (error) {
                throw new Error(`${archivo} (${datos.personaje}): ${error.message}`);
            }
        }

        await conexion.commit();

        for (const nombre of personajesProcesados.values()) {
            console.log(`[OK] ${nombre}: 6 caras fijas, 18 chips y 12 asociaciones predeterminadas validadas.`);
        }
        console.log('----------------------------------------');
        console.log('IMPORTACIÓN COMPLETADA');
        console.log('----------------------------------------');

        console.log(
            'Personajes procesados:',
            estadisticas.personajesProcesados
        );

        console.log(
            'Caras fijas insertadas:',
            estadisticas.carasInsertadas
        );

        console.log(
            'Caras fijas conservadas:',
            estadisticas.carasConservadas
        );

        console.log(
            'Custom Chips insertados:',
            estadisticas.chipsInsertados
        );

        console.log(
            'Custom Chips conservados:',
            estadisticas.chipsConservados
        );

        console.log('Configuraciones predeterminadas procesadas:', estadisticas.configuracionesProcesadas);
        console.log('Asociaciones predeterminadas insertadas:', estadisticas.asociacionesInsertadas);
        console.log('Asociaciones predeterminadas conservadas:', estadisticas.asociacionesConservadas);
        console.log('Configuraciones predeterminadas validadas:', estadisticas.configuracionesValidadas);
        console.log('========================================');
        return estadisticas;

    } catch (error) {
        if (conexion) {
            await conexion.rollback();
        }

        throw error;

    } finally {
        if (conexion) {
            conexion.release();
        }

        await pool.end();
    }
}

module.exports = {
    validarCarasFijas, validarChips, validarConfiguracionPredeterminada,
    resolverChipsPredeterminados, importarConfiguracionPredeterminada, importarDados
};

if (require.main === module) {
    require('dotenv').config();
    importarDados(require('../database/connection')).catch(error => {
        console.error('ERROR DE IMPORTACIÓN:');
        console.error(error.message);
        console.error('No se confirmaron los cambios.');
        process.exitCode = 1;
    });
}
