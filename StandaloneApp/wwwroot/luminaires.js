// Oprawy oświetleniowe: rodzaje lamp sufitowych i ściennych, kolory wykończeń, zwis, kąt świecenia, bryły, siatka oczek i sceny.
// Czyste funkcje bez DOM i Three.js (tests/luminaires.test.mjs).
// Układ oprawy jak punktu instalacji: z wychodzi z sufitu (w dół) albo ze ściany, x w prawo, y w górę ściany.

import { polygonContains } from './rooms.js';

/** Rodzaje opraw: miejsce montażu, domyślny strumień w lumenach, cechy geometrii i świecenia. */
export const FIXTURES = {
    PLAFOND: { name: 'Plafon', mount: 'CEILING', lumen: 1600 },
    PENDANT: { name: 'Lampa wisząca', mount: 'CEILING', lumen: 1200, hangs: true },
    LED_LINE: { name: 'Profil LED', mount: 'CEILING', lumen: 1800, linear: true },
    SPOT: { name: 'Oczko wpuszczane', mount: 'CEILING', lumen: 450, beam: 38 },
    TUBE: { name: 'Tuba natynkowa', mount: 'CEILING', lumen: 600, beam: 38 },
    TRACK: { name: 'Szynoprzewód z reflektorami', mount: 'CEILING', lumen: 2400, linear: true, beam: 24, heads: { min: 1, max: 8, typical: 3 } },
    CHANDELIER: { name: 'Żyrandol', mount: 'CEILING', lumen: 2400, hangs: true },
    PENDANT_BAR: { name: 'Listwa nad stół', mount: 'CEILING', lumen: 2200, linear: true, hangs: true },
    PENDANT_GROUP: { name: 'Zestaw lamp wiszących', mount: 'CEILING', lumen: 1800, linear: true, hangs: true, heads: { min: 2, max: 6, typical: 3 } },
    SCONCE: { name: 'Kinkiet', mount: 'WALL', lumen: 500 },
    UPDOWN: { name: 'Kinkiet góra-dół', mount: 'WALL', lumen: 700 },
    LED_STRIP: { name: 'Taśma LED (np. pod szafkami)', mount: 'WALL', lumen: 800, linear: true },
    MIRROR: { name: 'Kinkiet przy lustrze', mount: 'WALL', lumen: 800, linear: true },
    STEP: { name: 'Oprawa schodowa', mount: 'WALL', lumen: 100, beam: 60 }
};

/** Wykończenia obudowy oprawy. */
export const LAMP_FINISHES = {
    white: { name: 'Biały', color: '#f2f3f5', roughness: 0.45, metalness: 0.05 },
    black: { name: 'Czarny', color: '#22252a', roughness: 0.5, metalness: 0.1 },
    brass: { name: 'Mosiądz', color: '#c29b48', roughness: 0.3, metalness: 0.85 },
    copper: { name: 'Miedź', color: '#b86b4b', roughness: 0.3, metalness: 0.85 },
    steel: { name: 'Stal', color: '#c8cdd3', roughness: 0.28, metalness: 0.85 },
    wood: { name: 'Drewno', color: '#b98b56', roughness: 0.65, metalness: 0 }
};

export const KELVINS = { 2700: 'ciepła 2700 K', 3000: 'ciepła 3000 K', 4000: 'neutralna 4000 K', 5000: 'chłodna 5000 K' };

/** Zwis lampy wiszącej od sufitu do spodu klosza [m]. */
export const PENDANT_DROP = 0.7;

/** Długość profilu albo taśmy LED [m]. */
export const LED_LENGTH = { min: 0.2, max: 6, typical: 1.2 };

const DROP_LIMITS = { min: 0.2, max: 2.5 };
const BEAM_LIMITS = { min: 10, max: 120 };
const DIM_LIMITS = { min: 1, max: 99 };

const toNum = v => typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN;
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const cleanZero = v => Math.abs(v) < 1e-12 ? 0 : v;

function specOf(lamp) {
    const own = lamp && typeof lamp === 'object' ? lamp : {};
    if (own.mount === 'WALL' || own.mount === 'CEILING') {
        return Object.hasOwn(FIXTURES, own.fixture) && FIXTURES[own.fixture].mount === own.mount
            ? FIXTURES[own.fixture] : FIXTURES[own.mount === 'WALL' ? 'SCONCE' : 'PLAFOND'];
    }
    return Object.hasOwn(FIXTURES, own.fixture) ? FIXTURES[own.fixture] : FIXTURES.PLAFOND;
}

/** Ustawienia lampy z wartościami domyślnymi dla jej miejsca montażu. */
export function readLamp(mep = {}) {
    const own = mep && typeof mep === 'object' ? mep : {};
    const mount = own.mount === 'WALL' ? 'WALL' : 'CEILING';
    const fixture = Object.hasOwn(FIXTURES, own.fixture) && FIXTURES[own.fixture].mount === mount
        ? own.fixture : mount === 'WALL' ? 'SCONCE' : 'PLAFOND';
    const spec = FIXTURES[fixture];
    const kelvin = Object.hasOwn(KELVINS, own.kelvin) ? Number(own.kelvin) : 3000;
    const rawLumen = toNum(own.lumen);
    const lumen = Number.isFinite(rawLumen) && rawLumen > 0 ? clamp(rawLumen, 100, 5000) : spec.lumen;
    const out = { fixture, kelvin, lumen };
    if (spec.linear) {
        const rawLen = toNum(own.length);
        out.length = Number.isFinite(rawLen) && rawLen > 0 ? clamp(rawLen, LED_LENGTH.min, LED_LENGTH.max) : LED_LENGTH.typical;
        out.turn = own.turn === 'Z' ? 'Z' : 'X';
    }
    if (typeof own.finish === 'string' && Object.hasOwn(LAMP_FINISHES, own.finish)) out.finish = own.finish;
    if (spec.hangs) {
        const rawDrop = toNum(own.drop);
        if (Number.isFinite(rawDrop)) out.drop = clamp(rawDrop, DROP_LIMITS.min, DROP_LIMITS.max);
    }
    if (spec.beam) {
        const rawBeam = toNum(own.beam);
        if (Number.isFinite(rawBeam)) out.beam = clamp(rawBeam, BEAM_LIMITS.min, BEAM_LIMITS.max);
    }
    if (spec.heads) {
        const rawHeads = toNum(own.heads);
        out.heads = Number.isFinite(rawHeads) ? clamp(Math.round(rawHeads), spec.heads.min, spec.heads.max) : spec.heads.typical;
    }
    const rawDim = toNum(own.dim);
    if (Number.isFinite(rawDim)) out.dim = clamp(rawDim, DIM_LIMITS.min, DIM_LIMITS.max);
    return out;
}

/** Zwis oprawy od sufitu [m] (0 dla opraw bez zwisu). */
export function dropOf(lamp = {}) {
    const own = lamp && typeof lamp === 'object' ? lamp : {}, spec = specOf(own);
    if (!spec.hangs) return 0;
    const raw = toNum(own.drop);
    return Number.isFinite(raw) ? clamp(raw, DROP_LIMITS.min, DROP_LIMITS.max) : PENDANT_DROP;
}

/** Kąt świecenia oprawy [°] albo null dla opraw bez kąta. */
export function beamOf(lamp = {}) {
    const own = lamp && typeof lamp === 'object' ? lamp : {}, spec = specOf(own);
    if (!spec.beam) return null;
    const raw = toNum(own.beam);
    return Number.isFinite(raw) ? clamp(raw, BEAM_LIMITS.min, BEAM_LIMITS.max) : spec.beam;
}

/** Skuteczny strumień świetlny lampy z uwzględnieniem ściemnienia [lm]. */
export function lampOutput(lamp = {}) {
    const own = lamp && typeof lamp === 'object' ? lamp : {}, spec = specOf(own);
    const rawLumen = toNum(own.lumen);
    const lumen = Number.isFinite(rawLumen) && rawLumen > 0 ? clamp(rawLumen, 100, 5000) : spec.lumen;
    const rawDim = toNum(own.dim);
    const dim = Number.isFinite(rawDim) ? clamp(rawDim, DIM_LIMITS.min, DIM_LIMITS.max) : 100;
    return lumen * dim / 100;
}

/** Kolor światła o temperaturze barwowej k (przybliżenie krzywej ciała doskonale czarnego) jako liczba 0xRRGGBB. */
export function kelvinColor(k) {
    const kelvin = toNum(k);
    const t = (Number.isFinite(kelvin) && kelvin > 0 ? kelvin : 3000) / 100;
    const r = t <= 66 ? 255 : 329.7 * Math.pow(t - 60, -0.1332);
    const g = t <= 66 ? 99.47 * Math.log(t) - 161.12 : 288.12 * Math.pow(t - 60, -0.0755);
    const b = t >= 66 ? 255 : t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04;
    const c = v => Math.round(Math.max(0, Math.min(255, v)));
    return (c(r) << 16) | (c(g) << 8) | c(b);
}

/** Natężenie światła punktowego w scenie dla strumienia w lumenach (plafon 1600 lm świeci jak dotąd: 7,5). */
export const lampPower = (lumen = 0) => (Number.isFinite(toNum(lumen)) ? toNum(lumen) : 0) / 213;

/**
 * Bryły oprawy: [{ shape: 'box' | 'tube', mat: 'body' | 'glow' | 'cord', x, y, z, w, h, d }] (środek elementu, rura wzdłuż z)
 * oraz miejsce źródła światła lightZ. size to wymiary punktu { w, h, d }, a length, turn (X albo Z planu), drop i heads zależą od oprawy.
 */
export function fixtureParts(fixture, size = { w: 0.28, h: 0.28, d: 0.04 }, options = {}) {
    const rawSize = size && typeof size === 'object' ? size : {};
    const w = Number.isFinite(toNum(rawSize.w)) && toNum(rawSize.w) > 0 ? toNum(rawSize.w) : 0.28;
    const h = Number.isFinite(toNum(rawSize.h)) && toNum(rawSize.h) > 0 ? toNum(rawSize.h) : 0.28;
    const d = Number.isFinite(toNum(rawSize.d)) && toNum(rawSize.d) > 0 ? toNum(rawSize.d) : 0.04;
    const opts = options && typeof options === 'object' ? options : {};
    const spec = Object.hasOwn(FIXTURES, fixture) ? FIXTURES[fixture] : FIXTURES.PLAFOND;
    const rawLen = toNum(opts.length);
    const length = Number.isFinite(rawLen) && rawLen > 0 ? clamp(rawLen, LED_LENGTH.min, LED_LENGTH.max) : LED_LENGTH.typical;
    const turn = opts.turn === 'Z' ? 'Z' : 'X';
    const rawDrop = toNum(opts.drop);
    const bottom = Number.isFinite(rawDrop) ? clamp(rawDrop, DROP_LIMITS.min, DROP_LIMITS.max) : PENDANT_DROP;
    const rawHeads = toNum(opts.heads);
    const count = spec.heads
        ? (Number.isFinite(rawHeads) ? clamp(Math.round(rawHeads), spec.heads.min, spec.heads.max) : spec.heads.typical)
        : 1;
    const onWall = spec.mount === 'WALL';
    const atAlong = (mat, shape, u, v, z, along, across, depth) => turn === 'Z' && !onWall
        ? { shape, mat, x: cleanZero(v), y: cleanZero(u), z, w: across, h: along, d: depth }
        : { shape, mat, x: cleanZero(u), y: cleanZero(v), z, w: along, h: across, d: depth };

    if (fixture === 'LED_LINE' || fixture === 'LED_STRIP') {
        const wide = onWall ? 0.016 : 0.05, deep = onWall ? 0.012 : 0.03;
        return {
            lightZ: 0.12,
            parts: [
                atAlong('body', 'box', 0, 0, deep / 2, length, wide, deep),
                atAlong('glow', 'box', 0, 0, deep + 0.001, length - 0.01, wide * 0.7, 0.004)
            ]
        };
    }
    if (fixture === 'TRACK') {
        const headW = Math.min(0.06, (length / count) * 0.78), stemW = Math.min(0.016, headW * 0.4);
        const spots = Array.from({ length: count }, (_, i) => {
            const u = ((i + 0.5) / count - 0.5) * length;
            return [
                atAlong('body', 'box', u, 0, 0.04, stemW, stemW, 0.024),
                atAlong('body', 'tube', u, 0, 0.096, headW, headW, 0.088),
                atAlong('glow', 'tube', u, 0, 0.1415, headW * 0.75, headW * 0.75, 0.003)
            ];
        }).flat();
        return { lightZ: 0.19, parts: [atAlong('body', 'box', 0, 0, 0.014, length, 0.036, 0.028), ...spots] };
    }
    if (fixture === 'PENDANT_BAR') {
        const span = length * 0.32, barD = 0.036, cordD = bottom - barD - 0.016;
        return {
            lightZ: bottom + 0.05,
            parts: [
                atAlong('body', 'box', 0, 0, 0.008, Math.min(length * 0.85, span * 2 + 0.06), 0.04, 0.016),
                atAlong('cord', 'tube', -span, 0, 0.016 + cordD / 2, 0.006, 0.006, cordD),
                atAlong('cord', 'tube', span, 0, 0.016 + cordD / 2, 0.006, 0.006, cordD),
                atAlong('body', 'box', 0, 0, bottom - barD / 2, length, 0.045, barD),
                atAlong('glow', 'box', 0, 0, bottom + 0.002, length - 0.01, 0.032, 0.004)
            ]
        };
    }
    if (fixture === 'PENDANT_GROUP') {
        const shadeW = Math.min(0.16, (length / count) * 0.78), shadeD = Math.min(0.18, bottom - 0.05), cordD = bottom - shadeD - 0.02;
        const pendants = Array.from({ length: count }, (_, i) => {
            const u = ((i + 0.5) / count - 0.5) * length;
            return [
                atAlong('cord', 'tube', u, 0, 0.02 + cordD / 2, 0.006, 0.006, cordD),
                atAlong('body', 'tube', u, 0, bottom - shadeD / 2, shadeW, shadeW, shadeD),
                atAlong('glow', 'tube', u, 0, bottom + 0.002, shadeW * 0.8, shadeW * 0.8, 0.004)
            ];
        }).flat();
        return { lightZ: bottom + 0.05, parts: [atAlong('body', 'box', 0, 0, 0.01, length, 0.06, 0.02), ...pendants] };
    }
    if (fixture === 'MIRROR') {
        return {
            lightZ: 0.14,
            parts: [
                { shape: 'box', mat: 'body', x: 0, y: 0, z: 0.01, w: Math.min(0.18, length * 0.7), h: 0.04, d: 0.02 },
                { shape: 'box', mat: 'body', x: 0, y: 0.01, z: 0.04, w: Math.min(0.08, length * 0.4), h: 0.016, d: 0.04 },
                { shape: 'box', mat: 'body', x: 0, y: 0.008, z: 0.075, w: length, h: 0.026, d: 0.03 },
                { shape: 'box', mat: 'glow', x: 0, y: -0.008, z: 0.076, w: length - 0.01, h: 0.012, d: 0.028 }
            ]
        };
    }
    if (fixture === 'TUBE') {
        return {
            lightZ: 0.17,
            parts: [
                { shape: 'tube', mat: 'body', x: 0, y: 0, z: 0.06, w: 0.08, h: 0.08, d: 0.12 },
                { shape: 'tube', mat: 'glow', x: 0, y: 0, z: 0.1215, w: 0.056, h: 0.056, d: 0.003 }
            ]
        };
    }
    if (fixture === 'CHANDELIER') {
        const radius = Math.max(0.18, Math.min(0.45, Math.max(w, h) * 0.8)), shadeD = Math.min(0.12, bottom * 0.45);
        const armZ = bottom - shadeD - 0.015, stemD = armZ - 0.02;
        const arms = Array.from({ length: 5 }, (_, i) => {
            const a = (i * 2 * Math.PI) / 5, cx = cleanZero(Math.cos(a) * radius), cy = cleanZero(Math.sin(a) * radius);
            return [
                ...[0.25, 0.45, 0.65, 0.85].map(t => ({ shape: 'tube', mat: 'body', x: cleanZero(cx * t), y: cleanZero(cy * t), z: armZ, w: 0.022, h: 0.022, d: 0.014 })),
                { shape: 'tube', mat: 'body', x: cx, y: cy, z: armZ, w: 0.026, h: 0.026, d: 0.03 },
                { shape: 'tube', mat: 'body', x: cx, y: cy, z: bottom - shadeD / 2, w: 0.11, h: 0.11, d: shadeD },
                { shape: 'tube', mat: 'glow', x: cx, y: cy, z: bottom + 0.002, w: 0.08, h: 0.08, d: 0.004 }
            ];
        }).flat();
        return {
            lightZ: bottom + 0.05,
            parts: [
                { shape: 'tube', mat: 'body', x: 0, y: 0, z: 0.01, w: 0.12, h: 0.12, d: 0.02 },
                { shape: 'tube', mat: 'cord', x: 0, y: 0, z: 0.02 + stemD / 2, w: 0.012, h: 0.012, d: stemD },
                { shape: 'tube', mat: 'body', x: 0, y: 0, z: armZ, w: 0.07, h: 0.07, d: 0.03 },
                ...arms
            ]
        };
    }
    if (fixture === 'STEP') {
        return {
            lightZ: 0.08,
            parts: [
                { shape: 'box', mat: 'body', x: 0, y: 0, z: 0.004, w: 0.08, h: 0.08, d: 0.008 },
                { shape: 'box', mat: 'body', x: 0, y: 0.018, z: 0.01, w: 0.064, h: 0.016, d: 0.006 },
                { shape: 'box', mat: 'glow', x: 0, y: -0.01, z: 0.009, w: 0.056, h: 0.032, d: 0.003 }
            ]
        };
    }
    if (fixture === 'PENDANT') {
        const shade = Math.max(0.2, w), shadeD = Math.min(0.22, bottom - 0.04);
        return {
            lightZ: bottom + 0.05,
            parts: [
                { shape: 'tube', mat: 'body', x: 0, y: 0, z: 0.01, w: 0.1, h: 0.1, d: 0.02 }, // rozeta
                { shape: 'tube', mat: 'cord', x: 0, y: 0, z: (bottom - shadeD) / 2, w: 0.008, h: 0.008, d: bottom - shadeD },
                { shape: 'tube', mat: 'body', x: 0, y: 0, z: bottom - shadeD / 2, w: shade, h: shade, d: shadeD }, // klosz
                { shape: 'tube', mat: 'glow', x: 0, y: 0, z: bottom + 0.002, w: shade * 0.8, h: shade * 0.8, d: 0.004 }
            ]
        };
    }
    if (fixture === 'SPOT') return { lightZ: 0.12, parts: [
        { shape: 'tube', mat: 'body', x: 0, y: 0, z: 0.004, w: 0.09, h: 0.09, d: 0.008 },
        { shape: 'tube', mat: 'glow', x: 0, y: 0, z: 0.009, w: 0.05, h: 0.05, d: 0.003 }
    ] };
    if (fixture === 'UPDOWN') return { lightZ: 0.12, parts: [
        { shape: 'box', mat: 'body', x: 0, y: 0, z: 0.05, w: 0.08, h: 0.16, d: 0.1 },
        { shape: 'box', mat: 'glow', x: 0, y: 0.081, z: 0.05, w: 0.06, h: 0.003, d: 0.08 },
        { shape: 'box', mat: 'glow', x: 0, y: -0.081, z: 0.05, w: 0.06, h: 0.003, d: 0.08 }
    ] };
    if (fixture === 'SCONCE') {
        const glowD = Math.max(0.004, d - 0.02);
        return { lightZ: d + 0.11, parts: [
            { shape: 'box', mat: 'body', x: 0, y: 0, z: 0.01, w: w * 0.7, h: h * 0.5, d: 0.02 },
            { shape: 'box', mat: 'glow', x: 0, y: 0, z: 0.02 + glowD / 2, w, h, d: glowD }
        ] };
    }
    return { lightZ: d + 0.11, parts: [ // plafon
        { shape: 'box', mat: 'body', x: 0, y: 0, z: d / 2, w, h, d },
        { shape: 'box', mat: 'glow', x: 0, y: 0, z: d + 0.002, w: Math.max(0.02, w - 0.06), h: Math.max(0.02, h - 0.06), d: 0.01 }
    ] };
}

const FURNITURE_LAMPS = {
    floor_lamp: { defaultH: 1.6, below: 0.16, kelvin: 2700, lumen: 800 },
    table_lamp: { defaultH: 0.5, below: 0.1, kelvin: 2700, lumen: 450 }
};

/** Źródło światła w meblu (lampa podłogowa lub stołowa): { y, kelvin, lumen } albo null. */
export function furnitureLamp(assetId, size) {
    if (!Object.hasOwn(FURNITURE_LAMPS, assetId)) return null;
    const { defaultH, below, kelvin, lumen } = FURNITURE_LAMPS[assetId];
    const rawH = toNum(size?.y ?? size?.h);
    const h = Number.isFinite(rawH) && rawH > 0 ? rawH : defaultH;
    return { y: Math.max(0, h - below), kelvin, lumen };
}

/** Promień plamy światła [m] na płaszczyźnie odległej o height dla kąta świecenia beam [°]. */
export function beamPool(height, beam) {
    const h = toNum(height), b = toNum(beam);
    if (!Number.isFinite(h) || h <= 0 || !Number.isFinite(b) || b <= 0) return 0;
    return h * Math.tan((Math.min(179, b) * Math.PI) / 360);
}

function pointToSegmentDist(px, pz, [ax, az], [bx, bz]) {
    const dx = bx - ax, dz = bz - az, len2 = dx * dx + dz * dz;
    if (len2 < 1e-12) return Math.hypot(px - ax, pz - az);
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / len2));
    return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

function distToPolygon(points, x, z) {
    let best = Infinity;
    for (let i = 0; i < points.length; i++) {
        const d = pointToSegmentDist(x, z, points[i], points[(i + 1) % points.length]);
        if (d < best) best = d;
    }
    return best;
}

function holePolygon(hole) {
    if (Array.isArray(hole) && hole.length >= 3 && hole.every(p => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]))) {
        return hole;
    }
    if (hole && typeof hole === 'object' && [hole.x0, hole.z0, hole.x1, hole.z1].every(Number.isFinite)) {
        const x0 = Math.min(hole.x0, hole.x1), x1 = Math.max(hole.x0, hole.x1);
        const z0 = Math.min(hole.z0, hole.z1), z1 = Math.max(hole.z0, hole.z1);
        return [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
    }
    return null;
}

function axisCoords(lo, hi, maxStep, pad) {
    const span = hi - lo - 2 * pad, mid = (lo + hi) / 2;
    if (span <= 1e-9) return [mid];
    const steps = Math.max(1, Math.ceil(span / maxStep - 1e-9)), step = span / steps;
    const start = mid - (steps * step) / 2;
    return Array.from({ length: steps + 1 }, (_, i) => cleanZero(start + i * step));
}

/**
 * Siatka oczek sufitowych równoległa do osi, wyśrodkowana w prostokącie obejmującym obrys [[x, z], ...].
 * Odstępy w każdej osi są równe i nie większe niż spacing; pomija punkty poza obrysem, w holes i bliżej niż margin od ścian.
 */
export function spotGrid(outline, options = {}) {
    if (!Array.isArray(outline) || outline.length < 3) return [];
    if (!outline.every(p => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]))) return [];
    const { spacing, margin = 0.6, holes = [] } = options || {};
    const rawStep = toNum(spacing), maxStep = Number.isFinite(rawStep) && rawStep > 0 ? rawStep : 1.2;
    const rawPad = toNum(margin), pad = Number.isFinite(rawPad) && rawPad >= 0 ? rawPad : 0.6;
    const holePolys = Array.isArray(holes) ? holes.map(holePolygon).filter(Boolean) : [];
    const inHole = (x, z) => holePolys.some(h => polygonContains(h, x, z) || distToPolygon(h, x, z) < 1e-6);

    const xs = outline.map(p => p[0]), zs = outline.map(p => p[1]);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minZ = Math.min(...zs), maxZ = Math.max(...zs);
    const near = Math.min(pad, (maxX - minX) / 2, (maxZ - minZ) / 2); // w wąskim korytarzu jeden rząd na środku
    const gx = axisCoords(minX, maxX, maxStep, pad), gz = axisCoords(minZ, maxZ, maxStep, pad);
    const out = [];
    for (const z of gz) {
        for (const x of gx) {
            if (!polygonContains(outline, x, z) || inHole(x, z) || distToPolygon(outline, x, z) < near - 1e-7) continue;
            out.push({ x, z });
        }
    }
    if (out.length) return out;
    const cx = cleanZero((minX + maxX) / 2), cz = cleanZero((minZ + maxZ) / 2);
    return polygonContains(outline, cx, cz) && !inHole(cx, cz) ? [{ x: cx, z: cz }] : [];
}

/** Scena światła: zapalone lampy z listy ids (z opcjonalnym ściemnieniem dim); lampy spoza zakresu sceny zostają bez zmian. */
export function applyScene(scene = {}, lampIds = []) {
    const own = scene && typeof scene === 'object' ? scene : {};
    const ids = Array.isArray(lampIds) ? lampIds : [];
    const scope = new Set(Array.isArray(own.scope) ? own.scope : ids);
    const on = new Set(Array.isArray(own.on) ? own.on : []);
    const dims = own.dim && typeof own.dim === 'object' ? own.dim : null;
    return ids.filter(id => scope.has(id)).map(id => {
        const isOn = on.has(id);
        if (isOn && dims && Object.hasOwn(dims, id)) {
            const raw = toNum(dims[id]);
            if (Number.isFinite(raw)) return { id, on: true, dim: clamp(raw, DIM_LIMITS.min, DIM_LIMITS.max) };
        }
        return { id, on: isOn };
    });
}
