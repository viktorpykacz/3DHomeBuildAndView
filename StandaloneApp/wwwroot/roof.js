// Geometria dachu: połacie, łączenie kilku dachów i wysokość pod dachem.
// Czyste funkcje bez DOM i Three.js (testy: tests/roof.test.mjs).
//
// Dach: { id, type: 'GABLE' | 'FLAT', x0, z0, x1, z1, ridge: 'X' | 'Z', pitch, eave, overhang, thickness }
// Dach dwuspadowy może mieć windows[] i dormers[]. Ich położenie: side ('LOW' | 'HIGH') to połać od strony mniejszej
// albo większej współrzędnej, along to współrzędna wzdłuż kalenicy, a odległości w głąb liczy się w rzucie od lica ściany.
// Okno: { id, side, along, dist, width, height } (along = środek, dist = dolna krawędź, height wzdłuż spadku)
// Lukarna: { id, side, along, width, setback, type: 'FLAT' | 'GABLE', top, pitch } (top = jej wierzch albo okap)
// Obrys to zewnętrzne lica ścian, eave to wysokość wierzchu dachu nad obrysem, pitch w stopniach.

const EPS = 1e-6;
const JOIN_DISTANCE = 0.6;    // m, szczyt bliżej innego dachu jest do niego dociągany
const EDGE_TOLERANCE = 0.03;  // m, punkt na samej krawędzi dachu liczy się jako przykryty

const slope = roof => roof.type === 'GABLE' ? Math.tan(roof.pitch * Math.PI / 180) : 0;

/** Grubość dachu mierzona w pionie. */
export const verticalThickness = roof => roof.thickness * Math.hypot(1, slope(roof));

/** Wysokość kalenicy, a dla dachu płaskiego jego wierzchu. */
export function ridgeHeight(roof) {
    const width = roof.ridge === 'X' ? roof.z1 - roof.z0 : roof.x1 - roof.x0;
    return roof.eave + width / 2 * slope(roof);
}

/** Domyślny kierunek kalenicy: skrzydło przy okapie innego dachu biegnie do niego prostopadle, reszta wzdłuż dłuższego boku. */
export function autoRidge(rect, roofs) {
    const main = roofs.find(r => {
        if (r.type !== 'GABLE' || r === rect || r.id === rect.id) return false;
        const [side, along] = r.ridge === 'X' ? [['z0', 'z1'], ['x0', 'x1']] : [['x0', 'x1'], ['z0', 'z1']];
        const centre = (rect[along[0]] + rect[along[1]]) / 2;
        const isBeside = centre > r[along[0]] && centre < r[along[1]] && rect[along[1]] - rect[along[0]] < r[along[1]] - r[along[0]];
        const touches = Math.abs(rect[side[1]] - r[side[0]]) <= JOIN_DISTANCE || Math.abs(rect[side[0]] - r[side[1]]) <= JOIN_DISTANCE;
        return isBeside && touches;
    });
    if (main) return main.ridge === 'X' ? 'Z' : 'X';
    return rect.x1 - rect.x0 >= rect.z1 - rect.z0 ? 'X' : 'Z';
}

/** Końce dachu wzdłuż kalenicy; szczyt przylegający do poprzecznego dachu sięga do jego kalenicy. */
function ridgeSpan(roof, roofs) {
    const along = roof.ridge === 'X' ? ['x0', 'x1'] : ['z0', 'z1'];
    const across = roof.ridge === 'X' ? ['z0', 'z1'] : ['x0', 'x1'];
    let from = roof[along[0]], to = roof[along[1]];
    let joinedFrom = false, joinedTo = false;
    const centre = (roof[across[0]] + roof[across[1]]) / 2;
    for (const other of roofs) {
        if (roof.parent || other.parent || other === roof || other.type !== 'GABLE' || other.ridge === roof.ridge) continue;
        if (centre < other[across[0]] || centre > other[across[1]]) continue;
        const a = other[along[0]], b = other[along[1]], mid = (a + b) / 2;
        if (roof[along[0]] < a && roof[along[1]] >= a - JOIN_DISTANCE && roof[along[1]] <= b) { to = Math.max(to, mid); joinedTo = true; }
        if (roof[along[1]] > b && roof[along[0]] <= b + JOIN_DISTANCE && roof[along[0]] >= a) { from = Math.min(from, mid); joinedFrom = true; }
    }
    return { from: from - (joinedFrom ? 0 : roof.overhang), to: to + (joinedTo ? 0 : roof.overhang) };
}

/** Połacie jako prostokąty w rzucie z płaszczyzną y = a·x + b·z + c (wierzch dachu). */
export function roofFaces(roofs) {
    return roofs.flatMap(roof => {
        const o = roof.overhang;
        const vt = verticalThickness(roof);
        const rect = (x0, z0, x1, z1) => [{ x: x0, z: z0 }, { x: x1, z: z0 }, { x: x1, z: z1 }, { x: x0, z: z1 }];
        if (roof.type !== 'GABLE') {
            return [{ roof, vt, polygon: rect(roof.x0 - o, roof.z0 - o, roof.x1 + o, roof.z1 + o), a: 0, b: 0, c: roof.eave }];
        }
        const t = slope(roof), { from, to } = ridgeSpan(roof, roofs);
        if (roof.ridge === 'X') {
            const mid = (roof.z0 + roof.z1) / 2;
            return [
                { roof, vt, side: 'LOW', polygon: rect(from, roof.z0 - o, to, mid), a: 0, b: t, c: roof.eave - roof.z0 * t },
                { roof, vt, side: 'HIGH', polygon: rect(from, mid, to, roof.z1 + o), a: 0, b: -t, c: roof.eave + roof.z1 * t }
            ];
        }
        const mid = (roof.x0 + roof.x1) / 2;
        return [
            { roof, vt, side: 'LOW', polygon: rect(roof.x0 - o, from, mid, to), a: t, b: 0, c: roof.eave - roof.x0 * t },
            { roof, vt, side: 'HIGH', polygon: rect(mid, from, roof.x1 + o, to), a: -t, b: 0, c: roof.eave + roof.x1 * t }
        ];
    });
}

export const heightOn = (face, x, z) => face.a * x + face.b * z + face.c;

/** Część wielokąta wypukłego, gdzie a·x + b·z + c >= 0. */
function clip(polygon, h) {
    const out = [];
    polygon.forEach((p, i) => {
        const q = polygon[(i + 1) % polygon.length];
        const dp = h.a * p.x + h.b * p.z + h.c, dq = h.a * q.x + h.b * q.z + h.c;
        if (dp >= 0) out.push(p);
        if ((dp > 0 && dq < 0) || (dp < 0 && dq > 0)) {
            const t = dp / (dp - dq);
            out.push({ x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t });
        }
    });
    return out;
}

export function polygonArea(polygon) {
    return Math.abs(polygon.reduce((s, p, i) => {
        const q = polygon[(i + 1) % polygon.length];
        return s + p.x * q.z - q.x * p.z;
    }, 0)) / 2;
}

const isReal = polygon => polygon.length >= 3 && polygonArea(polygon) > 1e-4;

/** Półpłaszczyzny ograniczające wielokąt wypukły (wnętrze po stronie dodatniej). */
function halfPlanes(polygon) {
    const cx = polygon.reduce((s, p) => s + p.x, 0) / polygon.length;
    const cz = polygon.reduce((s, p) => s + p.z, 0) / polygon.length;
    return polygon.map((p, i) => {
        const q = polygon[(i + 1) % polygon.length];
        const h = { a: q.z - p.z, b: p.x - q.x, c: p.z * q.x - p.x * q.z };
        return h.a * cx + h.b * cz + h.c >= 0 ? h : { a: -h.a, b: -h.b, c: -h.c };
    });
}

/** Wielokąt wypukły bez części wspólnej z drugim, jako lista wypukłych kawałków. */
function subtract(polygon, hole) {
    const kept = [];
    let rest = polygon;
    for (const h of halfPlanes(hole)) {
        const outside = clip(rest, { a: -h.a, b: -h.b, c: -h.c });
        if (isReal(outside)) kept.push(outside);
        rest = clip(rest, h);
        if (!isReal(rest)) break;
    }
    return kept;
}

/**
 * Widoczne kawałki połaci: tam, gdzie dachy się przenikają, zostaje wyższy z nich.
 * Dach płaski wycina inne tylko w swoim obrysie i sam znika tylko pod obrysem wyższego, a nie pod jego okapem.
 */
export function visibleRoofPieces(roofs) {
    const faces = roofFaces(roofs);
    const pieces = [];
    faces.forEach((face, i) => {
        let parts = [face.polygon];
        faces.forEach((other, j) => {
            if (other.roof === face.roof) return;
            const tie = j < i ? EPS : -EPS;
            let region = other.polygon;
            if (face.roof.type !== 'GABLE' || other.roof.type !== 'GABLE' || other.roof.parent) {
                const r = other.roof;
                [{ a: 1, b: 0, c: -r.x0 }, { a: -1, b: 0, c: r.x1 }, { a: 0, b: 1, c: -r.z0 }, { a: 0, b: -1, c: r.z1 }]
                    .forEach(h => { region = clip(region, h); });
            }
            region = clip(region, { a: other.a - face.a, b: other.b - face.b, c: other.c - face.c + tie });
            if (!isReal(region)) return;
            parts = parts.flatMap(part => subtract(part, region));
        });
        parts.forEach(polygon => pieces.push({ ...face, polygon }));
    });
    return pieces;
}

/** Przeciwległe narożniki połaci (prostokąt równoległy do osi). Daszek lukarny liczy się bez okapu, bo jej ścianki stoją na obrysie. */
function coverage({ polygon: [p, , q], roof: r }) {
    if (!r.parent) return [p, q];
    return [{ x: Math.max(p.x, r.x0), z: Math.max(p.z, r.z0) }, { x: Math.min(q.x, r.x1), z: Math.min(q.z, r.z1) }];
}

function covers(face, x, z) {
    const [p, q] = coverage(face);
    return x >= p.x - EDGE_TOLERANCE && x <= q.x + EDGE_TOLERANCE && z >= p.z - EDGE_TOLERANCE && z <= q.z + EDGE_TOLERANCE;
}

/** Spód najwyższego dachu nad punktem: { y, roof } albo null, gdy nic nie przykrywa. */
export function undersideAt(faces, x, z) {
    let best = null;
    for (const face of faces) {
        if (!covers(face, x, z)) continue;
        const top = heightOn(face, x, z);
        if (!best || top > best.top) best = { top, y: top - face.vt, roof: face.roof };
    }
    return best;
}

/** Miejsca (0..1) na odcinku p→q, w których spód dachu się załamuje albo zaczyna i kończy. */
export function roofBreaks(faces, p, q) {
    const ts = [0, 1];
    const dx = q.x - p.x, dz = q.z - p.z;
    const add = (value, rate) => { // value + rate·t = 0
        if (Math.abs(rate) < EPS) return;
        const t = -value / rate;
        if (t > EPS && t < 1 - EPS) ts.push(t);
    };
    faces.forEach((f, i) => {
        const [a, b] = coverage(f);
        [a.x, b.x].forEach(x => add(p.x - x, dx));
        [a.z, b.z].forEach(z => add(p.z - z, dz));
        for (let j = 0; j < i; j++) {
            const g = faces[j], da = f.a - g.a, db = f.b - g.b;
            add(da * p.x + db * p.z + f.c - g.c, da * dx + db * dz);
        }
    });
    return ts.sort((a, b) => a - b).filter((t, i, all) => i === 0 || t - all[i - 1] > 1e-5);
}

/**
 * Wypukły kształt okna (u, y) przycięty od góry linią dachu podaną jako odcinki [{ u0, y0, u1, y1 }].
 * Zwraca wielokąt przeciwnie do ruchu wskazówek zegara albo null, gdy okno nie mieści się pod dachem.
 */
export function clipOpeningToRoof({ u0, u1, sill, height }, roofLine) {
    const top = [];
    roofLine.forEach(s => {
        if (s.u1 <= u0 + EPS || s.u0 >= u1 - EPS) return;
        const at = u => s.y0 + (s.y1 - s.y0) * (u - s.u0) / (s.u1 - s.u0);
        const cuts = [Math.max(s.u0, u0), Math.min(s.u1, u1)];
        for (const limit of [sill, sill + height]) {
            const u = s.u0 + (limit - s.y0) * (s.u1 - s.u0) / (s.y1 - s.y0);
            if (Number.isFinite(u) && u > cuts[0] + EPS && u < cuts[cuts.length - 1] - EPS) cuts.push(u);
        }
        cuts.sort((a, b) => a - b).forEach(u => top.push({ u, y: Math.max(sill, Math.min(sill + height, at(u))) }));
    });
    if (!top.length || Math.max(...top.map(p => p.y)) - sill < 0.1) return null;

    const outline = [{ u: u0, y: sill }, { u: u1, y: sill }, ...top.reverse()];
    const distinct = outline.filter((p, i) => {
        const prev = outline[(i + outline.length - 1) % outline.length];
        return Math.hypot(p.u - prev.u, p.y - prev.y) > 1e-4;
    });
    // Punkty leżące na prostej między sąsiadami nic nie wnoszą
    return distinct.filter((p, i) => {
        const a = distinct[(i + distinct.length - 1) % distinct.length], b = distinct[(i + 1) % distinct.length];
        return Math.abs((p.u - a.u) * (b.y - a.y) - (p.y - a.y) * (b.u - a.u)) > 1e-5;
    });
}

const REACH_GAP = 0.5; // m, o tyle ściana niższego piętra może się wydłużyć, żeby dojść do dachu

/** Zakres lica na osi ściany: w narożniku lico bywa krótsze albo dłuższe od osi. */
const faceRange = (line, [p, q]) => {
    const dx = q.x - p.x, dz = q.z - p.z, len2 = dx * dx + dz * dz;
    return line.map(r => ((r.x - p.x) * dx + (r.z - p.z) * dz) / len2);
};

/** Punkt lica naprzeciw punktu t osi ściany (0..1). Poza końcem lica zostaje w jego narożniku. */
export function facePoint(line, axis, t) {
    const [a, b] = faceRange(line, axis), [p, q] = line;
    const s = Math.abs(b - a) < EPS ? 0 : Math.max(0, Math.min(1, (t - a) / (b - a)));
    return { x: p.x + (q.x - p.x) * s, z: p.z + (q.z - p.z) * s };
}

/**
 * Wierzch ściany jako odcinki { t0, t1, front: [y0, y1], back: [y0, y1], roofed } wzdłuż jej osi (t 0..1, w narożnikach nieco poza).
 * front i back to krawędzie obu lic [początek, koniec], axis to oś ściany, base to poziom podłogi.
 * reach: ściana dochodzi do dachu na każdej wysokości, inaczej tylko jest docinana.
 */
export function wallTopProfile(faces, { front, back, axis = front, height, base = 0, reach = false }) {
    const at = (line, t) => facePoint(line, axis, t);
    const under = (line, t) => {
        const p = at(line, t);
        let best = null;
        for (const f of faces) {
            if (covers(f, p.x, p.z) && (!best || heightOn(f, p.x, p.z) > heightOn(best, p.x, p.z))) best = f;
        }
        if (!best) return null;
        return s => { const r = at(line, s); return heightOn(best, r.x, r.z) - best.vt - base; };
    };
    const merge = ts => ts.sort((a, b) => a - b).filter((t, i, all) => i === 0 || t - all[i - 1] > 1e-5);

    let ts = merge([front, back].flatMap(line => {
        const [a, b] = faceRange(line, axis);
        return roofBreaks(faces, ...line).map(s => a + (b - a) * s);
    }));
    const extra = [];
    for (let i = 0; i + 1 < ts.length; i++) {
        for (const line of [front, back]) {
            const y = under(line, (ts[i] + ts[i + 1]) / 2);
            if (!y) continue;
            const y0 = y(ts[i]), y1 = y(ts[i + 1]);
            for (const limit of reach ? [0] : [0, height, height + REACH_GAP]) {
                if ((y0 - limit) * (y1 - limit) < 0) extra.push(ts[i] + (ts[i + 1] - ts[i]) * (limit - y0) / (y1 - y0));
            }
        }
    }
    ts = merge([...ts, ...extra]);

    return ts.slice(1).map((t1, i) => {
        const t0 = ts[i], mid = (t0 + t1) / 2;
        let roofed = false;
        const top = line => {
            const y = under(line, mid);
            if (!y || (!reach && y(mid) > height + REACH_GAP)) return [height, height];
            roofed = true;
            return [Math.max(0, y(t0)), Math.max(0, y(t1))];
        };
        const f = top(front), b = top(back);
        return { t0, t1, front: f, back: b, roofed };
    });
}

/** Górna krawędź wypukłego kształtu (u, y) w punkcie u. */
export function shapeTop(shape, u) {
    let top = -Infinity;
    shape.forEach((p, i) => {
        const q = shape[(i + 1) % shape.length];
        if (Math.abs(q.u - p.u) < EPS || u < Math.min(p.u, q.u) || u > Math.max(p.u, q.u)) return;
        top = Math.max(top, p.y + (q.y - p.y) * (u - p.u) / (q.u - p.u));
    });
    return top;
}

/** Wypukły kształt (u, y) przeciwny do ruchu wskazówek, pomniejszony o d z każdej strony. */
export function insetShape(shape, d) {
    const lines = shape.map((p, i) => {
        const q = shape[(i + 1) % shape.length];
        const len = Math.hypot(q.u - p.u, q.y - p.y);
        const n = { u: -(q.y - p.y) / len, y: (q.u - p.u) / len };
        return { p: { u: p.u + n.u * d, y: p.y + n.y * d }, dir: { u: q.u - p.u, y: q.y - p.y } };
    });
    return lines.map((b, i) => {
        const a = lines[(i + lines.length - 1) % lines.length];
        const t = ((b.p.u - a.p.u) * b.dir.y - (b.p.y - a.p.y) * b.dir.u) / (a.dir.u * b.dir.y - a.dir.y * b.dir.u);
        return { u: a.p.u + a.dir.u * t, y: a.p.y + a.dir.y * t };
    });
}

/** Linie dachu w rzucie: okapy, szczyty, kalenice i kosze, bez szwów wewnątrz jednej połaci. */
export function roofLines(pieces) {
    const bounds = pieces.map(p => halfPlanes(p.polygon));
    const planeAt = (x, z) => {
        const i = bounds.findIndex(planes => planes.every(h => h.a * x + h.b * z + h.c >= -1e-9));
        return i < 0 ? null : pieces[i];
    };
    const samePlane = (a, b) => a === b || (a && b && Math.abs(a.a - b.a) < EPS && Math.abs(a.b - b.b) < EPS && Math.abs(a.c - b.c) < EPS);
    const lines = [];
    for (const piece of pieces) {
        piece.polygon.forEach((p, i) => {
            const q = piece.polygon[(i + 1) % piece.polygon.length];
            const len = Math.hypot(q.x - p.x, q.z - p.z);
            if (len < 1e-3) return;
            const nx = -(q.z - p.z) / len * 0.01, nz = (q.x - p.x) / len * 0.01;
            const n = Math.ceil(len / 0.1);
            let start = null;
            const point = k => ({ x: p.x + (q.x - p.x) * k / n, z: p.z + (q.z - p.z) * k / n });
            for (let k = 0; k <= n; k++) {
                const m = point(k + 0.5);
                const isLine = k < n && !samePlane(planeAt(m.x + nx, m.z + nz), planeAt(m.x - nx, m.z - nz));
                if (isLine && start === null) start = k;
                if (!isLine && start !== null) { lines.push([point(start), point(k)]); start = null; }
            }
        });
    }
    return lines;
}

// ---------------------------------------------------------------------------
// Okna dachowe i lukarny
// ---------------------------------------------------------------------------

const DORMER_OVERHANG = 0.1, DORMER_THICKNESS = 0.25;
export const DORMER_WALL = 0.15;
const MARGIN = 0.05; // m, najmniejszy odstęp okna od krawędzi połaci

const axes = roof => roof.ridge === 'X' ? { along: 'x', across: 'z' } : { along: 'z', across: 'x' };
const halfSpan = roof => { const { across } = axes(roof); return (roof[`${across}1`] - roof[`${across}0`]) / 2; };

/** Punkt budynku dla odległości dist w głąb od lica ściany po stronie side. */
export function pointOnRoof(roof, side, along, dist) {
    const ax = axes(roof);
    return { [ax.along]: along, [ax.across]: side === 'LOW' ? roof[`${ax.across}0`] + dist : roof[`${ax.across}1`] - dist };
}

/** Odwrotność pointOnRoof: połać, położenie wzdłuż kalenicy i odległość od lica ściany. */
export function locateOnRoof(roof, x, z) {
    const ax = axes(roof), p = { x, z };
    const low = p[ax.across] - roof[`${ax.across}0`], high = roof[`${ax.across}1`] - p[ax.across];
    return low <= high ? { side: 'LOW', along: p[ax.along], dist: low } : { side: 'HIGH', along: p[ax.along], dist: high };
}

const planRect = (roof, side, a0, a1, d0, d1) => {
    const p = pointOnRoof(roof, side, a0, d0), q = pointOnRoof(roof, side, a1, d1);
    return { x0: Math.min(p.x, q.x), z0: Math.min(p.z, q.z), x1: Math.max(p.x, q.x), z1: Math.max(p.z, q.z) };
};
const rectPolygon = r => [{ x: r.x0, z: r.z0 }, { x: r.x1, z: r.z0 }, { x: r.x1, z: r.z1 }, { x: r.x0, z: r.z1 }];

/** Okno dachowe w rzucie z góry. */
export function roofWindowRect(roof, w) {
    const depth = w.height * Math.cos(roof.pitch * Math.PI / 180);
    return planRect(roof, w.side, w.along - w.width / 2, w.along + w.width / 2, w.dist, w.dist + depth);
}

/** Poziom dolnej krawędzi okna od strony wnętrza. */
export const roofWindowSill = (roof, w) => roof.eave + w.dist * slope(roof) - verticalThickness(roof);
export const roofWindowDist = (roof, sill) => (sill + verticalThickness(roof) - roof.eave) / slope(roof);

/** Daszek lukarny jako osobny dach z polem parent albo null, gdy nie wystaje ona z połaci. */
export function dormerRoof(roof, d) {
    if (roof.type !== 'GABLE') return null;
    const peak = d.type === 'GABLE' ? d.top + d.width / 2 * Math.tan(d.pitch * Math.PI / 180) : d.top;
    const end = Math.min(halfSpan(roof), (peak - roof.eave) / slope(roof));
    if (end - d.setback < 0.3) return null;
    return {
        id: d.id, type: d.type, ...planRect(roof, d.side, d.along - d.width / 2, d.along + d.width / 2, d.setback, end),
        ridge: roof.ridge === 'X' ? 'Z' : 'X', pitch: d.type === 'GABLE' ? d.pitch : 0, eave: d.top,
        overhang: DORMER_OVERHANG, thickness: DORMER_THICKNESS, parent: roof, dormer: d
    };
}

/** Dachy razem z daszkami lukarn; w tej postaci trafiają do roofFaces i visibleRoofPieces. */
export const expandRoofs = roofs => roofs.flatMap(r => [r, ...(r.dormers || []).map(d => dormerRoof(r, d)).filter(Boolean)]);

/** Wycina w widocznych połaciach otwory na okna dachowe oraz okap przed lukarnami stojącymi na ścianie. */
export function cutRoofWindows(pieces) {
    return pieces.flatMap(piece => {
        const { roof, side } = piece;
        const onSide = list => roof.type === 'GABLE' ? (list || []).filter(x => x.side === side) : [];
        const holes = [
            ...onSide(roof.windows).map(w => w.knee // okno kolankowe przerywa też okap
                ? planRect(roof, side, w.along - w.width / 2, w.along + w.width / 2, -roof.overhang, w.height * Math.cos(roof.pitch * Math.PI / 180))
                : roofWindowRect(roof, w)),
            ...onSide(roof.dormers).filter(d => roof.overhang > EPS && d.setback < MARGIN && dormerRoof(roof, d))
                .map(d => planRect(roof, side, d.along - d.width / 2, d.along + d.width / 2, -roof.overhang, d.setback))
        ].map(rectPolygon);
        const parts = holes.reduce((list, hole) => list.flatMap(part => subtract(part, hole)), [piece.polygon]);
        return parts.map(polygon => ({ ...piece, polygon }));
    });
}

/** Czy prostokąt leży w całości na wolnej części połaci, między licem ściany a kalenicą. */
function isFree(roofs, roof, side, rect) {
    const inside = rect.x0 >= roof.x0 - EPS && rect.x1 <= roof.x1 + EPS && rect.z0 >= roof.z0 - EPS && rect.z1 <= roof.z1 + EPS;
    if (!inside) return false;
    const target = rectPolygon(rect);
    const shared = cutRoofWindows(visibleRoofPieces(expandRoofs(roofs)))
        .filter(p => p.roof.id === roof.id && p.side === side)
        .reduce((s, p) => {
            const common = halfPlanes(target).reduce((poly, h) => clip(poly, h), p.polygon);
            return s + (common.length >= 3 ? polygonArea(common) : 0);
        }, 0);
    return shared > polygonArea(target) - 1e-3;
}

const without = (roofs, id) => roofs.map(r => ({
    ...r, windows: (r.windows || []).filter(w => w.id !== id), dormers: (r.dormers || []).filter(d => d.id !== id)
}));

export function roofWindowFits(roofs, roof, w) {
    if (roof.type !== 'GABLE') return false;
    const depth = w.height * Math.cos(roof.pitch * Math.PI / 180);
    if (w.dist < MARGIN || w.dist + depth > halfSpan(roof) - MARGIN) return false;
    return isFree(without(roofs, w.id), roof, w.side, roofWindowRect(roof, { ...w, width: w.width + 2 * MARGIN }));
}

export function dormerFits(roofs, roof, d) {
    const own = dormerRoof(roof, d);
    if (!own || d.setback < 0 || ridgeHeight(own) > ridgeHeight(roof) - MARGIN) return false;
    return isFree(without(roofs, d.id), roof, d.side, own);
}

/** Boczne ścianki lukarny: dla każdej trójkąt zewnętrzny i wewnętrzny [{x, y, z}], od spodu połaci do spodu daszku. */
export function dormerCheeks(own) {
    const { parent: roof, dormer: d } = own, t = slope(roof), vt = verticalThickness(roof);
    const underside = inset => d.top + (d.type === 'GABLE' ? inset * slope(own) : 0) - verticalThickness(own);
    const front = d.setback + 0.01; // cofnięte o włos, żeby nie pokrywały się z licem ściany
    return [-1, 1].map(sign => [0, DORMER_WALL].map(inset => {
        const along = d.along + sign * (d.width / 2 - inset), high = underside(inset);
        const at = (dist, y) => ({ ...pointOnRoof(roof, d.side, along, dist), y });
        const low = roof.eave + front * t - vt;
        return [at(front, low), at(front, Math.max(low, high)), at(Math.max(front, (high + vt - roof.eave) / t), Math.max(low, high))];
    })).filter(([outer]) => outer[1].y - outer[0].y > 0.01);
}

/**
 * Okno kolankowe: pionowe okno w ścianie kolankowej połączone z oknem w połaci nad nim.
 * opening.knee to długość części w połaci. Zwraca { roof, window, top, out } albo null, gdy ściana nie stoi pod okapem:
 * window to ta część jako okno dachowe, top to poziom załamania, out to zwrot normalnej ściany na zewnątrz (1 albo -1).
 */
export function kneeWindow(roofs, wall, opening) {
    const dx = wall.end.x - wall.start.x, dz = wall.end.z - wall.start.z, len = Math.hypot(dx, dz) || 1;
    const normal = { x: -dz / len, z: dx / len };
    let best = null;
    for (const roof of roofs) {
        if (roof.type !== 'GABLE' || Math.abs(roof.ridge === 'X' ? dz : dx) > 0.01) continue;
        for (const out of [1, -1]) {
            const off = wall.thickness / 2 * out;
            const x = wall.start.x + dx / len * opening.dist + normal.x * off, z = wall.start.z + dz / len * opening.dist + normal.z * off;
            const at = locateOnRoof(roof, x, z), { across } = axes(roof);
            if (Math.sign(normal[across] * out) !== (at.side === 'LOW' ? -1 : 1)) continue; // lico od strony wnętrza
            const window = { id: `${opening.id}:skos`, side: at.side, along: at.along, dist: 0, width: opening.width, height: opening.knee, knee: true };
            const rect = roofWindowRect(roof, window);
            const isInside = rect.x0 >= roof.x0 - EPS && rect.x1 <= roof.x1 + EPS && rect.z0 >= roof.z0 - EPS && rect.z1 <= roof.z1 + EPS;
            if (Math.abs(at.dist) > 0.15 || !isInside || (best && best.gap <= Math.abs(at.dist))) continue;
            best = { gap: Math.abs(at.dist), roof, window, top: roof.eave, out, normal };
        }
    }
    return best;
}

/** Czy część okna kolankowego w połaci nie wchodzi na kalenicę, kosz, inne okno ani lukarnę. */
export function kneeWindowFits(roofs, { roof, window }) {
    const depth = window.height * Math.cos(roof.pitch * Math.PI / 180);
    return depth <= halfSpan(roof) - MARGIN && isFree(without(roofs, window.id), roof, window.side, roofWindowRect(roof, window));
}

/**
 * Okno dachowe odczytane z rzutu { x0, z0, x1, z1, width, height, along } na połaci, która jest nad nim najwyżej.
 * Dolna krawędź okna to bok ramki bliższy okapu. Zwraca { roof, window } albo null, gdy nie ma tam pasującej połaci.
 */
export function roofWindowFromPlan(roofs, plan) {
    const x = (plan.x0 + plan.x1) / 2, z = (plan.z0 + plan.z1) / 2;
    const own = undersideAt(roofFaces(expandRoofs(roofs)), x, z)?.roof;
    const roof = roofs.find(r => r === own || r.id === own?.id);
    if (!roof || roof.type !== 'GABLE' || roof.ridge !== plan.along) return null;
    const { side, along } = locateOnRoof(roof, x, z), { across } = axes(roof);
    const low = side === 'LOW' ? plan[`${across}0`] - roof[`${across}0`] : roof[`${across}1`] - plan[`${across}1`];
    return { roof, window: { side, along: Math.round(along * 100) / 100, dist: Math.max(MARGIN, Math.round(low * 100) / 100), width: plan.width, height: plan.height } };
}

/**
 * Linia dachu obniżona tak, żeby okno z opisem "(132)240" miało od strony okapu wysokość lowHeight.
 * Bez zmian, gdy dach już tam schodzi niżej.
 */
export function lowerRoofLine(roofLine, { u0, u1, sill, lowHeight }) {
    const at = u => {
        const s = roofLine.find(r => u >= r.u0 - EPS && u <= r.u1 + EPS);
        return s ? s.y0 + (s.y1 - s.y0) * (u - s.u0) / (s.u1 - s.u0) : Infinity;
    };
    const drop = Math.min(at(u0), at(u1)) - (sill + lowHeight);
    return drop > 0 && Number.isFinite(drop) ? roofLine.map(s => ({ ...s, y0: s.y0 - drop, y1: s.y1 - drop })) : roofLine;
}
