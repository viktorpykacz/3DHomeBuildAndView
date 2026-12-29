// Pola z innego materiału na podłodze pokoju, listwy między materiałami i wzór posadzki na rysunek.
// Czyste funkcje bez DOM i Three.js (testy: tests/floor-zones.test.mjs). Długości w metrach.
//
// Obrys pokoju to [[x, z], ...] (x w prawo, z w dół planu), pole { id, x0, z0, x1, z1, finish, trim? }, otwór { x0, z0, x1, z1 }.
// Późniejsze pole leży na wierzchu. Wzór leży tak jak na modelu 3D: punkt kafla (x, y) to x = start.x + x, z = start.z + y.

import { clipToRect, patternTile, readFinish, splitFace } from './materials.js';
import { labelPlace, polygonArea, polygonContains } from './rooms.js';

const EPS = 1e-4;          // m, odsunięcie punktów sprawdzających strony odcinka
const NARROW = 0.01;       // m, węższa fuga to jedna linia
const MAX_WORK = 200000;   // odcinków przed połączeniem; powyżej rysuje się sam obrys

/** Listwy na granicy pola: brak wpisu = STEEL. */
export const ZONE_TRIMS = { STEEL: { name: 'stalowa', color: '#b9bcc0' }, BRASS: { name: 'mosiężna', color: '#b8954a' }, BLACK: { name: 'czarna', color: '#26282b' }, NONE: { name: 'bez listwy' } };
export const trimOf = zone => (Object.hasOwn(ZONE_TRIMS, zone?.trim) ? zone.trim : 'STEEL');

const isFinitePoint = p => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]);
const cleanOutline = outline => (Array.isArray(outline) ? outline.filter(isFinitePoint) : []);
const rectOf = r => ({ u0: Math.min(r.x0, r.x1), u1: Math.max(r.x0, r.x1), y0: Math.min(r.z0, r.z1), y1: Math.max(r.z0, r.z1) });
const isRect = r => r && [r.x0, r.z0, r.x1, r.z1].every(Number.isFinite) && r.x0 !== r.x1 && r.z0 !== r.z1;
const rectsOf = list => (Array.isArray(list) ? list : []).filter(isRect);
const isIn = (r, x, z) => x > r.u0 && x < r.u1 && z > r.y0 && z < r.y1;

/** Obrys, także wklęsły, jako wypukłe trapezy: pasy między wierzchołkami, połączone tam, gdzie boki biegną dalej prosto. */
function convexPieces(outline) {
    const levels = [...new Set(outline.map(p => p[1]))].sort((a, b) => a - b), done = [];
    let open = [];
    for (let i = 0; i + 1 < levels.length; i++) {
        const [z0, z1] = [levels[i], levels[i + 1]], mid = (z0 + z1) / 2, sides = [];
        if (z1 - z0 < 1e-9) continue;
        outline.forEach(([ax, az], k) => {
            const [bx, bz] = outline[(k + 1) % outline.length];
            if ((az > mid) === (bz > mid)) return;
            const at = z => ax + (z - az) * (bx - ax) / (bz - az);
            sides.push({ a: at(z0), b: at(z1), slope: (bx - ax) / (bz - az) });
        });
        sides.sort((p, q) => p.a + p.b - q.a - q.b);
        const next = [];
        for (let k = 0; k + 1 < sides.length; k += 2) {
            const [l, r] = [sides[k], sides[k + 1]];
            const above = open.find(p => p.z1 === z0 && [[p.l, l], [p.r, r]].every(([s, t]) => Math.abs(s.b - t.a) < 1e-9 && Math.abs(s.slope - t.slope) < 1e-9));
            if (above) { open = open.filter(p => p !== above); next.push({ z0: above.z0, z1, l: { ...above.l, b: l.b }, r: { ...above.r, b: r.b } }); }
            else next.push({ z0, z1, l, r });
        }
        done.push(...open);
        open = next;
    }
    return [...done, ...open].map(({ z0, z1, l, r }) => [[l.a, z0], [r.a, z0], [r.b, z1], [l.b, z1]].filter((p, i, all) => { const q = all[(i + 1) % all.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-9; }))
        .filter(p => p.length >= 3);
}

/**
 * Powierzchnie pokoju po podziale: { main, zones: [{ id, polygons, area, visible }] }. polygons to wypukłe części pola w obrysie,
 * visible to powierzchnia bez pól leżących wyżej i bez otworów, main to, co zostaje materiałowi pokoju.
 */
export function zonePieces(outline, zones, holes = []) {
    const pieces = convexPieces(cleanOutline(outline)), list = rectsOf(zones), rects = list.map(rectOf), gaps = rectsOf(holes).map(rectOf);
    const seen = new Map();
    for (const { polygon, rect } of pieces.flatMap(p => splitFace(p, [...rects, ...gaps]))) seen.set(rect, (seen.get(rect) || 0) + polygonArea(polygon));
    return {
        main: seen.get(null) || 0,
        zones: list.map((zone, i) => {
            const polygons = pieces.map(p => clipToRect(p, rects[i])).filter(Boolean);
            return { id: zone.id, polygons, area: polygons.reduce((s, p) => s + polygonArea(p), 0), visible: seen.get(rects[i]) || 0 };
        })
    };
}

/** Widoczne części pól jako wypukłe wielokąty: [{ zone, polygons }], bez pól zakrytych w całości. */
export function zoneSurface(outline, zones, holes = []) {
    const list = rectsOf(zones), rects = list.map(rectOf), found = new Map();
    for (const { polygon, rect } of convexPieces(cleanOutline(outline)).flatMap(p => splitFace(p, [...rects, ...rectsOf(holes).map(rectOf)]))) {
        if (rects.includes(rect)) (found.get(rect) || found.set(rect, []).get(rect)).push(polygon);
    }
    return list.flatMap((zone, i) => (found.has(rects[i]) ? [{ zone, polygons: found.get(rects[i]) }] : []));
}

/** Pole leżące na wierzchu w punkcie albo null. */
export const zoneAt = (zones, x, z) => rectsOf(zones).findLast(zone => isIn(rectOf(zone), x, z)) || null;

/** Miejsca (0..1 wzdłuż a → b), w których odcinek przecina boki wielokąta albo zaczyna na nich leżeć. */
function crossings(a, b, polygon) {
    const d = [b[0] - a[0], b[1] - a[1]], length2 = d[0] ** 2 + d[1] ** 2, out = [];
    polygon.forEach((p, i) => {
        const q = polygon[(i + 1) % polygon.length], e = [q[0] - p[0], q[1] - p[1]], cross = d[0] * e[1] - d[1] * e[0];
        if (Math.abs(cross) < 1e-12) {
            const off = Math.abs((p[0] - a[0]) * d[1] - (p[1] - a[1]) * d[0]) / Math.sqrt(length2);
            if (off < EPS) for (const c of [p, q]) out.push(((c[0] - a[0]) * d[0] + (c[1] - a[1]) * d[1]) / length2);
            return;
        }
        const w = [p[0] - a[0], p[1] - a[1]], t = (w[0] * e[1] - w[1] * e[0]) / cross, s = (w[0] * d[1] - w[1] * d[0]) / cross;
        if (s >= -1e-9 && s <= 1 + 1e-9) out.push(t);
    });
    return out;
}

const cornersOf = r => [[r.u0, r.y0], [r.u1, r.y0], [r.u1, r.y1], [r.u0, r.y1]];

/** Części odcinka a → b, dla których keep(punkt po jednej stronie, punkt po drugiej) jest prawdą; sąsiednie połączone. */
function keptParts(a, b, shapes, keep) {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (length < 1e-6) return [];
    const n = [-(b[1] - a[1]) / length * EPS, (b[0] - a[0]) / length * EPS], at = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const cuts = [0, 1, ...shapes.flatMap(s => crossings(a, b, s)).filter(t => t > 0 && t < 1)].sort((p, q) => p - q), out = [];
    for (let i = 0; i + 1 < cuts.length; i++) {
        if ((cuts[i + 1] - cuts[i]) * length < 1e-6) continue;
        const [x, z] = at((cuts[i] + cuts[i + 1]) / 2);
        if (!keep([x + n[0], z + n[1]], [x - n[0], z - n[1]])) continue;
        const last = out.at(-1);
        if (last && (cuts[i] - last[1]) * length < 1e-6) last[1] = cuts[i + 1]; else out.push([cuts[i], cuts[i + 1]]);
    }
    return out.map(([s, t]) => [at(s), at(t)]);
}

/** Granice widocznych pól, które nie leżą przy ścianie: [{ a, b, zoneId }]. Styk dwóch pól należy do tego na wierzchu. */
export function zoneTrims(outline, zones) {
    const room = cleanOutline(outline), list = rectsOf(zones), rects = list.map(rectOf);
    if (room.length < 3) return [];
    const topAt = ([x, z]) => rects.findLastIndex(r => isIn(r, x, z)), shapes = [room, ...rects.map(cornersOf)];
    return rects.flatMap((r, index) => cornersOf(r).flatMap((a, k, all) => keptParts(a, all[(k + 1) % 4], shapes, (inside, outside) =>
        polygonContains(room, ...inside) && polygonContains(room, ...outside) && topAt(inside) === index && topAt(outside) < index
    ).map(([p, q]) => ({ a: p, b: q, zoneId: list[index].id }))));
}

export const trimLength = trims => (trims || []).reduce((s, { a, b }) => s + Math.hypot(b[0] - a[0], b[1] - a[1]), 0);

// ---- Wzór ----

const mod = (v, n) => ((v % n) + n) % n;

/** Elementy kafla bez nadruków, cieni i ziaren, powiększone o połowę wąskiej fugi, żeby sąsiedzi mieli wspólną krawędź. */
function tileCells(tile) {
    const cells = tile.cells.filter(c => !c.points && (!c.part || c.part === 'wood'));
    // Odległość do sąsiada za prawą i górną krawędzią, także po drugiej stronie kafla
    const gapTo = (c, pos, size, side, across, period, periodAcross) => Math.min(...cells.map(o => {
        const gap = mod(o[pos] - c[pos] - c[size] + 1e-9, period) - 1e-9;
        const shift = mod(o[side] - c[side], periodAcross), overlaps = shift < c[across] - 1e-6 || shift + o[across] > periodAcross + 1e-6;
        return overlaps ? Math.max(0, gap) : Infinity;
    }));
    return cells.map(c => {
        const gap = Math.min(gapTo(c, 'x', 'w', 'y', 'h', tile.width, tile.height), gapTo(c, 'y', 'h', 'x', 'w', tile.height, tile.width)), g = gap < NARROW ? gap / 2 : 0;
        return { x0: c.x - g, x1: c.x + c.w + g, y0: c.y - g, y1: c.y + c.h + g };
    });
}

/** Boki desek ściętych pod kątem, odsunięte do środka szczeliny, żeby sąsiednie deski miały wspólną krawędź: [[a, b], ...]. */
function polygonSides(tile) {
    return tile.cells.filter(c => c.points && c.part === 'wood').flatMap(({ points }) => {
        const turn = Math.sign(points.reduce((s, p, i) => { const q = points[(i + 1) % points.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)), n = points.length;
        const lines = points.map((p, i) => {
            const q = points[(i + 1) % n], length = Math.hypot(q[0] - p[0], q[1] - p[1]), d = [(q[0] - p[0]) / length, (q[1] - p[1]) / length], out = turn * (tile.polygonGap || 0) / 2;
            return { p: [p[0] + d[1] * out, p[1] - d[0] * out], d };
        });
        const corners = lines.map((l, i) => { // przecięcie z poprzednim bokiem
            const k = lines[(i + n - 1) % n], t = ((l.p[0] - k.p[0]) * l.d[1] - (l.p[1] - k.p[1]) * l.d[0]) / (k.d[0] * l.d[1] - k.d[1] * l.d[0]);
            return [k.p[0] + k.d[0] * t, k.p[1] + k.d[1] * t];
        });
        return corners.map((p, i) => [p, corners[(i + 1) % n]]);
    });
}
const isSlanted = ([a, b]) => Math.abs(a[0] - b[0]) > 1e-6 && Math.abs(a[1] - b[1]) > 1e-6;

/** Ukośne krawędzie jednego kafla, każda raz. */
function tileDiagonals(tile) {
    const unique = new Map();
    for (const side of polygonSides(tile).filter(isSlanted)) {
        const [a, b] = side[0][0] < side[1][0] ? side : [side[1], side[0]], x = mod(a[0] + 1e-6, tile.width) - 1e-6, y = mod(a[1] + 1e-6, tile.height) - 1e-6;
        unique.set([x, y, b[1] - a[1]].map(v => Math.round(v * 1e5)).join(), [[x, y], [x + b[0] - a[0], y + b[1] - a[1]]]);
    }
    return [...unique.values()];
}

/** Krawędzie elementów w jednym kaflu: [{ isVertical, pos, from, to }]. Element ciągnący się przez cały kafel nie ma tam końca. */
function tileEdges(tile) {
    const edges = [];
    for (const c of tileCells(tile)) {
        const isLong = c.x1 - c.x0 > tile.width - 1e-6, isTall = c.y1 - c.y0 > tile.height - 1e-6;
        if (!isLong) for (const pos of [c.x0, c.x1]) edges.push({ isVertical: true, pos, from: c.y0, to: c.y1 });
        if (!isTall) for (const pos of [c.y0, c.y1]) edges.push({ isVertical: false, pos, from: c.x0, to: c.x1 });
    }
    for (const [a, b] of polygonSides(tile).filter(s => !isSlanted(s))) {
        const isVertical = Math.abs(a[0] - b[0]) < 1e-6, along = isVertical ? 1 : 0;
        edges.push({ isVertical, pos: a[1 - along], from: Math.min(a[along], b[along]), to: Math.max(a[along], b[along]) });
    }
    // Położenie liczone w obrębie kafla; kopie z drugiej strony dają wtedy ten sam odcinek
    const unique = new Map();
    for (const e of edges) {
        const period = e.isVertical ? tile.width : tile.height, along = e.isVertical ? tile.height : tile.width, pos = mod(e.pos + 1e-6, period) - 1e-6, from = mod(e.from + 1e-6, along) - 1e-6;
        unique.set([e.isVertical, pos.toFixed(5), from.toFixed(5), (e.to - e.from).toFixed(5)].join(), { ...e, pos, from, to: from + e.to - e.from });
    }
    return [...unique.values()];
}

const joined = spans => {
    const out = [];
    for (const [a, b] of [...spans].sort((p, q) => p[0] - q[0])) {
        const last = out.at(-1);
        if (last && a - last[1] < 1e-4) last[1] = Math.max(last[1], b); else out.push([a, b]);
    }
    return out;
};

/**
 * Linie wzoru posadzki przycięte do obrysu, bez pól i otworów: { lines: [[[x, z], [x, z]], ...], isDense }.
 * Fuga węższa niż 1 cm to jedna linia, a odcinki w jednej linii są połączone. Ponad `limit` odcinków zostaje co n-ty rząd,
 * a przy bardzo gęstym wzorze sam obrys. within { x0, z0, x1, z1 } ogranicza wzór do jednego pola.
 */
export function floorLines({ outline, holes = [], finish, start = null, zones = [], within = null, limit = 4000 } = {}) {
    const room = cleanOutline(outline), clean = readFinish(finish), tile = room.length >= 3 && clean ? patternTile(clean) : null, edges = tile ? tileEdges(tile) : [], diagonals = tile ? tileDiagonals(tile) : [], only = isRect(within) ? rectOf(within) : null;
    if (!edges.length && !diagonals.length) return { lines: [], isDense: false };
    const xs = room.map(p => p[0]), zs = room.map(p => p[1]), box = { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
    if (only) Object.assign(box, { x0: Math.max(box.x0, only.u0), x1: Math.min(box.x1, only.u1), z0: Math.max(box.z0, only.y0), z1: Math.min(box.z1, only.y1) });
    if (box.x1 <= box.x0 || box.z1 <= box.z0) return { lines: [], isDense: false };
    const sx = Number.isFinite(start?.x) ? start.x : 0, sz = Number.isFinite(start?.z) ? start.z : 0;
    if ((box.x1 - box.x0) * (box.z1 - box.z0) / (tile.width * tile.height) * (edges.length + diagonals.length) > MAX_WORK) return { lines: room.map((p, i) => [[...p], [...room[(i + 1) % room.length]]]), isDense: true };

    const rows = new Map(); // położenie linii → odcinki na niej
    for (const e of edges) {
        const [origin, period, lo, hi, originAlong, along, loAlong, hiAlong] = e.isVertical
            ? [sx, tile.width, box.x0, box.x1, sz, tile.height, box.z0, box.z1] : [sz, tile.height, box.z0, box.z1, sx, tile.width, box.x0, box.x1];
        for (let i = Math.ceil((lo - origin - e.pos) / period - 1e-9); origin + e.pos + i * period <= hi + 1e-9; i++) {
            const pos = origin + e.pos + i * period, key = `${e.isVertical ? 'V' : 'H'}${Math.round(pos * 1e4)}`, row = rows.get(key) || { isVertical: e.isVertical, pos, spans: [] };
            for (let j = Math.floor((loAlong - originAlong - e.to) / along); originAlong + e.from + j * along < hiAlong; j++) row.spans.push([originAlong + e.from + j * along, originAlong + e.to + j * along]);
            rows.set(key, row);
        }
    }
    const covers = [...rectsOf(zones), ...rectsOf(holes)].map(rectOf), shapes = [room, ...[...covers, ...(only ? [only] : [])].map(cornersOf)];
    const isFloor = ([x, z]) => polygonContains(room, x, z) && (!only || isIn(only, x, z)) && !covers.some(r => isIn(r, x, z));
    const groups = [...rows.values()].sort((a, b) => a.isVertical - b.isVertical || a.pos - b.pos).map(({ isVertical, pos, spans }) => {
        const [lo, hi] = isVertical ? [box.z0, box.z1] : [box.x0, box.x1], point = v => isVertical ? [pos, v] : [v, pos], axis = isVertical ? 1 : 0;
        const free = keptParts(point(lo), point(hi), shapes, (p, q) => isFloor(p) && isFloor(q)).map(([p, q]) => [p[axis], q[axis]]);
        return joined(spans).flatMap(([a, b]) => free.map(([c, d]) => [Math.max(a, c), Math.min(b, d)])).filter(([a, b]) => b - a > 1e-3).map(([a, b]) => [point(a), point(b)]);
    }).filter(g => g.length);
    for (const [a, b] of diagonals) {
        const [low, high] = [Math.min(a[1], b[1]), Math.max(a[1], b[1])];
        for (let i = Math.floor((box.x0 - sx - b[0]) / tile.width); sx + a[0] + i * tile.width < box.x1; i++) {
            for (let j = Math.floor((box.z0 - sz - high) / tile.height); sz + low + j * tile.height < box.z1; j++) {
                const at = p => [sx + p[0] + i * tile.width, sz + p[1] + j * tile.height], parts = keptParts(at(a), at(b), shapes, (p, q) => isFloor(p) && isFloor(q));
                if (parts.length) groups.push(parts);
            }
        }
    }
    const count = groups.reduce((s, g) => s + g.length, 0);
    if (count <= limit) return { lines: groups.flat(), isDense: false };
    for (let n = Math.max(2, Math.ceil(count / Math.max(1, limit))); n <= groups.length; n++) {
        const lines = groups.filter((_, i) => i % n === 0).flat();
        if (lines.length <= limit) return { lines, isDense: true };
    }
    return { lines: [], isDense: true };
}

/** Miejsce i kierunek (stopnie, 0 = wzdłuż x) znaku układania; 45 to oś jodełki. Null dla materiału bez wzoru. */
export function layingMark(outline, finish) {
    const room = cleanOutline(outline), clean = readFinish(finish), tile = room.length >= 3 && clean ? patternTile(clean) : null, place = tile && labelPlace(room);
    const cells = tile ? tile.cells.filter(c => !c.part || c.part === 'wood') : [];
    if (!place || !cells.length) return null;
    const isFlat = cells.some(c => c.w > c.h * 1.02), isUpright = cells.some(c => c.h > c.w * 1.02);
    const isHerringbone = clean.layout === 'HERRINGBONE' || clean.laying === 'HERRINGBONE' || clean.id === 'herringbone';
    return { at: [place.x, place.z], angle: isHerringbone ? 45 : isUpright && !isFlat ? 90 : 0 };
}
