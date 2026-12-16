
/**
 * PLAKORO
 * Generador de sprites pixel art V1.
 *
 * Recursos gráficos provisionales.
 * Independiente del motor de combate.
 */

export const SPRITE_CONFIG = Object.freeze({
    width: 32,
    height: 32,
    scale: 3,
    prefix: 'plakoro-pixel-v1-'
});

// ==================================================
// PALETAS DE COLORES
// ==================================================

const PALETTES = Object.freeze({

    venusaur: Object.freeze({
        K: '#193D35',
        D: '#347D68',
        B: '#60AD91',
        L: '#91CBB0',
        G: '#397B45',
        H: '#83B64E',
        R: '#CB5875',
        P: '#F38FA1',
        Y: '#F2D078',
        W: '#FFFFFF',
        E: '#17292B'
    }),

    charizard: Object.freeze({
        K: '#713B28',
        D: '#B95D30',
        B: '#E68B43',
        L: '#FFC17A',
        C: '#F5D59C',
        G: '#285B70',
        H: '#4699A8',
        R: '#F04A30',
        Y: '#FFD74E',
        W: '#FFFFFF',
        E: '#24242A'
    }),

    blastoise: Object.freeze({
        K: '#25455E',
        D: '#356F99',
        B: '#529CC7',
        L: '#8AC9E5',
        C: '#E2C08A',
        H: '#77583C',
        G: '#A48156',
        S: '#8998A6',
        M: '#D4DEE5',
        W: '#FFFFFF',
        E: '#172B40'
    }),

    generic: Object.freeze({
        K: '#343D4A',
        D: '#687486',
        B: '#929FB2',
        L: '#C1CDDC',
        W: '#FFFFFF',
        E: '#202631'
    })
});

// ==================================================
// MATRICES PIXEL ART
// ==================================================

const PIXELS = Object.freeze({

    venusaur: Object.freeze([
        '................',
        '......PPPP......',
        '....PPRRRRPP....',
        '...PPRRYYRRPP...',
        '....PPRRRRPP....',
        '..GGGGPPPPGGGG..',
        '.GGHHGGGGGGHHGG.',
        '..GGGGGGGGGGGG..',
        '...KKKKKKKKKK...',
        '..KBBBBBBBBBBK..',
        '.KBBLLBBBBBBBBK.',
        '.KBWBWBBBBBBBBK.',
        '.KBEBEBBDDDDBBK.',
        '..KBBBBBBBBBBK..',
        '..KDDKKKKDDDK...',
        '..KKK....KKK....'
    ]),

    charizard: Object.freeze([
        '................',
        '.....K...K......',
        '.....BK.KB......',
        '.....BBBBB......',
        '....KBLBLBK.....',
        '....KBWBWBK.....',
        '....KBEBEBK.....',
        '.....KBBBBK.....',
        '..GG..BCC..GG...',
        '.GHHG.BCC.GHHG..',
        '.GHGKBCCCCKGHG..',
        '..GKBCCCCCCKG...',
        '...KBCCCCBBK..Y.',
        '....KBBBBBK..YR.',
        '....KB..KBBDDR..',
        '...KKK..KKK.....'
    ]),

    blastoise: Object.freeze([
        '................',
        '................',
        '..MMM......MMM..',
        '..MSS......SSM..',
        '...SS.KKKK.SS...',
        '...SKBBBBBKS....',
        '....KBLBLBK.....',
        '....KBWBWBK.....',
        '...HKBEBEBKH....',
        '..HHKBBBBBKHH...',
        '.HHBBCCCCBBHHH..',
        '.HBBBCCCCBBBHH..',
        '.KBBBCCCCBBBK...',
        '..KBBCCCCBBK....',
        '...KBBBBBBK.....',
        '..KKK....KKK....'
    ]),

    generic: Object.freeze([
        '................',
        '................',
        '................',
        '.....KKKKKK.....',
        '....KLLLLLLK....',
        '...KLBBBBBBLK...',
        '...KBWBWBBBBK...',
        '...KBEBEBBBBK...',
        '..KBBBBBBBBBBK..',
        '.KBBBBBBBBBBBBK.',
        '.KBBBBBBBBBBBBK.',
        '.KDBBBBBBBBBBDK.',
        '..KDDDDDDDDDDK..',
        '...KKKKKKKKKK...',
        '...KK....KK.....',
        '................'
    ])
});

// ==================================================
// IDENTIFICACIÓN DE PERSONAJES
// ==================================================

/**
 * Normaliza el nombre recibido desde el servidor.
 */
export function normalizeCharacter(value) {
    return String(value ?? '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim()
        .toLowerCase();
}

/**
 * Devuelve un identificador gráfico válido.
 */
export function resolveCharacter(value) {
    const name = normalizeCharacter(value);

    return Object.hasOwn(PIXELS, name)
        ? name
        : 'generic';
}

/**
 * Obtiene la clave interna de la textura.
 */
export function getTextureKey(character) {
    return SPRITE_CONFIG.prefix +
        resolveCharacter(character);
}

// ==================================================
// GENERACIÓN DE TEXTURAS
// ==================================================

/**
 * Genera una textura transparente de 32 x 32.
 *
 * Las matrices de 16 x 16 se dibujan
 * con bloques de 2 x 2 píxeles.
 */
export function generateCharacterTexture(
    scene,
    character
) {
    const name = resolveCharacter(character);
    const key = getTextureKey(name);

    // Evitar texturas duplicadas.
    if (scene.textures.exists(key)) {
        return key;
    }

    const matrix = PIXELS[name];
    const palette = PALETTES[name];

    const texture = scene.textures.createCanvas(
        key,
        SPRITE_CONFIG.width,
        SPRITE_CONFIG.height
    );

    if (!texture) {
        throw new Error(
            'No se pudo generar la textura: ' + key
        );
    }

    const ctx = texture.getContext();

    ctx.imageSmoothingEnabled = false;

    ctx.clearRect(
        0,
        0,
        SPRITE_CONFIG.width,
        SPRITE_CONFIG.height
    );

    const pixelSize = 2;

    for (let y = 0; y < matrix.length; y++) {
        const row = matrix[y];

        for (let x = 0; x < row.length; x++) {
            const symbol = row[x];

            if (symbol === '.') {
                continue;
            }

            const color = palette[symbol];

            if (!color) {
                continue;
            }

            ctx.fillStyle = color;

            ctx.fillRect(
                x * pixelSize,
                y * pixelSize,
                pixelSize,
                pixelSize
            );
        }
    }

    texture.refresh();

    texture.setFilter(
        Phaser.Textures.FilterMode.NEAREST
    );

    return key;
}

/**
 * Genera todas las texturas disponibles.
 *
 * Puede ejecutarse varias veces sin duplicarlas.
 */
export function registerCharacterTextures(scene) {
    const registered = {};

    for (const name of Object.keys(PIXELS)) {
        registered[name] =
            generateCharacterTexture(scene, name);
    }

    return registered;
}

// ==================================================
// CREACIÓN DE SPRITES
// ==================================================

/**
 * Crea un personaje visual independiente.
 *
 * No recibe ni modifica información de combate.
 */
export function createCharacterSprite(
    scene,
    character,
    options = {}
) {
    const key = generateCharacterTexture(
        scene,
        character
    );

    const {
        x = 0,
        y = 0,
        scale = SPRITE_CONFIG.scale,
        depth = 1000,
        facing = 'right',
        alpha = 1
    } = options;

    const sprite = scene.add.sprite(
        x,
        y,
        key
    );

    sprite.setOrigin(0.5, 1);
    sprite.setScale(scale);
    sprite.setDepth(depth);
    sprite.setAlpha(alpha);
    sprite.setFlipX(facing === 'left');

    sprite.setData(
        'character',
        resolveCharacter(character)
    );

    sprite.setData('baseScale', scale);
    sprite.setData('facing', facing);

    return sprite;
}

/**
 * Modifica la orientación horizontal.
 */
export function setCharacterFacing(
    sprite,
    facing
) {
    const direction = facing === 'left'
        ? 'left'
        : 'right';

    sprite.setFlipX(direction === 'left');
    sprite.setData('facing', direction);

    return sprite;
}

/**
 * Sustituye el recurso gráfico sin
 * destruir el objeto visual.
 */
export function changeCharacterTexture(
    scene,
    sprite,
    character
) {
    const key = generateCharacterTexture(
        scene,
        character
    );

    sprite.setTexture(key);

    sprite.setData(
        'character',
        resolveCharacter(character)
    );

    return sprite;
}

/**
 * Restaura las propiedades visuales básicas.
 */
export function resetCharacterAppearance(sprite) {
    const scale = sprite.getData('baseScale')
        ?? SPRITE_CONFIG.scale;

    sprite.clearTint();
    sprite.setAlpha(1);
    sprite.setScale(scale);
    sprite.setAngle(0);

    return sprite;
}
