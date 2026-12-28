// Nawierzchnie wokół domu: pola, ścieżki i opaska, ich kształt po wycięciu domu i pól leżących wyżej.
// Czyste funkcje bez DOM i Three.js (testy: tests/paving.test.mjs). Punkty to [x, z] w metrach.
//
// projectData.outdoor.areas, w kolejności od spodu:
//   { id, kind: 'AREA', points: [{ x, z }], round, finish, kerb }         pole; round to promień narożników
//   { id, kind: 'PATH', points: [{ x, z }], width, round, finish, kerb }  ścieżka wzdłuż linii
//   { id, kind: 'STRIP', width, finish, kerb }                            opaska wzdłuż ścian, zawsze na spodzie
// Kształt opaski i wszystkie powierzchnie są liczone przy każdym odczycie, nigdy zapisywane.

import { openSpans } from './outdoor.js';

export const KERB_WIDTH = 0.08;
const EPS = 1e-9, MIN_AREA = 1e-6, ARC_STEP = Math.PI / 18;

const cross = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
const signedArea = pts => pts.reduce((s, p, i) => { const q = pts[(i + 1) % pts.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
const distance = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const rectPolygon = r => [[r.x0, r.z0], [r.x1, r.z0], [r.x1, r.z1], [r.x0, r.z1]];
export const piecesArea = pieces => pieces.reduce((s, p) => s + signedArea(p), 0);

const boxOf = pts => [Math.min(...pts.map(p => p[0])), Math.min(...pts.map(p => p[1])), Math.max(...pts.map(p => p[0])), Math.max(...pts.map(p => p[1]))];
const apart = (a, b) => a[2] <= b[0] + EPS || b[2] <= a[0] + EPS || a[3] <= b[1] + EPS || b[3] <= a[1] + EPS;

// ---- Kształty ----

/** Linia bez powtórzonych punktów. */
const distinct = (points, closed) => points.filter((p, i) => (i || closed) ? distance(p, points[(i || points.length) - 1]) > 1e-3 || points.length < 2 : true);

/** Narożniki zamienione na łuki. Promień maleje, gdy boki są za krótkie; poniżej least narożnik zostaje ostry. */
export function roundCorners(points, radius, closed, least = 0) {
    if (!(radius > 0)) return points;
    return points.flatMap((p, i) => {
        if (!closed && (i === 0 || i === points.length - 1)) return [p];
        const a = points[(i || points.length) - 1], b = points[(i + 1) % points.length], la = distance(p, a), lb = distance(p, b);
        const u = [(a[0] - p[0]) / la, (a[1] - p[1]) / la], v = [(b[0] - p[0]) / lb, (b[1] - p[1]) / lb];
        const angle = Math.acos(Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1]))), half = Math.tan(angle / 2);
        if (angle > Math.PI - 0.02 || angle < 0.02) return [p];
        const r = Math.min(radius, Math.min(la, lb) / 2 * half), cut = r / half;
        if (r < Math.max(least, 0.01) - EPS) return [p];
        const from = [p[0] + u[0] * cut, p[1] + u[1] * cut], to = [p[0] + v[0] * cut, p[1] + v[1] * cut];
        const k = r / Math.sin(angle / 2) / Math.hypot(u[0] + v[0], u[1] + v[1]), c = [p[0] + (u[0] + v[0]) * k, p[1] + (u[1] + v[1]) * k];
        const turn = Math.PI - angle, steps = Math.max(2, Math.ceil(turn / ARC_STEP)), start = Math.atan2(from[1] - c[1], from[0] - c[0]);
        const side = cross(a, p, b) > 0 ? 1 : -1;
        return [from, ...Array.from({ length: steps - 1 }, (_, s) => { const t = start + side * turn * (s + 1) / steps; return [c[0] + Math.cos(t) * r, c[1] + Math.sin(t) * r]; }), to];
    });
}

const segmentsCross = (a, b, c, d) => {
    const s1 = cross(a, b, c), s2 = cross(a, b, d), s3 = cross(c, d, a), s4 = cross(c, d, b);
    return ((s1 > EPS && s2 < -EPS) || (s1 < -EPS && s2 > EPS)) && ((s3 > EPS && s4 < -EPS) || (s3 < -EPS && s4 > EPS));
};

/** Czy boki wielokąta się nie przecinają. */
export function isSimple(points) {
    return points.every((a, i) => points.every((c, j) => j <= i || !segmentsCross(a, points[(i + 1) % points.length], c, points[(j + 1) % points.length])));
}

/** Wielokąt podzielony na części wypukłe, zwrócone w tę samą stronę. */
export function convexPieces(points) {
    const pts = distinct(points, true);
    if (pts.length < 3) return [];
    const ring = signedArea(pts) < 0 ? [...pts].reverse() : [...pts], triangles = [];
    while (ring.length > 3) {
        const n = ring.length;
        let ear = -1, best = Infinity;
        for (let i = 0; i < n; i++) {
            const a = ring[(i + n - 1) % n], b = ring[i], c = ring[(i + 1) % n], area = cross(a, b, c);
            if (area < -EPS) continue;
            if (area > EPS && ring.some(p => p !== a && p !== b && p !== c && cross(a, b, p) > -EPS && cross(b, c, p) > -EPS && cross(c, a, p) > -EPS
                && distance(p, a) > EPS && distance(p, b) > EPS && distance(p, c) > EPS)) continue;
            const reach = distance(a, c); // krótkie cięcia dają mniej wąskich trójkątów
            if (reach < best) { best = reach; ear = i; }
        }
        if (ear < 0) return []; // boki się przecinają
        const t = [ring[(ear + n - 1) % n], ring[ear], ring[(ear + 1) % n]];
        if (signedArea(t) > MIN_AREA / 10) triangles.push(t);
        ring.splice(ear, 1);
    }
    if (signedArea(ring) > MIN_AREA / 10) triangles.push(ring);
    return mergeConvex(triangles);
}

/** Łączy części o wspólnym boku, dopóki wynik jest wypukły. */
function mergeConvex(pieces) {
    const list = pieces.map(p => [...p]);
    for (let i = 0; i < list.length; i++) {
        for (let j = i + 1; j < list.length; j++) {
            const a = list[i], b = list[j];
            const k = a.findIndex((p, s) => b.some((q, t) => q === p && b[(t + b.length - 1) % b.length] === a[(s + 1) % a.length]));
            if (k < 0) continue;
            const t = b.indexOf(a[k]), joined = [...a.slice(k + 1), ...a.slice(0, k + 1), ...b.slice(t + 1), ...b.slice(0, t)].slice(0);
            joined.splice(joined.length - 1, joined.at(-1) === joined[0] ? 1 : 0);
            if (!joined.every((p, s) => cross(p, joined[(s + 1) % joined.length], joined[(s + 2) % joined.length]) >= -EPS)) continue;
            list[i] = joined;
            list.splice(j, 1);
            j = i;
        }
    }
    return list;
}

/** Część wypukłego wielokąta po jednej stronie prostej a-b: side 1 to wnętrze, -1 zewnętrze. */
function clipLine(polygon, a, b, side) {
    const out = [], length = distance(a, b) || 1, at = p => side * cross(a, b, p) / length;
    polygon.forEach((p, i) => {
        const q = polygon[(i + 1) % polygon.length], s = at(p), t = at(q);
        if (s >= -EPS) out.push(p);
        if ((s > EPS && t < -EPS) || (s < -EPS && t > EPS)) { const k = s / (s - t); out.push([p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]); }
    });
    return out.length >= 3 && signedArea(out) > MIN_AREA ? out : null;
}

/** Części wypukłe bez miejsc przykrytych innymi częściami wypukłymi. */
export function subtractPieces(pieces, covers) {
    let rest = pieces.map(p => ({ p, box: boxOf(p) }));
    for (const cover of covers) {
        const box = boxOf(cover);
        rest = rest.flatMap(piece => {
            if (apart(piece.box, box)) return [piece];
            const outside = [];
            let inside = piece.p;
            for (let i = 0; i < cover.length && inside; i++) {
                const a = cover[i], b = cover[(i + 1) % cover.length], out = clipLine(inside, a, b, -1);
                if (out) outside.push({ p: out, box: boxOf(out) });
                inside = clipLine(inside, a, b, 1);
            }
            return inside ? outside : [piece]; // bez części wspólnej nie ma czego dzielić
        });
    }
    return rest.map(r => r.p);
}

/** Część wspólna: kawałki pierwszych części leżące w którejś z drugich (drugie nie mogą na siebie zachodzić). */
export function intersectPieces(pieces, areas) {
    return pieces.flatMap(piece => areas.flatMap(area => {
        let inside = apart(boxOf(piece), boxOf(area)) ? null : piece;
        for (let i = 0; i < area.length && inside; i++) inside = clipLine(inside, area[i], area[(i + 1) % area.length], 1);
        return inside ? [inside] : [];
    }));
}

/** Boki ścieżki: punkty po lewej i prawej stronie linii. */
function pathSides(line, width) {
    const normals = line.slice(1).map((q, i) => { const p = line[i], l = distance(p, q); return [-(q[1] - p[1]) / l, (q[0] - p[0]) / l]; });
    return [1, -1].map(side => line.map((p, i) => {
        const a = normals[Math.max(0, i - 1)], b = normals[Math.min(normals.length - 1, i)], k = side * width / 2 / Math.max(0.2, 1 + a[0] * b[0] + a[1] * b[1]);
        return [p[0] + (a[0] + b[0]) * k, p[1] + (a[1] + b[1]) * k];
    }));
}

/** Opaska: prostokąty i zewnętrzne krawędzie pasa wokół prostokątów domu. */
function stripShape(house, width) {
    if (!house.length) return { pieces: [], edges: [] };
    const grown = house.map(r => ({ x0: r.x0 - width, z0: r.z0 - width, x1: r.x1 + width, z1: r.z1 + width }));
    const sorted = values => values.sort((a, b) => a - b).filter((v, i, all) => !i || v - all[i - 1] > 1e-6);
    const xs = sorted(grown.flatMap(r => [r.x0, r.x1])), zs = sorted(grown.flatMap(r => [r.z0, r.z1]));
    const isFull = zs.slice(1).map((z1, j) => xs.slice(1).map((x1, i) => {
        const x = (xs[i] + x1) / 2, z = (zs[j] + z1) / 2;
        return grown.some(r => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1);
    }));
    const full = (i, j) => !!isFull[j]?.[i], pieces = [], edges = [];
    let open = new Map();
    for (let j = 0; j + 1 < zs.length; j++) {
        const row = new Map();
        for (let i = 0; i + 1 < xs.length; i++) {
            if (!full(i, j)) continue;
            const from = i;
            while (full(i + 1, j)) i++;
            const key = `${from}:${i}`, r = open.get(key) || { x0: xs[from], x1: xs[i + 1], z0: zs[j] };
            if (!open.has(key)) pieces.push(r);
            r.z1 = zs[j + 1];
            row.set(key, r);
        }
        open = row;
    }
    // Krawędzie mają wnętrze pasa po lewej stronie, jak boki pozostałych pól
    const runs = (count, hasEdge, add) => {
        for (let k = 0; k < count; k++) {
            if (!hasEdge(k)) continue;
            const from = k;
            while (k + 1 < count && hasEdge(k + 1)) k++;
            add(from, k + 1);
        }
    };
    zs.forEach((z, j) => {
        runs(xs.length - 1, i => full(i, j) && !full(i, j - 1), (a, b) => edges.push([[xs[a], z], [xs[b], z]]));
        runs(xs.length - 1, i => !full(i, j) && full(i, j - 1), (a, b) => edges.push([[xs[b], z], [xs[a], z]]));
    });
    xs.forEach((x, i) => {
        runs(zs.length - 1, j => full(i, j) && !full(i - 1, j), (a, b) => edges.push([[x, zs[b]], [x, zs[a]]]));
        runs(zs.length - 1, j => !full(i, j) && full(i - 1, j), (a, b) => edges.push([[x, zs[a]], [x, zs[b]]]));
    });
    return { pieces: pieces.map(rectPolygon), edges };
}

const closedEdges = ring => ring.map((p, i) => [p, ring[(i + 1) % ring.length]]);

/**
 * Pełny kształt pola przed wycięciem: { pieces, edges, ends, error }. Krawędzie mają wnętrze po lewej stronie.
 * ends to końce ścieżki, na których nie ma krawężnika.
 */
export function areaShape(area, house = []) {
    if (area.kind === 'STRIP') return { ...stripShape(house, area.width), ends: [] };
    const isPath = area.kind === 'PATH', points = distinct(area.points.map(p => [p.x, p.z]), !isPath), fail = error => ({ pieces: [], edges: [], ends: [], error });
    if (!isPath) {
        if (!isSimple(points)) return fail('Boki pola się przecinają');
        if (points.length < 3 || Math.abs(signedArea(points)) < 0.01) return fail('Pole jest za małe');
        let ring = roundCorners(signedArea(points) < 0 ? [...points].reverse() : points, area.round, true);
        ring = distinct(ring, true);
        const pieces = convexPieces(ring);
        return pieces.length ? { pieces, edges: closedEdges(ring), ends: [] } : fail('Boki pola się przecinają');
    }
    if (points.length < 2) return fail('Ścieżka jest za krótka');
    // Wewnętrzny bok łuku musi mieć dodatni promień
    const least = area.width / 2 + 0.05, line = distinct(roundCorners(points, area.round > 0 ? Math.max(area.round, least) : 0, false, least), false);
    const [right, left] = pathSides(line, area.width), pieces = [], quads = [];
    for (let i = 0; i + 1 < line.length; i++) {
        const quad = [left[i], left[i + 1], right[i + 1], right[i]];
        if (!quad.every((p, k) => cross(p, quad[(k + 1) % 4], quad[(k + 2) % 4]) > -EPS) || signedArea(quad) < MIN_AREA) return fail('Ścieżka skręca za ostro jak na swoją szerokość');
        quads.push(quad);
        pieces.push(...subtractPieces([quad], pieces)); // ścieżka może przecinać samą siebie
    }
    const along = side => side.slice(1).map((q, i) => [side[i], q]);
    return { pieces, quads, edges: [...along(left), ...along([...right].reverse())], ends: [[left.at(-1), right.at(-1)], [right[0], left[0]]] };
}

/** Części odcinka poza wypukłymi wielokątami. margin > 0 pomija też odcinki biegnące tuż obok boku, a ujemny zostawia te na samym boku. */
export function outsideSpans([a, b], covers, margin = 0) {
    const taken = [];
    for (const cover of covers) {
        let t0 = 0, t1 = 1;
        for (let i = 0; i < cover.length && t0 < t1; i++) {
            const p = cover[i], q = cover[(i + 1) % cover.length], l = distance(p, q);
            if (l < EPS) continue;
            let s = cross(p, q, a) / l, e = cross(p, q, b) / l;
            if (Math.abs(s - e) < 1e-3) { s += margin; e += margin; }
            if (s <= 0 && e <= 0) t1 = -1;
            else if (s < 0) t0 = Math.max(t0, s / (s - e));
            else if (e < 0) t1 = Math.min(t1, s / (s - e));
        }
        if (t1 > t0) taken.push([t0, t1]);
    }
    const at = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    return openSpans(0, 1, taken).map(([s, e]) => [at(s), at(e)]).filter(([p, q]) => distance(p, q) > 0.005);
}

/** Kolejność od spodu: opaska leży pod wszystkim. */
export const stackedAreas = areas => [...areas.filter(a => a.kind === 'STRIP'), ...areas.filter(a => a.kind !== 'STRIP')];

/**
 * Widoczne części wszystkich pól, od spodu: [{ area, pieces, size (m²), outline, kerb: [[p, q], ...], kerbLength, error }].
 * house: prostokąty domu, pod które nawierzchnie nie wchodzą. Pola podniesione (terrace.js) mają też parts z widocznymi częściami.
 */
export function pavingLayout(areas, house = [], shapeOf = areaShape) {
    const order = stackedAreas(areas), shapes = order.map(a => shapeOf(a, house)), walls = house.map(rectPolygon);
    return order.map((area, i) => {
        const { pieces, quads = [], edges, ends, error } = shapes[i], above = shapes.slice(i + 1), covers = above.flatMap(s => s.pieces);
        const visible = subtractPieces(pieces, [...walls, ...covers]); // quads: na skrzyżowaniu ścieżki z samą sobą nie ma krawędzi
        // Na wspólnej krawędzi dwóch pól z krawężnikiem jest jeden krawężnik: tego na wierzchu
        const withKerb = order.slice(i + 1).flatMap((a, k) => a.kerb ? above[k].pieces : []);
        const kerb = !area.kerb || shapes[i].parts ? [] : edges.flatMap(e => outsideSpans(e, walls, 0.03))
            .flatMap(e => outsideSpans(e, [...covers, ...quads], -0.002)).flatMap(e => outsideSpans(e, withKerb, 0.01));
        return {
            area, error, pieces: visible, size: piecesArea(visible),
            ...(shapes[i].parts && { parts: shapes[i].parts.map(part => ({ ...part, pieces: subtractPieces(part.pieces, [...walls, ...covers]) })) }),
            outline: [...edges, ...ends].flatMap(e => outsideSpans(e, walls, -0.002)).flatMap(e => outsideSpans(e, [...covers, ...quads], -0.002)),
            kerb, kerbLength: kerb.reduce((s, [p, q]) => s + distance(p, q), 0)
        };
    });
}

/** Dokłada wierzchołki sąsiednich części leżące na bokach, żeby między trójkątami nie było szczelin. */
export function stitchPieces(pieces) {
    const points = pieces.flat(), boxes = pieces.map(boxOf);
    return pieces.map((piece, n) => {
        const [x0, z0, x1, z1] = boxes[n], near = points.filter(p => p[0] > x0 - 1e-4 && p[0] < x1 + 1e-4 && p[1] > z0 - 1e-4 && p[1] < z1 + 1e-4);
        return piece.flatMap((a, i) => {
            const b = piece[(i + 1) % piece.length], l = distance(a, b), on = new Map();
            if (l < 1e-4) return [a];
            for (const p of near) {
                const t = ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / l;
                if (t > 1e-4 && t < l - 1e-4 && Math.abs(cross(a, b, p)) / l < 1e-5) on.set(Math.round(t * 1e4), p);
            }
            return [a, ...[...on].sort((p, q) => p[0] - q[0]).map(e => e[1])];
        });
    });
}

/** Sumy do statystyk: { hard, green, kerb }. isGreen(finish) mówi, czy pod spodem rosną rośliny. */
export function pavingTotals(layout, isGreen) {
    const sum = (list, f) => list.reduce((s, l) => s + f(l), 0);
    return { hard: sum(layout.filter(l => !isGreen(l.area.finish)), l => l.size), green: sum(layout.filter(l => isGreen(l.area.finish)), l => l.size), kerb: sum(layout, l => l.kerbLength) };
}

/** Pasy krawężnika [a, b, c, d] po wewnętrznej (lewej) stronie krawędzi, ze skosami tam, gdzie krawędzie się łączą. a-b leży na krawędzi. */
export function kerbStrips(edges, width = KERB_WIDTH) {
    const key = p => `${p[0].toFixed(4)} ${p[1].toFixed(4)}`, from = new Map(edges.map(e => [key(e[0]), e])), to = new Map(edges.map(e => [key(e[1]), e]));
    const normal = ([a, b]) => { const l = distance(a, b) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
    const inner = (p, own, next) => {
        const n = normal(own), m = next ? normal(next) : n, k = width / Math.max(0.3, 1 + n[0] * m[0] + n[1] * m[1]);
        return [p[0] + (n[0] + m[0]) * k, p[1] + (n[1] + m[1]) * k];
    };
    return edges.map(e => [e[0], e[1], inner(e[1], e, from.get(key(e[1]))), inner(e[0], e, to.get(key(e[0])))]);
}
