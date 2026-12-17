// Działka: granice, linia zabudowy, odległości domu od granic i bilans powierzchni, razem z odczytem z rzutu PDF.
// Czyste funkcje bez DOM i Three.js (testy: tests/plot.test.mjs). Punkty to [x, z] w metrach.
//
// Dane w projectData.outdoor.areas, w układzie domu (przesunięcie domu na działce to przesunięcie granic w drugą stronę):
//   { id, kind: 'PLOT', points: [{ x, z, road }], limits: { built, green } }   granica; road: bok od punktu i do następnego leży przy drodze
//   { id, kind: 'LIMIT', points: [{ x, z }] }                                  nieprzekraczalna linia zabudowy
// Odległości, długości i procenty są liczone przy każdym odczycie.

import { readSegments } from './bim-recognition.js';
import { convexPieces, isSimple, piecesArea, subtractPieces } from './paving.js';

// Warunki techniczne z 20.11.2026 (Dz.U. 2026 poz. 1579) § 11 ust. 1 i 2, dla domu do czterech kondygnacji
export const PLOT_RULES = { WALL: 3, OPENING: 4, ROOF_WINDOW: 4, EAVE: 1.5, OTHER: 1.5 };
export const PLOT_KINDS = ['PLOT', 'LIMIT'];
const EPS = 1e-6, ROUNDING = 0.005; // m, różnica niewidoczna w zapisie do centymetra
const FACING = 0.1;                 // cosinus kąta, od którego ściana jest zwrócona w stronę granicy

const distance = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const cross = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
const area2 = pts => pts.reduce((s, p, i) => { const q = pts[(i + 1) % pts.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0);
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const pairs = area => area.points.map(p => [p.x, p.z]);

export function contains(ring, [x, z]) {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [xi, zi] = ring[i], [xj, zj] = ring[j];
        if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) inside = !inside;
    }
    return inside;
}

/** Kształt w tej samej postaci co pole nawierzchni: { pieces, edges, ends, error }. */
export function plotShape(area) {
    const points = pairs(area), fail = error => ({ pieces: [], edges: [], ends: [], error });
    if (area.kind === 'LIMIT') return points.length < 2 ? fail('Linia jest za krótka') : { pieces: [], edges: points.slice(1).map((q, i) => [points[i], q]), ends: [] };
    if (!isSimple(points)) return fail('Granice się przecinają');
    const pieces = points.length < 3 ? [] : convexPieces(points);
    if (!pieces.length || piecesArea(pieces) < 1) return fail('Działka jest za mała');
    return { pieces, edges: points.map((p, i) => [p, points[(i + 1) % points.length]]), ends: [] };
}

/** Kierunek od a do b w stopniach zgodnie z zegarem od góry rzutu (−z). */
export const planAngle = (a, b) => (Math.atan2(b[0] - a[0], a[1] - b[1]) * 180 / Math.PI + 360) % 360;
/** Kąt północy (jak projectData.north), przy którym bok a→b ma podany azymut. */
export const northFor = (a, b, azimuth) => { const n = ((planAngle(a, b) - azimuth) % 360 + 360) % 360; return n > 180 ? n - 360 : n; };

/** Boki działki: { index, a, b, length, isRoad, out }, gdzie out to kierunek na zewnątrz. */
export function plotSides(plot) {
    const ring = pairs(plot), turn = area2(ring) >= 0 ? 1 : -1;
    return ring.map((a, index) => {
        const b = ring[(index + 1) % ring.length], length = distance(a, b) || 1;
        return { index, a, b, length, isRoad: !!plot.points[index].road, out: [turn * (b[1] - a[1]) / length, -turn * (b[0] - a[0]) / length] };
    });
}

const nearestOn = (p, a, b) => {
    const l2 = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2;
    return mix(a, b, l2 < EPS ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / l2)));
};

/** Najkrótsze połączenie dwóch odcinków { d, p, q }. Równoległe łączą się pośrodku wspólnej części. */
export function nearest([a, b], [c, e]) {
    const s1 = cross(a, b, c), s2 = cross(a, b, e), s3 = cross(c, e, a), s4 = cross(c, e, b);
    if (s1 * s2 < -EPS && s3 * s4 < -EPS) { const p = mix(a, b, s3 / (s3 - s4)); return { d: 0, p, q: p }; }
    const found = [a, b].map(p => ({ p, q: nearestOn(p, c, e) })).concat([c, e].map(q => ({ p: nearestOn(q, a, b), q }))).map(l => ({ ...l, d: distance(l.p, l.q) }));
    const d = Math.min(...found.map(l => l.d)), equal = found.filter(l => l.d < d + 1e-4);
    const [first, last] = equal.length > 1 ? [equal[0], equal.reduce((far, l) => distance(l.p, equal[0].p) > distance(far.p, equal[0].p) ? l : far, equal[0])] : [equal[0], equal[0]];
    return { d, p: mix(first.p, last.p, 0.5), q: mix(first.q, last.q, 0.5) };
}

/**
 * Najmniejsze odległości elementów od każdego boku działki.
 * elements: [{ kind z PLOT_RULES, name, lines: [[p, q]], normal? }]; element z normal liczy się tylko względem boków, w które jest zwrócony.
 * Wynik: [{ ...bok, items: [{ kind, name, d, need, isOk, isOutside, p, q }] }], po jednej najgorszej pozycji na rodzaj. Przy drodze need to 0 (§ 11 ust. 7).
 */
export function plotDistances(plot, elements) {
    const ring = pairs(plot), sides = plotSides(plot);
    const outside = elements.map(e => e.lines.some(l => l.some((p, i) => !contains(ring, mix(p, l[1 - i], 0.001)) && sides.every(s => distance(p, nearestOn(p, s.a, s.b)) > ROUNDING))));
    return sides.map(side => {
        const worst = new Map();
        elements.forEach((e, i) => {
            if (e.normal && e.normal[0] * side.out[0] + e.normal[1] * side.out[1] < FACING) return;
            for (const line of e.lines) {
                const link = nearest(line, [side.a, side.b]), need = side.isRoad ? 0 : PLOT_RULES[e.kind], isOutside = outside[i] && link.d < 0.5;
                const item = { kind: e.kind, name: e.name, need, ...link, isOutside, isOk: !isOutside && link.d >= need - ROUNDING }, best = worst.get(e.kind);
                if (!best || link.d < best.d - 1e-4) worst.set(e.kind, item);
            }
        });
        return { ...side, items: [...worst.values()].sort((p, q) => (p.d - p.need) - (q.d - q.need)) };
    });
}

/**
 * Część działki za linią zabudowy, od strony drogi: wielokąt albo null, gdy linia nie dzieli działki.
 * Gdy droga biegnie po obu stronach linii albo nie jest wskazana, to część, w której nie ma domu (inside to punkt w domu).
 */
export function beyondLimit(plot, limit, inside) {
    const ring = pairs(plot), line = pairs(limit), n = ring.length;
    if (line.length < 2) return null;
    const onRing = p => ring.map((a, i) => { const q = nearestOn(p, a, ring[(i + 1) % n]); return { i, q, d: distance(p, q), t: distance(a, q) }; }).sort((a, b) => a.d - b.d)[0];
    const from = onRing(line[0]), to = onRing(line.at(-1));
    if (from.d > 1 || to.d > 1 || distance(from.q, to.q) < 0.1) return null;
    const walk = (s, e) => { // wierzchołki granicy od s do e
        const out = [];
        if (s.i === e.i && e.t >= s.t) return out;
        for (let k = (s.i + 1) % n; ; k = (k + 1) % n) { out.push(ring[k]); if (k === e.i) return out; }
    };
    const path = [from.q, ...line.slice(1, -1), to.q], parts = [[...path, ...walk(to, from)], [...[...path].reverse(), ...walk(from, to)]].filter(p => p.length >= 3 && isSimple(p));
    if (parts.length < 2) return null;
    const road = plotSides(plot).filter(s => s.isRoad).map(r => [(r.a[0] + r.b[0]) / 2 - r.out[0] * 0.05, (r.a[1] + r.b[1]) / 2 - r.out[1] * 0.05]);
    const atRoad = road.length ? parts.filter(p => road.every(q => contains(p, q))) : [];
    return atRoad[0] || parts.find(p => !contains(p, inside)) || null;
}

/** Dom względem linii zabudowy: { over: m² za linią, d: najmniejsza odległość, p, q }; null, gdy linia nie dzieli działki. */
export function limitCheck(plot, limit, rects, walls) {
    const centre = rects[0] && [(rects[0].x0 + rects[0].x1) / 2, (rects[0].z0 + rects[0].z1) / 2], part = centre && beyondLimit(plot, limit, centre);
    if (!part || !walls.length) return null;
    const house = rects.map(r => [[r.x0, r.z0], [r.x1, r.z0], [r.x1, r.z1], [r.x0, r.z1]]);
    const over = piecesArea(house) - piecesArea(subtractPieces(house, convexPieces(part))), line = pairs(limit);
    const link = walls.flatMap(w => line.slice(1).map((q, i) => nearest(w, [line[i], q]))).reduce((best, l) => l.d < best.d ? l : best);
    return { ...link, over: over < 0.01 ? 0 : over, isOk: over < 0.01 };
}

/** Bilans działki w m²: zabudowa, nawierzchnie utwardzone i reszta, czyli zieleń. layout: widoczne części nawierzchni. */
export function plotBalance(plot, built, layout, isGreen) {
    const plotPieces = plotShape(plot).pieces, area = piecesArea(plotPieces);
    const hard = layout.filter(l => !isGreen(l.area)).reduce((s, l) => s + piecesArea(l.pieces) - piecesArea(subtractPieces(l.pieces, plotPieces)), 0);
    const green = Math.max(0, area - built - hard), share = v => v / area * 100;
    const { built: most, green: least } = plot.limits || {};
    return { area, built, hard, green, builtShare: share(built), hardShare: share(hard), greenShare: share(green), builtOk: !(most > 0) || share(built) <= most + 0.005, greenOk: !(least > 0) || share(green) >= least - 0.005 };
}

/** Punkty przesunięte i obrócone o deg stopni zgodnie z zegarem wokół punktu c. */
export function movePoints(points, { dx = 0, dz = 0, deg = 0, c = [0, 0] }) {
    const a = deg * Math.PI / 180, cos = Math.cos(a), sin = Math.sin(a), round3 = v => Math.round(v * 1000) / 1000;
    return points.map(p => { const x = p.x - c[0], z = p.z - c[1]; return { ...p, x: round3(c[0] + x * cos - z * sin + dx), z: round3(c[1] + x * sin + z * cos + dz) }; });
}

/** Granica z bokiem index o nowej długości: koniec boku przesuwa się wzdłuż niego. */
export function resizeSide(points, index, length) {
    const a = points[index], k = (index + 1) % points.length, b = points[k], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, round3 = v => Math.round(v * 1000) / 1000;
    return points.map((p, i) => i === k ? { ...p, x: round3(a.x + (b.x - a.x) * length / l), z: round3(a.z + (b.z - a.z) * length / l) } : p);
}

// ---------------------------------------------------------------------------
// Odczyt z rzutu PDF
// ---------------------------------------------------------------------------

export const PLOT_LAYER = /(granic|dzia[łl]k|parcel|plot(?!t)|boundary|property|grundst[uü]ck)/i;
const MAX_GAP = 0.8;        // m między kreskami linii przerywanej
const OFF_LINE = 0.04;      // m, o tyle punkt może odbiegać od prostej
const LEAST_AREA = 60;      // m², mniejszy obrys to nie działka

/** Kreski narysowane jako wąskie prostokąty zamienione na ich osie, a pozostałe odcinki osobno. */
function splitDashes(segs) {
    const key = p => `${p[0].toFixed(3)} ${p[1].toFixed(3)}`, parent = segs.map((_, i) => i), find = i => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
    const at = new Map();
    segs.forEach((s, i) => s.forEach(p => { const k = key(p); if (at.has(k)) parent[find(i)] = find(at.get(k)); else at.set(k, i); }));
    const groups = new Map();
    segs.forEach((s, i) => { const r = find(i); groups.set(r, [...(groups.get(r) || []), s]); });
    const bars = [], thin = [];
    for (const group of groups.values()) {
        // Każdy narożnik raz, bo prostokąt bywa narysowany razem z przekątną
        const pts = [...new Map(group.flat().map(p => [key(p), p])).values()], { c, u } = fitLine(pts);
        const along = pts.map(p => (p[0] - c[0]) * u[0] + (p[1] - c[1]) * u[1]), across = pts.map(p => (p[1] - c[1]) * u[0] - (p[0] - c[0]) * u[1]);
        const [t0, t1, w0, w1] = [Math.min(...along), Math.max(...along), Math.min(...across), Math.max(...across)], w = (w0 + w1) / 2;
        const point = t => [c[0] + u[0] * t - u[1] * w, c[1] + u[1] * t + u[0] * w];
        if (group.length >= 4 && w1 - w0 > 0.03 && w1 - w0 < 0.35 && t1 - t0 > 3 * (w1 - w0)) bars.push({ line: [point(t0), point(t1)], width: w1 - w0 });
        else thin.push(...group);
    }
    return { bars, thin };
}

/** Prosta najlepiej dopasowana do punktów: { c, u }. */
function fitLine(points) {
    const c = [0, 1].map(k => points.reduce((s, p) => s + p[k], 0) / points.length);
    let xx = 0, xz = 0, zz = 0;
    for (const p of points) { const x = p[0] - c[0], z = p[1] - c[1]; xx += x * x; xz += x * z; zz += z * z; }
    const a = Math.atan2(2 * xz, xx - zz) / 2;
    return { c, u: [Math.cos(a), Math.sin(a)] };
}

const meet = (l, m) => {
    const d = l.u[0] * m.u[1] - l.u[1] * m.u[0];
    if (Math.abs(d) < 0.05) return null;
    const t = ((m.c[0] - l.c[0]) * m.u[1] - (m.c[1] - l.c[1]) * m.u[0]) / d;
    return [l.c[0] + l.u[0] * t, l.c[1] + l.u[1] * t];
};

/** Punkty łamanej zamienione na proste odcinki (Douglas–Peucker), a te na najlepiej dopasowane proste z narożnikami na ich przecięciu. */
function straighten(points, closed) {
    const keep = (from, to) => {
        let far = 0, at = -1;
        for (let i = from + 1; i < to; i++) {
            const d = distance(points[from], points[to]) < EPS ? distance(points[i], points[from]) : Math.abs(cross(points[from], points[to], points[i])) / distance(points[from], points[to]);
            if (d > far) { far = d; at = i; }
        }
        return far > OFF_LINE ? [...keep(from, at), ...keep(at, to).slice(1)] : [from, to];
    };
    const marks = keep(0, points.length - 1), runs = marks.slice(1).map((m, i) => [marks[i], m]).filter(([a, b]) => distance(points[a], points[b]) > 0.3);
    const lines = runs.map(([a, b]) => ({ ...fitLine(points.slice(a, b + 1)), from: points[a], to: points[b] }));
    const joined = lines.filter((l, i) => { const p = lines[i - 1]; return !p || Math.abs(p.u[0] * l.u[1] - p.u[1] * l.u[0]) > 0.03; }); // ten sam bok podzielony na dwa
    if (closed && joined.length > 3 && Math.abs(joined[0].u[0] * joined.at(-1).u[1] - joined[0].u[1] * joined.at(-1).u[0]) < 0.03) joined.shift();
    if (closed) return joined.map((l, i) => meet(joined[(i || joined.length) - 1], l) || l.from);
    const project = (l, p) => { const t = (p[0] - l.c[0]) * l.u[0] + (p[1] - l.c[1]) * l.u[1]; return [l.c[0] + l.u[0] * t, l.c[1] + l.u[1] * t]; };
    return joined.length ? [project(joined[0], joined[0].from), ...joined.slice(1).map((l, i) => meet(joined[i], l) || l.from), project(joined.at(-1), lines.at(-1).to)] : [];
}

/** Łączy kreski w łamane: po kresce idzie ta, której koniec jest najbliżej. */
function chains(segs, gap) {
    const left = new Set(segs), out = [];
    while (left.size) {
        const [first] = left, path = [...first];
        left.delete(first);
        for (const isEnd of [true, false]) {
            for (;;) {
                const tip = isEnd ? path.at(-1) : path[0];
                let best = null;
                for (const s of left) for (const k of [0, 1]) { const d = distance(tip, s[k]); if (d <= gap && (!best || d < best.d)) best = { s, k, d }; }
                if (!best) break;
                left.delete(best.s);
                const [near, far] = [best.s[best.k], best.s[1 - best.k]];
                if (isEnd) path.push(near, far); else path.unshift(far, near);
            }
        }
        out.push(path);
    }
    return out;
}

/**
 * Granica działki i linia zabudowy z warstwy z granicą. Granica to obrys zamknięty wokół ścian, a linia zabudowy to linia
 * z grubych kresek. Zwraca { plot: [[x, z]], road: [indeksy boków], limit: [[x, z]] | null } albo null.
 * Boki przy drodze wynikają z tego, że w całości leżą za linią zabudowy, więc są do sprawdzenia.
 */
export function recognizePlot({ layers = [], walls = [], scale, cx, cy }) {
    if (!walls.length) return null;
    const ends = walls.flatMap(w => [[w.x1, w.z1], [w.x2, w.z2]]), round = v => Math.round(v * 1000) / 1000;
    for (const layer of layers.filter(l => PLOT_LAYER.test(l.name || l.Name || ''))) {
        const { bars, thin } = splitDashes(readSegments(layer, scale, cx, cy).map(s => [[s.x1, -s.y1], [s.x2, -s.y2]]));
        // Krótkie kreski między grubymi należą do linii zabudowy, a nie do granicy
        const isOnBar = s => s.every(p => bars.some(({ line: [a, b], width }) => { const l = distance(a, b), t = ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / l; return t > -MAX_GAP && t < l + MAX_GAP && Math.abs(cross(a, b, p)) / l < width; }));
        const rings = chains(thin.filter(s => !isOnBar(s)), MAX_GAP).filter(p => p.length > 3 && distance(p[0], p.at(-1)) <= MAX_GAP)
            .map(p => straighten([...p, p[0]], true)).filter(r => r.length >= 3 && isSimple(r) && Math.abs(area2(r)) / 2 > LEAST_AREA && ends.every(p => contains(r, p)));
        const ring = rings.sort((a, b) => Math.abs(area2(b)) - Math.abs(area2(a)))[0];
        if (!ring) continue;
        const plot = ring.map(p => p.map(round)), path = chains(bars.map(b => b.line), 1).map(p => straighten(p, false)).filter(p => p.length >= 2).sort((a, b) => distance(b[0], b.at(-1)) - distance(a[0], a.at(-1)))[0];
        const toPoints = list => list.map(([x, z]) => ({ x, z })), limit = path ? path.map(p => p.map(round)) : null, centre = [0, 1].map(k => ends.reduce((s, p) => s + p[k], 0) / ends.length);
        const beyond = limit && beyondLimit({ points: toPoints(plot) }, { points: toPoints(limit) }, centre);
        const at = p => beyond.findIndex(q => distance(p, q) < 1e-6), count = beyond?.length;
        const road = beyond ? plot.flatMap((p, i) => { const s = at(p), e = at(plot[(i + 1) % plot.length]); return s >= 0 && e >= 0 && [1, count - 1].includes(Math.abs(s - e)) ? [i] : []; }) : [];
        return { plot, road, limit };
    }
    return null;
}
