const URL_PALABRAS_PROHIBIDAS =
    'https://api.dedolist.com/api/v1/language/profane-words-spanish/';

const TIEMPO_ESPERA = 5000;

// Normalizar texto para realizar comparaciones
function normalizarTexto(texto) {
    return texto
        .normalize('NFD')
        .replace(/\p{M}/gu, '')
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

// Consultar palabras prohibidas directamente en línea
async function obtenerPalabrasProhibidas() {

    try {
        const respuesta = await fetch(URL_PALABRAS_PROHIBIDAS, {
            method: 'GET',
            headers: {
                Accept: 'application/json'
            },
            signal: AbortSignal.timeout(TIEMPO_ESPERA)
        });

        if (!respuesta.ok) {
            throw new Error('RESPUESTA_API_INVALIDA');
        }

        const palabras = await respuesta.json();

        if (
            !Array.isArray(palabras) ||
            palabras.length === 0 ||
            !palabras.every(palabra =>
                typeof palabra === 'string' &&
                palabra.trim().length > 0
            )
        ) {
            throw new Error('FORMATO_API_INVALIDO');
        }

        return palabras;

    } catch (error) {
        console.error(
            'Error en servicio de moderación:',
            error.message
        );

        throw new Error('MODERACION_NO_DISPONIBLE');
    }
}

// Validar si un texto contiene palabras prohibidas
async function validarTexto(texto) {

    if (texto === null) {
        return true;
    }

    if (typeof texto !== 'string') {
        throw new Error('TEXTO_INVALIDO');
    }

    const textoNormalizado = normalizarTexto(texto);

    const palabras = await obtenerPalabrasProhibidas();

    const textoComparacion = ` ${textoNormalizado} `;

    for (const palabra of palabras) {

        const palabraNormalizada = normalizarTexto(palabra);

        if (
            palabraNormalizada &&
            textoComparacion.includes(` ${palabraNormalizada} `)
        ) {
            return false;
        }
    }

    return true;
}

module.exports = {
    validarTexto
};