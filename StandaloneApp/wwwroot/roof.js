// Geometria dachu: połacie, łączenie kilku dachów i wysokość pod dachem.
// Czyste funkcje bez DOM i Three.js (testy: tests/roof.test.mjs).
//
// Dach: { id, type: 'GABLE' | 'HIP' | 'HALF_HIP' | 'FLAT', x0, z0, x1, z1, ridge: 'X' | 'Z', pitch, eave, overhang, thickness, hipRatio? }
// Dach spadzisty może mieć windows[] (na połaciach LOW i HIGH), a dwuspadowy także dormers[]. Ich położenie: side ('LOW' | 'HIGH')
// to połać od strony mniejszej albo większej współrzędnej, along to współrzędna wzdłuż kalenicy, a odległości w głąb liczy się w rzucie od lica ściany.
// Komin: { id, x, z, width, depth, top? } (środek i wymiary w rzucie, top = wysokość wierzchu czapy).
// Okno: { id, side, along, dist, width, height } (along = środek, dist = dolna krawędź, height wzdłuż spadku)
// Lukarna: { id, side, along, width, setback, type: 'FLAT' | 'GABLE', top, pitch } (top = jej wierzch albo okap)
// Obrys to zewnętrzne lica ścian, eave to wysokość wierzchu dachu nad obrysem, pitch w stopniach.

import { convexParts, edgeLine, normalizeOutline, offsetOutline, skeletonFaces } from './skeleton.js';
import { readFrame } from './gable-frame.js';

const EPS = 1e-6;
const JOIN_DISTANCE = 0.6;    // m, szczyt bliżej innego dachu jest do niego dociągany
const EDGE_TOLERANCE = 0.03;  // m, punkt na samej krawędzi dachu liczy się jako przykryty
export const FRAME_LAP = 0.04;

export const isPitched = roof => roof?.type === 'GABLE' || roof?.type === 'HIP' || roof?.type === 'HALF_HIP' || roof?.type === 'POLY';
const slope = roof => isPitched(roof) ? Math.tan(roof.pitch * Math.PI / 180) : 0;

/** Grubość dachu mierzona w pionie. */
export const verticalThickness = roof => roof.thickness * Math.hypot(1, slope(roof));

/** Wysokość kalenicy, a dla dachu płaskiego jego wierzchu. */
export function ridgeHeight(roof) {
    if (roof.type === 'POLY' && roof.outline?.length >= 3) return Math.max(roof.eave, ...outlineFaces(roof).flatMap(f => f.polygon.map(p => heightOn(f, p.x, p.z))));
    if (roof.type === 'POLY') return roof.eave + Math.max(0, ...polyParts(roof).map(r => Math.min(r.x1 - r.x0, r.z1 - r.z0) / 2)) * slope(roof);
    const width = roof.ridge === 'X' ? roof.z1 - roof.z0 : roof.x1 - roof.x0;
    return roof.eave + width / 2 * slope(roof);
}

/** Domyślny kierunek kalenicy: skrzydło przy okapie innego dachu biegnie do niego prostopadle, reszta wzdłuż dłuższego boku. */
export function autoRidge(rect, roofs) {
    const main = roofs.find(r => {
        if (!isPitched(r) || r === rect || r.id === rect.id) return false;
        const [side, along] = r.ridge === 'X' ? [['z0', 'z1'], ['x0', 'x1']] : [['x0', 'x1'], ['z0', 'z1']];
        const centre = (rect[along[0]] + rect[along[1]]) / 2;
        const isBeside = centre > r[along[0]] && centre < r[along[1]] && rect[along[1]] - rect[along[0]] < r[along[1]] - r[along[0]];
        const touches = Math.abs(rect[side[1]] - r[side[0]]) <= JOIN_DISTANCE || Math.abs(rect[side[0]] - r[side[1]]) <= JOIN_DISTANCE;
        return isBeside && touches;
    });
    if (main) return main.ridge === 'X' ? 'Z' : 'X';
    return rect.x1 - rect.x0 >= rect.z1 - rect.z0 ? 'X' : 'Z';
}

/** Końce dachu wzdłuż kalenicy; szczyt przylegający do poprzecznego dachu sięga do jego kalenicy, a wolny z ramą nad ramę. */
function ridgeSpan(roof, roofs) {
    const along = roof.ridge === 'X' ? ['x0', 'x1'] : ['z0', 'z1'];
    const across = roof.ridge === 'X' ? ['z0', 'z1'] : ['x0', 'x1'];
    let from = roof[along[0]], to = roof[along[1]];
    let joinedFrom = false, joinedTo = false;
    const centre = (roof[across[0]] + roof[across[1]]) / 2;
    for (const other of roofs) {
        if (roof.parent || other.parent || other === roof || !isPitched(other) || other.ridge === roof.ridge) continue;
        if (centre < other[across[0]] || centre > other[across[1]]) continue;
        const a = other[along[0]], b = other[along[1]], mid = (a + b) / 2;
        if (roof[along[0]] < a && roof[along[1]] >= a - JOIN_DISTANCE && roof[along[1]] <= b) { to = Math.max(to, mid); joinedTo = true; }
        if (roof[along[1]] > b && roof[along[0]] <= b + JOIN_DISTANCE && roof[along[0]] >= a) { from = Math.min(from, mid); joinedFrom = true; }
    }
    const frameOut = end => {
        if (roof.type !== 'GABLE' || roof.parent || !Array.isArray(roof.frames)) return 0;
        let depth = 0;
        for (const raw of roof.frames) {
            const f = readFrame(raw);
            if (f && f.end === end && f.depth > depth) depth = f.depth;
        }
        return depth > 0 ? depth + FRAME_LAP : 0;
    };
    return {
        from: from - (joinedFrom ? 0 : roof.overhang + frameOut(0)),
        to: to + (joinedTo ? 0 : roof.overhang + frameOut(1)),
        free: [!joinedFrom, !joinedTo]
    };
}

/** Czy szczyt 0 i 1 dachu dwuspadowego jest wolny (niedociągnięty do innego dachu). */
export function gableEnds(roof, roofs = []) {
    return roof?.type === 'GABLE' ? ridgeSpan(roof, roofs).free : [false, false];
}

/** Usuwa duplikaty i współliniowe punkty na krawędziach wielokąta wypukłego. */
function cleanPolygon(polygon) {
    const distinct = polygon.filter((p, i) => {
        const prev = polygon[(i + polygon.length - 1) % polygon.length];
        return Math.hypot(p.x - prev.x, p.z - prev.z) > 1e-5;
    });
    return distinct.filter((p, i) => {
        const a = distinct[(i + distinct.length - 1) % distinct.length], b = distinct[(i + 1) % distinct.length];
        return Math.abs((p.x - a.x) * (b.z - a.z) - (p.z - a.z) * (b.x - a.x)) > 1e-6;
    });
}

/** Połacie jako wielokąty wypukłe w rzucie z płaszczyzną y = a·x + b·z + c (wierzch dachu). */
export function roofFaces(roofs) {
    return roofs.flatMap(roof => {
        const o = roof.overhang;
        const vt = verticalThickness(roof);
        const rect = (x0, z0, x1, z1) => [{ x: x0, z: z0 }, { x: x1, z: z0 }, { x: x1, z: z1 }, { x: x0, z: z1 }];
        if (roof.type === 'POLY' && roof.outline?.length >= 3) return outlineFaces(roof).map(face => ({ ...face, roof, vt }));
        if (roof.type === 'POLY') {
            return polyParts(roof).flatMap((rect, part) => roofFaces([{ ...roof, ...rect, type: 'HIP', ridge: rect.x1 - rect.x0 >= rect.z1 - rect.z0 ? 'X' : 'Z' }])
                .map(face => ({ ...face, roof, part, side: `${face.side}${part}` })));
        }
        if (!isPitched(roof)) {
            return [{ roof, vt, polygon: rect(roof.x0 - o, roof.z0 - o, roof.x1 + o, roof.z1 + o), a: 0, b: 0, c: roof.eave }];
        }
        const t = slope(roof);
        if (roof.type === 'GABLE') {
            const { from, to } = ridgeSpan(roof, roofs);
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
        }
        const ratio = roof.type === 'HIP' ? 1 : Math.max(0, Math.min(1, roof.hipRatio ?? 0.4));
        const width = roof.ridge === 'X' ? roof.z1 - roof.z0 : roof.x1 - roof.x0;
        const shift = (1 - ratio) * width / 2;
        const box = rect(roof.x0 - o, roof.z0 - o, roof.x1 + o, roof.z1 + o);
        const planes = roof.ridge === 'X' ? [
            { side: 'LOW', dx: 0, dz: 1, dc: -roof.z0 },
            { side: 'HIGH', dx: 0, dz: -1, dc: roof.z1 },
            ...(ratio > EPS ? [
                { side: 'END0', dx: 1, dz: 0, dc: shift - roof.x0 },
                { side: 'END1', dx: -1, dz: 0, dc: shift + roof.x1 }
            ] : [])
        ] : [
            { side: 'LOW', dx: 1, dz: 0, dc: -roof.x0 },
            { side: 'HIGH', dx: -1, dz: 0, dc: roof.x1 },
            ...(ratio > EPS ? [
                { side: 'END0', dx: 0, dz: 1, dc: shift - roof.z0 },
                { side: 'END1', dx: 0, dz: -1, dc: shift + roof.z1 }
            ] : [])
        ];
        return planes.flatMap(p => {
            let polygon = box;
            for (const q of planes) {
                if (q !== p) polygon = clip(polygon, { a: q.dx - p.dx, b: q.dz - p.dz, c: q.dc - p.dc });
            }
            polygon = cleanPolygon(polygon);
            if (!isReal(polygon)) return [];
            return [{ roof, vt, side: p.side, polygon, a: p.dx * t, b: p.dz * t, c: roof.eave + p.dc * t }];
        });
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
            if (other.roof === face.roof && other.part === face.part) return;
            const tie = j < i ? EPS : -EPS;
            let region = other.polygon;
            if (!isPitched(face.roof) || !isPitched(other.roof) || other.roof.parent) {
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

/** Wielokąt połaci w rzucie. Daszek lukarny liczy się bez okapu, bo jej ścianki stoją na obrysie. */
function coveragePolygon({ polygon, roof: r }) {
    if (!r.parent) return polygon;
    return [{ a: 1, b: 0, c: -r.x0 }, { a: -1, b: 0, c: r.x1 }, { a: 0, b: 1, c: -r.z0 }, { a: 0, b: -1, c: r.z1 }]
        .reduce((poly, h) => poly.length ? clip(poly, h) : poly, polygon);
}

function covers(face, x, z) {
    const poly = coveragePolygon(face);
    return isReal(poly) && halfPlanes(poly).every(h => h.a * x + h.b * z + h.c >= -EDGE_TOLERANCE * Math.hypot(h.a, h.b));
}

/** Właściwa (najwyższa) połać nad punktem: w obrębie jednego dachu obowiązuje jego obwiednia dolna, między dachami wyższy. */
function bestFaceAt(faces, x, z) {
    const byRoof = new Map(), keyOf = face => face.part === undefined ? face.roof : `${face.roof.id}:${face.part}`;
    for (const face of faces) {
        if (!covers(face, x, z)) continue;
        const prev = byRoof.get(keyOf(face));
        if (!prev || heightOn(face, x, z) < heightOn(prev, x, z)) byRoof.set(keyOf(face), face);
    }
    let best = null;
    for (const face of byRoof.values()) {
        if (!best || heightOn(face, x, z) > heightOn(best, x, z)) best = face;
    }
    return best;
}

/** Spód najwyższego dachu nad punktem: { y, roof } albo null, gdy nic nie przykrywa. */
export function undersideAt(faces, x, z) {
    const best = bestFaceAt(faces, x, z);
    if (!best) return null;
    const top = heightOn(best, x, z);
    return { top, y: top - best.vt, roof: best.roof };
}

/** Wysokość mebla { x, z, rotY } (środek tylnej krawędzi) ograniczona połacią nad jego rogami, z luzem 2 cm. base: poziom jego spodu. */
export function heightUnder(faces, { x, z, rotY = 0 }, size, base) {
    const sin = Math.sin(rotY), cos = Math.cos(rotY);
    const limits = [-1, 1].flatMap(s => [0, size.z].map(d => undersideAt(faces, x + s * size.x / 2 * cos + d * sin, z - s * size.x / 2 * sin + d * cos)))
        .filter(hit => hit && hit.y > base + 0.2).map(hit => hit.y - base - 0.02);
    return Math.min(size.y, ...limits);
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
        const poly = coveragePolygon(f);
        if (!isReal(poly)) return;
        halfPlanes(poly).forEach(h => add(h.a * p.x + h.b * p.z + h.c, h.a * dx + h.b * dz));
        for (let j = 0; j < i; j++) {
            const g = faces[j], da = f.a - g.a, db = f.b - g.b;
            add(da * p.x + db * p.z + f.c - g.c, da * dx + db * dz);
        }
    });
    return ts.sort((a, b) => a - b).filter((t, i, all) => i === 0 || t - all[i - 1] > 1e-5);
}

/**
 * Zarys góry mebla { x, z, rotY } pod skosem opadającym w bok: [[u0, y0, u1, y1], ...] wzdłuż szerokości (u od środka), wysokości od spodu mebla.
 * W każdym miejscu liczy się niższy z brzegów, tylnego i przedniego. null, gdy cała góra jest na jednej wysokości.
 */
export function slopeOver(faces, { x, z, rotY = 0 }, size, base, gap = 0.02) {
    const sin = Math.sin(rotY), cos = Math.cos(rotY), half = size.x / 2, at = (u, d) => ({ x: x + u * cos + d * sin, z: z - u * sin + d * cos }), edges = [0, size.z];
    const ts = [...new Set(edges.flatMap(d => roofBreaks(faces, at(-half, d), at(half, d))))].sort((a, b) => a - b), segments = [];
    const line = (d, t0, t1) => { // wysokości na końcach odcinka bez załamań; mierzone w środku, bo na końcach dach może się urywać
        const y = t => { const p = at(-half + t * size.x, d), hit = undersideAt(faces, p.x, p.z); return hit && hit.y > base + 0.2 ? hit.y - base - gap : Infinity; };
        const a = y(t0 + (t1 - t0) * 0.25), b = y(t0 + (t1 - t0) * 0.75), grow = (b - a) / 2;
        return Number.isFinite(a) && Number.isFinite(b) ? [a - grow, b + grow] : [Math.min(a, b), Math.min(a, b)];
    };
    for (let i = 1; i < ts.length; i++) {
        const [t0, t1] = [ts[i - 1], ts[i]];
        if (t1 - t0 < 1e-4) continue;
        const lines = [...edges.map(d => line(d, t0, t1)).filter(l => Number.isFinite(l[0])), [size.y, size.y]], cuts = [0, 1];
        lines.forEach((p, k) => lines.slice(0, k).forEach(q => { const da = p[0] - q[0], db = p[1] - q[1]; if (da * db < 0) cuts.push(da / (da - db)); }));
        cuts.sort((a, b) => a - b);
        const low = s => Math.min(...lines.map(([a, b]) => a + (b - a) * s)), u = s => -half + (t0 + (t1 - t0) * s) * size.x;
        for (let k = 1; k < cuts.length; k++) if (cuts[k] - cuts[k - 1] > 1e-4) segments.push([u(cuts[k - 1]), low(cuts[k - 1]), u(cuts[k]), low(cuts[k])]);
    }
    const joined = [];
    for (const s of segments) {
        const last = joined.at(-1), rate = ([a, b, c, d]) => (d - b) / (c - a);
        if (last && Math.abs(last[3] - s[1]) < 1e-4 && Math.abs(rate(last) - rate(s)) < 1e-3) [last[2], last[3]] = [s[2], s[3]]; else joined.push([...s]);
    }
    const heights = joined.flatMap(s => [s[1], s[3]]);
    return joined.length && Math.max(...heights) - Math.min(...heights) > 0.02 ? joined : null;
}

/** Zarys góry mebla wzdłuż głębokości: [[d0, y0, d1, y1], ...] od tylnej ściany; w każdym miejscu liczy się niższy z boków. null jak w slopeOver. */
export function fallOver(faces, { x, z, rotY = 0 }, size, base, gap = 0.02) {
    const sin = Math.sin(rotY), cos = Math.cos(rotY), half = size.x / 2, mid = size.z / 2; // ten sam mebel oglądany z boku: głębokość staje się szerokością
    const side = slopeOver(faces, { x: x + half * cos + mid * sin, z: z - half * sin + mid * cos, rotY: rotY - Math.PI / 2 }, { x: size.z, y: size.y, z: size.x }, base, gap);
    return side && side.map(([a, y0, b, y1]) => [a + mid, y0, b + mid, y1]);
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
        const p = at(line, t), best = bestFaceAt(faces, p.x, p.z);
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
        const canCut = isPitched(roof) && (side === 'LOW' || side === 'HIGH');
        const onSide = list => canCut ? (list || []).filter(x => x.side === side) : [];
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
    if (!isPitched(roof) || (w.side !== 'LOW' && w.side !== 'HIGH')) return false;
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
    const face = bestFaceAt(roofFaces(expandRoofs(roofs)), x, z);
    const roof = roofs.find(r => r === face?.roof || r.id === face?.roof?.id);
    if (!roof || !isPitched(roof) || (face.side !== 'LOW' && face.side !== 'HIGH') || roof.ridge !== plan.along) return null;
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

// ---------------------------------------------------------------------------
// Kominy, rynny i rury spustowe
// ---------------------------------------------------------------------------

const chimneyRect = c => ({
    x0: c.x - c.width / 2, z0: c.z - c.depth / 2,
    x1: c.x + c.width / 2, z1: c.z + c.depth / 2
});

/** Najwyższy punkt dachu nad prostokątem komina plus 0,6 m, zaokrąglony w górę do 0,05 m; null, gdy nic go nie przykrywa. */
export function chimneyTop(faces, chimney) {
    if (!chimney || !(chimney.width > EPS) || !(chimney.depth > EPS)) return null;
    const planes = halfPlanes(rectPolygon(chimneyRect(chimney)));
    let maxTop = -Infinity;
    for (const face of faces) {
        const common = planes.reduce((poly, h) => poly.length ? clip(poly, h) : poly, face.polygon);
        if (!isReal(common)) continue;
        for (const p of common) maxTop = Math.max(maxTop, heightOn(face, p.x, p.z));
    }
    return Number.isFinite(maxTop) ? Math.ceil((maxTop + 0.6) * 20 - 1e-9) / 20 : null;
}

/** Wycina prostokąty kominów z widocznych kawałków połaci. */
export function cutChimneys(pieces, chimneys = []) {
    const holes = (chimneys || [])
        .filter(c => c && c.width > EPS && c.depth > EPS)
        .map(c => {
            const poly = rectPolygon(chimneyRect(c));
            return { poly, planes: halfPlanes(poly) };
        });
    if (!holes.length) return pieces;
    return pieces.flatMap(piece => {
        const parts = holes.reduce((list, hole) => list.flatMap(part => {
            const common = hole.planes.reduce((poly, h) => poly.length ? clip(poly, h) : poly, part);
            return isReal(common) ? subtract(part, hole.poly) : [part];
        }), [piece.polygon]);
        return parts.map(polygon => ({ ...piece, polygon }));
    });
}

function mergeCollinearRuns(runs) {
    const out = runs.map(r => ({ ...r }));
    let merged = true;
    while (merged) {
        merged = false;
        for (let i = 0; i < out.length && !merged; i++) {
            const a = out[i];
            const ux = (a.q.x - a.p.x) / a.length, uz = (a.q.z - a.p.z) / a.length;
            for (let j = i + 1; j < out.length; j++) {
                const b = out[j];
                if (Math.abs(a.y - b.y) > 1e-3) continue;
                const bx = (b.q.x - b.p.x) / b.length, bz = (b.q.z - b.p.z) / b.length;
                if (ux * bx + uz * bz < 1 - 1e-5) continue;
                if (Math.abs((b.p.x - a.p.x) * uz - (b.p.z - a.p.z) * ux) > 1e-3) continue;
                const s0 = (b.p.x - a.p.x) * ux + (b.p.z - a.p.z) * uz;
                const s1 = (b.q.x - a.p.x) * ux + (b.q.z - a.p.z) * uz;
                const lo = Math.min(s0, s1), hi = Math.max(s0, s1);
                if (lo > a.length + 1e-3 || hi < -1e-3) continue;
                const from = Math.min(0, lo), to = Math.max(a.length, hi);
                out[i] = {
                    p: { x: a.p.x + ux * from, z: a.p.z + uz * from },
                    q: { x: a.p.x + ux * to, z: a.p.z + uz * to },
                    y: (a.y + b.y) / 2,
                    length: to - from
                };
                out.splice(j, 1);
                merged = true;
                break;
            }
        }
    }
    return out;
}

/** Poziome dolne krawędzie połaci (okapy) jako [{ p: {x, z}, q: {x, z}, y, length }]; dach płaski nie ma rynien. */
export function eaveRuns(pieces) {
    const faceMin = new Map(), roofIds = new Map();
    const keyOf = p => {
        if (!roofIds.has(p.roof)) roofIds.set(p.roof, roofIds.size);
        return `${roofIds.get(p.roof)}:${p.a.toFixed(6)}:${p.b.toFixed(6)}:${p.c.toFixed(6)}`;
    };
    for (const piece of pieces) {
        if (!isPitched(piece.roof) || Math.hypot(piece.a, piece.b) < EPS) continue;
        const key = keyOf(piece);
        const low = Math.min(...piece.polygon.map(v => heightOn(piece, v.x, v.z)));
        faceMin.set(key, Math.min(faceMin.get(key) ?? Infinity, low));
    }

    const otherBounds = pieces.map(p => ({ piece: p, planes: halfPlanes(p.polygon) }));
    const raw = [];

    for (const piece of pieces) {
        if (!isPitched(piece.roof) || Math.hypot(piece.a, piece.b) < EPS) continue;
        const minY = faceMin.get(keyOf(piece));
        const poly = piece.polygon;
        const cx = poly.reduce((s, v) => s + v.x, 0) / poly.length;
        const cz = poly.reduce((s, v) => s + v.z, 0) / poly.length;

        poly.forEach((v0, i) => {
            const v1 = poly[(i + 1) % poly.length];
            const y0 = heightOn(piece, v0.x, v0.z), y1 = heightOn(piece, v1.x, v1.z);
            if (Math.abs(y0 - y1) > 1e-4 || Math.abs((y0 + y1) / 2 - minY) > 1e-4) return;
            const y = (y0 + y1) / 2;
            const edgeLen = Math.hypot(v1.x - v0.x, v1.z - v0.z);
            if (edgeLen < 1e-3) return;

            const orient = -(v1.z - v0.z) * (cx - v0.x) + (v1.x - v0.x) * (cz - v0.z);
            const p = orient >= 0 ? v0 : v1, q = orient >= 0 ? v1 : v0;
            const outX = (q.z - p.z) / edgeLen, outZ = -(q.x - p.x) / edgeLen;
            const px = p.x + outX * 1e-3, pz = p.z + outZ * 1e-3;
            const dx = q.x - p.x, dz = q.z - p.z;

            let spans = [[0, 1]];
            for (const { piece: other, planes } of otherBounds) {
                if (other === piece) continue;
                let lo = 0, hi = 1;
                for (const h of [...planes, { a: other.a, b: other.b, c: other.c - (y - 0.05) }]) {
                    const val = h.a * px + h.b * pz + h.c, rate = h.a * dx + h.b * dz;
                    if (Math.abs(rate) < 1e-12) {
                        if (val < -1e-9) { lo = 1; hi = 0; break; }
                    } else {
                        const t = -val / rate;
                        if (rate > 0) lo = Math.max(lo, t);
                        else hi = Math.min(hi, t);
                        if (lo >= hi) break;
                    }
                }
                if (hi - lo > 1e-6) {
                    spans = spans.flatMap(([a, b]) => {
                        if (hi <= a + 1e-6 || lo >= b - 1e-6) return [[a, b]];
                        const left = lo > a + 1e-6 ? [[a, lo]] : [];
                        const right = hi < b - 1e-6 ? [[hi, b]] : [];
                        return [...left, ...right];
                    });
                    if (!spans.length) break;
                }
            }

            for (const [a, b] of spans) {
                const len = (b - a) * edgeLen;
                if (len < 1e-3) continue;
                raw.push({
                    p: { x: p.x + dx * a, z: p.z + dz * a },
                    q: { x: p.x + dx * b, z: p.z + dz * b },
                    y,
                    length: len
                });
            }
        });
    }

    return mergeCollinearRuns(raw);
}

/** Najdłuższa przerwa w okapie, którą robi okno kolankowe albo lukarna; rynna przed nią i za nią to jeden okap. */
const EAVE_GAP = 6;

/** Odcinki rynien w jednej linii, przerwane tylko oknem albo lukarną: [[run, ...], ...], w kolejności od p do q. */
function eaveLines(runs) {
    const lines = [];
    for (const run of runs) {
        const length = Math.hypot(run.q.x - run.p.x, run.q.z - run.p.z) || 1, x = (run.q.x - run.p.x) / length, z = (run.q.z - run.p.z) / length;
        const across = run.p.z * x - run.p.x * z, item = { run, u0: run.p.x * x + run.p.z * z, u1: run.q.x * x + run.q.z * z };
        const line = lines.find(l => l.x * x + l.z * z > 1 - 1e-5 && Math.abs(l.across - across) < 0.01 && Math.abs(l.y - run.y) < 0.01);
        if (line) line.items.push(item); else lines.push({ x, z, across, y: run.y, items: [item] });
    }
    return lines.flatMap(({ items }) => {
        const chains = [];
        for (const item of items.sort((a, b) => a.u0 - b.u0)) {
            const last = chains.at(-1);
            if (last && item.u0 - last.at(-1).u1 < EAVE_GAP) last.push(item); else chains.push([item]);
        }
        return chains.map(chain => chain.map(i => i.run));
    });
}

/**
 * Punkty { x, z, y } rur spustowych: jedna na końcu q okapu do 10 m (albo na p, gdy q leży w koszu, a p nie),
 * dwie na obu końcach powyżej albo gdy okap przerywa okno lub lukarna; bliższe niż 0,3 m łączą się w narożniku.
 */
export function downpipes(runs) {
    const inValley = (run, atQ) => {
        const len = Math.hypot(run.q.x - run.p.x, run.q.z - run.p.z);
        if (len < EPS) return false;
        const dx = (run.q.x - run.p.x) / len, dz = (run.q.z - run.p.z) / len;
        const nx = dz, nz = -dx;
        const end = atQ ? run.q : run.p, rx = atQ ? -dx : dx, rz = atQ ? -dz : dz;
        return runs.some(other => {
            if (other === run) return false;
            const olen = Math.hypot(other.q.x - other.p.x, other.q.z - other.p.z);
            if (olen < EPS) return false;
            const dp = Math.hypot(other.p.x - end.x, other.p.z - end.z, other.y - run.y);
            const dq = Math.hypot(other.q.x - end.x, other.q.z - end.z, other.y - run.y);
            if (Math.min(dp, dq) >= 0.3) return false;
            const odx = (other.q.x - other.p.x) / olen, odz = (other.q.z - other.p.z) / olen;
            const sign = dp <= dq ? 1 : -1;
            return sign * (odx * nx + odz * nz) > 0.1 && rx * odz - rz * odx > 0.1;
        });
    };
    const raw = [];
    for (const line of eaveLines(runs)) {
        const { p, y } = line[0], { q } = line.at(-1);
        if (line.length > 1 || Math.hypot(q.x - p.x, q.z - p.z) > 10 + EPS) {
            raw.push({ x: p.x, z: p.z, y }, { x: q.x, z: q.z, y: line.at(-1).y });
        } else if (inValley(line[0], true) && !inValley(line[0], false)) {
            raw.push({ x: p.x, z: p.z, y });
        } else {
            raw.push({ x: q.x, z: q.z, y: line.at(-1).y });
        }
    }
    const groups = [];
    for (const pt of raw) {
        const g = groups.find(list => list.some(o => Math.hypot(o.x - pt.x, o.z - pt.z, o.y - pt.y) < 0.3));
        if (g) g.push(pt);
        else groups.push([pt]);
    }
    return groups.map(g => ({
        x: g.reduce((s, p) => s + p.x, 0) / g.length,
        z: g.reduce((s, p) => s + p.z, 0) / g.length,
        y: g.reduce((s, p) => s + p.y, 0) / g.length
    }));
}

// ---------------------------------------------------------------------------
// Dach wielospadowy z obrysu ścian
// ---------------------------------------------------------------------------
// Dach POLY: { id, type: 'POLY', rects: [{ x0, z0, x1, z1 }], x0, z0, x1, z1, ridge, pitch, eave, overhang, thickness }.
// rects to obrys kondygnacji złożony z prostokątów (boki prostopadłe). Przy jednakowym kącie połaci wysokość dachu
// to odległość w metryce maksimum od krawędzi obrysu (szkielet prosty wielokąta o bokach prostopadłych pokrywa się
// z osią środkową w tej metryce), czyli najwyższy z dachów kopertowych postawionych na największych prostokątach obrysu.

// Dach POLY może zamiast rects mieć outline: [{ x, z }] – obrys o dowolnych bokach (ściany pod kątem). Połacie to wtedy
// szkielet prosty obrysu odsuniętego o okap (skeleton.js), każda połać pocięta na wielokąty wypukłe o jednej płaszczyźnie.

const outlineCache = new Map();
function outlineFaces(roof) {
    const key = JSON.stringify([roof.outline, roof.overhang, roof.pitch, roof.eave]);
    if (!outlineCache.has(key)) {
        if (outlineCache.size > 50) outlineCache.clear();
        const outline = normalizeOutline(roof.outline), t = slope(roof);
        const faces = outline.length < 3 ? [] : skeletonFaces(offsetOutline(outline, roof.overhang || 0)).flatMap(({ edge, polygon }) => {
            const { n, d } = edgeLine(outline, edge); // wysokość eave na licu ściany, niżej na okapie
            const plane = { a: n.x * t, b: n.z * t, c: roof.eave - d * t };
            return convexParts(polygon).map(part => ({ side: `E${edge}`, part: 0, edge, polygon: cleanPolygon(part), ...plane }));
        }).filter(f => isReal(f.polygon));
        outlineCache.set(key, faces);
    }
    return outlineCache.get(key);
}

const partsCache = new Map(); // klucz to obrys, bo dach bywa zmieniany w miejscu
const polyParts = roof => {
    const key = JSON.stringify(roof.rects || []);
    if (!partsCache.has(key)) {
        if (partsCache.size > 50) partsCache.clear();
        partsCache.set(key, maximalRects(roof.rects || []));
    }
    return partsCache.get(key);
};

/** Największe prostokąty (nie dające się powiększyć w żadną stronę) mieszczące się w sumie prostokątów. */
export function maximalRects(rects) {
    const key = v => Math.round(v * 1e6) / 1e6;
    const xs = [...new Set(rects.flatMap(r => [key(r.x0), key(r.x1)]))].sort((a, b) => a - b);
    const zs = [...new Set(rects.flatMap(r => [key(r.z0), key(r.z1)]))].sort((a, b) => a - b);
    const nx = xs.length - 1, nz = zs.length - 1;
    if (nx < 1 || nz < 1) return [];
    // Sumy prefiksowe komórek siatki leżących w obrysie
    const sum = Array.from({ length: nx + 1 }, () => new Array(nz + 1).fill(0));
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
        const x = (xs[i] + xs[i + 1]) / 2, z = (zs[j] + zs[j + 1]) / 2;
        const inside = rects.some(r => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1) ? 1 : 0;
        sum[i + 1][j + 1] = inside + sum[i][j + 1] + sum[i + 1][j] - sum[i][j];
    }
    const full = (i0, i1, j0, j1) => i0 >= 0 && j0 >= 0 && i1 <= nx && j1 <= nz && sum[i1][j1] - sum[i0][j1] - sum[i1][j0] + sum[i0][j0] === (i1 - i0) * (j1 - j0);
    const out = [];
    for (let i0 = 0; i0 < nx; i0++) for (let j0 = 0; j0 < nz; j0++) {
        for (let j1 = j0 + 1; j1 <= nz && full(i0, i0 + 1, j0, j1); j1++) {
            for (let i1 = i0 + 1; i1 <= nx && full(i0, i1, j0, j1); i1++) {
                const isMaximal = !full(i0 - 1, i1, j0, j1) && !full(i0, i1 + 1, j0, j1) && !full(i0, i1, j0 - 1, j1) && !full(i0, i1, j0, j1 + 1);
                if (isMaximal) out.push({ x0: xs[i0], z0: zs[j0], x1: xs[i1], z1: zs[j1] });
            }
        }
    }
    return out;
}

/**
 * Podbitki okapów: [{ polygon: [{ x, z }] (krawędź okapu p, q, potem lico ściany), y }] – poziomy spód okapu
 * od krawędzi połaci do lica ściany na głębokość okapu, na wysokości spodu połaci przy krawędzi. Narożniki (także wewnętrzne) na skos.
 */
export function soffits(pieces) {
    const inside = (poly, x, z) => {
        let c = false;
        for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
            const a = poly[i], b = poly[j];
            if ((a.z > z) !== (b.z > z) && x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x) c = !c;
        }
        return c;
    };
    const lines = eaveRuns(pieces).flatMap(run => {
        const dx = run.q.x - run.p.x, dz = run.q.z - run.p.z, len = Math.hypot(dx, dz);
        if (len < 0.05) return [];
        const u = { x: dx / len, z: dz / len }, m = { x: (run.p.x + run.q.x) / 2, z: (run.p.z + run.q.z) / 2 };
        for (const s of [1, -1]) {
            const n = { x: -u.z * s, z: u.x * s }, x = m.x + n.x * 0.02, z = m.z + n.z * 0.02;
            const piece = pieces.find(p => isPitched(p.roof) && inside(p.polygon, x, z) && Math.abs(heightOn(p, m.x, m.z) - run.y) < 0.02);
            if (piece) return piece.roof.overhang > 0.02 ? [{ run, u, n, d: piece.roof.overhang, y: run.y - piece.vt }] : [];
        }
        return [];
    });
    const near = (a, b) => Math.hypot(a.x - b.x, a.z - b.z) < 0.01;
    const meet = (a, u, b, v) => {
        const det = u.x * v.z - u.z * v.x;
        if (Math.abs(det) < 1e-9) return null;
        const t = ((b.x - a.x) * v.z - (b.z - a.z) * v.x) / det;
        return { x: a.x + u.x * t, z: a.z + u.z * t };
    };
    return lines.map(l => {
        const innerAt = end => {
            const base = { x: end.x + l.n.x * l.d, z: end.z + l.n.z * l.d };
            const other = lines.find(o => o !== l && Math.abs(o.y - l.y) < 0.02 && (near(o.run.p, end) || near(o.run.q, end)));
            if (!other) return base;
            const hit = meet(base, l.u, { x: other.run.p.x + other.n.x * other.d, z: other.run.p.z + other.n.z * other.d }, other.u);
            return hit && Math.hypot(hit.x - base.x, hit.z - base.z) < 2 * l.d + 0.01 ? hit : base;
        };
        return { polygon: [l.run.p, l.run.q, innerAt(l.run.q), innerAt(l.run.p)], y: l.y };
    });
}
