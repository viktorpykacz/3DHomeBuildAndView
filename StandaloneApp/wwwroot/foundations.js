// Fundamenty i nadproża: ławy i ściany fundamentowe pod ścianami nośnymi najniższej kondygnacji, nadproża nad otworami.
// Czyste funkcje bez DOM i Three.js (tests/foundations.test.mjs). Metry, poziomy względem ±0,00.

/** Ściana od tej grubości jest nośna i stoi na ławie (jak w statystykach). */
export const BEARING = 0.2;

/** Głębokość przemarzania gruntu wg PN-81/B-03020 dla czterech stref Polski. */
export const FROST_ZONES = { 1: 0.8, 2: 1.0, 3: 1.2, 4: 1.4 };

export const FOUNDATION_DEFAULTS = { width: 0.6, height: 0.4, zone: 2 };

/** Ustawienia fundamentów z domyślnymi wartościami i w rozsądnych granicach. */
export function readFoundation(stored = {}) {
    const out = { ...FOUNDATION_DEFAULTS, ...(stored || {}) };
    const clamp = (v, lo, hi, d) => Number.isFinite(Number(v)) ? Math.max(lo, Math.min(hi, Number(v))) : d;
    out.width = clamp(out.width, 0.3, 1.5, FOUNDATION_DEFAULTS.width);
    out.height = clamp(out.height, 0.2, 1, FOUNDATION_DEFAULTS.height);
    if (!FROST_ZONES[out.zone]) out.zone = FOUNDATION_DEFAULTS.zone;
    return { width: out.width, height: out.height, zone: Number(out.zone) };
}

/**
 * Ławy i ściany fundamentowe pod ścianami nośnymi.
 * walls: ściany najniższej kondygnacji { start, end, thickness }; floorLevel: poziom jej podłogi; slab: grubość płyty na gruncie;
 * ground: poziom terenu. Spód ławy leży na głębokości przemarzania pod terenem albo niżej, gdy podłoga jest w ziemi.
 * Długości po osiach ścian, jak w przedmiarze.
 */
export function foundationLayout(walls, { floorLevel = 0, slab = 0.3, ground = 0, width, height, zone } = {}) {
    const f = readFoundation({ width, height, zone });
    const wallTop = floorLevel - slab, bottom = Math.min(ground - FROST_ZONES[f.zone], wallTop - f.height), top = bottom + f.height;
    const runs = walls.filter(w => w.thickness >= BEARING - 1e-9).map(w => {
        const length = Math.hypot(w.end.x - w.start.x, w.end.z - w.start.z);
        return { start: w.start, end: w.end, length, thickness: w.thickness, footingWidth: Math.max(f.width, w.thickness + 0.2), bottom, top, wallTop };
    }).filter(r => r.length > 1e-6);
    const sum = fn => runs.reduce((s, r) => s + fn(r), 0);
    const wallHeight = Math.max(0, wallTop - top);
    return {
        runs, bottom, top, wallTop, depth: ground - bottom,
        length: sum(r => r.length),
        footingVolume: sum(r => r.length * r.footingWidth * f.height),
        wallArea: sum(r => r.length * wallHeight),
        wallVolume: sum(r => r.length * wallHeight * r.thickness),
        trench: sum(r => r.length * (r.footingWidth + 0.6) * Math.max(0, ground - bottom)) // wykop z odsadzką 30 cm z każdej strony
    };
}

/** Długość nadproża: otwór plus oparcie na murze z obu stron, zaokrąglona w górę do 25 cm jak długości prefabrykatów. */
export function lintelLength(width, thickness) {
    const support = thickness >= BEARING - 1e-9 ? 0.15 : 0.1;
    return Math.ceil((width + 2 * support) / 0.25 - 1e-9) * 0.25;
}

/**
 * Zestawienie nadproży pogrupowane po długości i grubości ściany.
 * openings: [{ width, thickness (ściany), toRoof }]; otwór sięgający dachu nie ma nadproża.
 */
export function lintelSchedule(openings) {
    const groups = new Map();
    for (const o of openings) {
        if (o.toRoof || !(o.width > 0)) continue;
        const length = lintelLength(o.width, o.thickness), thickness = Math.round(o.thickness * 100) / 100;
        const key = `${length}|${thickness}`;
        const g = groups.get(key) || { length, thickness, bearing: thickness >= BEARING - 1e-9, count: 0 };
        g.count++;
        groups.set(key, g);
    }
    return [...groups.values()].sort((a, b) => b.bearing - a.bearing || a.thickness - b.thickness || a.length - b.length);
}
