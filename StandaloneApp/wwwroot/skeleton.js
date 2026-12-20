// Szkielet prosty wielokąta prostego (bez dziur): każdy bok przesuwa się do środka z jednakową prędkością,
// a ślady wierzchołków dzielą wnętrze na połacie, po jednej na bok. Dach o jednakowym kącie połaci nad takim
// obrysem ma wysokość równą czasowi, w którym front dochodzi do punktu.
// Czyste funkcje bez DOM i Three.js (testy: tests/skeleton.test.mjs). Punkty { x, z }.

const EPS = 1e-9, NODE = 1e-6;

export const signedArea = polygon => polygon.reduce((s, p, i) => {
    const q = polygon[(i + 1) % polygon.length];
    return s + p.x * q.z - q.x * p.z;
}, 0) / 2;

/** Bez powtórzonych i współliniowych wierzchołków, z wnętrzem po lewej stronie boków (dodatnie pole). */
export function normalizeOutline(points) {
    let poly = points.filter((p, i) => {
        const prev = points[(i + points.length - 1) % points.length];
        return Math.hypot(p.x - prev.x, p.z - prev.z) > 1e-6;
    });
    for (let changed = true; changed && poly.length >= 3;) {
        changed = false;
        for (let i = 0; i < poly.length; i++) {
            const a = poly[(i + poly.length - 1) % poly.length], p = poly[i], b = poly[(i + 1) % poly.length];
            const cross = (p.x - a.x) * (b.z - p.z) - (p.z - a.z) * (b.x - p.x);
            if (Math.abs(cross) < 1e-9 * Math.max(1, Math.hypot(b.x - a.x, b.z - a.z))) { poly.splice(i, 1); changed = true; break; }
        }
    }
    if (poly.length < 3) return [];
    return signedArea(poly) < 0 ? poly.reverse() : poly;
}

/** Prosta boku i: wnętrze tam, gdzie n·p >= d (n jednostkowa normalna do środka). */
export function edgeLine(polygon, i) {
    const p = polygon[i], q = polygon[(i + 1) % polygon.length], len = Math.hypot(q.x - p.x, q.z - p.z);
    const dir = { x: (q.x - p.x) / len, z: (q.z - p.z) / len }, n = { x: -dir.z, z: dir.x };
    return { dir, n, d: n.x * p.x + n.z * p.z };
}

/** Obrys odsunięty na zewnątrz o `by` (narożniki na przecięciu odsuniętych prostych). */
export function offsetOutline(polygon, by) {
    const lines = polygon.map((_, i) => edgeLine(polygon, i));
    return polygon.map((_, i) => {
        const a = lines[(i + polygon.length - 1) % polygon.length], b = lines[i];
        return intersect(a.n, a.d - by, b.n, b.d - by) || { x: polygon[i].x - b.n.x * by, z: polygon[i].z - b.n.z * by };
    });
}

function intersect(n1, d1, n2, d2) {
    const det = n1.x * n2.z - n1.z * n2.x;
    if (Math.abs(det) < 1e-12) return null;
    return { x: (d1 * n2.z - d2 * n1.z) / det, z: (n1.x * d2 - n2.x * d1) / det };
}

/** Prędkość wierzchołka leżącego na prostych boków a i b, które przesuwają się do środka z prędkością 1. */
function velocity(a, b) {
    const det = a.n.x * b.n.z - a.n.z * b.n.x;
    if (Math.abs(det) < 1e-9) return a.n.x * b.n.x + a.n.z * b.n.z > 0 ? { x: a.n.x, z: a.n.z } : null;
    return { x: (b.n.z - a.n.z) / det, z: (a.n.x - b.n.x) / det };
}

/**
 * Szkielet prosty: { polygon (znormalizowany), lines (proste boków), arcs: [[p, q]] } – odcinki szkieletu, czyli
 * krawędzie między połaciami (kalenice, narożniki i kosze). Pusty dla wielokąta zdegenerowanego.
 */
export function straightSkeleton(points) {
    const polygon = normalizeOutline(points);
    if (polygon.length < 3) return { polygon, lines: [], arcs: [] };
    const lines = polygon.map((_, i) => edgeLine(polygon, i));
    const arcs = [];
    const make = (p, eL, eR) => ({ p: { ...p }, born: { ...p }, eL, eR, v: velocity(lines[eL], lines[eR]) });
    let loops = [polygon.map((p, i) => make(p, (i + polygon.length - 1) % polygon.length, i))];
    let time = 0;
    const die = vertex => arcs.push([vertex.born, { ...vertex.p }]);
    const at = (vertex, tau) => ({ x: vertex.p.x + (vertex.v?.x || 0) * tau, z: vertex.p.z + (vertex.v?.z || 0) * tau });

    for (let guard = 0; guard < 20 * polygon.length * polygon.length && loops.length; guard++) {
        // Wierzchołek między bokami przeciwległymi: ich fronty się pokryły, więc odcinek do bliższego sąsiada to kalenica,
        // a sąsiad staje się wierzchołkiem między swoim drugim bokiem a bokiem leżącym dalej.
        for (const loop of loops) {
            for (let k = loop.findIndex(v => !v.v); k >= 0 && loop.length >= 3; k = loop.findIndex(v => !v.v)) {
                const n = loop.length, x = loop[k], a = loop[(k + n - 1) % n], b = loop[(k + 1) % n];
                const da = Math.hypot(a.p.x - x.p.x, a.p.z - x.p.z), db = Math.hypot(b.p.x - x.p.x, b.p.z - x.p.z);
                const near = da <= db ? a : b, y = da <= db ? make(a.p, a.eL, x.eR) : make(b.p, x.eL, b.eR);
                die(x); die(near);
                arcs.push([{ ...x.p }, { ...near.p }]);
                loop.splice(loop.indexOf(near), 1, y);
                loop.splice(loop.indexOf(x), 1);
            }
        }
        // Pętle z dwoma wierzchołkami (przeciwległe boki się spotkały) kończą się kalenicą.
        loops = loops.filter(loop => {
            if (loop.length >= 3) return true;
            loop.forEach(die);
            if (loop.length === 2) arcs.push([{ ...loop[0].p }, { ...loop[1].p }]);
            return false;
        });
        let best = null;
        loops.forEach((loop, li) => {
            const n = loop.length;
            for (let i = 0; i < n; i++) {
                const u = loop[i], w = loop[(i + 1) % n], { dir } = lines[u.eR];
                // Zanik boku: jego końce się spotykają.
                const closing = dir.x * (w.v.x - u.v.x) + dir.z * (w.v.z - u.v.z), length = dir.x * (w.p.x - u.p.x) + dir.z * (w.p.z - u.p.z);
                if (closing < -EPS || Math.abs(length) < 1e-9) { // bok zerowej długości (dwa wklęsłe narożniki w jednym punkcie) od razu znika
                    const tau = Math.abs(length) < 1e-9 ? 0 : Math.max(0, -length / closing);
                    if (!best || tau < best.tau - 1e-12) best = { tau, kind: 'EDGE', li, i };
                }
                // Podział: wierzchołek wklęsły trafia w przeciwległy bok.
                const a = lines[u.eL].dir, b = lines[u.eR].dir;
                if (a.x * b.z - a.z * b.x >= -1e-9) continue;
                for (let j = 0; j < n; j++) {
                    if (j === i || j === (i + n - 1) % n) continue;
                    const s = loop[j], e = loop[(j + 1) % n], f = lines[s.eR];
                    const ahead = f.n.x * u.p.x + f.n.z * u.p.z - (f.d + time), speed = 1 - (f.n.x * u.v.x + f.n.z * u.v.z);
                    if (speed < EPS || ahead < -1e-9) continue;
                    const tau = Math.max(0, ahead / speed);
                    if (best && tau >= best.tau - 1e-12) continue;
                    const x = at(u, tau), p0 = at(s, tau), p1 = at(e, tau);
                    const along = f.dir.x * (x.x - p0.x) + f.dir.z * (x.z - p0.z), span = f.dir.x * (p1.x - p0.x) + f.dir.z * (p1.z - p0.z);
                    if (along < -1e-7 || along > span + 1e-7) continue;
                    best = { tau, kind: 'SPLIT', li, i, j };
                }
            }
        });
        if (!best) { loops.forEach(loop => loop.forEach(die)); break; }
        loops.forEach(loop => loop.forEach(v => { v.p = at(v, best.tau); }));
        time += best.tau;
        const loop = loops[best.li], n = loop.length;
        if (best.kind === 'EDGE') {
            const u = loop[best.i], w = loop[(best.i + 1) % n];
            die(u); die(w);
            const x = make({ x: (u.p.x + w.p.x) / 2, z: (u.p.z + w.p.z) / 2 }, u.eL, w.eR);
            const rest = loop.filter(v => v !== u && v !== w);
            rest.splice(best.i < n - 1 ? best.i : 0, 0, x);
            loops[best.li] = rest;
        } else {
            const u = loop[best.i], s = loop[best.j], e = loop[(best.j + 1) % n];
            die(u);
            const x1 = make(u.p, u.eL, s.eR), x2 = make(u.p, s.eR, u.eR);
            const walk = (from, to) => { const out = []; for (let k = from; k !== to; k = (k + 1) % n) out.push(loop[k]); out.push(loop[to]); return out; };
            const A = [...walk(loop.indexOf(e), (best.i + n - 1) % n), x1];
            const B = [...walk((best.i + 1) % n, best.j), x2];
            loops.splice(best.li, 1, A, B);
        }
    }
    return { polygon, lines, arcs: arcs.filter(([p, q]) => Math.hypot(q.x - p.x, q.z - p.z) > NODE) };
}

/**
 * Połacie: [{ edge, polygon }] – obszar każdego boku ograniczony tym bokiem i krawędziami szkieletu
 * (wielokąt prosty, nie zawsze wypukły), wnętrzem po lewej.
 */
export function skeletonFaces(points) {
    const { polygon, lines, arcs } = straightSkeleton(points);
    if (!lines.length) return [];
    const nodes = [], find = p => {
        let k = nodes.findIndex(q => Math.hypot(q.x - p.x, q.z - p.z) < 1e-5);
        if (k < 0) { k = nodes.length; nodes.push({ x: p.x, z: p.z }); }
        return k;
    };
    const segments = [...polygon.map((p, i) => [p, polygon[(i + 1) % polygon.length], i]), ...arcs.map(([p, q]) => [p, q, -1])];
    const half = new Map(); // "a>b" -> krawędź boku (indeks albo -1)
    for (const [p, q, edge] of segments) {
        const a = find(p), b = find(q);
        if (a === b) continue;
        if (!half.has(`${a}>${b}`) || edge >= 0) half.set(`${a}>${b}`, edge);
        if (!half.has(`${b}>${a}`)) half.set(`${b}>${a}`, -1);
    }
    const out = new Map();
    for (const key of half.keys()) {
        const [a, b] = key.split('>').map(Number);
        (out.get(a) || out.set(a, []).get(a)).push(b);
    }
    const angle = (a, b) => Math.atan2(nodes[b].z - nodes[a].z, nodes[b].x - nodes[a].x);
    for (const [a, list] of out) list.sort((p, q) => angle(a, p) - angle(a, q));
    const next = (a, b) => { // wnętrze po lewej: na końcu skręcamy najbardziej w lewo, czyli poprzednia krawędź przed powrotną
        const list = out.get(b), k = list.indexOf(a);
        return list[(k + list.length - 1) % list.length];
    };
    const used = new Set(), faces = [];
    polygon.forEach((_, edge) => {
        const start = [...half].find(([, e]) => e === edge)?.[0];
        if (!start || used.has(start)) return;
        let [a, b] = start.split('>').map(Number);
        const ring = [];
        for (let guard = 0; guard < 4 * half.size; guard++) {
            used.add(`${a}>${b}`);
            ring.push(nodes[a]);
            const c = next(a, b);
            [a, b] = [b, c];
            if (`${a}>${b}` === start) break;
        }
        if (ring.length >= 3 && signedArea(ring) > 1e-9) faces.push({ edge, polygon: ring.map(p => ({ ...p })) });
    });
    return faces;
}

/** Wielokąt prosty (wnętrze po lewej) jako wielokąty wypukłe: trójkąty z obcinania uszu, potem łączone, póki zostają wypukłe. */
export function convexParts(points) {
    const poly = normalizeOutline(points);
    if (poly.length <= 3) return poly.length === 3 ? [poly] : [];
    const cross = (a, b, c) => (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x);
    const inTriangle = (p, a, b, c) => cross(a, b, p) > 1e-12 && cross(b, c, p) > 1e-12 && cross(c, a, p) > 1e-12;
    const idx = poly.map((_, i) => i), tris = [];
    for (let guard = 0; idx.length > 3 && guard < poly.length * poly.length; guard++) {
        let cut = false;
        for (let k = 0; k < idx.length; k++) {
            const [ia, ib, ic] = [idx[(k + idx.length - 1) % idx.length], idx[k], idx[(k + 1) % idx.length]];
            const [a, b, c] = [poly[ia], poly[ib], poly[ic]];
            if (cross(a, b, c) <= 1e-12) continue;
            if (idx.some(m => m !== ia && m !== ib && m !== ic && inTriangle(poly[m], a, b, c))) continue;
            tris.push([ia, ib, ic]);
            idx.splice(k, 1);
            cut = true;
            break;
        }
        if (!cut) break;
    }
    if (idx.length === 3) tris.push([...idx]);
    // Łączenie sąsiednich części przez wspólną przekątną, jeśli wynik jest wypukły.
    let parts = tris.map(t => [...t]);
    const convex = ids => ids.every((_, k) => cross(poly[ids[(k + ids.length - 1) % ids.length]], poly[ids[k]], poly[ids[(k + 1) % ids.length]]) >= -1e-12);
    for (let merged = true; merged;) {
        merged = false;
        outer: for (let p = 0; p < parts.length; p++) for (let q = p + 1; q < parts.length; q++) {
            const A = parts[p], B = parts[q];
            for (let i = 0; i < A.length; i++) {
                const a = A[i], b = A[(i + 1) % A.length], j = B.indexOf(b);
                if (j < 0 || B[(j + 1) % B.length] !== a) continue;
                const ring = [];
                for (let k = 0; k <= i; k++) ring.push(A[k]);
                for (let k = 2; k < B.length; k++) ring.push(B[(j + k) % B.length]);
                for (let k = i + 1; k < A.length; k++) ring.push(A[k]);
                if (!convex(ring)) continue;
                parts[p] = ring;
                parts.splice(q, 1);
                merged = true;
                break outer;
            }
        }
    }
    return parts.map(ids => ids.map(i => ({ ...poly[i] })));
}
