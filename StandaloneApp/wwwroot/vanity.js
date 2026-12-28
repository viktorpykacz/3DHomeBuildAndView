// Szafka pod umywalkę i słupek łazienkowy: umywalki, blat, bateria, miejsce na syfon, wysokości i punkty wody.
// Czyste funkcje bez DOM i Three.js (testy: tests/vanity.test.mjs). Fronty i wnętrze rysuje cabinet.js.
//
// Zapis w meblu: cabinet = { bath: { basin?, count?, at?, tap?, mount?, body?, thickness? }, columns? }. Wymiar y mebla to wierzch blatu
// (słupka: jego góra) nad podłogą, a szafka wisząca zaczyna się niżej o grubość blatu i wysokość korpusu (body).

export const BASINS = { INSET: 'Wpuszczana w blat', BOWL: 'Nablatowa', CERAMIC: 'Meblowa, na całą szafkę' };
export const BASIN_PLACES = { CENTER: 'Na środku', LEFT: 'Z lewej', RIGHT: 'Z prawej' };
export const TAPS = { TOP: 'Stojąca', WALL: 'Ścienna' };
export const BATH_MOUNTS = { HUNG: 'Wisząca', PLINTH: 'Na cokole' };
/** Wygodne wymiary; to wskazówki, nie przepisy. */
export const VANITY_RULES = { rim: [0.8, 0.92], pair: 1.2, single: 0.45, depth: 0.4, under: 0.15 };
/** Miejsce na syfon pod blatem i szerokość wycięcia w szufladzie po każdej stronie osi. */
export const SIPHON = { height: 0.2, half: 0.09 };
const BOWL = 0.13, DEEP = 0.14, SLOT = 0.8, WIDE = 1.2, PLINTH = 0.08;

const box = (mat, x, y, z, w, h, d) => ({ shape: 'box', mat, x, y, z, w, h, d });
const tube = (mat, x, y, z, r, h) => ({ shape: 'tube', mat, x, y, z, w: r * 2, h, d: r * 2 });
const span = (mat, x0, x1, y0, y1, z0, z1) => box(mat, (x0 + x1) / 2, y0, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0);
const clamp = (v, low, high) => Math.max(low, Math.min(high, v));
const pick = (options, id) => options[id] ? id : Object.keys(options)[0];
const given = (v, usual) => Number.isFinite(v) && v > 0 ? v : usual;
const cm = v => (Math.round(v * 1000) / 10).toLocaleString('pl-PL');

/** Pełny zapis; hasBasin: szafka z umywalką, bez niej słupek. */
export function readBath(bath, { y }, hasBasin) {
    const mount = pick(BATH_MOUNTS, bath?.mount), basin = hasBasin ? pick(BASINS, bath?.basin) : null, thickness = !hasBasin ? 0 : basin === 'CERAMIC' ? 0.03 : clamp(given(bath?.thickness, 0.03), 0.015, 0.08);
    return { basin, count: hasBasin ? (Number(bath?.count) === 2 ? 2 : 1) : 0, at: pick(BASIN_PLACES, bath?.at), tap: pick(TAPS, bath?.tap), mount, thickness, body: clamp(given(bath?.body, hasBasin ? 0.5 : 1.4), 0.2, Math.max(0.2, y - thickness - 0.05)) };
}

/** Zapis bez wartości domyślnych albo undefined. */
export function packBath(bath, dims, hasBasin) {
    const full = readBath(bath, dims, hasBasin), usual = readBath(null, dims, hasBasin), keys = hasBasin ? ['basin', 'count', 'at', 'tap', 'mount', 'body', 'thickness'] : ['mount', 'body'];
    const own = keys.filter(k => full[k] !== usual[k] && !(k === 'thickness' && full.basin === 'CERAMIC') && !(k === 'body' && full.mount === 'PLINTH') && !(k === 'at' && full.count === 2));
    return own.length ? Object.fromEntries(own.map(k => [k, full[k]])) : undefined;
}

/** Miejsce korpusu: y to spód, h wierzch nad podłogą. */
export const bathRegion = ({ x: w, y, z: d }, b) => ({ w, h: y - b.thickness, d, z: 0, y: b.mount === 'HUNG' ? y - b.thickness - b.body : 0, plinth: b.mount === 'HUNG' ? 0 : PLINTH });
/** O ile misa schodzi poniżej wierzchu korpusu. */
export const bowlDrop = b => b.basin && b.basin !== 'BOWL' ? DEEP - b.thickness : 0;

/** Szerokości kolumn: każda umywalka nad swoją, w wąskiej szafce jedna na całość. */
export function vanityColumns({ x: w }, b) {
    if (b.count === 2) return [null, null];
    if (w <= WIDE + 1e-6) return [null];
    const slot = clamp(w - 0.6, 0.6, SLOT), rest = w - slot;
    if (b.at === 'CENTER') return [null, slot, null];
    const others = Array.from({ length: Math.ceil(rest / 1 - 1e-6) }, () => null);
    return b.at === 'LEFT' ? [slot, ...others] : [...others, slot];
}

/** Numery kolumn z umywalką w układzie z vanityColumns. */
const basinColumns = (n, b) => b.count === 2 ? [0, 1] : [n === 1 || b.at === 'LEFT' ? 0 : b.at === 'RIGHT' ? n - 1 : 1];

/** Własne wnętrza po zmianie układu (wymiar i zapis przed i po): wnętrze pod umywalką zostaje pod umywalką, a szerokości idą za szafką. Liczba kolumn wybrana ręcznie zostaje. */
export function refitColumns(columns, oldDims, oldBath, dims, bath) {
    const was = vanityColumns(oldDims, oldBath), widths = vanityColumns(dims, bath).map(w => w && Math.round(w * 1000) / 1000);
    if (columns.length !== was.length) return columns;
    const from = basinColumns(was.length, oldBath), to = basinColumns(widths.length, bath), rest = columns.filter((_, i) => !from.includes(i));
    let next = 0;
    return widths.map((width, i) => {
        const own = to.includes(i) ? columns[from[Math.min(to.indexOf(i), from.length - 1)]] : rest[Math.min(next++, rest.length - 1)] || columns[from[0]];
        return { ...(width && { width }), zones: structuredClone(own.zones) };
    });
}

/** Umywalki: { x, x0, x1, z0, z1 } obrys misy, x to oś odpływu. */
export function basinsOf({ x: w, z: d }, b) {
    const slot = b.count === 2 ? w / 2 : w <= WIDE + 1e-6 ? Math.min(w, SLOT) : clamp(w - 0.6, 0.6, SLOT), half = Math.min(0.56, slot - 0.08) / 2, back = b.tap === 'TOP' ? 0.12 : 0.06;
    const axes = b.count === 2 ? [-w / 4, w / 4] : b.count === 1 ? [{ CENTER: 0, LEFT: slot / 2 - w / 2, RIGHT: w / 2 - slot / 2 }[b.at]] : [];
    return axes.map(x => ({ x, x0: x - half, x1: x + half, z0: back, z1: d - 0.05 }));
}

/** Blat, misy i baterie. */
export function basinParts(dims, b) {
    const { x: w, y: top, z: d } = dims, basins = basinsOf(dims, b), low = top - b.thickness, isBowl = b.basin === 'BOWL', mat = b.basin === 'CERAMIC' ? 'ceramic' : 'wood', parts = [], t = 0.012;
    if (isBowl) parts.push(span(mat, -w / 2, w / 2, low, top, 0, d));
    else {
        let from = -w / 2;
        for (const s of basins) { // blat z otworami na misy
            parts.push(span(mat, from, s.x0, low, top, 0, d), span(mat, s.x0, s.x1, low, top, 0, s.z0), span(mat, s.x0, s.x1, low, top, s.z1, d));
            from = s.x1;
        }
        parts.push(span(mat, from, w / 2, low, top, 0, d));
    }
    for (const s of basins) {
        const y0 = isBowl ? top : top - DEEP, y1 = isBowl ? top + BOWL : top + (b.basin === 'INSET' ? 0.008 : 0), z = (s.z0 + s.z1) / 2;
        parts.push(span('ceramic', s.x0, s.x1, y0, y0 + t, s.z0, s.z1), span('ceramic', s.x0, s.x0 + t, y0 + t, y1, s.z0, s.z1), span('ceramic', s.x1 - t, s.x1, y0 + t, y1, s.z0, s.z1),
            span('ceramic', s.x0 + t, s.x1 - t, y0 + t, y1, s.z0, s.z0 + t), span('ceramic', s.x0 + t, s.x1 - t, y0 + t, y1, s.z1 - t, s.z1), tube('inox', s.x, y0 + t, z, 0.022, 0.003));
        const rim = isBowl ? top + BOWL : top, reach = s.z0 + 0.12;
        if (b.tap === 'WALL') parts.push(span('inox', s.x - 0.1, s.x + 0.1, rim + 0.16, rim + 0.2, 0, 0.012), span('inox', s.x - 0.012, s.x + 0.012, rim + 0.17, rim + 0.19, 0.012, reach), span('inox', s.x + 0.055, s.x + 0.08, rim + 0.165, rim + 0.195, 0.012, 0.05));
        else parts.push(span('inox', s.x - 0.02, s.x + 0.02, top, rim + 0.14, 0.04, 0.08), span('inox', s.x - 0.014, s.x + 0.014, rim + 0.1, rim + 0.12, 0.08, reach), span('inox', s.x - 0.008, s.x + 0.008, rim + 0.14, rim + 0.15, 0.04, 0.12));
    }
    return parts;
}

/** Syfon w szafce: rura od misy, butelka i odejście do ściany. */
export function siphonParts(x, top, drop, z = 0.16) {
    const low = top - SIPHON.height;
    return [tube('inox', x, low + 0.06, z, 0.018, Math.max(0.01, SIPHON.height - 0.06 - drop)), tube('inox', x, low, z, 0.035, 0.08), span('inox', x - 0.015, x + 0.015, low + 0.04, low + 0.07, 0.006, z)];
}

/** Wysokość krawędzi umywalki nad podłogą. */
export const rimHeight = (dims, bath) => dims.y + (readBath(bath, dims, true).basin === 'BOWL' ? BOWL : 0);

/** Zalecane punkty instalacji: [{ category, x od środka szafki, y od podłogi }]; patrząc na umywalkę ciepła woda jest z lewej. */
export function vanityPoints(dims, bath) {
    const b = readBath(bath, dims, true), { y: bottom, h: top } = bathRegion(dims, b), low = clamp(top - 0.31, bottom + 0.06, top - 0.06), water = b.tap === 'WALL' ? rimHeight(dims, bath) + 0.18 : clamp(top - 0.24, bottom + 0.1, top - 0.04), mm = v => Math.round(v * 1000) / 1000;
    return basinsOf(dims, b).flatMap(({ x }) => [['WATER_HOT', x - 0.075, water], ['WATER_COLD', x + 0.075, water], ['SEWAGE_50', x, low]].map(([category, u, y]) => ({ category, x: mm(u), y: mm(y) })));
}

/** Uwagi do układu, zwykłym językiem; zones z cabinetZones. */
export function vanityNotes(dims, bath, zones = []) {
    const b = readBath(bath, dims, true), rim = rimHeight(dims, bath), under = bathRegion(dims, b).y, R = VANITY_RULES, notes = [];
    if (rim < R.rim[0] - 1e-6 || rim > R.rim[1] + 1e-6) notes.push(`Krawędź umywalki jest ${cm(rim)} cm nad podłogą, wygodnie jest ${cm(R.rim[0])}–${cm(R.rim[1])} cm.`);
    if (b.count === 2 && dims.x < R.pair - 1e-6) notes.push(`Na dwie umywalki potrzeba co najmniej ${cm(R.pair)} cm, szafka ma ${cm(dims.x)} cm.`);
    if (b.count === 1 && dims.x < R.single - 1e-6) notes.push(`Szafka ma ${cm(dims.x)} cm szerokości, umywalka będzie bardzo mała.`);
    if (dims.z < R.depth - 1e-6) notes.push(`Głębokość ${cm(dims.z)} cm wystarcza tylko na małą umywalkę.`);
    if (b.mount === 'HUNG' && under < R.under - 1e-6) notes.push(`Pod szafką zostaje ${cm(under)} cm, trudno tam posprzątać.`);
    const walls = zones.map(z => z.x0).filter(x => x > -dims.x / 2 + 0.01); // ścianki między kolumnami
    if (basinsOf(dims, b).some(s => walls.some(x => b.basin === 'BOWL' ? Math.abs(x - s.x) < SIPHON.half - 1e-6 : x > s.x0 + 1e-6 && x < s.x1 - 1e-6))) notes.push('Ścianka między kolumnami wypada pod umywalką. Zmień liczbę kolumn albo miejsce umywalki.');
    return notes;
}
