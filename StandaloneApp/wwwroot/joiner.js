// Dokumenty dla stolarza: formatki i okucia szafek kuchennych i łazienkowych oraz szaf, numery szafek, odcinki cokołu, wycięcia w blacie i karty szafek.
// Czyste funkcje bez DOM i Three.js (testy: tests/joiner.test.mjs). Wymiary w metrach, na listach w milimetrach.
// Nic z tego nie jest zapisywane: wszystko wynika z szafek (cabinet.js, vanity.js) i szaf (wardrobe.js).
import { cabinetModel, cabinetZones, isBath, isCabinet } from './cabinet.js';
import { cutsSvg } from './cut-shapes.js';
import { HANDLES, frontHandles, isWardrobe } from './furniture.js';
import { sinkBowl } from './kitchen-wall.js';
import { SIPHON, basinsOf, readBath, vanityNotes } from './vanity.js';
import { fullWardrobe, isDesigned, lineOver, slidingRun, topThickness, wardrobeHull, wardrobeModel, wardrobeNotes, wardrobeProfile, wardrobeZones } from './wardrobe.js';

export const JOINER_NOTE = 'Lista pomocnicza. Wymiary szuflad, luzy i liczbę zawiasów trzeba potwierdzić dla wybranych okuć, a wycięcia według szablonów urządzeń.';
/** Grubości: korpus i fronty 18 mm, plecy z HDF na nakładkę, skrzynki szuflad ze sklejki. */
const T = 0.018, HDF = 0.003, PLY = 0.012, FACE = 0.02, SHELF_GAP = 0.002, RAIL = 0.1, SHEET = 2.75; // SHEET: użyteczna długość arkusza płyty
const UNDER_TOP = ['kitchen_base', 'kitchen_drawers', 'kitchen_worktop', 'kitchen_island']; // wierzch zasłania blat, więc zamiast wieńca dwa trawersy
/** Zapis łazienkowy szafki albo null. */
const bathOf = (assetId, dims, config) => isBath(assetId) ? readBath(config?.bath, dims, assetId === 'bath_vanity') : null;
const mm = v => Math.round(v * 1000);
const DOOR_NAMES = { DRAWER: 'Front szuflady', PULL: 'Front wysuwany', LIFT: 'Front uchylny', DROP: 'Front zmywarki' };

/** Korpusy: kolumna z samą zaślepką jest częścią sąsiedniego korpusu, bo przegroda zasłoniłaby narożnik. */
function carcasses(model, zones) {
    const out = [];
    let wasBlind = false;
    model.frame.forEach((c, i) => {
        const isBlind = zones.filter(z => z.column === i).every(z => z.front === 'BLIND'), last = out.at(-1);
        if (last && (isBlind || wasBlind)) Object.assign(last, { x1: c.x1, dividers: Math.max(last.dividers, c.dividers), shelves: last.shelves + c.shelves }); else out.push({ ...c });
        wasBlind = isBlind;
    });
    return out;
}

/** Obrys brył: szerokość i wysokość. */
const extent = parts => ({
    w: Math.max(...parts.map(p => p.x + p.w / 2)) - Math.min(...parts.map(p => p.x - p.w / 2)), h: Math.max(...parts.map(p => p.y + p.h)) - Math.min(...parts.map(p => p.y))
});

/**
 * Formatki szafki: [{ name, a, b, t, count, material, edges }], a × b to wymiary płyty, edges: długości oklejanych krawędzi jednej sztuki.
 * material: BODY, FRONT, HDF, PLY, GLASS, TOP, a w szafach także MIRROR i PLINTH. sides: odsłonięte boki ('L', 'R', 'LR'), które mają materiał frontów.
 */
export function cabinetBoards(assetId, dims, config, { sides = '' } = {}) {
    if (!isCabinet(assetId)) return [];
    const model = cabinetModel(assetId, dims, config), all = cabinetZones(assetId, dims, config), zones = new Map(all.map(z => [z.id, z])), frame = carcasses(model, all), out = [], bath = bathOf(assetId, dims, config);
    const add = (name, a, b, t, count, material, edges = []) => { if (count > 0 && a > 0.001 && b > 0.001) out.push({ name, a, b, t, count, material, edges }); };
    const face = (name, w, h) => add(name, h, w, T, 1, 'FRONT', [h, h, w, w]);
    if (assetId !== 'kitchen_dishwasher') frame.forEach((c, i) => {
        const w = c.x1 - c.x0, h = c.y1 - c.y0, inner = w - 2 * T, depth = c.depth - HDF;
        const isLeft = i === 0 && sides.includes('L'), isRight = i === frame.length - 1 && sides.includes('R'), seen = Number(isLeft) + Number(isRight);
        add('Bok', h, depth, T, 2 - seen, 'BODY', [h]);
        add('Bok widoczny', h, depth, T, seen, 'FRONT', [h]);
        add('Wieniec dolny', inner, depth, T, 1, 'BODY', [inner]);
        if (UNDER_TOP.includes(assetId) || (bath?.basin && bath.basin !== 'BOWL')) add('Trawers', inner, RAIL, T, 2, 'BODY', [inner]);
        else add('Wieniec górny', inner, depth, T, 1, 'BODY', [inner]);
        add('Przegroda pozioma', inner, depth, T, c.dividers, 'BODY', [inner]);
        add('Półka', inner - SHELF_GAP, depth - 0.02, T, c.shelves, 'BODY', [inner - SHELF_GAP]);
        if (assetId !== 'kitchen_fridge') add('Plecy', h, w, HDF, 1, 'HDF'); // za lodówką zostaje przewiew
    });
    for (const part of model.moving) {
        const { front } = zones.get(part.zone), panel = part.front.filter(p => p.mat === 'front');
        if (panel.length) {
            const { w, h } = extent(panel), pane = part.front.find(p => p.mat === 'glass'), name = part.crate && front === 'OPEN' ? DOOR_NAMES.DRAWER : DOOR_NAMES[front] || 'Drzwi';
            face(pane ? `${name} (ramka)` : name, w, h);
            if (pane) add('Szyba', pane.h + 0.014, pane.w + 0.014, 0.004, 1, 'GLASS');
        }
        if (part.crate && assetId !== 'kitchen_fridge') {
            const { w, face: innerFace } = part.crate;
            addCrate(add, part.crate);
            if (innerFace) add('Front szuflady wewnętrznej', w, innerFace, T, 1, 'BODY', [w, w, innerFace, innerFace]);
        }
    }
    const blind = model.blind.filter(p => p.mat === 'front');
    for (const p of blind) face([...zones.values()].some(z => z.front === 'BLIND' && Math.abs((z.x0 + z.x1) / 2 - p.x) < 0.001) ? 'Zaślepka' : 'Listwa przy sprzęcie', p.w, p.h);
    if (['kitchen_worktop', 'kitchen_island'].includes(assetId)) add('Blat', dims.x, dims.z, 0.04, 1, 'TOP', [dims.x]);
    if (bath?.basin && bath.basin !== 'CERAMIC') add('Blat', dims.x, dims.z, bath.thickness, 1, 'TOP', [dims.x]);
    return merge(out);
}

/** Jednakowe formatki jednej szafki razem. */
function merge(boards) {
    const rows = new Map();
    for (const b of boards) {
        const key = boardKey(b, b.material);
        if (rows.has(key)) rows.get(key).count += b.count; else rows.set(key, { ...b });
    }
    return [...rows.values()];
}
const shapeKey = shape => shape ? shape.map(([p, q]) => `${mm(p)}:${mm(q)}`).join(',') : '';
const bevelKey = bevel => bevel ? `${bevel.on}:${bevel.angle}` : '';
const boardKey = (b, material) => [b.name, mm(b.a), mm(b.b), mm(b.t), material, b.edges.map(mm), shapeKey(b.shape), bevelKey(b.bevel)].join('|');

/** Oczyszczony wielokąt formatki [[p, q], ...] w prostokącie a × b od (0, 0), albo shape: null dla prostokąta. */
function cleanShape(raw) {
    let pts = [];
    for (const p of raw) if (!pts.length || Math.hypot(p[0] - pts.at(-1)[0], p[1] - pts.at(-1)[1]) > 1e-6) pts.push(p);
    while (pts.length > 2 && Math.hypot(pts[0][0] - pts.at(-1)[0], pts[0][1] - pts.at(-1)[1]) <= 1e-6) pts.pop();
    if (pts.length < 3) return null;
    const minP = Math.min(...pts.map(p => p[0])), maxP = Math.max(...pts.map(p => p[0]));
    const minQ = Math.min(...pts.map(p => p[1])), maxQ = Math.max(...pts.map(p => p[1]));
    const snap = (v, lo, hi) => v - lo < 0.0015 ? lo : hi - v < 0.0015 ? hi : v; // ścięcia do 1,5 mm nikt nie wytnie
    pts = pts.map(([p, q]) => [snap(p, minP, maxP), snap(q, minQ, maxQ)]);
    const score = ([p, q]) => (p - minP < 1e-5) + (maxP - p < 1e-5) + (q - minQ < 1e-5) + (maxQ - q < 1e-5);
    let changed = true;
    while (changed && pts.length >= 3) {
        changed = false;
        for (let i = 0; i < pts.length; i++) {
            const j = (i + 1) % pts.length;
            if (Math.hypot(pts[j][0] - pts[i][0], pts[j][1] - pts[i][1]) < 0.001) {
                pts.splice(score(pts[i]) >= score(pts[j]) ? j : i, 1);
                changed = true;
                break;
            }
        }
        if (changed || pts.length < 3) continue;
        for (let i = 0; i < pts.length; i++) {
            const prev = pts[(i - 1 + pts.length) % pts.length], cur = pts[i], next = pts[(i + 1) % pts.length];
            const vx = next[0] - prev[0], vy = next[1] - prev[1], len = Math.hypot(vx, vy);
            const dist = len > 1e-6 ? Math.abs((cur[0] - prev[0]) * vy - (cur[1] - prev[1]) * vx) / len : 0;
            const dot = (cur[0] - prev[0]) * (next[0] - cur[0]) + (cur[1] - prev[1]) * (next[1] - cur[1]);
            if (len < 1e-6 || (dot >= 0 && dist < 0.0005)) { pts.splice(i, 1); changed = true; break; }
        }
    }
    if (pts.length < 3) return null;
    const p0 = Math.min(...pts.map(p => p[0])), q0 = Math.min(...pts.map(p => p[1]));
    pts = pts.map(([p, q]) => [p - p0 || 0, q - q0 || 0]);
    const a = Math.max(...pts.map(p => p[0])), b = Math.max(...pts.map(p => p[1]));
    if (a <= 0.001 || b <= 0.001) return null;
    const area2 = pts.reduce((s, [p, q], i) => { const [np, nq] = pts[(i + 1) % pts.length]; return s + p * nq - np * q; }, 0);
    if (Math.abs(area2) < 1e-7) return null;
    if (area2 < 0) pts.reverse();
    let start = 0;
    for (let i = 1; i < pts.length; i++) if (pts[i][0] < pts[start][0] - 0.0005 || (Math.abs(pts[i][0] - pts[start][0]) <= 0.0005 && pts[i][1] < pts[start][1] - 0.0005)) start = i;
    if (start) pts = [...pts.slice(start), ...pts.slice(0, start)];
    const isRect = pts.length === 4 && pts.every(([p, q]) => (p < 0.0005 || a - p < 0.0005) && (q < 0.0005 || b - q < 0.0005));
    return { a, b, shape: isRect ? null : pts };
}

/** Odcinki wieńca górnego z łamanej skosu; krótsze niż 5 mm doliczane do sąsiedniego. */
function topSegments(points) {
    const segs = [];
    for (let i = 1; i < points.length; i++) {
        const du = points[i][0] - points[i - 1][0], dy = Math.abs(points[i][1] - points[i - 1][1]);
        if (du > 1e-6) segs.push({ du, dy, span: Math.hypot(du, dy), angle: Math.round(Math.atan2(dy, du) * 180 / Math.PI * 10) / 10, extra: 0 });
    }
    while (segs.length > 1) {
        let idx = -1;
        for (let i = 0; i < segs.length; i++) if (segs[i].span + segs[i].extra < 0.005 && (idx < 0 || segs[i].span + segs[i].extra < segs[idx].span + segs[idx].extra)) idx = i;
        if (idx < 0) break;
        const left = segs[idx - 1], right = segs[idx + 1];
        const target = left && right ? ((left.span + left.extra) >= (right.span + right.extra) ? left : right) : (left || right);
        target.extra += segs[idx].span + segs[idx].extra;
        segs.splice(idx, 1);
    }
    return segs.map(s => ({ len: (s.angle > 0 ? s.span + T * (s.dy / s.du) : s.du) + s.extra, angle: s.angle }));
}

const PLINTH = 0.08; // cokół szafy, jak w wardrobe.js
/** Haczyki na panelu, jak w modelu szafy. */
const hookCount = w => Math.max(2, Math.min(10, Math.round(w / 0.16)));

/** Zawiasy na skrzydło według wysokości. */
const hinges = h => h <= 0.9 ? 2 : h <= 1.6 ? 3 : h <= 2 ? 4 : 5;

/** Okucia szafki: [{ name, count }]. handle: rodzaj uchwytu z HANDLES. Sprzęt ma własne mocowania. */
export function cabinetHardware(assetId, dims, config, { handle = 'NONE' } = {}) {
    if (!isCabinet(assetId)) return [];
    const list = new Map(), add = (name, count = 1) => { if (count > 0) list.set(name, (list.get(name) || 0) + count); };
    const model = cabinetModel(assetId, dims, config), zones = cabinetZones(assetId, dims, config), byId = new Map(zones.map(z => [z.id, z]));
    const isDevice = assetId === 'kitchen_dishwasher' || assetId === 'kitchen_fridge';
    if (!isDevice) for (const part of model.moving) {
        const { front, fitting } = byId.get(part.zone), { h } = part.front.length ? extent(part.front) : { h: 0 };
        if (part.motion.kind === 'HINGE') add('Zawias', hinges(h));
        if (front === 'LIFT') add('Podnośnik frontu (komplet)');
        if (front === 'PULL') add(`${{ BINS: 'Kosze na odpady', LAUNDRY: 'Kosz na pranie' }[fitting] || 'Kosz cargo'} z prowadnicą ${mm(part.motion.dist)} mm`);
        if (part.crate) add(`Prowadnice szuflady ${mm(part.crate.length)} mm (para)`);
        if (part.motion.kind === 'SPIN') add('Karuzela narożna');
    }
    if (!isDevice) for (const z of zones) if (z.fitting === 'CORNER') add('Wysuw narożny (komplet)');
    for (const c of carcasses(model, zones)) {
        add('Podpórka półki', c.shelves * 4);
        if (assetId === 'kitchen_wall' || bathOf(assetId, dims, config)?.mount === 'HUNG') add('Zawieszka szafki', 2);
        else if (assetId !== 'kitchen_dishwasher') add('Nóżka', c.x1 - c.x0 > 0.905 ? 6 : 4);
    }
    if (handle !== 'NONE') add(HANDLES[handle], frontHandles(assetId, dims, handle, config).length);
    return [...list].map(([name, count]) => ({ name, count }));
}

/** Formatki szafy, jak cabinetBoards. Korpus jak w modelu: wieńce na całą szerokość, między nimi boki i przegrody. Szafa sprzed kreatora liczy się po zamianie na kolumny. */
export function wardrobeBoards(size, given, { sides = '' } = {}) {
    const config = fullWardrobe(given, size), { frame: { inner, cells, pulls, still = [] }, columns, moving } = wardrobeModel(size, config), zones = wardrobeZones(size, config), byId = new Map(zones.map(z => [z.id, z])), out = [];
    const add = (name, a, b, t, count, material, edges = [], extra = null) => {
        if (count > 0 && a > 0.001 && b > 0.001) out.push({ name, a, b, t, count, material, edges, ...(extra?.shape && { shape: extra.shape }), ...(extra?.bevel && { bevel: extra.bevel }) });
    };
    const round = (a, b) => [a, a, b, b], face = (name, w, h) => add(name, h, w, T, 1, 'FRONT', round(h, w));
    const { x: w, y: h } = size, tall = h - PLINTH - 2 * T, depth = inner - HDF, isLeft = sides.includes('L'), isRight = sides.includes('R'), seen = Number(isLeft) + Number(isRight), isSloped = Boolean(size.slope || size.fall);
    if (!isSloped) {
        for (const name of ['Wieniec dolny', 'Wieniec górny']) add(name, w, depth, T, 1, 'BODY', [w]);
        add('Bok', tall, depth, T, 2 - seen, 'BODY', [tall]);
        add('Bok widoczny', tall, depth, T, seen, 'FRONT', [tall]);
        add('Przegroda pionowa', tall, depth, T, cells.length - 1, 'BODY', [tall]);
        add('Cokół', w - 0.02, PLINTH, T, 1, 'PLINTH', [w - 0.02]);
        columns.forEach((c, i) => {
            const { x0, x1, z1, dividers } = cells[i], wide = x1 - x0;
            add('Plecy', h - PLINTH, c.x1 - c.x0, HDF, 1, 'HDF');
            add('Półka stała', wide, z1 - HDF, T, dividers, 'BODY', [wide]);
            for (const { kind, number, y0, y1 } of zones.filter(z => z.column === i)) {
                if (kind === 'SHELVES') add('Półka', wide - SHELF_GAP, z1 - 0.02, T, number, 'BODY', [wide - SHELF_GAP]);
                if (kind === 'SHOES') add('Półka na buty', wide - SHELF_GAP, z1 - 0.02, T, number - 1, 'BODY', [wide - SHELF_GAP]);
                if (kind === 'HOOKS') face('Panel z wieszakami', wide, y1 - y0 - T);
                if (kind === 'SEAT' && y1 - y0 > 0.16) face('Front siedziska', wide, y1 - y0 - 0.07);
            }
        });
    } else {
        add('Wieniec dolny', w, depth, T, 1, 'BODY', [w]);
        if (size.slope) {
            for (const s of topSegments(lineOver(size, -w / 2, w / 2))) add('Wieniec górny', s.len, depth, T, 1, 'BODY', [s.len], s.angle > 0 ? { bevel: { on: 'a', angle: s.angle } } : null);
            const post = (name, material, u0, u1) => {
                const line = lineOver(size, u0, u1), high = Math.max(...line.map(p => p[1])), postH = high - topThickness(size, u0, u1) - (PLINTH + T);
                const over = size.slope.filter(s => Math.min(u1, s[2]) - Math.max(u0, s[0]) > 1e-6);
                const maxRad = Math.max(0, ...over.map(s => Math.atan2(Math.abs(s[3] - s[1]), s[2] - s[0])));
                const angle = Math.round(maxRad * 180 / Math.PI * 10) / 10;
                add(name, postH, depth, T, 1, material, [postH], angle > 0 ? { bevel: { on: 'a', angle } } : null);
            };
            post(isLeft ? 'Bok widoczny' : 'Bok', isLeft ? 'FRONT' : 'BODY', -w / 2, -w / 2 + T);
            post(isRight ? 'Bok widoczny' : 'Bok', isRight ? 'FRONT' : 'BODY', w / 2 - T, w / 2);
            for (let i = 0; i < cells.length - 1; i++) post('Przegroda pionowa', 'BODY', cells[i].x1, cells[i].x1 + T);
        } else {
            const segs = topSegments(lineOver({ slope: size.fall, y: h }, HDF, inner));
            segs.forEach((s, i) => add('Wieniec górny', w, s.len, T, 1, 'BODY', i === segs.length - 1 ? [w] : [], s.angle > 0 ? { bevel: { on: 'b', angle: s.angle } } : null));
            const topT = topThickness(size), y0 = PLINTH + T, topLine = lineOver({ slope: size.fall, y: h }, HDF, inner);
            const sidePoly = cleanShape([[0, 0], [0, depth], ...[...topLine].reverse().map(([z, y]) => [Math.max(0.002, y - topT - y0), z - HDF])]);
            if (sidePoly) {
                const extra = { shape: sidePoly.shape };
                add('Bok', sidePoly.a, sidePoly.b, T, 2 - seen, 'BODY', [sidePoly.a], extra);
                add('Bok widoczny', sidePoly.a, sidePoly.b, T, seen, 'FRONT', [sidePoly.a], extra);
                add('Przegroda pionowa', sidePoly.a, sidePoly.b, T, cells.length - 1, 'BODY', [sidePoly.a], extra);
            }
        }
        add('Cokół', w - 0.02, PLINTH, T, 1, 'PLINTH', [w - 0.02]);
        columns.forEach((c, i) => {
            const cell = cells[i], wide = cell.x1 - cell.x0, colW = c.x1 - c.x0;
            if (size.slope) {
                const backPoly = cleanShape([[0, 0], ...lineOver(size, c.x0, c.x1).map(([u, y]) => [Math.max(0.002, y - PLINTH), u - c.x0]), [0, colW]]);
                if (backPoly) add('Plecy', backPoly.a, backPoly.b, HDF, 1, 'HDF', [], { shape: backPoly.shape });
            } else {
                add('Plecy', size.fall[0][1] - PLINTH, colW, HDF, 1, 'HDF');
            }
            if (cell.isTight) return;
            for (const d of cell.dividerDepths) add('Półka stała', wide, d, T, 1, 'BODY', [wide]);
            for (const mz of cell.zones) {
                if (mz.kind === 'SHELVES') for (const d of mz.shelves) add('Półka', wide - SHELF_GAP, d, T, 1, 'BODY', [wide - SHELF_GAP]);
                if (mz.kind === 'SHOES') for (const d of mz.shelves) add('Półka na buty', wide - SHELF_GAP, d, T, 1, 'BODY', [wide - SHELF_GAP]);
                for (const f of mz.faces) face(f.name, f.w, f.h);
            }
        });
    }
    for (const p of pulls) {
        if (p.front.length) face(byId.get(p.zone).kind === 'FLAPS' ? 'Front klapy' : 'Front szuflady', p.front[0].w, p.front[0].h);
        if (p.crate) addCrate(add, p.crate);
    }
    const addLeaf = (name, leaf) => {
        const poly = leaf.shape === 'prism' && cleanShape(leaf.points.map(([x, y]) => [y, x]));
        if (poly?.shape) {
            const edges = poly.shape.map(([p, q], i) => { const [np, nq] = poly.shape[(i + 1) % poly.shape.length]; return Math.hypot(np - p, nq - q); });
            add(name, poly.a, poly.b, T, 1, 'FRONT', edges, { shape: poly.shape });
            if (leaf.mat === 'mirror') add('Lustro', poly.a, poly.b, 0.004, 1, 'MIRROR', [], { shape: poly.shape });
            return;
        }
        face(name, poly ? poly.b : leaf.w, poly ? poly.a : leaf.h);
        if (leaf.mat === 'mirror') add('Lustro', poly ? poly.a : leaf.h, poly ? poly.b : leaf.w, 0.004, 1, 'MIRROR');
    };
    if (isSloped) for (const panel of still) addLeaf('Panel stały', panel);
    for (const p of moving.filter(m => ['HINGE', 'SHIFT'].includes(m.motion.kind))) {
        addLeaf(p.motion.kind === 'SHIFT' ? 'Skrzydło przesuwne' : 'Drzwi', p.front[0]);
    }
    return merge(out);
}

function addCrate(add, { w, h, length }) {
    add('Bok szuflady', length, h - PLY, PLY, 2, 'PLY');
    add('Przód i tył szuflady', w - 2 * PLY, h - PLY, PLY, 2, 'PLY');
    add('Dno szuflady', w, length, PLY, 1, 'PLY');
}

/** Okucia szafy, jak cabinetHardware. */
export function wardrobeHardware(size, given, { handle = 'NONE' } = {}) {
    const config = fullWardrobe(given, size), { frame: { cells, pulls }, moving } = wardrobeModel(size, config), list = new Map(), add = (name, count = 1) => { if (count > 0) list.set(name, (list.get(name) || 0) + count); };
    const byId = new Map(wardrobeZones(size, config).map(z => [z.id, z]));
    for (const p of moving.filter(m => m.motion.kind === 'HINGE')) add('Zawias', hinges(p.front[0].h));
    const leaves = moving.filter(m => m.motion.kind === 'SHIFT').length, run = leaves ? slidingRun(size, config.columns) : null;
    if (leaves) add(`System drzwi przesuwnych, skrzydeł: ${leaves}, tor ${mm(run ? run.x1 - run.x0 : size.x)} mm (komplet)`);
    if (!size.slope && !size.fall) {
        for (const z of byId.values()) {
            const wide = mm(cells[z.column].x1 - cells[z.column].x0);
            if (z.kind === 'RAIL' || z.kind === 'LONG') { add(`Drążek ${wide} mm`); add('Uchwyt drążka', 2); }
            if (z.kind === 'LIFT') add(`Drążek opuszczany, światło ${wide} mm (komplet)`);
            if (z.kind === 'SHELVES') add('Podpórka półki', z.number * 4);
            if (z.kind === 'SHOES') add('Podpórka półki', (z.number - 1) * 4);
            if (z.kind === 'HOOKS') add('Haczyk', hookCount(wide / 1000));
            if (z.kind === 'SEAT') add(`Poduszka siedziska ${wide} × ${mm(cells[z.column].z1)} mm`);
        }
    } else {
        for (const cell of cells) {
            if (cell.isTight) continue;
            const wide = mm(cell.x1 - cell.x0);
            for (const z of cell.zones) {
                if (z.rail) { add(`Drążek ${wide} mm`); add('Uchwyt drążka', 2); }
                if (z.lift) add(`Drążek opuszczany, światło ${wide} mm (komplet)`);
                if (z.kind === 'SHELVES' || z.kind === 'SHOES') add('Podpórka półki', z.shelves.length * 4);
                if (z.hooks) add('Haczyk', hookCount(wide / 1000));
                if (z.cushion) add(`Poduszka siedziska ${wide} × ${mm(cell.z1)} mm`);
            }
        }
    }
    for (const p of pulls) {
        const { kind } = byId.get(p.zone), wide = mm(cells[p.column].x1 - cells[p.column].x0);
        if (p.crate) add(`Prowadnice szuflady ${mm(p.crate.length)} mm (para)`);
        if (kind === 'BASKETS') add(`Kosz wysuwany, światło ${wide} mm, z prowadnicą ${mm(p.motion.dist)} mm`);
        if (kind === 'TROUSERS') add(`Wieszak na spodnie wysuwany, światło ${wide} mm`);
        if (kind === 'FLAPS') add('Mechanizm klapy na buty (komplet)');
    }
    add('Nóżka', (cells.length + 1) * 2);
    if (handle !== 'NONE') add(HANDLES[handle], frontHandles('wardrobe_built', size, handle, config).length);
    return [...list].map(([name, count]) => ({ name, count }));
}

/** Uwagi na kartę szafy i szafki łazienkowej. corner jak w wardrobeNotes. */
export function fittedNotes(assetId, size, config, corner = null) {
    if (isWardrobe(assetId)) {
        const long = [size.x > SHEET + 0.05 && 'szerokość', size.y - PLINTH > SHEET + 0.05 && 'wysokość'].filter(Boolean);
        return [...wardrobeNotes(size, config, corner), !isDesigned(config) && 'Szafa sprzed kreatora: lista jest przybliżona. Otwórz „Urządź szafę” i wybierz wnętrze.',
            long.length && `Płyta nie mieści się w arkuszu ${mm(SHEET)} mm (${long.join(' i ')}), szafę trzeba podzielić na moduły.`,
            (size.slope || size.fall) && 'Wymiary pod skosem zmierz na budowie: model nie zna grubości wykończenia ani krzywizn. Drugi wymiar i kąt przy długości to krótszy bok i nachylenie skosu.'].filter(Boolean);
    }
    const drawers = cabinetZones(assetId, size, config).filter(z => z.siphons?.length && z.front === 'DRAWER').map(z => cabinetModel(assetId, size, config).moving.find(p => p.zone === z.id && p.crate));
    return [...(assetId === 'bath_vanity' ? vanityNotes(size, config?.bath, cabinetZones(assetId, size, config)) : []),
        drawers[0] && `Wycięcie na syfon w szufladzie pod umywalką: ${mm(SIPHON.half * 2)} × ${mm(drawers[0].crate.length * 0.65)} mm od tyłu.`].filter(Boolean);
}

/** Wycięcia w blacie szafki pod umywalkę, jak topCutouts: BASIN (misa wpuszczana), DRAIN (odpływ misy nablatowej), TAP (bateria stojąca). u od lewego końca blatu. */
export function basinCutouts(dims, config) {
    const b = readBath(config?.bath, dims, true), hole = (kind, u, v, r) => ({ kind, u0: u - r, u1: u + r, v0: v - r, v1: v + r });
    if (b.basin === 'CERAMIC') return [];
    return basinsOf(dims, b).flatMap(s => { const u = s.x + dims.x / 2; return [
        b.basin === 'INSET' ? { kind: 'BASIN', u0: s.x0 + dims.x / 2, u1: s.x1 + dims.x / 2, v0: s.z0, v1: s.z1 } : hole('DRAIN', u, (s.z0 + s.z1) / 2, 0.0225),
        ...(b.tap === 'TOP' ? [hole('TAP', u, 0.06, 0.0175)] : [])]; });
}

export const BOARD_COLUMNS = ['Element', 'Długość (mm)', 'Szerokość (mm)', 'Grubość (mm)', 'Materiał', 'Sztuk', 'Oklejane krawędzie (mm)', 'Szafki'];
export const HARDWARE_COLUMNS = ['Okucie', 'Sztuk', 'Szafki'];
const edgeText = b => {
    if (!b.edges.length) return '–';
    if (b.edges.length === (b.shape ? b.shape.length : 4)) return 'dookoła';
    return b.edges.map(mm).join(', ');
};

/** Wymiary formatki na liście [długość, szerokość] w mm, z krótszym bokiem i kątem dla płyt ściętych. */
export function sizeText(board) {
    let a = `${mm(board.a)}`, b = `${mm(board.b)}`;
    if (board.shape) {
        const pts = board.shape, n = pts.length, edgeAt = target => pts.reduce((sum, [p, q], i) => {
            const [np, nq] = pts[(i + 1) % n];
            return Math.abs(q - target) < 0.0005 && Math.abs(nq - target) < 0.0005 ? sum + Math.abs(np - p) : sum;
        }, 0);
        const short = Math.min(edgeAt(0), edgeAt(board.b)), angles = new Set();
        for (let i = 0; i < n; i++) {
            const [p, q] = pts[i], [np, nq] = pts[(i + 1) % n], dp = np - p, dq = nq - q;
            if (Math.abs(dp) >= 0.0005 && Math.abs(dq) >= 0.0005) angles.add(Math.round(Math.atan2(dp * Math.sign(dq), Math.abs(dq)) * 180 / Math.PI));
        }
        const note = angles.size === 1 ? `${Math.abs([...angles][0])}°` : 'wg karty';
        a = `${a} / ${mm(short)}, ${note}`;
    }
    if (board.bevel) {
        const note = `skos ${Math.round(board.bevel.angle)}°`;
        if (board.bevel.on === 'b') b = `${b}, ${note}`; else a = `${a}, ${note}`;
    }
    return [a, b];
}

/** Numery szafek: 1, 2, 3, 7 → „1–3, 7”. */
export function numberText(numbers) {
    const sorted = [...new Set(numbers)].sort((a, b) => a - b), runs = [];
    for (const n of sorted) if (runs.length && runs.at(-1)[1] === n - 1) runs.at(-1)[1] = n; else runs.push([n, n]);
    return runs.map(([a, b]) => a === b ? `${a}` : b === a + 1 ? `${a}, ${b}` : `${a}–${b}`).join(', ');
}

/** Lista całej kuchni: units [{ no, boards, materials: { BODY: nazwa, ... } }]; jednakowe formatki razem, z numerami szafek. */
export function boardList(units) {
    const rows = new Map();
    for (const { no, boards, materials = {} } of units) for (const b of boards) {
        const material = materials[b.material] || b.material, key = boardKey(b, material);
        if (!rows.has(key)) rows.set(key, { ...b, material, count: 0, units: [] });
        const row = rows.get(key);
        row.count += b.count;
        if (no && !row.units.includes(no)) row.units.push(no);
    }
    return [...rows.values()].sort((p, q) => p.material.localeCompare(q.material, 'pl') || p.name.localeCompare(q.name, 'pl') || q.a - p.a || q.b - p.b)
        .map(r => { const [len, wid] = sizeText(r); return { ...r, cells: [r.name, len, wid, `${mm(r.t)}`, r.material, `${r.count}`, edgeText(r), numberText(r.units) || '–'] }; });
}

export function hardwareList(units) {
    const rows = new Map();
    for (const { no, hardware } of units) for (const { name, count } of hardware) {
        if (!rows.has(name)) rows.set(name, { name, count: 0, units: [] });
        const row = rows.get(name);
        row.count += count;
        if (!row.units.includes(no)) row.units.push(no);
    }
    return [...rows.values()].sort((a, b) => a.name.localeCompare(b.name, 'pl'));
}

/** Metry obrzeża i m² płyt na materiał: [{ material, length, area }]. */
export function edgeTotals(rows) {
    const out = new Map();
    for (const r of rows) {
        if (!out.has(r.material)) out.set(r.material, { material: r.material, length: 0, area: 0 });
        const o = out.get(r.material);
        o.length += r.count * r.edges.reduce((s, e) => s + e, 0);
        o.area += r.count * r.a * r.b;
    }
    return [...out.values()];
}

/** Kolejność numerów: grupa (ściana), wysokość rzędu, położenie w prawo. units [{ id, group, y, u }] → Map id → numer. */
export function numberUnits(units) {
    return new Map([...units].sort((a, b) => a.group - b.group || (Math.abs(a.y - b.y) > 0.3 ? a.y - b.y : 0) || a.u - b.u).map((unit, i) => [unit.id, i + 1]));
}

/** Suma stykających się odcinków [[u0, u1]]. */
export function joinSpans(spans, tolerance = 0.005) {
    const out = [];
    for (const [a, b] of [...spans].sort((p, q) => p[0] - q[0])) if (out.length && a <= out.at(-1)[1] + tolerance) out.at(-1)[1] = Math.max(out.at(-1)[1], b); else out.push([a, b]);
    return out;
}

/** Wycięcia w blacie { u0, u1, depth } na urządzenia [{ kind, u (środek), v (od tyłu blatu), width, depth, isUnder }]: rama ok. 2 cm, zlew podwieszany według misy. */
export function topCutouts(top, fixtures) {
    return fixtures.filter(f => f.u > top.u0 && f.u < top.u1).map(f => {
        if (f.isUnder) { const b = sinkBowl({ x: f.width, z: f.depth }); return { kind: f.kind, isUnder: true, u0: f.u + b.x0, u1: f.u + b.x1, v0: f.v + b.z0, v1: f.v + b.z1 }; }
        return { kind: f.kind, u0: f.u - f.width / 2 + 0.02, u1: f.u + f.width / 2 - 0.02, v0: f.v + 0.02, v1: f.v + f.depth - 0.02 };
    }).sort((a, b) => a.u0 - b.u0);
}

// ---- Karty szafek ----
export const CARDS_PER_PAGE = 4;
const INK = '#1b1f27', THIN = '#5c636e';
const escape = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const n2 = v => Math.round(v * 100) / 100;

/**
 * Do czterech kart na kartce: widok z przodu z wymiarami i podziałem, przekrój boczny z głębokością, formatki i okucia.
 * cards: [{ numbers, title, assetId, size, config, boards, hardware, notes }] albo karta ściętych płyt z cutCards (cut-shapes.js), area w milimetrach.
 */
export function cardsSvg(area, cards) {
    const gap = 4, cols = area.w > area.h ? 2 : 1, rows = CARDS_PER_PAGE / cols, w = (area.w - gap * (cols + 1)) / cols, h = (area.h - gap * (rows + 1)) / rows;
    return cards.map((card, i) => (card.kind === 'CUTS' ? cutsSvg : cardSvg)(card, area.x + gap + (i % cols) * (w + gap), area.y + gap + Math.floor(i / cols) * (h + gap), w, h)).join('');
}

function cardSvg({ numbers, title, assetId, size, config, boards, hardware, notes = [] }, x, y, w, h) {
    const text = (tx, ty, s, fs, extra = '') => `<text x="${n2(tx)}" y="${n2(ty)}" font-size="${n2(fs)}" fill="${INK}"${extra}>${escape(s)}</text>`;
    const path = (pts, width, color = INK, dash = '') => `<path d="${pts.map(l => l.map(([px, py], i) => `${i ? 'L' : 'M'}${n2(px)} ${n2(py)}`).join('')).join('')}" fill="none" stroke="${color}" stroke-width="${width}"${dash && ` stroke-dasharray="${dash}"`}/>`;
    const fit = (s, fs, room) => { const max = Math.max(1, Math.floor(room / (fs * 0.54))); return s.length > max ? `${s.slice(0, max - 1)}…` : s; };
    const head = 7, drawW = w * 0.42;
    let out = `<rect x="${n2(x)}" y="${n2(y)}" width="${n2(w)}" height="${n2(h)}" fill="none" stroke="${INK}" stroke-width="0.25"/>${path([[[x, y + head], [x + w, y + head]]], 0.18)}`;
    const label = `Nr ${numbers.join(', ')}`;
    out += text(x + 2, y + 5, fit(`${label}  ${title}`, 3.4, w * 0.68), 3.4, ' font-weight="600"') + text(x + w - 2, y + 5, `${mm(size.x)} × ${mm(size.y)} × ${mm(size.z)} mm`, 3, ' text-anchor="end"');

    // Widok z przodu i obok przekrój w tej samej skali
    const isWide = isWardrobe(assetId), full = isWide ? fullWardrobe(config, size) : config, zones = isWide ? wardrobeZones(size, full) : cabinetZones(assetId, size, config), model = isWide ? wardrobeModel(size, full) : cabinetModel(assetId, size, config), low = bathOf(assetId, size, config)?.mount === 'HUNG' ? zones[0].y0 : 0, side = 7, k = Math.min((drawW - 24) / (size.x + size.z), (h - head - 15) / size.y);
    const fx = x + 9, fy = y + h - 9, X = u => fx + (u + size.x / 2) * k, Y = v => fy - v * k, box = (a, b, c, d) => [[X(a), Y(c)], [X(b), Y(c)], [X(b), Y(d)], [X(a), Y(d)], [X(a), Y(c)]];
    const hull = isWide && size.slope && wardrobeHull(size), roof = hull && hull.slice(2).reverse(); // górna linia od lewej
    if (hull) {
        const topAt = u => { const i = Math.max(1, roof.findIndex(p => p[0] >= u - 1e-6)), [a, b] = [roof[i - 1], roof[i]]; return b[0] - a[0] < 1e-6 ? b[1] : a[1] + (b[1] - a[1]) * (u - a[0]) / (b[0] - a[0]); };
        out += path([[...hull, hull[0]].map(([u, v]) => [X(u), Y(v)]), [[X(-size.x / 2), Y(zones[0].y0)], [X(size.x / 2), Y(zones[0].y0)]],
            ...zones.map(z => z.index ? [[X(z.x0), Y(z.y0)], [X(z.x1), Y(z.y0)]] : [[X(z.x0), Y(z.y0)], [X(z.x0), Y(topAt(z.x0))]])], 0.2);
    } else out += path([box(-size.x / 2, size.x / 2, low, size.y), ...zones.map(z => box(z.x0, z.x1, z.y0, z.y1))], 0.2);
    if (isWide) out += path(zones.flatMap(z => insideMarks(z)).map(l => l.map(([u, v]) => [X(u), Y(v)])), 0.13, THIN);
    const dim = (s, tx, ty, turn = false) => text(tx, ty, s, 2.2, ` text-anchor="middle"${turn ? ` transform="rotate(-90 ${n2(tx)} ${n2(ty)})"` : ''}`);
    const first = zones.filter(z => z.index === 0);
    for (const z of first) out += dim(mm(z.x1 - z.x0), X((z.x0 + z.x1) / 2), fy + 3.4);
    if (first.length > 1) out += dim(mm(size.x), X(0), fy + 6.4);
    const heights = zones.filter(z => z.column === 0);
    if (heights[0].y0 > 0.001) out += dim(mm(heights[0].y0), fx - 1.2, Y(heights[0].y0 / 2), true);
    for (const z of heights) out += dim(mm(z.y1 - z.y0), fx - 1.2, Y((z.y0 + z.y1) / 2), true);
    if (heights.length > 1 || heights[0].y0 > 0.001) out += dim(mm(roof ? roof[0][1] : size.y), fx - 4.4, Y((roof ? roof[0][1] : size.y) / 2), true);
    if (roof && Math.abs(roof.at(-1)[1] - roof[0][1]) > 0.0005) out += dim(mm(roof.at(-1)[1]), X(size.x / 2) + 3, Y(roof.at(-1)[1] / 2), true);
    const sx = X(size.x / 2) + side, depth = size.z * k, z0 = p => sx + p * k;
    const cut = isWide && size.fall && wardrobeProfile(size);
    if (cut) out += dim(mm(size.fall[0][1]), sx - 1.2, Y(size.fall[0][1] / 2), true);
    out += path([cut ? [...cut, cut[0]].map(([z, v]) => [z0(z), Y(v)]) : [[sx, Y(low)], [sx + depth, Y(low)], [sx + depth, Y(size.y)], [sx, Y(size.y)], [sx, Y(low)]], [[z0(isWide ? model.frame.inner : size.z - FACE), Y(heights[0].y0)], [z0(isWide ? model.frame.inner : size.z - FACE), Y(size.y)]]], 0.2);
    const crates = (isWide ? model.frame.pulls : model.moving).filter(p => p.crate).map(p => { const zs = p.inside.map(q => [q.z - q.d / 2, q.z + q.d / 2]).flat(), ys = p.inside.flatMap(q => [q.y, q.y + q.h]); return [Math.min(...zs), Math.max(...zs), Math.min(...ys), Math.max(...ys)]; });
    out += path(crates.map(([a, b, c, d]) => [[z0(a), Y(c)], [z0(b), Y(c)], [z0(b), Y(d)], [z0(a), Y(d)], [z0(a), Y(c)]]), 0.13, THIN, '1 0.6') + dim(mm(size.z), sx + depth / 2, fy + 3.4);

    // Formatki, okucia i uwagi
    const tx = x + drawW, tw = w - drawW - 2, lines = [...boards.map(b => ['b', b]), ['h', hardware.map(q => `${q.name}: ${q.count}`).join('; ') || 'bez okuć'], ...notes.map(t => ['h', t])];
    const perRow = Math.floor(tw / (2.1 * 0.54)), wrapped = lines.flatMap(([type, v]) => type === 'b' ? [[type, v]] : wrap(v, perRow).map(t => ['h', t])), step = Math.min(3.6, (h - head - 6) / (wrapped.length + 1)), fs = Math.min(2.2, step * 0.72);
    const isCut = boards.some(b => b.shape || b.bevel), at = isCut ? 0.46 : 0.62; // dłuższe zapisy wymiarów
    out += text(tx, y + head + step, 'Element', fs, ' font-weight="600"') + text(tx + tw * at, y + head + step, 'mm', fs, ' font-weight="600"') + text(tx + tw, y + head + step, 'szt.', fs, ' font-weight="600" text-anchor="end"');
    wrapped.forEach(([type, v], i) => {
        const ty = y + head + step * (i + 2);
        out += type === 'b' ? text(tx, ty, fit(v.name, fs, tw * (at - 0.01)), fs) + text(tx + tw * at, ty, fit(`${sizeText(v).map(t => t.replace(', skos', ',')).join(' × ')} × ${mm(v.t)}`, fs, tw * (isCut ? 0.48 : 0.33)), fs) + text(tx + tw, ty, v.count, fs, ' text-anchor="end"') : text(tx, ty, v, fs, ` fill-opacity="0.8"`);
    });
    return out;
}

/** Kreski wnętrza szafy na karcie: półki, podział szuflad i drążki. */
function insideMarks({ kind, number, x0, x1, y0, y1 }) {
    const flat = y => [[x0 + 0.02, y], [x1 - 0.02, y]], h = y1 - y0;
    if (kind === 'RAIL' || kind === 'LONG' || kind === 'LIFT') return [flat(y1 - 0.08)];
    if (kind === 'SHELVES') return Array.from({ length: number }, (_, i) => flat(y0 + h * (i + 1) / (number + 1)));
    return ['DRAWERS', 'BASKETS', 'SHOES', 'FLAPS'].includes(kind) ? Array.from({ length: number - 1 }, (_, i) => flat(y0 + h * (i + 1) / number)) : [];
}

function wrap(s, max) {
    const out = [''];
    for (const word of s.split(' ')) if (`${out.at(-1)} ${word}`.trim().length <= max || !out.at(-1)) out[out.length - 1] = `${out.at(-1)} ${word}`.trim(); else out.push(word);
    return out;
}
