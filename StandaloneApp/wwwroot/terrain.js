// Teren ze spadkiem: powierzchnia rozpięta na rzędnych w punktach (siatka trójkątów Delaunaya).
// Czyste funkcje bez DOM i Three.js (testy: tests/terrain.test.mjs).
//
// projectData.outdoor.levels: [{ id, x, z, y }], y to rzędna względem ±0,00 w metrach.
// Daleko od punktów teren jest przedłużony do narożników kwadratu o boku 2 * reach, które mają
// rzędną najbliższego punktu, więc powierzchnia jest określona wszędzie i jest płaska na każdym trójkącie.

const EPS = 1e-9;

/** Trójkąty Delaunaya (Bowyer–Watson) dla punktów { x, z }: tablica trójek indeksów. */
export function delaunay(points) {
    const n = points.length;
    if (n < 3) return [];
    const xs = points.map(p => p.x), zs = points.map(p => p.z);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minZ = Math.min(...zs), maxZ = Math.max(...zs);
    const size = Math.max(maxX - minX, maxZ - minZ, 1) * 20, cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
    const all = [...points, { x: cx - size, z: cz - size }, { x: cx + size, z: cz - size }, { x: cx, z: cz + size }];
    const circle = (a, b, c) => {
        const [A, B, C] = [all[a], all[b], all[c]], d = 2 * (A.x * (B.z - C.z) + B.x * (C.z - A.z) + C.x * (A.z - B.z));
        if (Math.abs(d) < EPS) return { x: 0, z: 0, r: Infinity };
        const a2 = A.x * A.x + A.z * A.z, b2 = B.x * B.x + B.z * B.z, c2 = C.x * C.x + C.z * C.z;
        const x = (a2 * (B.z - C.z) + b2 * (C.z - A.z) + c2 * (A.z - B.z)) / d, z = (a2 * (C.x - B.x) + b2 * (A.x - C.x) + c2 * (B.x - A.x)) / d;
        return { x, z, r: (A.x - x) ** 2 + (A.z - z) ** 2 };
    };
    let tris = [{ v: [n, n + 1, n + 2], c: circle(n, n + 1, n + 2) }];
    for (let i = 0; i < n; i++) {
        const p = all[i], bad = tris.filter(t => (p.x - t.c.x) ** 2 + (p.z - t.c.z) ** 2 < t.c.r * (1 + 1e-9));
        const edges = new Map();
        for (const t of bad) for (let k = 0; k < 3; k++) {
            const a = t.v[k], b = t.v[(k + 1) % 3], key = a < b ? `${a},${b}` : `${b},${a}`;
            edges.set(key, edges.has(key) ? null : [a, b]);
        }
        tris = tris.filter(t => !bad.includes(t));
        for (const e of edges.values()) if (e) tris.push({ v: [e[0], e[1], i], c: circle(e[0], e[1], i) });
    }
    return tris.filter(t => t.v.every(v => v < n)).map(t => {
        const [a, b, c] = t.v, A = all[a], B = all[b], C = all[c];
        return (B.x - A.x) * (C.z - A.z) - (B.z - A.z) * (C.x - A.x) > 0 ? [a, b, c] : [a, c, b]; // zawsze w tę samą stronę
    }).filter(([a, b, c]) => Math.abs((all[b].x - all[a].x) * (all[c].z - all[a].z) - (all[b].z - all[a].z) * (all[c].x - all[a].x)) > 1e-6);
}

/**
 * Powierzchnia terenu z rzędnych albo null, gdy nie ma żadnej.
 * { points, triangles, heightAt(x, z), clip(polygon), contours(step), range }
 */
export function terrainSurface(levels, reach = 250) {
    const given = (levels || []).filter(l => [l.x, l.z, l.y].every(Number.isFinite));
    if (!given.length) return null;
    const nearest = (x, z) => given.reduce((best, l) => (l.x - x) ** 2 + (l.z - z) ** 2 < (best.x - x) ** 2 + (best.z - z) ** 2 ? l : best);
    const corners = [[-reach, -reach], [reach, -reach], [reach, reach], [-reach, reach]].map(([x, z]) => ({ x, z, y: nearest(x, z).y, isCorner: true }));
    // Dwa punkty w jednym miejscu dałyby trójkąt bez pola: zostaje ostatnio wpisany
    const unique = [];
    for (const l of given) {
        const same = unique.findIndex(u => Math.hypot(u.x - l.x, u.z - l.z) < 0.01);
        if (same >= 0) unique[same] = l; else unique.push(l);
    }
    const points = [...corners, ...unique.filter(l => Math.abs(l.x) < reach && Math.abs(l.z) < reach).map(l => ({ x: l.x, z: l.z, y: l.y }))];
    const triangles = delaunay(points).map(v => {
        const [A, B, C] = v.map(i => points[i]);
        // Płaszczyzna y = a x + b z + c przez trzy wierzchołki
        const det = (B.x - A.x) * (C.z - A.z) - (C.x - A.x) * (B.z - A.z);
        const a = ((B.y - A.y) * (C.z - A.z) - (C.y - A.y) * (B.z - A.z)) / det, b = ((C.y - A.y) * (B.x - A.x) - (B.y - A.y) * (C.x - A.x)) / det;
        return { v, a, b, c: A.y - a * A.x - b * A.z, isInner: v.every(i => !points[i].isCorner),
            minX: Math.min(A.x, B.x, C.x), maxX: Math.max(A.x, B.x, C.x), minZ: Math.min(A.z, B.z, C.z), maxZ: Math.max(A.z, B.z, C.z) };
    });
    const inside = (t, x, z) => {
        if (x < t.minX - 1e-7 || x > t.maxX + 1e-7 || z < t.minZ - 1e-7 || z > t.maxZ + 1e-7) return false;
        return t.v.every((i, k) => {
            const p = points[i], q = points[t.v[(k + 1) % 3]];
            return (q.x - p.x) * (z - p.z) - (q.z - p.z) * (x - p.x) >= -1e-7;
        });
    };
    let last = triangles[0];
    const heightAt = (x, z) => {
        x = Math.max(-reach, Math.min(reach, x));
        z = Math.max(-reach, Math.min(reach, z));
        const t = last && inside(last, x, z) ? last : triangles.find(t => inside(t, x, z)) || last;
        last = t;
        return t.a * x + t.b * z + t.c;
    };

    /** Wypukły wielokąt [[x, z], ...] pocięty po trójkątach: kawałki [[x, z, y], ...], każdy płaski. */
    const clip = polygon => {
        const xs = polygon.map(p => p[0]), zs = polygon.map(p => p[1]);
        const box = { minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) };
        const pieces = [];
        for (const t of triangles) {
            if (t.maxX < box.minX || t.minX > box.maxX || t.maxZ < box.minZ || t.minZ > box.maxZ) continue;
            let poly = polygon;
            for (let k = 0; k < 3 && poly.length; k++) {
                const p = points[t.v[k]], q = points[t.v[(k + 1) % 3]];
                const side = ([x, z]) => (q.x - p.x) * (z - p.z) - (q.z - p.z) * (x - p.x);
                const out = [];
                poly.forEach((cur, i) => {
                    const prev = poly[(i + poly.length - 1) % poly.length], sc = side(cur), sp = side(prev);
                    if (sc >= 0) {
                        if (sp < 0) out.push(cross(prev, cur, sp, sc));
                        out.push(cur);
                    } else if (sp >= 0) out.push(cross(prev, cur, sp, sc));
                });
                poly = out;
            }
            if (poly.length >= 3 && Math.abs(polygonArea(poly)) > 1e-8) pieces.push(poly.map(([x, z]) => [x, z, t.a * x + t.b * z + t.c]));
        }
        return pieces;
    };

    /** Warstwice co step metrów w obrębie punktów: [{ y, lines: [[[x, z], [x, z]], ...] }]. */
    const contours = step => {
        const inner = triangles.filter(t => t.isInner);
        if (!inner.length || !(step > 0)) return [];
        const ys = inner.flatMap(t => t.v.map(i => points[i].y)), result = [];
        for (let y = Math.ceil(Math.min(...ys) / step - 1e-9) * step; y <= Math.max(...ys) + 1e-9; y += step) {
            const level = Math.round(y * 1000) / 1000, lines = [];
            for (const t of inner) {
                const hits = [];
                for (let k = 0; k < 3; k++) {
                    const p = points[t.v[k]], q = points[t.v[(k + 1) % 3]];
                    if ((p.y - level) * (q.y - level) < 0 || (p.y === level && q.y !== level)) {
                        const s = (level - p.y) / (q.y - p.y);
                        hits.push([p.x + (q.x - p.x) * s, p.z + (q.z - p.z) * s]);
                    }
                }
                if (hits.length === 2) lines.push(hits);
            }
            if (lines.length) result.push({ y: level, lines });
        }
        return result;
    };

    const inner = unique.map(l => l.y);
    return { points, triangles, heightAt, clip, contours, range: [Math.min(...inner), Math.max(...inner)] };
}

const cross = (a, b, sa, sb) => {
    const s = sa / (sa - sb);
    return [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s];
};

export const polygonArea = poly => poly.reduce((s, p, i) => {
    const q = poly[(i + 1) % poly.length];
    return s + p[0] * q[1] - q[0] * p[1];
}, 0) / 2;

/** Krok warstwic dobrany do różnicy wysokości: około 5–15 linii. */
export function contourStep([low, high]) {
    const span = high - low;
    return [0.1, 0.25, 0.5, 1, 2].find(step => span / step <= 15) ?? 5;
}

/** Rzędna z przecinkiem i znakiem, jak na mapach: +0,35, −1,20, ±0,00. */
export function levelLabel(y) {
    const v = Math.round(y * 100) / 100;
    return v === 0 ? '±0,00' : `${v > 0 ? '+' : '−'}${Math.abs(v).toFixed(2).replace('.', ',')}`;
}
