// Liczenie płytek, docinek przy obwodzie, zapasu procentowego, paczek i długości fugi.
// Czysty moduł bez DOM i Three.js (testy: tests/tiles.test.mjs). Wymiary w metrach, fuga w milimetrach.

export const TILE_PACKS = {
    '60x60': 1.44,
    '120x60': 1.44,
    '120x120': 1.44,
    '80x80': 1.28,
    '60x30': 1.08,
    '30x30': 1.0,
    '20x20': 1.0,
    '30x10': 0.54
};

/** Typowa powierzchnia paczki w m² dla rozmiaru katalogowego albo null, gdy rozmiar jest spoza tabeli. */
export const packFor = size => (typeof size === 'string' && Object.hasOwn(TILE_PACKS, size) ? TILE_PACKS[size] : null);

/** Pas dekoracyjny { y0, height } na ścianie wyłożonej płytkami do wysokości wallHeight: { y0, y1 } albo { error }. */
export function tileBand({ y0, height } = {}, wallHeight) {
    if (!(y0 >= 0) || !(height > 0)) return { error: 'Pas musi mieć wysokość i odległość od podłogi.' };
    const round = v => Math.round(v * 1000) / 1000;
    if (y0 + height > wallHeight + 1e-6) return { error: `Pas (do ${round(y0 + height).toFixed(2).replace('.', ',')} m) wychodzi ponad płytki (do ${round(wallHeight).toFixed(2).replace('.', ',')} m).` };
    return { y0: round(y0), y1: round(y0 + height) };
}

const BASE_WASTE = { GRID: 10, BRICK: 12, THIRD: 12, HERRINGBONE: 15 };
const ceil = value => (value <= 0 ? 0 : Math.ceil(value - 1e-9));

/** Szacunek liczby płytek z zapasem, płytek docinanych, procentu zapasu, liczby paczek i metrów fugi. */
export function tileEstimate({ area, perimeter = 0, width, height, joint = 2, layout = 'GRID', packArea = null } = {}) {
    if (!Number.isFinite(area) || area <= 0 || !Number.isFinite(width) || width <= 0 || !Number.isFinite(height) || height <= 0) {
        return { tiles: 0, cutTiles: 0, wastePercent: 0, packs: null, jointLength: 0 };
    }
    const j = (Number.isFinite(joint) ? Math.max(0, joint) : 2) / 1000;
    const module = (width + j) * (height + j);
    const base = area / module;
    const perim = Number.isFinite(perimeter) && perimeter > 0 ? perimeter : 0;
    const cutFactor = layout === 'HERRINGBONE' ? 1.5 : 1;
    // 2 × średnia boków płytki = width + height
    const cutTiles = Math.min(ceil(base), ceil((perim / (width + height)) * cutFactor));
    const baseWaste = Object.hasOwn(BASE_WASTE, layout) ? BASE_WASTE[layout] : BASE_WASTE.GRID;
    const wastePercent = Math.round(baseWaste + (Math.max(width, height) >= 0.9 - 1e-9 ? 5 : 0));
    const grossFactor = 1 + wastePercent / 100;
    const tiles = ceil(base * grossFactor);
    const packs = Number.isFinite(packArea) && packArea > 0 ? ceil((area * grossFactor) / packArea) : null;
    const jointLength = Math.round(area * (1 / (width + j) + 1 / (height + j)) * 10) / 10;
    return { tiles, cutTiles, wastePercent, packs, jointLength };
}
