// Oświetlenie elewacji i ogrodu: rodzaje opraw, odczyt ustawień, bryły 3D oraz smugi światła na ścianie.
// Czyste funkcje bez DOM, Three.js i importów (testy: tests/facade-lights.test.mjs). Jednostki w metrach, Y w górę.

export const FACADE_LIGHTS = {
    WALL_DOWN:    { name: 'Kinkiet w dół',           mount: 'WALL',   lumen: 450, kelvin: 3000, beam: 35 },
    WALL_UP_DOWN: { name: 'Kinkiet góra-dół',        mount: 'WALL',   lumen: 700, kelvin: 3000, beam: 35 },
    GROUND_WASH:  { name: 'Reflektor na elewację',   mount: 'GROUND', lumen: 900, kelvin: 3000, beam: 45 },
    TREE_SPOT:    { name: 'Reflektor na drzewo',     mount: 'GROUND', lumen: 600, kelvin: 3000, beam: 25 },
    BOLLARD:      { name: 'Słupek',                  mount: 'GROUND', lumen: 500, kelvin: 3000, beam: 60 },
    SOFFIT_SPOT:  { name: 'Oczko w podbitce',        mount: 'SOFFIT', lumen: 400, kelvin: 3000, beam: 40 },
    EAVE_LINE:    { name: 'Linia LED pod okapem',    mount: 'SOFFIT', lumen: 800, kelvin: 3000, beam: 60, linear: true },
    PLINTH_LINE:  { name: 'Linia LED przy cokole',   mount: 'WALL',   lumen: 600, kelvin: 3000, beam: 60, linear: true },
    STEP_LINE:    { name: 'LED pod stopniem',        mount: 'WALL',   lumen: 300, kelvin: 3000, beam: 60, linear: true },
    HOUSE_NUMBER: { name: 'Podświetlony numer domu', mount: 'WALL',   lumen: 150, kelvin: 3000, beam: 60 }
};

export const FACADE_KELVINS = [2700, 3000, 4000];
export const FACADE_FINISHES = ['black', 'anthracite', 'white', 'steel', 'corten'];
/** Wygląd obudów z FACADE_FINISHES. */
export const FACADE_FINISH_LOOK = {
    black: { name: 'Czarny', color: '#1f2124', roughness: 0.55, metalness: 0.3 },
    anthracite: { name: 'Antracyt', color: '#3b4045', roughness: 0.55, metalness: 0.3 },
    white: { name: 'Biały', color: '#f2f2ef', roughness: 0.5, metalness: 0.05 },
    steel: { name: 'Stal', color: '#b9bec4', roughness: 0.35, metalness: 0.8 },
    corten: { name: 'Corten', color: '#8a4b2a', roughness: 0.9, metalness: 0.15 }
};
/** Wysokość środka oprawy ściennej nad podłogą, gdy użytkownik jej nie poda. */
export const FACADE_ELEV = { WALL_DOWN: 2.1, WALL_UP_DOWN: 1.8, PLINTH_LINE: 0.05, STEP_LINE: 0.1, HOUSE_NUMBER: 1.7 };

const MAX_CELLS = 1500;
const MIN_ALPHA = 0.02;
const FAINT = 0.003;        // smugi opraw sięgają dalej, bo na ekranie słaby skraj jeszcze widać
const SCONCE_FAINT = 0.001; // kinkiet świeci tuż przy ścianie, więc jasność spada szybciej
const MIN_DIST = 0.15;
const DEFAULT_CELL = 0.1;
// Kinkiet świeci tuż przy ścianie: smuga jest wąska, więc siatka musi być gęstsza.
const SCONCE_CELL = 0.04;
const DEFAULT_REACH = 1.2;
const DEFAULT_LINEAR_LENGTH = 1.2;
const GRID_EPS = 1e-9;

const clean = v => (v === 0 ? 0 : v);

function toFinite(v) {
    if (v === null || v === undefined || typeof v === 'boolean') return NaN;
    if (typeof v === 'string' && v.trim() === '') return NaN;
    const n = Number(v);
    return Number.isFinite(n) ? n : NaN;
}

function clampNum(v, min, max, fallback) {
    const n = toFinite(v);
    return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
}

/** Zwraca zwalidowane ustawienia oprawy elewacyjnej z wartościami domyślnymi. */
export function readFacadeLight(point = {}) {
    const p = point && typeof point === 'object' ? point : {};
    const fallback = p.mount === 'GROUND' ? 'GROUND_WASH' : p.mount === 'SOFFIT' ? 'SOFFIT_SPOT' : 'WALL_DOWN';
    const fixture = typeof p.fixture === 'string' && Object.hasOwn(FACADE_LIGHTS, p.fixture) ? p.fixture : fallback;
    const spec = FACADE_LIGHTS[fixture];
    const k = toFinite(p.kelvin);
    const kelvin = FACADE_KELVINS.includes(k) ? k : spec.kelvin;
    const lumen = clampNum(p.lumen, 50, 5000, spec.lumen);
    const beam = clampNum(p.beam, 15, 60, spec.beam);
    const finish = typeof p.finish === 'string' && FACADE_FINISHES.includes(p.finish) ? p.finish : 'black';
    const out = { fixture, kelvin, lumen, beam, finish };
    if (spec.linear) {
        out.length = clampNum(p.length, 0.2, 12, DEFAULT_LINEAR_LENGTH);
    }
    if (fixture === 'HOUSE_NUMBER') {
        const raw = typeof p.text === 'string' || typeof p.text === 'number' ? String(p.text).trim() : '';
        out.text = raw ? raw.slice(0, 5) : '1';
    }
    return out;
}

const partBox = (mat, x, y, z, w, h, d) => ({
    shape: 'box', mat, x: clean(x), y: clean(y), z: clean(z), w: clean(w), h: clean(h), d: clean(d)
});

const partTube = (mat, x, y, z, w, h, d = w) => ({
    shape: 'tube', mat, x: clean(x), y: clean(y), z: clean(z), w: clean(w), h: clean(h), d: clean(d)
});

/**
 * Bryły oprawy { shape, mat: 'body' | 'glow' | 'metal', x, y, z, w, h, d } (środek w x i z, y to spód).
 * Oprawa ścienna ma środek wysokości na 0 i z >= 0 od ściany, na terenie spód na 0, w podbitce górę na 0.
 */
export function facadeLightParts(light) {
    const cfg = typeof light === 'string' ? readFacadeLight({ fixture: light }) : readFacadeLight(light);
    const len = cfg.length || DEFAULT_LINEAR_LENGTH;
    const glowLen = Math.max(0.05, Math.round((len - 0.01) * 1000) / 1000);

    switch (cfg.fixture) {
        case 'WALL_DOWN':
            return [
                partBox('metal', 0, -0.05, 0.01, 0.07, 0.1, 0.02),
                partBox('body', 0, -0.076, 0.065, 0.09, 0.156, 0.09),
                partBox('glow', 0, -0.08, 0.065, 0.07, 0.004, 0.07)
            ];
        case 'WALL_UP_DOWN':
            return [
                partBox('metal', 0, -0.05, 0.01, 0.07, 0.1, 0.02),
                partBox('body', 0, -0.096, 0.065, 0.09, 0.192, 0.09),
                partBox('glow', 0, -0.1, 0.065, 0.07, 0.004, 0.07),
                partBox('glow', 0, 0.096, 0.065, 0.07, 0.004, 0.07)
            ];
        case 'GROUND_WASH':
            return [
                partBox('metal', 0, 0, 0, 0.14, 0.02, 0.1),
                partBox('body', 0, 0.02, 0, 0.18, 0.09, 0.11),
                partBox('glow', 0, 0.11, 0, 0.15, 0.01, 0.08)
            ];
        case 'TREE_SPOT':
            return [
                partTube('metal', 0, 0, 0, 0.06, 0.08, 0.06),
                partTube('body', 0, 0.08, 0, 0.1, 0.13, 0.1),
                partTube('glow', 0, 0.21, 0, 0.08, 0.01, 0.08)
            ];
        case 'BOLLARD':
            return [
                partTube('metal', 0, 0, 0, 0.14, 0.03, 0.14),
                partTube('body', 0, 0.03, 0, 0.11, 0.46, 0.11),
                partTube('glow', 0, 0.49, 0, 0.11, 0.13, 0.11),
                partTube('body', 0, 0.62, 0, 0.12, 0.03, 0.12)
            ];
        case 'SOFFIT_SPOT':
            return [
                partTube('body', 0, -0.011, 0, 0.09, 0.011, 0.09),
                partTube('glow', 0, -0.015, 0, 0.06, 0.004, 0.06)
            ];
        case 'EAVE_LINE':
            return [
                partBox('metal', 0, -0.014, 0, len, 0.014, 0.024),
                partBox('glow', 0, -0.02, 0, glowLen, 0.006, 0.018)
            ];
        case 'PLINTH_LINE':
            return [
                partBox('metal', 0, -0.014, 0.012, len, 0.024, 0.024),
                partBox('glow', 0, 0.01, 0.012, glowLen, 0.004, 0.016)
            ];
        case 'STEP_LINE':
            return [
                partBox('metal', 0, -0.006, 0.009, len, 0.016, 0.018),
                partBox('glow', 0, -0.01, 0.009, glowLen, 0.004, 0.012)
            ];
        case 'HOUSE_NUMBER': {
            const chars = Math.max(1, (cfg.text || '1').length);
            const w = Math.round((0.14 + chars * 0.06) * 1000) / 1000;
            const plateW = Math.round(w * 0.65 * 1000) / 1000;
            return [
                partBox('glow', 0, -0.1, 0.006, Math.round((w - 0.02) * 1000) / 1000, 0.2, 0.012),
                partBox('body', 0, -0.11, 0.02, w, 0.22, 0.016),
                partBox('metal', 0, -0.045, 0.03, plateW, 0.09, 0.004)
            ];
        }
        default:
            return [];
    }
}

/** Wymiary oprawy { w, h, d } jak u innych punktów: d to odległość od ściany albo wysokość na terenie i w podbitce. */
export function facadeLightSize(light, mount) {
    const parts = facadeLightParts(light), span = (at, half) => [Math.min(...parts.map(p => at(p) - (half ? half(p) : 0))), Math.max(...parts.map(p => at(p) + (half ? half(p) : 0)))];
    const [x0, x1] = span(p => p.x, p => p.w / 2), [z0, z1] = span(p => p.z, p => p.d / 2), y0 = Math.min(...parts.map(p => p.y)), y1 = Math.max(...parts.map(p => p.y + p.h));
    const round = v => Math.round(v * 1000) / 1000;
    return mount === 'WALL' ? { w: round(x1 - x0), h: round(2 * Math.max(-y0, y1)), d: round(z1) } : { w: round(x1 - x0), h: round(z1 - z0), d: round(y1 - y0) };
}

// ---- Siatka smugi na ścianie ----

function validWall(wall) {
    if (!wall || typeof wall !== 'object') return false;
    return Number.isFinite(wall.u0) && Number.isFinite(wall.u1) &&
        Number.isFinite(wall.y0) && Number.isFinite(wall.y1) &&
        wall.u1 > wall.u0 + GRID_EPS && wall.y1 > wall.y0 + GRID_EPS;
}

function clipHoles(holes, bounds) {
    if (!Array.isArray(holes)) return [];
    const out = [];
    for (const h of holes) {
        if (!h || typeof h !== 'object') continue;
        if (!Number.isFinite(h.u0) || !Number.isFinite(h.u1) || !Number.isFinite(h.y0) || !Number.isFinite(h.y1)) continue;
        const u0 = Math.max(bounds.u0, Math.min(h.u0, h.u1));
        const u1 = Math.min(bounds.u1, Math.max(h.u0, h.u1));
        const y0 = Math.max(bounds.y0, Math.min(h.y0, h.y1));
        const y1 = Math.min(bounds.y1, Math.max(h.y0, h.y1));
        if (u1 - u0 > GRID_EPS && y1 - y0 > GRID_EPS) out.push({ u0, u1, y0, y1 });
    }
    return out;
}

function prepareTop(top) {
    if (!Array.isArray(top)) return null;
    const pts = top
        .filter(p => Array.isArray(p) && p.length >= 2 && Number.isFinite(p[0]) && Number.isFinite(p[1]))
        .map(p => [p[0], p[1]]);
    if (!pts.length) return null;
    if (pts.length === 1) return () => pts[0][1];

    let left = pts[0], right = pts[0];
    for (const p of pts) {
        if (p[0] < left[0]) left = p;
        if (p[0] > right[0]) right = p;
    }

    return u => {
        for (let i = 0; i < pts.length - 1; i++) {
            const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
            const span = bx - ax;
            if (Math.abs(span) < GRID_EPS) continue;
            if ((u >= ax - GRID_EPS && u <= bx + GRID_EPS) || (u >= bx - GRID_EPS && u <= ax + GRID_EPS)) {
                const t = Math.max(0, Math.min(1, (u - ax) / span));
                return ay + (by - ay) * t;
            }
        }
        return u <= left[0] ? left[1] : right[1];
    };
}

function uniqueStops(min, max, extras) {
    const inner = extras.filter(v => v > min + GRID_EPS && v < max - GRID_EPS).sort((a, b) => a - b);
    const stops = [clean(min)];
    for (const v of inner) {
        if (v - stops[stops.length - 1] > GRID_EPS) stops.push(clean(v));
    }
    stops.push(clean(max));
    return stops;
}

function subdivideStops(stops, step) {
    const lines = [stops[0]];
    let canCoarsen = false;
    for (let i = 0; i < stops.length - 1; i++) {
        const a = stops[i], b = stops[i + 1], span = b - a;
        const n = Math.max(1, Math.ceil((span - 1e-12) / step));
        if (n > 1) canCoarsen = true;
        for (let k = 1; k < n; k++) lines.push(clean(a + span * (k / n)));
        lines.push(clean(b));
    }
    return { lines, canCoarsen };
}

function evaluateGrid(bounds, holes, topAt, uStops, yStops, step, evalE, normalizeToPeak, minAlpha) {
    const uGrid = subdivideStops(uStops, step);
    const yGrid = subdivideStops(yStops, step);
    const uLines = uGrid.lines, yLines = yGrid.lines;
    const nu = uLines.length, ny = yLines.length;
    const canCoarsen = uGrid.canCoarsen || yGrid.canCoarsen;

    const values = new Float64Array(nu * ny);
    for (let j = 0; j < ny; j++) {
        const y = yLines[j], row = j * nu;
        for (let i = 0; i < nu; i++) {
            values[row + i] = evalE(uLines[i], y);
        }
    }

    const candidates = [];
    let maxE = 0;
    for (let j = 0; j < ny - 1; j++) {
        const y0 = yLines[j], y1 = yLines[j + 1], ym = (y0 + y1) * 0.5;
        const row0 = j * nu, row1 = (j + 1) * nu;
        for (let i = 0; i < nu - 1; i++) {
            const u0 = uLines[i], u1 = uLines[i + 1], um = (u0 + u1) * 0.5;
            if (topAt && ym > topAt(um) + GRID_EPS) continue;
            let inHole = false;
            for (let h = 0; h < holes.length; h++) {
                const hole = holes[h];
                if (um > hole.u0 && um < hole.u1 && ym > hole.y0 && ym < hole.y1) {
                    inHole = true;
                    break;
                }
            }
            if (inHole) continue;
            const e00 = values[row0 + i], e10 = values[row0 + i + 1];
            const e11 = values[row1 + i + 1], e01 = values[row1 + i];
            if (e00 > maxE) maxE = e00;
            if (e10 > maxE) maxE = e10;
            if (e11 > maxE) maxE = e11;
            if (e01 > maxE) maxE = e01;
            candidates.push({ u0, u1, y0, y1, e00, e10, e11, e01 });
        }
    }

    if (!(maxE > 0) || !candidates.length) {
        return { cells: [], peak: 0, canCoarsen: false };
    }

    const scale = normalizeToPeak ? 1 / maxE : 1;
    const cells = [];
    for (let k = 0; k < candidates.length; k++) {
        const c = candidates[k];
        const a00 = clean(c.e00 * scale), a10 = clean(c.e10 * scale);
        const a11 = clean(c.e11 * scale), a01 = clean(c.e01 * scale);
        if (a00 < minAlpha && a10 < minAlpha && a11 < minAlpha && a01 < minAlpha) continue;
        cells.push({ u0: c.u0, u1: c.u1, y0: c.y0, y1: c.y1, a: [a00, a10, a11, a01] });
    }

    return {
        cells,
        peak: cells.length ? clean(maxE) : 0,
        canCoarsen
    };
}

function buildWashGrid(bounds, rawHoles, top, cell, evalE, normalizeToPeak, minAlpha = MIN_ALPHA) {
    const holes = clipHoles(rawHoles, bounds);
    const topAt = prepareTop(top);
    const uStops = uniqueStops(bounds.u0, bounds.u1, holes.flatMap(h => [h.u0, h.u1]));
    const yStops = uniqueStops(bounds.y0, bounds.y1, holes.flatMap(h => [h.y0, h.y1]));

    const rawCell = toFinite(cell);
    let step = rawCell > 0 ? Math.max(1e-3, rawCell) : DEFAULT_CELL;
    const area = (bounds.u1 - bounds.u0) * (bounds.y1 - bounds.y0);
    if (area / (step * step) > 60000) step = Math.sqrt(area / 60000);

    let res = evaluateGrid(bounds, holes, topAt, uStops, yStops, step, evalE, normalizeToPeak, minAlpha);
    while (res.cells.length > MAX_CELLS && res.canCoarsen) {
        const ratio = Math.sqrt(res.cells.length / (MAX_CELLS * 0.94));
        step *= Math.max(1.12, ratio);
        res = evaluateGrid(bounds, holes, topAt, uStops, yStops, step, evalE, normalizeToPeak, minAlpha);
    }
    return { cells: res.cells, peak: res.peak };
}

/**
 * Smuga kierunkowego źródła światła przed licem ściany:
 * zwraca { cells: [{ u0, u1, y0, y1, a: [a00, a10, a11, a01] }], peak }.
 */
export function wallWash(opts = {}) {
    if (!opts || typeof opts !== 'object') return { cells: [], peak: 0 };
    const { source, aim, beam, wall, holes = [], cell = DEFAULT_CELL, minAlpha = MIN_ALPHA } = opts;
    if (!validWall(wall) || !source || !aim) return { cells: [], peak: 0 };
    const su = toFinite(source.u), sy = toFinite(source.y), sd = toFinite(source.d);
    const au = toFinite(aim.u), ay = toFinite(aim.y), ad = toFinite(aim.d);
    if (!Number.isFinite(su) || !Number.isFinite(sy) || !(sd > 0)) return { cells: [], peak: 0 };
    if (!Number.isFinite(au) || !Number.isFinite(ay) || !Number.isFinite(ad)) return { cells: [], peak: 0 };
    const aimLen = Math.hypot(au, ay, ad);
    if (!(aimLen > 0)) return { cells: [], peak: 0 };

    const b = clampNum(beam, 1, 179, 40);
    const cosHalf = Math.cos((b * 0.5) * Math.PI / 180);
    const m = Math.log(0.5) / Math.log(cosHalf);
    const rd = -sd;

    const evalE = (u, y) => {
        const ru = u - su, ry = y - sy;
        const rawR = Math.hypot(ru, ry, rd);
        if (!(rawR > 0)) return 0;
        const cosTheta = Math.min(1, (ru * au + ry * ay + rd * ad) / (rawR * aimLen));
        if (!(cosTheta > 0)) return 0;
        const intensity = Math.pow(cosTheta, m);
        const r = Math.max(MIN_DIST, rawR);
        return (intensity * sd) / (r * r * r);
    };

    const bounds = { u0: wall.u0, u1: wall.u1, y0: wall.y0, y1: wall.y1 };
    return buildWashGrid(bounds, holes, wall.top, cell, evalE, true, minAlpha);
}

/**
 * Smuga świecącej linii poziomej [u0, u1] na wysokości y w stronę 'UP' albo 'DOWN':
 * jasność maleje liniowo od 1 przy linii do 0 w odległości reach.
 */
export function lineWash(opts = {}) {
    if (!opts || typeof opts !== 'object') return { cells: [], peak: 0 };
    const { u0, u1, y, dir = 'DOWN', reach = DEFAULT_REACH, wall, holes = [], cell = DEFAULT_CELL } = opts;
    if (!validWall(wall)) return { cells: [], peak: 0 };
    const rawU0 = toFinite(u0), rawU1 = toFinite(u1), lineY = toFinite(y);
    const r = reach === undefined ? DEFAULT_REACH : toFinite(reach);
    if (!Number.isFinite(rawU0) || !Number.isFinite(rawU1) || !Number.isFinite(lineY) || !(r > 0)) {
        return { cells: [], peak: 0 };
    }
    const lu0 = Math.min(rawU0, rawU1), lu1 = Math.max(rawU0, rawU1);
    if (!(lu1 > lu0 + GRID_EPS)) return { cells: [], peak: 0 };

    const up = dir === 'UP';
    const bandU0 = Math.max(wall.u0, lu0), bandU1 = Math.min(wall.u1, lu1);
    const bandY0 = Math.max(wall.y0, up ? lineY : lineY - r);
    const bandY1 = Math.min(wall.y1, up ? lineY + r : lineY);
    if (!(bandU1 > bandU0 + GRID_EPS) || !(bandY1 > bandY0 + GRID_EPS)) {
        return { cells: [], peak: 0 };
    }

    const evalA = (_u, py) => {
        const dist = up ? py - lineY : lineY - py;
        if (dist < -GRID_EPS || dist >= r) return 0;
        return Math.max(0, Math.min(1, 1 - Math.max(0, dist) / r));
    };

    const bounds = { u0: bandU0, u1: bandU1, y0: bandY0, y1: bandY1 };
    return buildWashGrid(bounds, holes, wall.top, cell, evalA, false, MIN_ALPHA);
}

/**
 * Składa smugi oprawy na ścianie dla położenia place = { u, y, d }.
 * Oprawy bez smugi na ścianie zwracają [].
 */
export function washesOf(light, place, wall, holes = []) {
    if (!place || typeof place !== 'object' || !validWall(wall)) return [];
    const u = toFinite(place.u), y = toFinite(place.y), rawD = toFinite(place.d);
    if (!Number.isFinite(u) || !Number.isFinite(y)) return [];

    const cfg = typeof light === 'string' ? readFacadeLight({ fixture: light }) : readFacadeLight(light);
    const half = (cfg.length || DEFAULT_LINEAR_LENGTH) * 0.5;

    switch (cfg.fixture) {
        case 'WALL_DOWN': {
            const d = rawD > 0 ? rawD : 0.065;
            return [wallWash({ source: { u, y, d }, aim: { u: 0, y: -5, d: -1 }, beam: cfg.beam, minAlpha: SCONCE_FAINT, wall, holes, cell: SCONCE_CELL })];
        }
        case 'WALL_UP_DOWN': {
            const d = rawD > 0 ? rawD : 0.065;
            return [
                wallWash({ source: { u, y, d }, aim: { u: 0, y: -5, d: -1 }, beam: cfg.beam, minAlpha: SCONCE_FAINT, wall, holes, cell: SCONCE_CELL }),
                wallWash({ source: { u, y, d }, aim: { u: 0, y: 5, d: -1 }, beam: cfg.beam, minAlpha: SCONCE_FAINT, wall, holes, cell: SCONCE_CELL })
            ];
        }
        case 'SOFFIT_SPOT': {
            const d = rawD > 0 ? rawD : 0.25;
            return [wallWash({ source: { u, y, d }, aim: { u: 0, y: -4, d: -1 }, beam: cfg.beam, minAlpha: FAINT, wall, holes })];
        }
        case 'GROUND_WASH': {
            const d = rawD > 0 ? rawD : 0.4;
            return [wallWash({ source: { u, y, d }, aim: { u: 0, y: 3, d: -1 }, beam: cfg.beam, minAlpha: FAINT, wall, holes })];
        }
        case 'EAVE_LINE':
            return [lineWash({ u0: u - half, u1: u + half, y, dir: 'DOWN', reach: 1.2, wall, holes })];
        case 'PLINTH_LINE':
            return [lineWash({ u0: u - half, u1: u + half, y, dir: 'UP', reach: 1.2, wall, holes })];
        case 'STEP_LINE':
            return [lineWash({ u0: u - half, u1: u + half, y, dir: 'DOWN', reach: 0.4, wall, holes })];
        default:
            return [];
    }
}
