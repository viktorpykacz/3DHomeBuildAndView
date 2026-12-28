// Szafki kuchenne z wnętrzem: podział na kolumny i strefy, fronty, szuflady, okucia, bryły zamkniętej i otwartej szafki
// oraz kolejność otwierania. Czyste funkcje bez DOM i Three.js (testy: tests/cabinet.test.mjs).
//
// Zapis w meblu: cabinet = { columns: [{ width?, zones: [{ front, height?, glass?, drawers?, shelves?, fitting?, inner? }] }] },
// strefy od dołu do góry, brak wymiaru = równy podział reszty. Brak pola cabinet = wygląd z DEFAULTS.

import { SIPHON, basinParts, basinsOf, bathRegion, bowlDrop, packBath, readBath, siphonParts, vanityColumns } from './vanity.js';

export const FRONTS = {
    LEFT: 'Drzwi, zawiasy z lewej', RIGHT: 'Drzwi, zawiasy z prawej', PAIR: 'Drzwi podwójne', DRAWER: 'Szuflada', PULL: 'Front wysuwany (cargo, kosze)',
    LIFT: 'Otwierany do góry', OPEN: 'Bez frontu', BLIND: 'Zaślepka (stały front)', DROP: 'Zmywarka (opuszczany)',
    OVEN: 'Piekarnik', MICRO: 'Mikrofalówka'
};
export const FITTING_NAMES = {
    NONE: 'Puste', SINK: 'Miejsce na syfon', CAROUSEL: 'Karuzela', CORNER: 'Wysuw narożny', CARGO: 'Kosze cargo', BINS: 'Kosze na odpady',
    CUTLERY: 'Wkład na sztućce', PLATES: 'Wkład na talerze', DISHWASHER: 'Zmywarka', FRIDGE: 'Lodówka', FREEZER: 'Zamrażarka',
    OVEN: 'Piekarnik', MICROWAVE: 'Mikrofalówka', WASHER: 'Pralka', HOOD: 'Okap', BROOM: 'Miejsce na odkurzacz i szczotki', LAUNDRY: 'Kosz na pranie'
};
const DOOR = ['NONE', 'SINK', 'CAROUSEL', 'CORNER', 'WASHER', 'HOOD', 'BROOM'];
/** Okucia, które można wybrać do danego frontu. */
export const FITTINGS = { LEFT: DOOR, RIGHT: DOOR, PAIR: DOOR, LIFT: ['NONE', 'HOOD'], OPEN: ['NONE'], BLIND: ['NONE'], DRAWER: ['NONE', 'CUTLERY', 'PLATES', 'SINK'], PULL: ['CARGO', 'BINS', 'LAUNDRY'], DROP: ['DISHWASHER'], OVEN: ['OVEN'], MICRO: ['MICROWAVE'] };
const DEVICES = ['OVEN', 'MICROWAVE', 'WASHER', 'HOOD'];
const isBuiltIn = front => front === 'OVEN' || front === 'MICRO'; // sprzęt widoczny z przodu, bez frontu meblowego
export const isDoor = front => front === 'LEFT' || front === 'RIGHT' || front === 'PAIR';
/** Za tym frontem (albo bez niego) mogą stać półki i szuflady wewnętrzne. */
export const hasInterior = zone => (isDoor(zone.front) && zone.fitting === 'NONE') || (zone.front === 'LIFT' && zone.fitting === 'NONE') || zone.front === 'OPEN';

const T = 0.018, FRONT = 0.02, GAP = 0.003, BACK = 0.004;
const MAX = { columns: 12, zones: 8, shelves: 6, drawers: 5 };
const MIN_SIZE = 0.08;

const box = (mat, x, y, z, w, h, d) => ({ shape: 'box', mat, x, y, z, w, h, d });
const tube = (mat, x, y, z, r, h) => ({ shape: 'tube', mat, x, y, z, w: r * 2, h, d: r * 2 });
const span = (mat, x0, x1, y0, y1, z0, z1) => box(mat, (x0 + x1) / 2, y0, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0);

// Część mebla zajęta przez szafkę: cokół, blat nad nią, cofnięcie i nawis z tyłu.
const plain = (plinth, extra) => ({ plinth, region: (w, h, d) => ({ w, h, d, z: 0 }), ...extra });
const CABINETS = {
    kitchen_base: plain(0.1), kitchen_drawers: plain(0.1), kitchen_tall: plain(0.1), kitchen_wall: plain(0, { isLow: true }),
    kitchen_dishwasher: plain(0.1, { only: ['DROP'] }), kitchen_fridge: plain(0.1, { only: ['LEFT', 'RIGHT'] }),
    kitchen_worktop: { plinth: 0.1, region: (w, h, d) => ({ w, h: h - 0.04, d: d - 0.02, z: 0 }), hasTop: true },
    kitchen_island: { plinth: 0.1, region: (w, h, d) => ({ w: w - 0.04, h: h - 0.04, d: d * 0.7, z: d * 0.3 - 0.01 }), hasTop: true },
    bath_vanity: { bath: 'BASIN' }, bath_tall: { bath: 'TALL' } // miejsce korpusu wynika z cabinet.bath
};
/** Miejsce szafki w meblu { w, h, d, z, y: spód, plinth }, a w łazience także bath (pełny zapis). */
function regionOf(assetId, dims, config) {
    const { plinth, region, bath } = CABINETS[assetId];
    if (!bath) return { y: 0, plinth, ...region(dims.x, dims.y, dims.z) };
    const full = readBath(config?.bath, dims, bath === 'BASIN');
    return { ...bathRegion(dims, full), bath: full };
}
export const isBath = assetId => !!CABINETS[assetId]?.bath;
export const isCabinet = assetId => !!CABINETS[assetId];
/** Fronty do wyboru dla mebla; zmywarka i lodówka mają swoje wnętrze i nie zmieniają się w szafkę. */
export const frontsFor = assetId => CABINETS[assetId].only || (isBath(assetId) && ['LEFT', 'RIGHT', 'PAIR', 'DRAWER', 'PULL', 'OPEN', 'BLIND']) || Object.keys(FRONTS).filter(f => f !== 'DROP' && (f !== 'OVEN' || CABINETS[assetId].plinth > 0));
/** Okucia i sprzęt do wyboru za danym frontem w tym meblu. */
export const fittingsFor = (assetId, front) => FITTINGS[front].filter(f => isBath(assetId) ? ['NONE', 'LAUNDRY', 'BINS', 'CARGO'].includes(f) : ({ LAUNDRY: false, HOOD: assetId === 'kitchen_wall', BROOM: assetId === 'kitchen_tall', WASHER: CABINETS[assetId].plinth > 0 })[f] ?? true);
export const isAppliance = assetId => !!CABINETS[assetId]?.only;

/** Szerokość drzwi: powyżej 60 cm dwa skrzydła. */
const doorFor = width => width > 0.605 ? 'PAIR' : 'LEFT';

/** Szafka szersza niż moduł 60 cm: skrzydła parami, nieparzyste zostaje pojedyncze. */
function modules(width, zones) {
    const n = Math.max(1, Math.round(width / 0.6)), leaf = width / n;
    return { columns: Array.from({ length: Math.ceil(n / 2) }, (_, i) => {
        const isPair = i * 2 + 1 < n;
        return { width: isPair ? leaf * 2 : leaf, zones: zones(isPair ? 'PAIR' : 'LEFT') };
    }) };
}
const single = (...zones) => ({ columns: [{ zones }] });
const DEFAULTS = {
    kitchen_base: () => single({ front: 'LEFT', shelves: 1 }),
    kitchen_drawers: () => single({ front: 'DRAWER' }, { front: 'DRAWER' }, { front: 'DRAWER' }),
    kitchen_dishwasher: () => single({ front: 'DROP', fitting: 'DISHWASHER' }),
    kitchen_fridge: () => single({ front: 'LEFT', fitting: 'FREEZER' }, { front: 'LEFT', fitting: 'FRIDGE' }),
    kitchen_wall: w => modules(w, front => [{ front, shelves: 1 }]),
    kitchen_tall: w => modules(w, front => [{ front, shelves: 2 }, { front, shelves: 2 }]),
    kitchen_worktop: w => modules(w, front => [{ front, shelves: 1 }]),
    kitchen_island: w => modules(w, front => [{ front, shelves: 1 }]),
    bath_vanity: (w, r) => ({ columns: vanityColumns({ x: w }, r.bath).map(width => ({ ...(width && { width }), zones: [{ front: 'DRAWER' }, { front: 'DRAWER' }] })) }),
    bath_tall: w => modules(w, front => [{ front, shelves: 1 }, { front, shelves: 2 }])
};

const size = v => Number.isFinite(v) && v > 0 ? Math.max(MIN_SIZE, v) : null;
const count = (v, max) => Math.max(0, Math.min(max, Math.round(Number(v) || 0)));

/** Pełny zapis szafki: brakujące i niedozwolone wartości zastąpione domyślnymi. */
export function readCabinet(config, assetId, dims) {
    const region = regionOf(assetId, dims, config), base = DEFAULTS[assetId](region.w, region), fronts = frontsFor(assetId), appliance = isAppliance(assetId);
    const given = Array.isArray(config?.columns) && config.columns.every(c => Array.isArray(c?.zones) && c.zones.length) && config.columns.length ? config : base;
    const columns = (appliance ? base : given).columns.slice(0, MAX.columns).map((column, c) => ({
        width: size(column.width),
        zones: column.zones.slice(0, MAX.zones).map((zone, z) => {
            const wanted = appliance ? given.columns[c]?.zones[z]?.front : zone.front, front = fronts.includes(wanted) ? wanted : appliance ? zone.front : 'LEFT';
            const fitting = appliance ? zone.fitting : FITTINGS[front].includes(zone.fitting) ? zone.fitting : FITTINGS[front][0];
            return {
                front, fitting, height: size(zone.height), glass: !!zone.glass && !appliance && (isDoor(front) || front === 'LIFT'),
                drawers: count(zone.drawers, MAX.drawers), shelves: count(zone.shelves, MAX.shelves), inner: front === 'DRAWER' && !!zone.inner
            };
        })
    }));
    return region.bath ? { bath: region.bath, columns } : { columns };
}

/** Podział długości: podane wymiary zostają, puste dzielą resztę po równo; gdy pustych nie ma, różnicę bierze największy. */
export function splitSizes(total, sizes) {
    const auto = sizes.filter(s => !s).length, fixed = sizes.reduce((sum, s) => sum + (s || 0), 0), rest = total - fixed;
    if (auto && rest / auto >= MIN_SIZE) return sizes.map(s => s || rest / auto);
    if (!auto) {
        const widest = sizes.indexOf(Math.max(...sizes));
        if (sizes[widest] + rest >= MIN_SIZE) return sizes.map((s, i) => i === widest ? s + rest : s);
    }
    const wanted = sizes.map(s => s || MIN_SIZE), sum = wanted.reduce((a, b) => a + b, 0);
    return wanted.map(s => s / sum * total);
}

/** Strefy z położeniem na froncie mebla (x od środka, y od spodu): [{ id, column, index, x0, x1, y0, y1, ...strefa }]. */
export function cabinetZones(assetId, dims, config) {
    const { columns } = readCabinet(config, assetId, dims), r = regionOf(assetId, dims, config), low = r.y + r.plinth;
    // Pod umywalką program sam robi miejsce na syfon (siphons: jego osie) i misę (drop: o ile schodzi w szafkę)
    const basins = r.bath?.count ? basinsOf(dims, r.bath) : [];
    const under = z => { const siphons = z.y1 > r.h - SIPHON.height + 1e-6 ? basins.filter(b => b.x > z.x0 && b.x < z.x1).map(b => b.x) : [], isUnder = z.y1 > r.h - 1e-6 && basins.some(b => b.x1 > z.x0 && b.x0 < z.x1); return siphons.length || isUnder ? { ...z, siphons, drop: isUnder ? bowlDrop(r.bath) : 0 } : z; };
    const widths = splitSizes(r.w, columns.map(c => c.width));
    let x = -r.w / 2;
    return columns.flatMap(({ zones }, column) => {
        const x0 = x, x1 = x += widths[column], heights = splitSizes(r.h - low, zones.map(z => z.height));
        let y = low;
        return zones.map((zone, index) => under({ ...zone, id: `${column}.${index}`, column, index, x0, x1, y0: y, y1: y += heights[index] }));
    });
}

/** Długość prowadnicy: co 5 cm, najwyżej 55 cm. */
export const railLength = depth => Math.max(0.15, Math.min(0.55, Math.floor((depth - 0.03) * 20 + 1e-6) / 20));

/** Skrzynka szuflady między x0 i x1, od y do y + h, wysunięta do z1; tray to wkład. */
export function drawerBox(x0, x1, y, h, z1, length, tray = 'NONE', siphons = null) {
    const t = 0.012, z0 = z1 - length, parts = [];
    if (tray === 'SINK') { // wycięcie na syfon: z tyłu zostają dwie boczne komory
        const gap = siphons ? SIPHON.half : Math.min(0.12, (x1 - x0) * 0.2), mid = z1 - length * 0.35, cuts = siphons || [(x0 + x1) / 2];
        parts.push(span('white', x0, x1, y, y + t, mid, z1));
        for (const [a, b] of [x0, ...cuts.map(c => c + gap)].map((a, i) => [a, i < cuts.length ? cuts[i] - gap : x1]).filter(([a, b]) => b - a > t)) parts.push(span('white', a, b, y, y + t, z0, mid), span('inox', a, b, y + t, y + h, z0, z0 + t));
        for (const cx of cuts) parts.push(span('inox', cx - gap - t, cx - gap, y + t, y + h, z0 + t, mid), span('inox', cx + gap, cx + gap + t, y + t, y + h, z0 + t, mid), span('inox', cx - gap, cx + gap, y + t, y + h, mid, mid + t));
    } else parts.push(span('white', x0, x1, y, y + t, z0, z1), span('inox', x0, x1, y + t, y + h, z0, z0 + t));
    parts.push(span('inox', x0, x0 + t, y + t, y + h, z0 + t, z1), span('inox', x1 - t, x1, y + t, y + h, z0 + t, z1));
    const a = x0 + t, b = x1 - t, floor = y + t;
    if (tray === 'CUTLERY') {
        const n = Math.max(3, Math.round((b - a) / 0.1)), top = floor + Math.min(0.045, h - t);
        for (let i = 0; i <= n; i++) { const x = a + 0.006 + (b - a - 0.012) * i / n; parts.push(span('wood', x - 0.004, x + 0.004, floor, top, z0 + t + 0.01, z1 - 0.03)); }
        for (let i = 0; i < n; i++) { const x = a + (b - a) * (i + 0.5) / n; for (const s of [-0.018, 0.018]) parts.push(span('inox', x + s - 0.006, x + s + 0.006, floor, floor + 0.008, z0 + 0.06, z0 + 0.06 + Math.min(0.2, length * 0.5))); }
    }
    if (tray === 'PLATES') {
        const r = Math.min(0.12, length / 2 - 0.04), n = Math.max(1, Math.floor((b - a) / (2 * r + 0.03))), stack = Math.min(0.1, h - t);
        for (let i = 0; i < n; i++) parts.push(tube('ceramic', a + (b - a) * (i + 0.5) / n, floor, z1 - length / 2, Math.min(r, (b - a) / 2 - 0.01), stack));
    }
    return parts;
}

/** Druciany kosz: dno i niska obwódka. */
export const basket = (x0, x1, y, z0, z1, rim = 0.06, mat = 'inox') => {
    const t = 0.008;
    return [span(mat, x0, x1, y, y + t, z0, z1), span(mat, x0, x0 + t, y + rim - t, y + rim, z0, z1), span(mat, x1 - t, x1, y + rim - t, y + rim, z0, z1),
        span(mat, x0 + t, x1 - t, y + rim - t, y + rim, z0, z0 + t), span(mat, x0 + t, x1 - t, y + rim - t, y + rim, z1 - t, z1)];
};
/** Naczynia na półkach i w koszach, żeby było widać skalę i ruch. */
const jars = (x0, x1, y, z, top) => {
    const n = Math.max(1, Math.min(4, Math.floor((x1 - x0) / 0.12))), h = Math.min(0.14, top - y - 0.02), r = Math.min(0.035, (x1 - x0) / 2 - 0.005);
    return h > 0.05 && r > 0.01 ? Array.from({ length: n }, (_, i) => tube(['ceramic', 'wood', 'metal'][i % 3], x0 + (x1 - x0) * (i + 0.5) / n, y, z, r, h * (1 - (i % 2) * 0.25))) : [];
};

/** Front o podanym obrysie; szklany to ramka z szybą. */
function frontParts({ x0, x1, y0, y1 }, d, isGlass) {
    const a = x0 + GAP, b = x1 - GAP, low = y0 + GAP, top = y1 - GAP, z0 = d - FRONT, f = Math.min(0.05, (b - a) / 4, (top - low) / 4);
    if (!isGlass) return [span('front', a, b, low, top, z0, d)];
    return [span('front', a, a + f, low, top, z0, d), span('front', b - f, b, low, top, z0, d), span('front', a + f, b - f, low, low + f, z0, d), span('front', a + f, b - f, top - f, top, z0, d),
        span('glass', a + f, b - f, low + f, top - f, z0 + 0.007, z0 + 0.012)];
}

/** Fronty i wnętrze jednej strefy. bounds: światło korpusu, inner: miejsce między półkami konstrukcyjnymi. */
function zoneModel(zone, inner, z0, d, isBathroom = false) {
    const { id, front, fitting } = zone, { x0, x1, y0, y1 } = inner, zf = d - FRONT, length = railLength(zf - z0), h = y1 - y0, w = x1 - x0, cx = (x0 + x1) / 2;
    const moving = [], fixed = [], glass = zone.glass;
    // crate: wymiary skrzynki szuflady dla stolarza (face: front szuflady wewnętrznej)
    const add = (key, name, motion, frontList, inside, behind = [], crate = null) => { moving.push({ id: key, name, motion, front: frontList, inside, behind, zone: id, ...(crate && { crate: { w: w - 0.012, length, ...crate } }) }); return key; };
    const slide = (dist = length) => ({ kind: 'SLIDE', dist });
    const inBox = (y, height, tray, z1 = zf) => drawerBox(x0 + 0.006, x1 - 0.006, y, height, z1, length, zone.siphons?.length ? 'SINK' : tray, zone.siphons?.length ? zone.siphons : null);

    if (front === 'DRAWER') {
        const hasInner = zone.inner && h >= 0.2 && !zone.siphons, own = hasInner ? h - 0.1 : h, height = Math.max(0.05, Math.min(0.2, own - 0.045, zone.drop ? h - zone.drop - 0.02 : 1));
        const outer = add(id, 'szufladę', slide(), frontParts(zone, d), inBox(y0 + 0.012, height, fitting), [], { h: height });
        if (hasInner) add(`${id}.i0`, 'szufladę wewnętrzną', slide(length - 0.03), [], [...inBox(y1 - 0.085, 0.06, fitting === 'CUTLERY' ? 'NONE' : 'CUTLERY', zf - 0.03), span('white', x0 + 0.006, x1 - 0.006, y1 - 0.085, y1 - 0.02, zf - 0.03, zf - 0.014)], [outer], { h: 0.06, face: 0.065 });
        return { moving, fixed };
    }
    if (front === 'BLIND') return { moving, fixed, blind: frontParts(zone, d) };
    if (isBuiltIn(front)) { // drzwi z szybą opadają w dół, panel sterowania zostaje
        const a = Math.max(zone.x0 + GAP, cx - 0.297), b = Math.min(zone.x1 - GAP, cx + 0.297), low = zone.y0 + GAP, top = zone.y1 - GAP, isOven = front === 'OVEN', panel = Math.min(0.1, (top - low) * 0.2), edge = top - panel, back = Math.max(z0 + 0.02, d - 0.5);
        const sides = [[zone.x0 + GAP, a - GAP], [b + GAP, zone.x1 - GAP]].filter(([p, q]) => q - p > 0.01).map(([p, q]) => span('front', p, q, low, top, zf, d));
        const face = [...sides, span('dark', a, b, edge + 0.002, top, zf, d), ...[-1, 1].map(s => span('inox', cx + s * w * 0.3 - 0.015, cx + s * w * 0.3 + 0.015, edge + panel * 0.3, edge + panel * 0.7, d, d + 0.012)), span('glass', cx - 0.05, cx + 0.05, edge + panel * 0.25, edge + panel * 0.75, d, d + 0.002)];
        add(id, isOven ? 'piekarnik' : 'mikrofalówkę', { kind: 'LIFT', y: zone.y0, z: d, angle: 1.5 }, [span('dark', a, b, low, edge - 0.002, zf, d), span('metal', a + 0.05, b - 0.05, low + 0.05, edge - 0.07, d, d + 0.002), span('inox', a + 0.04, b - 0.04, edge - 0.045, edge - 0.03, d + 0.02, d + 0.032)], []);
        fixed.push(span('metal', a + 0.01, b - 0.01, low, low + 0.015, back, zf - 0.002), span('metal', a + 0.01, b - 0.01, edge - 0.015, edge, back, zf - 0.002), span('metal', a + 0.01, b - 0.01, low, edge, back, back + 0.01));
        if (isOven) for (const k of [0.3, 0.6]) fixed.push(span('inox', a + 0.02, b - 0.02, low + (edge - low) * k, low + (edge - low) * k + 0.008, back + 0.02, zf - 0.03));
        else fixed.push(tube('glass', cx, low + 0.02, (back + zf) / 2, Math.min(0.14, w * 0.3), 0.01));
        return { moving, fixed, blind: face };
    }
    if (front === 'PULL') {
        const parts = [], a = x0 + 0.015, b = x1 - 0.015, back = zf - length;
        if (fitting === 'LAUNDRY') {
            const high = Math.min(0.6, h - 0.06);
            parts.push(...basket(a, b, y0 + 0.012, back, zf, high), span('linen', a + 0.012, b - 0.012, y0 + 0.02, y0 + 0.02 + high * 0.85, back + 0.012, zf - 0.012));
        } else if (fitting === 'BINS') {
            const n = Math.max(2, Math.min(3, Math.floor(length / 0.17))), step = length / n, height = Math.min(0.42, h - 0.06);
            parts.push(span('inox', a, b, y0 + 0.01, y0 + 0.025, back, zf));
            for (let i = 0; i < n; i++) parts.push(span('dark', a + 0.01, b - 0.01, y0 + 0.025, y0 + 0.025 + height, back + i * step + 0.008, back + (i + 1) * step - 0.008));
        } else {
            const n = Math.max(2, Math.min(6, Math.round(h / 0.35))), step = (h - 0.03) / n;
            for (let i = 0; i < n; i++) { const y = y0 + 0.015 + i * step; parts.push(...basket(a, b, y, back, zf), ...[0.25, 0.5, 0.75].flatMap(k => jars(a + 0.01, b - 0.01, y + 0.008, back + length * k, y + step))); }
            for (const z of [back, zf - 0.01]) parts.push(span('inox', cx - 0.005, cx + 0.005, y0 + 0.015, y1 - 0.015, z, z + 0.01));
        }
        add(id, { BINS: 'kosze na odpady', LAUNDRY: 'kosz na pranie' }[fitting] || 'cargo', slide(), frontParts(zone, d), parts);
        return { moving, fixed };
    }

    // Drzwi, front do góry, front opuszczany albo brak frontu
    let behind = [], boards = fitting === 'BROOM' ? 1 : 0; // półki na listę formatek
    const door = (key, x0_, x1_, side) => add(key, 'drzwiczki', { kind: 'HINGE', x: side > 0 ? x0_ : x1_, z: d, angle: -side * 1.66 }, frontParts({ ...zone, x0: x0_, x1: x1_ }, d, glass), []);
    if (front === 'LEFT') behind = [door(id, zone.x0, zone.x1, 1)];
    if (front === 'RIGHT') behind = [door(id, zone.x0, zone.x1, -1)];
    if (front === 'PAIR') { const mid = (zone.x0 + zone.x1) / 2; behind = [door(`${id}.L`, zone.x0, mid, 1), door(`${id}.R`, mid, zone.x1, -1)]; }
    if (front === 'LIFT') behind = [add(id, 'front', { kind: 'LIFT', y: zone.y1, z: d, angle: -1.75 }, frontParts(zone, d, glass), [])];
    if (front === 'DROP') behind = [add(id, 'zmywarkę', { kind: 'LIFT', y: zone.y0, z: d, angle: 1.5 }, frontParts(zone, d), [])];

    const deep = zf - (front === 'OPEN' ? 0 : 0.02);
    const shelf = (y, mat = 'white') => fixed.push(span(mat, x0, x1, y, y + T, z0 + 0.01, deep));
    const inDrawer = (i, y, height, mat = 'white') => add(`${id}.i${i}`, 'szufladę wewnętrzną', slide(length - 0.03), [], [...inBox(y + 0.012, height - 0.03, i === 0 && fitting === 'NONE' && !isBathroom ? 'PLATES' : 'NONE', zf - 0.03),
        span(mat, x0 + 0.006, x1 - 0.006, y + 0.008, y + Math.min(height - 0.02, 0.12), zf - 0.03, zf - 0.014)], behind, { h: height - 0.03, face: Math.min(height - 0.02, 0.12) - 0.008 });
    if (fitting === 'SINK') fixed.push(tube('inox', cx, y1 - Math.min(0.28, h * 0.5), (z0 + zf) / 2, 0.025, Math.min(0.28, h * 0.5)), tube('white', cx, y1 - Math.min(0.36, h * 0.65), (z0 + zf) / 2, 0.045, 0.1),
        span('white', cx - 0.02, cx + 0.02, y1 - Math.min(0.3, h * 0.5), y1 - Math.min(0.3, h * 0.5) + 0.04, z0 + 0.01, (z0 + zf) / 2));
    if (fitting === 'CAROUSEL') {
        const r = Math.min(w, zf - 0.03 - z0) / 2 - 0.02, z = (z0 + zf - 0.02) / 2, parts = [tube('inox', cx, y0, z, 0.012, h)];
        for (const k of [0.04, 0.52]) { const y = y0 + h * k; parts.push(tube('white', cx, y, z, r, 0.015), ...jars(cx - r * 0.6, cx + r * 0.6, y + 0.015, z + r * 0.45, y + h * 0.45), tube('metal', cx - r * 0.4, y + 0.015, z - r * 0.45, r * 0.32, Math.min(0.1, h * 0.3))); }
        add(`${id}.i0`, 'karuzelę', { kind: 'SPIN', x: cx, z, angle: Math.PI }, [], parts, behind);
    }
    if (fitting === 'CORNER') for (const [i, k] of [[0, 0.03], [1, 0.52]]) {
        const y = y0 + h * k, a = x0 + 0.01, b = x1 - 0.01, z1 = zf - 0.03;
        add(`${id}.i${i}`, 'wysuw narożny', slide(length - 0.03), [], [...basket(a, b, y, z1 - length, z1), ...jars(a + 0.02, b - 0.02, y + 0.008, z1 - length / 2, y + h * 0.45)], behind);
    }
    if (fitting === 'WASHER') {
        const a = Math.max(x0 + 0.005, cx - 0.3), b = Math.min(x1 - 0.005, cx + 0.3), top = Math.min(y1 - 0.01, y0 + 0.85), z1 = zf - 0.03, my = y0 + (top - y0) * 0.45, r = Math.min(0.17, (top - y0) * 0.28, (b - a) / 2 - 0.03);
        fixed.push(span('white', a, b, y0 + 0.005, top, z0 + 0.03, z1), span('dark', a + 0.03, b - 0.03, top - 0.09, top - 0.03, z1, z1 + 0.004));
        for (const [mat, k, out] of [['inox', 1, 0.008], ['dark', 0.8, 0.012]]) for (let i = 0; i < 6; i++) { const y = my - r * k + (i + 0.5) * r * k / 3, half = Math.sqrt(Math.max(0, (r * k) ** 2 - (y - my) ** 2)); fixed.push(span(mat, cx - half, cx + half, y - r * k / 6, y + r * k / 6, z1, z1 + out)); } // okrągłe drzwi z pasków
    }
    if (fitting === 'HOOD') fixed.push(span('inox', x0 + 0.01, x1 - 0.01, y0 + 0.002, y0 + 0.09, z0 + 0.02, deep - 0.01), tube('metal', cx, y0 + 0.09, (z0 + deep) / 2, Math.min(0.075, w * 0.25), h - 0.1));
    if (fitting === 'BROOM') {
        fixed.push(span('white', x0, x1, y1 - 0.32, y1 - 0.32 + T, z0 + 0.01, deep), tube('wood', x0 + 0.08, y0 + 0.12, z0 + 0.1, 0.012, Math.min(1.3, h - 0.5)), span('fabric', x0 + 0.02, x0 + 0.14, y0 + 0.01, y0 + 0.12, z0 + 0.06, z0 + 0.3));
        fixed.push(span('metal', cx, x1 - 0.04, y0 + 0.02, y0 + 0.22, z0 + 0.12, Math.min(deep - 0.03, z0 + 0.45)), tube('dark', (cx + x1 - 0.04) / 2, y0 + 0.22, z0 + 0.25, 0.02, Math.min(0.8, h - 0.7)));
    }
    if (fitting === 'DISHWASHER') for (const [i, k] of [[0, 0.08], [1, 0.52]]) {
        const y = y0 + h * k, a = x0 + 0.015, b = x1 - 0.015, z1 = zf - 0.04, n = 6;
        add(`${id}.i${i}`, i ? 'górny kosz' : 'dolny kosz', slide(length - 0.05), [], [...basket(a, b, y, z1 - length + 0.01, z1, 0.1),
            ...(i ? jars(a + 0.03, b - 0.03, y + 0.01, z1 - length / 2, y + 0.16) : Array.from({ length: n }, (_, j) => box('ceramic', a + (b - a) * (j + 1) / (n + 1), y + 0.01, z1 - length / 2, 0.012, Math.min(0.2, h * 0.3), 0.2)))], behind);
    }
    if (fitting === 'FRIDGE') for (let k = 1; k < 5; k++) { const y = y0 + h * k / 5; shelf(y, 'glass'); if (k % 2) fixed.push(...jars(x0 + 0.03, x1 - 0.03, y + T, zf - 0.15, y + h / 5)); }
    if (fitting === 'FREEZER') for (let i = 0; i < 3; i++) inDrawer(i, y0 + h * i / 3, h / 3);
    if (zone.siphons?.length) { // syfon wisi u góry, półki i szuflady zostają pod nim
        for (const x of zone.siphons) fixed.push(...siphonParts(x, zone.y1, zone.drop));
        const room = zone.y1 - SIPHON.height - 0.02 - y0;
        for (let k = 1; k <= zone.shelves && room > 0.12; k++) { shelf(y0 + room * k / zone.shelves - T); boards++; }
    } else if (hasInterior(zone)) {
        const { drawers: n, shelves } = zone, height = n ? Math.min(0.22, h * (shelves ? 0.65 : 1) / n) : 0, from = y0 + n * height;
        for (let i = 0; i < n && height > 0.06; i++) {
            if (front === 'OPEN') add(`${id}.i${i}`, 'szufladę', slide(), [span('front', x0 + GAP, x1 - GAP, y0 + i * height + GAP, y0 + (i + 1) * height - GAP, zf - FRONT, zf)], inBox(y0 + i * height + 0.012, height - 0.04, 'NONE', zf - FRONT), [], { h: height - 0.04 });
            else inDrawer(i, y0 + i * height, height);
        }
        for (let k = 0; k < shelves; k++) { // nad szufladami pierwsza półka je przykrywa
            const y = n ? from + (y1 - from) * k / shelves : y0 + h * (k + 1) / (shelves + 1);
            if (y1 - y < 0.05) continue;
            shelf(y);
            boards++;
            if (k % 2 === 0) fixed.push(...jars(x0 + 0.03, x1 - 0.03, y + T, (z0 + deep) / 2, y + (y1 - y0) / (shelves + 1)));
        }
    }
    return { moving, fixed, shelves: boards };
}

/**
 * Bryły szafki we współrzędnych mebla (środek tylnej krawędzi na podłodze, front w stronę +z).
 * body: pełna zamknięta szafka bez frontów; shell: korpus z wnętrzem, rysowany po otwarciu; isSeeThrough: wnętrze widać zawsze;
 * moving: [{ id, name, front, inside, motion, behind }], gdzie behind to fronty, które muszą być otwarte wcześniej.
 * frame: kolumny korpusu { x0, x1, y0, y1, depth, dividers, shelves } i blind (stałe fronty) dla listy formatek.
 * motion: SLIDE { dist } w stronę +z, HINGE { x, z, angle } wokół pionu, LIFT { y, z, angle } wokół poziomu, SPIN { x, z, angle }.
 */
export function cabinetModel(assetId, dims, config) {
    const { hasTop } = CABINETS[assetId], { x: w, y: h, z: d } = dims, r = regionOf(assetId, dims, config), { plinth, bath } = r, low = r.y + plinth, drop = bath ? bowlDrop(bath) : 0, zones = cabinetZones(assetId, dims, config);
    const zf = r.d - FRONT, common = plinth ? [box('dark', 0, 0, (r.d - 0.06) / 2, r.w - 0.02, plinth, r.d - 0.06)] : [];
    const shell = [...common], moving = [], blind = [], frame = [];
    for (const column of new Set(zones.map(z => z.column))) {
        const own = zones.filter(z => z.column === column), { x0, x1 } = own[0], y1 = own.at(-1).y1, mat = own.some(z => z.fitting === 'DISHWASHER') ? 'inox' : 'white';
        shell.push(span(mat, x0, x0 + T, low, y1, 0, zf), span(mat, x1 - T, x1, low, y1, 0, zf), span(mat, x0 + T, x1 - T, low, low + T, 0, zf),
            ...(drop ? [span(mat, x0 + T, x1 - T, y1 - 0.08, y1, BACK, BACK + T), span(mat, x0 + T, x1 - T, y1 - 0.08, y1, zf - T, zf)] : [span(mat, x0 + T, x1 - T, y1 - T, y1, 0, zf)]), // nad misą dwa trawersy zamiast wieńca
            span(mat, x0 + T, x1 - T, low + T, y1 - T, 0, BACK));
        const board = { x0, x1, y0: low, y1, depth: zf, dividers: 0, shelves: 0 };
        frame.push(board);
        own.forEach((zone, i) => {
            const below = own[i - 1], above = own[i + 1], isSplit = (a, b) => !(a.front === 'DRAWER' && b.front === 'DRAWER'); // między szufladami nie ma półki
            if (above && isSplit(zone, above)) board.dividers++;
            if (above && isSplit(zone, above)) shell.push(span(mat, x0 + T, x1 - T, zone.y1 - T / 2, zone.y1 + T / 2, BACK, zf));
            const inner = { x0: x0 + T, x1: x1 - T, y0: below ? zone.y0 + (isSplit(below, zone) ? T / 2 : 0) : zone.y0 + T, y1: above ? zone.y1 - (isSplit(zone, above) ? T / 2 : 0) : zone.y1 - T };
            const made = zoneModel(zone, inner, BACK, r.d, !!bath);
            shell.push(...made.fixed, ...made.blind || []);
            blind.push(...made.blind || []);
            board.shelves += made.shelves || 0;
            moving.push(...made.moving);
        });
    }
    const top = hasTop ? [box('wood', 0, h - 0.04, d / 2, w, 0.04, d)] : bath?.count ? basinParts(dims, bath) : [];
    const half = r.w / 2, solid = r.h - drop, hull = [span('white', -half, half, low, solid, 0, zf), ...(drop ? [span('white', -half, half, solid, r.h, 0, BACK), span('white', -half, half, solid, r.h, zf - T, zf), ...[-1, 1].map(s => span('white', s > 0 ? half - T : -half, s > 0 ? half : T - half, solid, r.h, BACK, zf - T))] : [])]; // misa widoczna w otworze blatu
    const shift = parts => parts.map(p => ({ ...p, z: p.z + r.z }));
    return {
        body: [...shift([...common, ...hull, ...blind]), ...top], shell: [...shift(shell), ...top],
        isSeeThrough: zones.some(z => z.front === 'OPEN' || z.glass), frame, blind: shift(blind),
        moving: moving.map(p => ({ ...p, front: shift(p.front), inside: shift(p.inside), motion: 'z' in p.motion ? { ...p.motion, z: p.motion.z + r.z } : p.motion }))
    };
}

/** Zapis bez wartości domyślnych; szafka taka jak domyślna nie potrzebuje zapisu (undefined). */
export function packCabinet(config, assetId, dims) {
    const mm = v => Math.round(v * 1000) / 1000;
    const pack = c => ({ columns: readCabinet(c, assetId, dims).columns.map(({ width, zones }) => ({
        ...(width && { width: mm(width) }),
        zones: zones.map(z => ({ front: z.front, ...(z.height && { height: mm(z.height) }), ...(z.fitting !== FITTINGS[z.front][0] && { fitting: z.fitting }), ...(z.glass && { glass: true }), ...(z.inner && { inner: true }),
            ...(hasInterior(z) && z.drawers && { drawers: z.drawers }), ...(hasInterior(z) && z.shelves && { shelves: z.shelves }) }))
    })) });
    if (isBath(assetId)) {
        const bath = packBath(config?.bath, dims, CABINETS[assetId].bath === 'BASIN'), own = pack(config), isUsual = JSON.stringify(own) === JSON.stringify(pack({ bath: config?.bath }));
        return bath || !isUsual ? { ...(bath && { bath }), ...(!isUsual && own) } : undefined;
    }
    const packed = pack(config);
    return JSON.stringify(packed) === JSON.stringify(pack(null)) ? undefined : packed;
}

/** Zapis szafki po zmianie szerokości: powyżej 60 cm drzwi podwójne, do 60 cm pojedyncze. Zmienia tylko szafkę jednokolumnową. */
export function fitDoors(config, assetId, from, to) {
    const full = readCabinet(config, assetId, from), wanted = doorFor(to.x);
    if (!isAppliance(assetId) && full.columns.length === 1 && doorFor(from.x) !== wanted) for (const z of full.columns[0].zones) if (isDoor(z.front) && (z.front === 'PAIR') !== (wanted === 'PAIR')) z.front = wanted;
    return config || full.columns.length === 1 ? packCabinet(full, assetId, to) : undefined;
}

/** Bryły zamkniętej szafki: podgląd wstawiania, miniatury, powierzchnia frontów. */
export function closedParts(assetId, dims, config) {
    const m = cabinetModel(assetId, dims, config);
    return m.isSeeThrough ? [...m.shell, ...m.moving.flatMap(p => [...p.front, ...p.inside])] : [...m.body, ...m.moving.flatMap(p => p.front)];
}

/** Fronty z uchwytem: { part: obrys frontu, id, across: uchwyt poziomo, isLow: na dole, side: 1 z prawej, -1 z lewej }. */
export function handledFronts(assetId, dims, config) {
    const zones = new Map(cabinetZones(assetId, dims, config).map(z => [z.id, z])), { isLow } = CABINETS[assetId], isTall = assetId === 'bath_tall';
    return cabinetModel(assetId, dims, config).moving.filter(p => p.front.length && !isBuiltIn(zones.get(p.zone).front)).map(p => {
        const x0 = Math.min(...p.front.map(q => q.x - q.w / 2)), x1 = Math.max(...p.front.map(q => q.x + q.w / 2)), y0 = Math.min(...p.front.map(q => q.y)), y1 = Math.max(...p.front.map(q => q.y + q.h));
        const { front } = zones.get(p.zone), isDoorLeaf = p.motion.kind === 'HINGE', { z, d } = p.front[0];
        return { id: p.id, part: { x: (x0 + x1) / 2, y: y0, z, w: x1 - x0, h: y1 - y0, d }, across: !isDoorLeaf, isLow: front === 'LIFT' || (isDoorLeaf && (!!isLow || y0 > (isTall ? 1 : 0.5))), side: isDoorLeaf && p.motion.angle > 0 ? -1 : 1, ...(isDoorLeaf && isTall && y0 < 1 && y1 > 1.2 && { at: 1.1 }) };
    });
}

/** Sprzęt z prądem wbudowany w szafkę: [{ kind, id, x, y }], x od środka mebla, y od jego spodu. */
export const cabinetDevices = (assetId, dims, config) => config && isCabinet(assetId) && !isAppliance(assetId) ? cabinetZones(assetId, dims, config).filter(z => DEVICES.includes(z.fitting)).map(z => ({ kind: z.fitting, id: z.id, x: (z.x0 + z.x1) / 2, y: (z.y0 + z.y1) / 2 })) : [];

/** Boki wykończeniowe w kolorze frontów, 3 mm na zewnątrz korpusu, więc przy sąsiedniej szafce ich nie widać. */
export function sidePanels(assetId, dims, config = null) {
    if (!isCabinet(assetId)) return [];
    const r = regionOf(assetId, dims, config);
    return [-1, 1].map(s => box('side', s * (r.w / 2 + 0.0015), r.y, r.z + r.d / 2, 0.003, r.h - r.y, r.d - 0.002));
}

/** Listwa LED pod szafką wiszącą, na całej szerokości, więc przy sąsiedniej szafce ciągnie się dalej. */
export const underLight = ({ x: w, z: d }) => [box('inox', 0, -0.008, d - 0.05, w, 0.008, 0.02), box('led', 0, -0.01, d - 0.05, w, 0.002, 0.014)];

/** Szafka odbita w lustrze: zawiasy i kolumny po drugiej stronie. */
export function mirrorCabinet(config) {
    const swap = { LEFT: 'RIGHT', RIGHT: 'LEFT' }, at = swap[config?.bath?.at];
    if (at) config = { ...config, bath: { ...config.bath, at } };
    if (!config?.columns) return config;
    return { ...config, columns: [...config.columns].reverse().map(c => ({ ...c, zones: c.zones.map(z => ({ ...z, front: swap[z.front] || z.front })) })) };
}

// ---- Gotowe zestawy ----

const LOWER = ['kitchen_base', 'kitchen_drawers', 'kitchen_worktop', 'kitchen_island'], UPPER = ['kitchen_wall'], HIGH = ['kitchen_tall'], VANITY = ['bath_vanity'], BATH_TALL = ['bath_tall'];
const preset = (name, on, zones) => ({ name, on, make: ({ x }) => single(...zones(doorFor(x))) });
export const CABINET_PRESETS = {
    DOOR: preset('Drzwi i półka', LOWER, front => [{ front, shelves: 1 }]),
    DOOR_DRAWERS: preset('Drzwi, w środku 3 szuflady', LOWER, front => [{ front, drawers: 3 }]),
    DOOR_MIXED: preset('Drzwi, w środku 2 szuflady i półka', LOWER, front => [{ front, drawers: 2, shelves: 1 }]),
    DRAWERS_3: preset('3 równe szuflady', LOWER, () => [{ front: 'DRAWER', fitting: 'PLATES' }, { front: 'DRAWER' }, { front: 'DRAWER', fitting: 'CUTLERY' }]),
    DRAWERS_LMH: preset('Szuflada niska, średnia i wysoka', LOWER, () => [{ front: 'DRAWER', fitting: 'PLATES' }, { front: 'DRAWER', height: 0.21 }, { front: 'DRAWER', height: 0.14, fitting: 'CUTLERY' }]),
    DRAWERS_INNER: preset('2 wysokie szuflady, w górnej ukryta', LOWER, () => [{ front: 'DRAWER', fitting: 'PLATES' }, { front: 'DRAWER', inner: true }]),
    DRAWER_DOOR: preset('Szuflada nad drzwiami', LOWER, front => [{ front, shelves: 1 }, { front: 'DRAWER', height: 0.14, fitting: 'CUTLERY' }]),
    CARGO: preset('Cargo', LOWER, () => [{ front: 'PULL', fitting: 'CARGO' }]),
    BINS: preset('Kosze na odpady', LOWER, () => [{ front: 'PULL', fitting: 'BINS' }]),
    SINK: preset('Pod zlew, drzwi', LOWER, front => [{ front, fitting: 'SINK' }]),
    SINK_DRAWERS: preset('Pod zlew, szuflady', LOWER, () => [{ front: 'DRAWER' }, { front: 'DRAWER', fitting: 'SINK' }]),
    CAROUSEL: preset('Narożna z karuzelą', LOWER, front => [{ front, fitting: 'CAROUSEL' }]),
    CORNER: preset('Narożna z wysuwem', LOWER, front => [{ front, fitting: 'CORNER' }]),
    OVEN_BASE: preset('Piekarnik, pod nim szuflada', ['kitchen_base', 'kitchen_drawers'], () => [{ front: 'DRAWER' }, { front: 'OVEN', height: 0.595 }]),
    WASHER: preset('Pralka za drzwiami (od 60 cm)', ['kitchen_base', 'kitchen_drawers'], front => [{ front, fitting: 'WASHER' }]),
    WALL_HOOD: preset('Okap w szafce', UPPER, front => [{ front, fitting: 'HOOD' }]),
    OPEN: preset('Bez frontu, półki', [...LOWER, ...UPPER], () => [{ front: 'OPEN', shelves: 1 }]),
    WALL_DOOR: preset('Drzwi i półka', UPPER, front => [{ front, shelves: 1 }]),
    WALL_GLASS: preset('Witryna', UPPER, front => [{ front, glass: true, shelves: 2 }]),
    WALL_LIFT: preset('Otwierana do góry', UPPER, () => [{ front: 'LIFT', shelves: 1 }]),
    WALL_LIFT_2: preset('Dwa fronty do góry', UPPER, () => [{ front: 'LIFT' }, { front: 'LIFT' }]),
    TALL_DOORS: preset('Drzwi i półki', HIGH, front => [{ front, shelves: 2 }, { front, shelves: 2 }]),
    TALL_PANTRY: preset('Spiżarka: drzwi, w środku szuflady i półki', HIGH, front => [{ front, drawers: 4, shelves: 1, height: 1.35 }, { front, shelves: 2 }]),
    TALL_OVEN: preset('Piekarnik, pod nim szuflady', HIGH, front => [{ front: 'DRAWER', height: 0.37 }, { front: 'DRAWER', height: 0.37 }, { front: 'OVEN', height: 0.595 }, { front, shelves: 1 }]),
    TALL_OVEN_MICRO: preset('Piekarnik i mikrofalówka', HIGH, front => [{ front: 'DRAWER', height: 0.37 }, { front: 'DRAWER', height: 0.37 }, { front: 'OVEN', height: 0.595 }, { front: 'MICRO', height: 0.38 }, { front }]),
    TALL_BROOM: preset('Szafka gospodarcza', HIGH, front => [{ front, fitting: 'BROOM' }]),
    TALL_CARGO: preset('Wysokie cargo', HIGH, () => [{ front: 'PULL', fitting: 'CARGO' }]),
    TALL_DRAWERS: preset('Szuflady na dole, drzwi u góry', HIGH, front => [{ front: 'DRAWER', height: 0.32 }, { front: 'DRAWER', height: 0.32 }, { front: 'DRAWER', height: 0.16, fitting: 'CUTLERY' }, { front, shelves: 3 }]),
    VANITY_DRAWERS: preset('2 szuflady', VANITY, () => [{ front: 'DRAWER' }, { front: 'DRAWER' }]),
    VANITY_DOOR: preset('Drzwi i półka', VANITY, front => [{ front, shelves: 1 }]),
    VANITY_DRAWER_SHELF: preset('Szuflada, pod nią otwarta półka', VANITY, () => [{ front: 'OPEN' }, { front: 'DRAWER', height: 0.25 }]),
    VANITY_OPEN: preset('Bez frontu, półka', VANITY, () => [{ front: 'OPEN', shelves: 1 }]),
    BATH_DOORS: preset('Drzwi i półki', BATH_TALL, front => [{ front, shelves: 1 }, { front, shelves: 2 }]),
    BATH_LAUNDRY: preset('Kosz na pranie, nad nim drzwi', BATH_TALL, front => [{ front: 'PULL', fitting: 'LAUNDRY', height: 0.6 }, { front, shelves: 2 }]),
    BATH_DRAWERS: preset('Szuflady na dole, drzwi u góry', BATH_TALL, front => [{ front: 'DRAWER', height: 0.25 }, { front: 'DRAWER', height: 0.25 }, { front, shelves: 2 }]),
    BATH_NICHE: preset('Drzwi, na środku otwarta wnęka', BATH_TALL, front => [{ front, shelves: 1 }, { front: 'OPEN', height: 0.35 }, { front, shelves: 1 }])
};
export const presetsFor = assetId => Object.entries(CABINET_PRESETS).filter(([, p]) => p.on.includes(assetId)).map(([id, { name }]) => ({ id, name }));

/** Szafki dolne z kreatora do wyboru. */
export const KITCHEN_INSIDE = { SHELF: 'Drzwi z półką', BEHIND: 'Drzwi, w środku szuflady', DRAWERS: 'Szuflady' };
const DEEP_CORNER = 0.6, WALL_CORNER = 0.35; // tyle szafki narożnej zasłania sąsiedni rząd

/** Wnętrze szafki wstawianej przez kreator (rodzaj z planKitchen); undefined: domyślne. Narożnik jest z prawej strony szafki. */
export function kitchenCabinet(kind, width, inside = 'SHELF') {
    const make = id => CABINET_PRESETS[id].make({ x: width });
    if (kind === 'CORNER') return { columns: [{ zones: [{ front: 'LEFT', fitting: 'CORNER' }] }, { width: DEEP_CORNER, zones: [{ front: 'BLIND' }] }] };
    if (kind === 'WALL_CORNER') return { columns: [{ zones: [{ front: 'LEFT', shelves: 1 }] }, { width: WALL_CORNER, zones: [{ front: 'BLIND' }] }] };
    if (kind === 'WALL_CABINET') return doorFor(width) === 'PAIR' ? make('WALL_DOOR') : undefined;
    const ready = { SINK: 'SINK', SHELF: 'OPEN', OVEN: 'TALL_OVEN', OVEN_MICRO: 'TALL_OVEN_MICRO', PANTRY: 'TALL_PANTRY', CARGO: 'TALL_CARGO', BROOM: 'TALL_BROOM', OVEN_BASE: 'OVEN_BASE', WASHER: 'WASHER', HOOD_BOX: 'WALL_HOOD' }[kind];
    if (ready) return make(ready);
    if (kind === 'HOB' || kind === 'DRAWERS') return make('DRAWERS_LMH');
    if (kind !== 'CABINET') return undefined;
    if (inside === 'DRAWERS') return make('DRAWERS_LMH');
    if (inside === 'BEHIND') return make('DOOR_DRAWERS');
    return doorFor(width) === 'PAIR' ? make('DOOR') : undefined;
}

// ---- Kolejność otwierania ----
// states: Map id -> { id, behind, isOpen, value, clash?, sweep?, isLeaf? }, value od 0 (zamknięte) do 1.
// Szafa z drzwiami przesuwnymi: clash to części, które się chowają przy otwieraniu tej, sweep to szuflady na drodze skrzydła (isLeaf).

/** Otwarcie wewnętrznej części otwiera też front przed nią; zamknięcie frontu chowa to, co za nim. */
export function toggleFront(states, id, isOpen = !states.get(id).isOpen) {
    const state = states.get(id);
    if (isOpen) {
        for (const s of [state, ...state.behind.map(b => states.get(b))]) for (const other of s.clash || []) if (states.get(other).isOpen) toggleFront(states, other, false);
        for (const s of [state, ...state.behind.map(b => states.get(b))]) s.isOpen = true;
    } else {
        state.isOpen = false;
        for (const s of states.values()) if (s.behind.includes(id)) s.isOpen = false;
    }
}

/** Wysunięcie części przy „Otwórz wszystkie”: Map id -> 0..1. Szuflady w kolumnie schodkami, żeby było widać każdą; karuzela i część skrzydeł przesuwnych stoją. */
export function openReach(moving) {
    const column = p => p.zone.split('.')[0];
    return new Map(moving.filter(p => p.motion.kind !== 'SPIN' && !p.isAside).map(p => {
        const slides = moving.filter(q => q.motion.kind === 'SLIDE' && column(q) === column(p)), i = slides.indexOf(p);
        return [p.id, i < 0 || slides.length < 2 ? 1 : Math.round((1 - 0.7 * i / (slides.length - 1)) * 100) / 100];
    }));
}

/** Dokąd teraz zmierza część: szuflada czeka na otwarte drzwi, drzwi czekają na schowaną szufladę. */
export function frontTarget(states, state) {
    if (state.isOpen) {
        if (state.isLeaf) return state.value < 0.97 && state.sweep.some(id => states.get(id).value > 0.05) ? 0 : 1; // na miejscu już nikomu nie zagraża
        return state.behind.every(b => states.get(b).value > (states.get(b).isLeaf ? 0.97 : 0.8)) && !(state.clash || []).some(id => states.get(id).value > 0.03) ? 1 : 0;
    }
    return [...states.values()].some(s => s.behind.includes(state.id) && s.value > 0.05) ? 1 : 0;
}
