// Szafy na ubrania: kolumny i strefy wnętrza, drzwi przesuwne i uchylne, bryły oraz to, co się otwiera.
// Czyste funkcje bez DOM i Three.js (testy: tests/wardrobe.test.mjs).
//
// Zapis w meblu: wardrobe = { doors, mirror?, leaves?, columns: [{ width?, hinge?, open?, zones: [{ kind, height?, count? }] }] },
// kolumny od lewej, strefy od dołu, brak wymiaru = równy podział reszty. Szafa sprzed kreatora ma { inside: [...], doors }
// albo nic i rysuje się jak dawniej, dopóki kreator nie zapisze jej po nowemu.
import { basket, drawerBox, railLength, splitSizes } from './cabinet.js';

export const WARDROBE_INSIDE = { RAIL: 'Drążek z półką', DOUBLE: 'Dwa drążki', SHELVES: 'Półki', DRAWERS: 'Szuflady i półki', LONG: 'Drążek na długie ubrania' };
export const WARDROBE_DOORS = { SLIDING: 'Przesuwne', HINGED: 'Uchylne', NONE: 'Bez drzwi' };
export const WARDROBE_MIRRORS = { NONE: 'Bez lustra', HALF: 'Na co drugim skrzydle', ALL: 'Na wszystkich' };
/** Strefy wnętrza; count: ile sztuk można w nich ustawić i co to jest, height: wysokość po wybraniu w oknie. */
export const WARDROBE_ZONES = {
    RAIL: { name: 'Drążek' }, LONG: { name: 'Drążek na długie ubrania' }, LIFT: { name: 'Drążek opuszczany' }, SHELVES: { name: 'Półki', count: 'Liczba półek', step: 0.36, less: 1 },
    DRAWERS: { name: 'Szuflady', count: 'Liczba szuflad', step: 0.2, less: 0 }, BASKETS: { name: 'Kosze wysuwane', count: 'Liczba koszy', step: 0.28, less: 0 }, TROUSERS: { name: 'Wieszak na spodnie' },
    HOOKS: { name: 'Panel z wieszakami' }, SEAT: { name: 'Siedzisko', height: 0.09 }, SHOES: { name: 'Półki na buty', count: 'Liczba poziomów', step: 0.19, less: 0 }, FLAPS: { name: 'Szafka uchylna na buty', count: 'Liczba klap', step: 0.4, less: 0 }, OPEN: { name: 'Pusta wnęka' }
};
const T = 0.018, PLINTH = 0.08, GAP = 0.003, TRACK = 0.09, DOOR = 0.02, MAX = { columns: 16, zones: 8, count: 10, leaves: 8 };
const TOP = { kind: 'OPEN', height: 0.35 };
const preset = (name, zones) => ({ name, make: () => zones.map(z => ({ ...z })) });
/** Gotowe wnętrza jednej kolumny. */
export const WARDROBE_PRESETS = {
    RAIL: preset('Drążek i półka u góry', [{ kind: 'RAIL' }, TOP]),
    DOUBLE: preset('Dwa drążki', [{ kind: 'RAIL' }, { kind: 'RAIL' }, TOP]),
    LONG: preset('Długie ubrania', [{ kind: 'LONG' }, TOP]),
    SHELVES: preset('Same półki', [{ kind: 'SHELVES' }]),
    DRAWERS: preset('Szuflady i półki', [{ kind: 'DRAWERS', height: 0.8, count: 4 }, { kind: 'SHELVES' }]),
    DRAWERS_RAIL: preset('Szuflady i drążek', [{ kind: 'DRAWERS', height: 0.6, count: 3 }, { kind: 'RAIL' }, TOP]),
    BASKETS: preset('Kosze i półki', [{ kind: 'BASKETS', height: 0.85, count: 3 }, { kind: 'SHELVES' }]),
    TROUSERS: preset('Spodnie, szuflady i drążek', [{ kind: 'DRAWERS', height: 0.4, count: 2 }, { kind: 'TROUSERS', height: 0.75 }, { kind: 'RAIL' }]),
    LIFT: preset('Dwa drążki, górny opuszczany', [{ kind: 'RAIL', height: 1.1 }, { kind: 'LIFT' }]),
    BENCH: preset('Siedzisko z wieszakami i butami', [{ kind: 'SHOES', height: 0.4 }, { kind: 'SEAT', height: 0.09 }, { kind: 'HOOKS' }, TOP]),
    SHOES: preset('Buty, drążek i półka', [{ kind: 'SHOES', height: 0.6 }, { kind: 'RAIL' }, TOP]),
    FLAPS: preset('Szafka uchylna na buty i półki', [{ kind: 'FLAPS', height: 0.85, count: 2 }, { kind: 'SHELVES' }])
};

const box = (mat, x, y, z, w, h, d) => ({ shape: 'box', mat, x, y, z, w, h, d });
const tube = (mat, x, y, z, rx, h, rz = rx) => ({ shape: 'tube', mat, x, y, z, w: rx * 2, h, d: rz * 2 });
const span = (mat, x0, x1, y0, y1, z0, z1) => box(mat, (x0 + x1) / 2, y0, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0);
const cm = v => (Math.round(v * 1000) / 10).toLocaleString('pl-PL');

/** Liczba segmentów dawnej szafy: około 0,5–1 m każdy. */
export const wardrobeSectionCount = width => Math.max(1, Math.round(width / 0.8));
/** Skrzydła przesuwne, każde około metra. */
export const leafCount = width => Math.max(2, Math.min(MAX.leaves, Math.round(width / 1.0)));
/** Liczba kolumn blisko 80 cm każda; przy drzwiach przesuwnych tyle, żeby żadna nie stała na styku skrzydeł. */
export function bestColumns(width, doors, leaves = leafCount(width)) {
    if (doors !== 'SLIDING') return Math.max(1, Math.min(MAX.columns, Math.round(width / 0.6 - 0.2)));
    const leaf = width / leaves, n = Math.max(1, Math.round(leaf / 0.8), Math.ceil(leaf - 0.001)); // najwyżej metr, szersze półki się uginają
    return Math.min(MAX.columns, leaves * n);
}

/** Dawny zapis: rodzaj segmentów i drzwi, z domyślnymi w miejscu brakujących i nieznanych. */
export function readWardrobe(config, width) {
    const auto = ['RAIL', 'SHELVES', 'DRAWERS', 'DOUBLE', 'LONG'], given = Array.isArray(config?.inside) ? config.inside.filter(k => WARDROBE_INSIDE[k]) : [];
    const count = given.length || wardrobeSectionCount(width);
    return { inside: Array.from({ length: count }, (_, i) => given[i] || auto[i % auto.length]), doors: [...Object.keys(WARDROBE_DOORS), 'MIRROR'].includes(config?.doors) ? config.doors : 'SLIDING' };
}

const isNew = config => Array.isArray(config?.columns) && config.columns.length > 0;
const length = v => Number.isFinite(v) && v > 0 ? Math.max(0.08, Math.round(v * 1000) / 1000) : null;

/** Pełny zapis do kreatora i rysowania; dawna szafa zamieniona na kolumny ze strefami. */
export function fullWardrobe(config, { x: w }) {
    if (!isNew(config)) {
        const { inside, doors } = readWardrobe(config, w);
        return fullWardrobe({ doors: doors === 'MIRROR' ? 'SLIDING' : doors, mirror: doors === 'MIRROR' ? 'HALF' : 'NONE', columns: inside.map(kind => ({ zones: WARDROBE_PRESETS[kind].make() })) }, { x: w });
    }
    return {
        doors: WARDROBE_DOORS[config.doors] ? config.doors : 'SLIDING', mirror: WARDROBE_MIRRORS[config.mirror] ? config.mirror : 'NONE',
        leaves: Math.max(2, Math.min(MAX.leaves, Math.round(Number(config.leaves) || leafCount(w)))),
        columns: config.columns.slice(0, MAX.columns).map(c => {
            const zones = (Array.isArray(c?.zones) && c.zones.length ? c.zones : [{ kind: 'OPEN' }]).slice(0, MAX.zones);
            return { width: length(c?.width), hinge: c?.hinge === 'RIGHT' ? 'RIGHT' : 'LEFT', open: !!c?.open, zones: zones.map(z => {
                const kind = WARDROBE_ZONES[z?.kind] ? z.kind : 'OPEN';
                return { kind, height: length(z?.height), count: WARDROBE_ZONES[kind].count ? Math.max(0, Math.min(MAX.count, Math.round(Number(z.count) || 0))) : 0 }; // 0: liczba dobrana do wysokości
            }) };
        })
    };
}

/** Zapis bez wartości domyślnych. */
export function packWardrobe(config, size) {
    const { doors, mirror, leaves, columns } = fullWardrobe(config, size);
    return { doors, ...(mirror !== 'NONE' && { mirror }), ...(doors === 'SLIDING' && leaves !== leafCount(size.x) && { leaves }), columns: columns.map(({ width, hinge, open, zones }) => ({
        ...(width && { width }), ...(hinge === 'RIGHT' && { hinge }), ...(open && { open }), zones: zones.map(({ kind, height, count }) => ({ kind, ...(height && { height }), ...(count && { count }) }))
    })) };
}

/** Propozycja dla nowej szafy. */
export function newWardrobe(width, height, doors = 'SLIDING', leaves = leafCount(width)) {
    const order = height > 2.1 ? ['DOUBLE', 'DRAWERS_RAIL', 'SHELVES', 'LONG'] : ['RAIL', 'DRAWERS', 'SHELVES', 'LONG'];
    return { doors, leaves, columns: Array.from({ length: bestColumns(width, doors, leaves) }, (_, i) => ({ zones: WARDROBE_PRESETS[order[i % order.length]].make() })) };
}

/** Propozycja zabudowy przedpokoju: szafy z drzwiami i na końcu ławka bez drzwi. W płytkiej drążek zastępują wieszaki. */
export function newHallway(width, height, doors = 'HINGED', depth = 0.6) {
    const n = Math.max(0, Math.min(MAX.columns - 1, Math.ceil((width - 1) / 0.6 - 0.01))), bench = n && Math.round(Math.min(1, width * 0.6) * 100) / 100;
    const order = ['SHOES', 'SHELVES', 'FLAPS', 'RAIL'], make = i => WARDROBE_PRESETS[order[i % 4]].make().map(z => z.kind === 'RAIL' && depth < 0.55 ? { ...z, kind: 'HOOKS' } : z);
    return { doors, columns: [...Array.from({ length: n }, (_, i) => ({ zones: make(i) })), { ...(n && { width: bench }), open: true, zones: WARDROBE_PRESETS.BENCH.make() }] };
}

/** Propozycja jednej ściany garderoby. corner { side, depth }: koniec (1 prawy), przed którym stoi następna ściana o tej głębokości; from: od którego wnętrza zacząć. */
export function newCloset(width, height, corner = null, from = 0) {
    const order = height > 2.1 ? ['DRAWERS_RAIL', 'SHELVES', 'DOUBLE', 'LONG'] : ['DRAWERS', 'RAIL', 'SHELVES', 'LONG'], end = corner && width > corner.depth + 0.75 ? Math.round(Math.min(Math.max(Math.min(corner.depth + 0.45, 1), corner.depth + 0.36), width - 0.4) * 1000) / 1000 : 0;
    if (corner && !end) return { doors: 'NONE', columns: [{ zones: WARDROBE_PRESETS[height > 2.1 ? 'DOUBLE' : 'RAIL'].make() }] };
    const rest = width - end, n = Math.max(1, Math.min(MAX.columns - 1, Math.max(Math.round(rest / 0.8), Math.ceil(rest - 0.001))));
    const columns = Array.from({ length: n }, (_, i) => ({ zones: WARDROBE_PRESETS[order[(i + from) % 4]].make() }));
    if (end) columns.push({ width: end, zones: WARDROBE_PRESETS[height > 2.1 ? 'DOUBLE' : 'RAIL'].make() }); // w głąb narożnika sięga się po drążku
    return { doors: 'NONE', columns: corner?.side < 0 ? columns.reverse() : columns };
}

/** Odbicie w lustrze: kolumny od drugiej strony, zawiasy zamienione. */
export function mirrorWardrobe(config) {
    if (isNew(config)) return { ...config, columns: [...config.columns].reverse().map(({ hinge, ...c }) => ({ ...c, ...(hinge !== 'RIGHT' && { hinge: 'RIGHT' }) })) };
    return config?.inside ? { ...config, inside: [...config.inside].reverse() } : config;
}

/** Strefy z położeniem na froncie (x od środka, y od podłogi): [{ id, column, index, x0, x1, y0, y1, kind, height, count }]. */
export function wardrobeZones(size, config) {
    const { columns } = fullWardrobe(config, size), widths = splitSizes(size.x, columns.map(c => c.width));
    let x = -size.x / 2;
    return columns.flatMap(({ zones }, column) => {
        const x0 = x, x1 = x += widths[column], heights = splitSizes(size.y - PLINTH, zones.map(z => z.height));
        let y = PLINTH;
        return zones.map((zone, index) => ({ ...zone, id: `${column}.${index}`, column, index, x0, x1, y0: y, y1: y += heights[index], number: countOf(zone, heights[index]) }));
    });
}
const countOf = ({ kind, count }, height) => {
    const { step, less, count: name } = WARDROBE_ZONES[kind];
    return !name ? 0 : count || Math.max(1, Math.min(MAX.count, Math.round(height / step) - less));
};

/** Skrzydła przesuwne: x0–x1 zamknięte, o0–o1 otwarte; parzyste i nieparzyste jadą po osobnych szynach. */
function slidingLeaves(w, n) {
    const leaf = w / n + 0.03, step = (w - leaf) / Math.max(1, n - 1);
    return Array.from({ length: n }, (_, i) => {
        const place = i % 2 ? i - 1 : i + 1 < n ? i + 1 : i - 1, at = k => -w / 2 + k * step;
        return { id: `L${i}`, i, place, leaf, x0: at(i), x1: at(i) + leaf, o0: at(place), o1: at(place) + leaf, dist: (place - i) * step };
    });
}
const overlaps = (a0, a1, b0, b1) => a1 > b0 + 0.025 && a0 < b1 - 0.025; // skrzydła zachodzą na siebie 3 cm, środkiem na styku kolumn
const leavesClash = (a, b) => a !== b && (a.place === b.place || (a.place === b.i && b.place === a.i));

/** Ubrania na drążku: wieszaki obok siebie, różnej długości. */
function garments(x0, x1, top, longest, d) {
    const n = Math.max(1, Math.min(8, Math.floor((x1 - x0) / 0.09))), step = (x1 - x0) / n;
    return longest < 0.15 ? [] : Array.from({ length: n }, (_, i) => { const len = longest * [1, 0.86, 0.94, 0.8][i % 4]; return box(['fabric', 'linen', 'metal'][i % 3], x0 + (i + 0.5) * step, top - len, d / 2, Math.min(0.04, step * 0.6), len, Math.min(0.5, d * 0.8)); });
}

/** Wnętrze strefy nowej szafy: stałe części (fixed) i to, co się wysuwa (pulls). z1: lico szuflad. */
function zoneParts(zone, { x0, x1, y0, y1 }, z1) {
    const h = y1 - y0, w = x1 - x0, cx = (x0 + x1) / 2, rail = railLength(z1 - T), fixed = [], pulls = [], { kind, number: n } = zone, pull = (name, motion, front, inside, crate) => pulls.push({ id: `${zone.id}.${pulls.length}`, name, motion, front, inside, ...(crate && { crate }) });
    const bar = y => span('inox', x0, x1, y, y + 0.025, z1 / 2 - 0.012, z1 / 2 + 0.012);
    if (kind === 'RAIL' || kind === 'LONG') fixed.push(bar(Math.max(y0 + 0.02, y1 - 0.07)), ...garments(x0 + 0.03, x1 - 0.03, y1 - 0.08, Math.min(kind === 'LONG' ? 1.5 : 1, h - 0.14), z1));
    if (kind === 'SHELVES') for (let k = 0; k <= n; k++) {
        const y = y0 + h * k / (n + 1), top = Math.min(0.2, h / (n + 1) - T - 0.04);
        if (k) fixed.push(span('white', x0, x1, y - T / 2, y + T / 2, 0.01, z1 - 0.01));
        if (top > 0.05) fixed.push(...[0.28, 0.72].filter((_, i) => (k + i) % 3).map(s => box((k + (s > 0.5)) % 2 ? 'linen' : 'fabric', x0 + w * s, y + (k ? T / 2 : 0), z1 * 0.5, w * 0.3, top, z1 * 0.6)));
    }
    if (kind === 'DRAWERS') for (let i = 0; i < n; i++) {
        const a = y0 + h * i / n, b = y0 + h * (i + 1) / n, height = Math.max(0.03, Math.min(0.25, b - a - 0.04));
        pull('szufladę', { kind: 'SLIDE', dist: rail }, [span('front', x0 + 0.005, x1 - 0.005, a + GAP, b - GAP, z1 - T, z1)], drawerBox(x0 + 0.018, x1 - 0.018, a + 0.012, height, z1 - T, rail), { w: w - 0.036, h: height, length: rail, face: b - a - 2 * GAP });
    }
    if (kind === 'BASKETS') for (let i = 0; i < n; i++) {
        const a = y0 + h * i / n + 0.02, high = Math.max(0.03, Math.min(0.18, h / n - 0.05));
        pull('kosz', { kind: 'SLIDE', dist: rail }, [], [...basket(x0 + 0.015, x1 - 0.015, a, z1 - rail, z1, high), box(i % 2 ? 'linen' : 'fabric', cx, a + 0.008, z1 - rail / 2, w * 0.75, high * 0.7, rail * 0.75)]);
    }
    if (kind === 'TROUSERS') {
        const top = y1 - 0.06, bars = Math.max(3, Math.min(8, Math.floor(w / 0.09))), low = Math.min(0.62, h - 0.12), from = z1 - rail, at = i => x0 + 0.03 + (w - 0.06) * (i + 0.5) / bars;
        pull('wieszak na spodnie', { kind: 'SLIDE', dist: rail }, [], [span('inox', x0 + 0.015, x1 - 0.015, top, top + 0.02, z1 - 0.02, z1), span('inox', x0 + 0.015, x1 - 0.015, top, top + 0.02, from, from + 0.02),
            ...Array.from({ length: bars }, (_, i) => box('inox', at(i), top, z1 - rail / 2, 0.01, 0.01, rail - 0.04)),
            ...(low > 0.1 ? Array.from({ length: bars }, (_, i) => box(i % 2 ? 'dark' : 'fabric', at(i), top - low, z1 - rail / 2, 0.025, low, rail * 0.7)) : [])]);
    }
    if (kind === 'HOOKS') { // panel w kolorze frontów, na nim haczyki i kilka okryć
        const hooks = Math.max(2, Math.min(10, Math.round(w / 0.16))), y = Math.max(y0 + h * 0.5, y1 - 0.16), at = i => x0 + w * (i + 0.5) / hooks, long = Math.min(0.95, y - y0 - 0.05), out = Math.min(0.1, z1 * 0.3);
        fixed.push(span('front', x0, x1, y0, y1, 0.008, 0.026), ...Array.from({ length: hooks }, (_, i) => span('metal', at(i) - 0.008, at(i) + 0.008, y, y + 0.03, 0.026, 0.026 + out * 0.7)));
        if (long > 0.2) for (let i = 0; i < hooks; i += 2) fixed.push(box(['fabric', 'metal', 'linen'][i / 2 % 3], at(i), y - long * (i % 4 ? 0.8 : 1), 0.03 + out / 2, Math.min(0.3, w / hooks * 0.95), long * (i % 4 ? 0.8 : 1), out * 0.8));
    }
    if (kind === 'SEAT') { // poduszka na skrzyni; niska strefa to sama poduszka
        const soft = h > 0.14 ? y1 - 0.07 : y0;
        if (soft > y0) fixed.push(span('front', x0, x1, y0, soft, 0.01, z1));
        fixed.push(span('fabric', x0 + 0.004, x1 - 0.004, soft, y1, 0.01, z1));
    }
    if (kind === 'SHOES') for (let i = 0; i < n; i++) {
        const y = y0 + h * i / n, base = i ? y + T / 2 : y, pairs = Math.max(1, Math.floor(w / 0.26)), tall = Math.min(0.1, h / n - T - 0.02), deep = Math.min(0.28, z1 - 0.04);
        if (i) fixed.push(span('white', x0, x1, y - T / 2, y + T / 2, 0.01, z1 - 0.01));
        if (tall > 0.03) for (let k = 0; k < pairs; k++) if ((k + i) % 3 !== 2) for (const s of [-0.055, 0.055]) fixed.push(box(['dark', 'fabric', 'linen'][(k + 2 * i) % 3], x0 + w * (k + 0.5) / pairs + s, base, z1 - 0.02 - deep / 2, 0.085, tall, deep));
    }
    if (kind === 'FLAPS') for (let i = 0; i < n; i++) {
        const a = y0 + h * i / n, b = y0 + h * (i + 1) / n, deep = Math.min(0.2, z1 - T - 0.03), tall = Math.max(0.02, Math.min(0.12, b - a - 0.06));
        pull('klapę na buty', { kind: 'LIFT', y: a + GAP, z: z1, angle: 0.75 }, [span('front', x0 + 0.005, x1 - 0.005, a + GAP, b - GAP, z1 - T, z1)],
            [span('white', x0 + 0.02, x1 - 0.02, a + 0.012, a + 0.02, z1 - T - deep, z1 - T), ...[0.25, 0.75].map(s => box(s < 0.5 ? 'dark' : 'fabric', x0 + w * s, a + 0.02, z1 - T - deep / 2, w * 0.3, tall, deep * 0.9))]);
    }
    if (kind === 'LIFT') { // ramiona opadają do przodu razem z drążkiem
        const top = y1 - 0.08, arm = Math.min(0.75, h - 0.12), low = top - arm, z = z1 * 0.45;
        pull('drążek', { kind: 'LIFT', y: low, z, angle: 1.15 }, [], [...[x0 + 0.02, x1 - 0.035].map(x => span('inox', x, x + 0.015, low, top, z - 0.012, z + 0.012)), span('inox', x0 + 0.02, x1 - 0.02, top, top + 0.025, z - 0.012, z + 0.012),
            span('inox', cx - 0.01, cx + 0.01, top - Math.min(0.3, arm * 0.5), top, z - 0.008, z + 0.008)]);
        fixed.push(...[x0, x1 - 0.02].map(x => span('metal', x, x + 0.02, low - 0.02, low + 0.1, z - 0.04, z + 0.04)));
    }
    return { fixed, pulls };
}

/** Jeden segment dawnej szafy: stałe części i fronty szuflad. */
function oldSection(kind, x0, x1, y0, y1, d) {
    const w = x1 - x0, cx = (x0 + x1) / 2, t = T, shelf = y => box('white', cx, y, d / 2, w, t, d - 0.04), drawers = [];
    const rail = y => tube('inox', cx, y, d / 2, w / 2, 0.025, 0.0125);
    const hanging = (yTop, len) => box('fabric', cx, yTop - len, d / 2, w * 0.8, len, d * 0.55); // ubrania na drążku
    const parts = [];
    if (kind === 'RAIL') { const top = y1 - 0.35; parts.push(shelf(top), rail(top - 0.07), hanging(top - 0.1, 1.0)); }
    if (kind === 'LONG') { const top = y1 - 0.35; parts.push(shelf(top), rail(top - 0.07), hanging(top - 0.1, Math.min(1.5, top - y0 - 0.15))); }
    if (kind === 'DOUBLE') {
        const top = y1 - 0.35, mid = y0 + (top - y0) / 2;
        parts.push(shelf(top), rail(top - 0.07), hanging(top - 0.1, Math.min(0.9, top - mid - 0.15)), shelf(mid), rail(mid - 0.07), hanging(mid - 0.1, Math.min(0.9, mid - y0 - 0.15)));
    }
    if (kind === 'SHELVES') for (let y = y0 + 0.36; y < y1 - 0.15; y += 0.36) parts.push(shelf(y));
    if (kind === 'DRAWERS') {
        const drawer = 0.2, length = railLength(d - 0.089);
        for (let i = 0; i < 4; i++) drawers.push({ front: [box('front', cx, y0 + i * drawer + 0.004, d - 0.08, w - 0.01, drawer - 0.008, 0.018)], inside: drawerBox(x0 + 0.018, x1 - 0.018, y0 + i * drawer + 0.014, 0.14, d - 0.089, length), dist: length });
        for (let y = y0 + 4 * drawer + 0.36; y < y1 - 0.15; y += 0.36) parts.push(shelf(y));
        parts.push(shelf(y0 + 4 * drawer));
    }
    return { fixed: parts, pulls: drawers.map(({ front, inside, dist }, i) => ({ i, name: 'szufladę', motion: { kind: 'SLIDE', dist }, front, inside })) };
}

/**
 * Bryły szafy, w układzie i z polami jak cabinetModel: body (zamknięta), shell (z wnętrzem), moving, isSeeThrough.
 * moving ma też clash (części, które się chowają, gdy ta się otwiera) i sweep (szuflady na drodze skrzydła); motion SHIFT { dist } to ruch w bok.
 * frame (tylko nowa szafa): do formatek, inner to głębokość korpusu, cells: światło kolumn z liczbą półek dzielących, pulls: wszystko, co się wysuwa, także zablokowane.
 * blocked: numery kolumn, w których szuflady nie wyjdą, bo stoją na styku skrzydeł. hasDoors: false pokazuje samo wnętrze.
 */
export function wardrobeModel(size, config, hasDoors = true) {
    const { x: w, y: h, z: d } = size, isOld = !isNew(config), old = isOld && readWardrobe(config, w), full = fullWardrobe(config, size), doors = full.doors, isSliding = doors === 'SLIDING';
    const inner = doors === 'NONE' ? d : isSliding || isOld ? d - TRACK : d - DOOR - 0.002, isOpenFront = doors === 'NONE' || !hasDoors;
    const isBare = c => isOpenFront || (doors === 'HINGED' && !isOld && full.columns[c].open); // kolumna, przed którą nie ma drzwi
    const base = box('dark', 0, 0, inner / 2, w - 0.02, PLINTH, inner - 0.04), shell = [base, box('white', 0, h - T, inner / 2, w, T, inner), box('white', 0, PLINTH, inner / 2, w, T, inner), box('white', 0, PLINTH, 0.004, w, h - PLINTH, 0.008)];
    const track = isSliding && hasDoors ? [box('metal', 0, h - 0.06, inner + 0.045, w, 0.06, 0.09)] : [], moving = [], columns = [], cells = [], pulls = [], blocked = new Set();
    // Korpus i wnętrze
    if (isOld) {
        const n = old.inside.length, step = (w - T) / n;
        for (let i = 0; i <= n; i++) shell.push(box('white', -w / 2 + T / 2 + i * step, PLINTH, inner / 2, T, h - PLINTH - T, inner));
        old.inside.forEach((kind, i) => {
            const x0 = -w / 2 + T + i * step, x1 = -w / 2 + (i + 1) * step, made = oldSection(kind, x0, x1, PLINTH + T, h - T, inner);
            columns.push({ x0: x0 - T, x1: x1 + T });
            shell.push(...made.fixed);
            pulls.push(...made.pulls.map(p => ({ ...p, id: `${i}.0.${p.i}`, zone: `${i}.0`, column: i, x0, x1 })));
        });
    } else {
        const zones = wardrobeZones(size, config);
        for (const first of zones.filter(z => z.index === 0)) {
            const own = zones.filter(z => z.column === first.column), isFirst = !first.column, isLast = first.column === full.columns.length - 1, x0 = first.x0 + (isFirst ? T : T / 2), x1 = first.x1 - (isLast ? T : T / 2), z1 = isBare(first.column) ? inner : inner - 0.015;
            columns.push({ x0: first.x0, x1: first.x1 });
            cells.push({ x0, x1, z1, dividers: own.filter((_, i) => i && own[i - 1].kind !== 'SEAT').length });
            if (isFirst) shell.push(span('white', x0 - T, x0, PLINTH + T, h - T, 0.008, inner));
            shell.push(span('white', x1, x1 + T, PLINTH + T, h - T, 0.008, inner));
            own.forEach((zone, i) => {
                const isOnSeat = own[i - 1]?.kind === 'SEAT', y0 = zone.y0 + (isOnSeat ? 0 : i ? T / 2 : T), y1 = zone.y1 - (own[i + 1] ? (zone.kind === 'SEAT' ? 0 : T / 2) : T);
                if (i && !isOnSeat) shell.push(span('white', x0, x1, zone.y0 - T / 2, zone.y0 + T / 2, 0.008, z1));
                const made = zoneParts(zone, { x0, x1, y0, y1 }, z1);
                shell.push(...made.fixed);
                pulls.push(...made.pulls.map(p => ({ ...p, zone: zone.id, column: zone.column, x0, x1 })));
            });
        }
    }
    // Drzwi
    const leaves = isSliding && hasDoors ? slidingLeaves(w, isOld ? Math.max(2, Math.round(w / 1.0)) : full.leaves) : [], isMirror = i => full.mirror === 'ALL' || (full.mirror === 'HALF' && i % 2 === 1), mat = i => isMirror(i) ? (isOld ? 'inox' : 'mirror') : 'front';
    const inAll = l => l.i % 2 === 1; // te skrzydła odsuwa „Otwórz wszystko”
    for (const l of leaves) moving.push({
        id: l.id, name: 'skrzydło', motion: { kind: 'SHIFT', dist: l.dist }, front: [box(mat(l.i), (l.x0 + l.x1) / 2, 0.01, inner + (l.i % 2 ? 0.025 : 0.06), l.leaf, h - 0.07, 0.02)], inside: [], behind: [], zone: l.id,
        clash: leaves.filter(o => leavesClash(l, o)).map(o => o.id), sweep: [], ...(!inAll(l) && { isAside: true })
    });
    if (doors === 'HINGED' && hasDoors) columns.forEach(({ x0, x1 }, c) => {
        if (isBare(c)) return;
        const leaf = (id, a, b, side) => { moving.push({ id, name: 'drzwi', motion: { kind: 'HINGE', x: side > 0 ? a : b, z: isOld ? inner + 0.02 : d, angle: -side * 1.66 }, behind: [], inside: [], zone: id, column: c,
            front: [isOld ? box('front', (a + b) / 2, PLINTH + GAP, inner + 0.01, b - a - 2 * GAP, h - PLINTH - 2 * GAP, 0.02) : span(mat(c), a + GAP, b - GAP, PLINTH + GAP, h - GAP, d - DOOR, d)] }); };
        if (isOld) { const step = (w - T) / columns.length, a = -w / 2 + c * step + T / 2; leaf(`D${c}`, a, a + step, 1); }
        else if (x1 - x0 > 0.605) { leaf(`D${c}.L`, x0, (x0 + x1) / 2, 1); leaf(`D${c}.R`, (x0 + x1) / 2, x1, -1); }
        else leaf(`D${c}`, x0, x1, full.columns[c].hinge === 'RIGHT' ? -1 : 1);
    });
    // Co się wysuwa i co musi się wcześniej odsunąć
    for (const { i, column, x0, x1, ...p } of pulls) {
        const need = leaves.filter(l => overlaps(l.x0, l.x1, x0, x1)), over = leaves.filter(l => overlaps(l.o0, l.o1, x0, x1));
        if (need.some(l => over.includes(l) || need.some(o => leavesClash(l, o)))) {
            blocked.add(column);
            shell.push(...p.front, ...p.inside);
            continue;
        }
        const isHidden = !isOld && !isBare(column), behind = doors === 'HINGED' && hasDoors ? moving.filter(m => m.column === column).map(m => m.id) : need.map(l => l.id);
        const part = { ...p, front: isHidden ? [] : p.front, inside: isHidden ? [...p.front, ...p.inside] : p.inside, behind, ...(leaves.length && { clash: over.map(l => l.id) }), ...((need.some(l => !inAll(l)) || over.some(inAll)) && { isAside: true }) };
        moving.push(part);
        for (const l of leaves) if (overlaps(Math.min(l.x0, l.o0), Math.max(l.x1, l.o1), x0, x1)) {
            const leaf = moving.find(m => m.id === l.id);
            leaf.sweep.push(part.id);
            if (over.includes(l)) leaf.clash.push(part.id);
        }
    }
    const isSeeThrough = !isOld && columns.some((_, c) => isBare(c)), hull = isOld ? shell.filter(p => !pulls.some(q => q.inside.includes(p))) : [base, box('white', 0, PLINTH, inner / 2, w, h - PLINTH, inner)];
    return { body: [...hull, ...track], shell: [...shell, ...track], isSeeThrough, moving: moving.map(({ column, ...p }) => p), blocked: [...blocked], columns, ...(!isOld && { frame: { inner, cells, pulls } }) };
}

/** Bryły zamkniętej szafy: podgląd wstawiania, miniatury, powierzchnia frontów, szkic na rzucie. */
export function closedWardrobe(size, config) {
    const m = wardrobeModel(size, config);
    return m.isSeeThrough ? [...m.shell, ...m.moving.flatMap(p => p.behind.length ? p.front : [...p.front, ...p.inside])] : [...m.body, ...m.moving.flatMap(p => p.front)];
}

/** Czy zapis pochodzi z kreatora (kolumny ze strefami), a nie sprzed niego. */
export const isDesigned = isNew;

/** Fronty z uchwytem, jak handledFronts: drzwi uchylne, a bez drzwi szuflady. at: wysokość środka uchwytu. */
export function wardrobeFronts(size, config) {
    if (!isNew(config)) return [];
    return wardrobeModel(size, config).moving.filter(p => p.front.length === 1 && p.motion.kind !== 'SHIFT').map(p => {
        const isDoorLeaf = p.motion.kind === 'HINGE', part = p.front[0];
        return { id: p.id, part, across: !isDoorLeaf, isLow: false, side: isDoorLeaf && p.motion.angle > 0 ? -1 : 1, ...(isDoorLeaf && { at: Math.min(1.05, part.y + part.h / 2) }) };
    });
}

/** Boki w kolorze frontów, 3 mm na zewnątrz korpusu. */
export const wardrobeSides = ({ x: w, y: h, z: d }) => [-1, 1].map(s => box('side', s * (w / 2 + 0.0015), 0, d / 2, 0.003, h, d - 0.002));

/** Uwagi do układu, zwykłym językiem. corner { side, depth }: szafa stojąca w narożniku przed końcem tej. */
export function wardrobeNotes(size, config, corner = null) {
    const m = wardrobeModel(size, config), full = fullWardrobe(config, size), notes = [];
    if (m.blocked.length) notes.push(`${m.blocked.length > 1 ? 'Kolumny' : 'Kolumna'} ${m.blocked.map(c => c + 1).join(', ')}: skrzydła mijają się na środku, więc to, co się wysuwa, zostanie zablokowane. Zmień liczbę kolumn albo skrzydeł.`);
    if (corner) {
        const edge = corner.side * (size.x / 2 - corner.depth), c = corner.side > 0 ? m.columns.length - 1 : 0, way = m.columns[c].x1 - m.columns[c].x0 - corner.depth;
        const hit = [...new Set(m.moving.filter(p => p.motion.kind !== 'HINGE' && p.motion.kind !== 'SHIFT').map(p => Number(p.id.split('.')[0])))].filter(i => corner.side > 0 ? m.columns[i].x1 > edge + 0.005 : m.columns[i].x0 < edge - 0.005);
        if (hit.length) notes.push(`Kolumna ${hit.map(i => i + 1).join(', ')}: to, co się wysuwa, uderzy w narożniku w sąsiednią ścianę garderoby. Wybierz drążek albo półki.`);
        if (way < 0.345) notes.push(`Kolumna w narożniku jest za wąska: sąsiednia ściana garderoby zostawia do niej ${cm(Math.max(0, way))} cm dojścia, wygodne ma co najmniej 35 cm.`);
        if (full.doors !== 'NONE') notes.push('Drzwi zderzą się w narożniku z sąsiednią ścianą garderoby.');
    }
    const wide = m.columns.map((c, i) => [i + 1, c.x1 - c.x0]).filter(([, w]) => w > 1.005);
    if (wide.length) notes.push(`${wide.length > 1 ? 'Kolumny' : 'Kolumna'} ${wide.map(([i, w]) => `${i} (${cm(w)} cm)`).join(', ')}: półki i drążek szersze niż 100 cm mogą się uginać.`);
    const depth = size.z - (full.doors === 'SLIDING' ? TRACK : full.doors === 'HINGED' ? DOOR : 0);
    if (depth < 0.5 && full.columns.some(c => c.zones.some(z => ['RAIL', 'LONG', 'LIFT'].includes(z.kind)))) notes.push(`W środku zostaje ${cm(depth)} cm głębokości, a wieszaki potrzebują około 50–55 cm.`);
    return notes;
}
