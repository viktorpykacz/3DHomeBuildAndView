import test from 'node:test';
import assert from 'node:assert/strict';
import { straightSkeleton, skeletonFaces, convexParts, signedArea, edgeLine, offsetOutline, normalizeOutline } from '../StandaloneApp/wwwroot/skeleton.js';

const near = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) < tol, `${a} ≠ ${b}`);
const P = list => list.map(([x, z]) => ({ x, z }));
const area = faces => faces.reduce((s, f) => s + signedArea(f.polygon), 0);

/** Wysokość punktu na połaci = odległość od prostej jej boku; w węzłach wszystkie połacie muszą się zgadzać. */
function heightAt(faces, polygon, x, z) {
    const inside = (poly) => poly.every((p, i) => { const q = poly[(i + 1) % poly.length]; return (q.x - p.x) * (z - p.z) - (q.z - p.z) * (x - p.x) >= -1e-9; });
    for (const f of faces) for (const part of convexParts(f.polygon)) {
        if (inside(part)) { const l = edgeLine(polygon, f.edge); return l.n.x * x + l.n.z * z - l.d; }
    }
    return null;
}

function checkConsistent(points) {
    const faces = skeletonFaces(points), polygon = normalizeOutline(points);
    near(area(faces), signedArea(polygon), 1e-6);
    assert.equal(faces.length, polygon.length, 'jedna połać na bok');
    const heights = new Map();
    for (const f of faces) {
        const l = edgeLine(polygon, f.edge);
        for (const p of f.polygon) {
            const h = l.n.x * p.x + l.n.z * p.z - l.d, key = `${p.x.toFixed(4)},${p.z.toFixed(4)}`;
            assert.ok(h > -1e-6, `ujemna wysokość ${h}`);
            if (heights.has(key)) near(heights.get(key), h, 1e-5); else heights.set(key, h);
        }
        const parts = convexParts(f.polygon);
        near(parts.reduce((s, q) => s + signedArea(q), 0), signedArea(f.polygon), 1e-6);
    }
    return { faces, polygon };
}

test('prostokąt: cztery połacie, kalenica w połowie szerokości', () => {
    const { faces, polygon } = checkConsistent(P([[0, 0], [10, 0], [10, 6], [0, 6]]));
    near(heightAt(faces, polygon, 5, 3), 3);
    near(heightAt(faces, polygon, 1, 3), 1);
    const ridge = straightSkeleton(polygon).arcs.find(([p, q]) => Math.abs(p.z - 3) < 1e-9 && Math.abs(q.z - 3) < 1e-9);
    assert.ok(ridge && Math.abs(Math.abs(ridge[1].x - ridge[0].x) - 4) < 1e-9);
});

test('L o bokach prostopadłych: jak dach z prostokątów', () => {
    const { faces, polygon } = checkConsistent(P([[0, 0], [10, 0], [10, 4], [4, 4], [4, 10], [0, 10]]));
    near(heightAt(faces, polygon, 7, 2), 2);
    near(heightAt(faces, polygon, 3, 3), 1);
    near(heightAt(faces, polygon, 2, 8), 2);
});

test('wielokąt wypukły ze skośnymi bokami: wysokość to odległość od najbliższej prostej boku', () => {
    const pts = P([[0, 0], [9, 0], [11, 4], [7, 8], [1, 7]]);
    const { faces, polygon } = checkConsistent(pts);
    for (const [x, z] of [[3, 2], [5, 4], [8, 5], [2, 6], [9, 2]]) {
        const expected = Math.min(...polygon.map((_, i) => { const l = edgeLine(polygon, i); return l.n.x * x + l.n.z * z - l.d; }));
        near(heightAt(faces, polygon, x, z), expected, 1e-6);
    }
});

test('obrysy wklęsłe ze ściętym narożnikiem, skośnym skrzydłem i w kształcie U', () => {
    checkConsistent(P([[0, 0], [12, 0], [12, 5], [6, 5], [3, 8], [0, 8]]));
    checkConsistent(P([[0, 0], [10, 0], [10, 4], [6, 4], [8, 10], [4, 11], [0, 4]]));
    checkConsistent(P([[0, 0], [12, 0], [12, 10], [8, 10], [8, 4], [4, 4], [4, 10], [0, 10]]));
    checkConsistent(P([[0, 0], [8, -2], [14, 3], [9, 4], [10, 9], [2, 8]]));
    checkConsistent(P([[0, 0], [10, 0], [10, 3], [11, 4], [11, 6], [10, 7], [10, 9], [0, 9]])); // wykusz
});

test('H: dwa wklęsłe narożniki spotykają się w jednym punkcie', () => {
    const { faces, polygon } = checkConsistent(P([[0, 0], [3, 0], [3, 4], [7, 4], [7, 0], [10, 0], [10, 10], [7, 10], [7, 6], [3, 6], [3, 10], [0, 10]]));
    near(heightAt(faces, polygon, 5, 5), 1);
    near(heightAt(faces, polygon, 1.5, 8), 1.5);
});

test('kolejność wierzchołków zgodna z ruchem wskazówek zegara daje te same połacie', () => {
    const cw = P([[0, 0], [0, 6], [10, 6], [10, 0]]);
    near(area(skeletonFaces(cw)), 60);
});

test('odsunięcie obrysu na zewnątrz zachowuje kąty', () => {
    const out = offsetOutline(normalizeOutline(P([[0, 0], [10, 0], [10, 6], [0, 6]])), 0.5);
    near(signedArea(out), 11 * 7);
});
