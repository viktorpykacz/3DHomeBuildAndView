import test from 'node:test';
import assert from 'node:assert/strict';
import { maximalRects, ridgeHeight, roofFaces, visibleRoofPieces, undersideAt, roofLines, eaveRuns, polygonArea, soffits } from '../StandaloneApp/wwwroot/roof.js';

const L = [{ x0: 0, z0: 0, x1: 10, z1: 4 }, { x0: 0, z0: 4, x1: 4, z1: 10 }];
const poly = (rects, extra = {}) => ({ id: 'p', type: 'POLY', rects, x0: 0, z0: 0, x1: 10, z1: 10, ridge: 'X', pitch: 45, eave: 3, overhang: 0, thickness: 0.3, ...extra });
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ≠ ${b}`);

test('maximalRects: prostokąt i L', () => {
    assert.deepEqual(maximalRects([{ x0: 0, z0: 0, x1: 10, z1: 6 }]), [{ x0: 0, z0: 0, x1: 10, z1: 6 }]);
    const rects = maximalRects(L);
    assert.equal(rects.length, 2);
    assert.ok(rects.some(r => r.x1 === 10 && r.z1 === 4) && rects.some(r => r.x1 === 4 && r.z1 === 10));
});

test('maximalRects: U ma trzy prostokąty', () => {
    const U = [{ x0: 0, z0: 0, x1: 12, z1: 4 }, { x0: 0, z0: 4, x1: 4, z1: 10 }, { x0: 8, z0: 4, x1: 12, z1: 10 }];
    assert.equal(maximalRects(U).length, 3);
});

test('dach POLY na L: wysokość to odległość w metryce maksimum od obrysu', () => {
    const roof = poly(L), faces = roofFaces([roof]);
    near(ridgeHeight(roof), 5);
    // skrzydło poziome: kalenica z = 2
    near(undersideAt(faces, 7, 2).top, 5);
    // narożnik wewnętrzny (kosz): punkt (3,3) jest 1 m od wklęsłego narożnika
    near(undersideAt(faces, 3, 3).top, 4);
    // przy okapie
    near(undersideAt(faces, 9, 0.5).top, 3.5);
    near(undersideAt(faces, 2, 9.5).top, 3.5);
});

test('dach POLY na L: widoczne kawałki pokrywają obrys raz', () => {
    const pieces = visibleRoofPieces([poly(L)]);
    const area = pieces.reduce((s, p) => s + polygonArea(p.polygon), 0);
    near(area, 64);
});

test('dach POLY na L: rynny tworzą obwód, linie mają kosz', () => {
    const pieces = visibleRoofPieces([poly(L)]);
    const runs = eaveRuns(pieces);
    near(runs.reduce((s, r) => s + r.length, 0), 40);
    const lines = roofLines(pieces);
    const valley = lines.some(([p, q]) => [p, q].some(v => Math.abs(v.x - 4) < 1e-6 && Math.abs(v.z - 4) < 1e-6) && Math.abs(Math.abs(q.x - p.x) - Math.abs(q.z - p.z)) < 1e-6);
    assert.ok(valley, 'brak kosza z narożnika wewnętrznego');
});

test('dach POLY z okapem: okap niżej o okap × spadek', () => {
    const faces = roofFaces([poly(L, { overhang: 0.5 })]);
    near(undersideAt(faces, 5, -0.4).top, 3 - 0.4);
    near(undersideAt(faces, 7, 2).top, 5);
});

test('dach POLY na L: podbitka ma pole obrysu po odsunięciu minus obrys', () => {
    const s = soffits(visibleRoofPieces([poly(L, { overhang: 0.5 })]));
    const total = s.reduce((sum, x) => sum + polygonArea(x.polygon), 0);
    assert.ok(Math.abs(total - (20 + 4 * 0.25)) < 1e-6, `${total}`); // obwód 40 × 0,5 + (5 wypukłych − 1 wklęsły) × 0,25
});

// Obrys ze ścianą pod kątem: prostokąt 10 × 6 ze ściętym narożnikiem.
const SKEW = [{ x: 0, z: 0 }, { x: 10, z: 0 }, { x: 10, z: 3 }, { x: 7, z: 6 }, { x: 0, z: 6 }];
const skewRoof = extra => poly([], { outline: SKEW, x1: 10, z1: 6, ...extra });

test('dach POLY z obrysu skośnego: wysokość, kalenica i pole', () => {
    const roof = skewRoof(), faces = roofFaces([roof]);
    near(ridgeHeight(roof), 6);
    near(undersideAt(faces, 4, 3).top, 6);        // kalenica w połowie szerokości
    near(undersideAt(faces, 2, 0.5).top, 3.5);    // przy okapie
    near(undersideAt(faces, 7, 4).top, 3 + 2 / Math.SQRT2); // najbliżej ściana pod kątem x + z = 13
    const pieces = visibleRoofPieces([roof]);
    near(pieces.reduce((s, p) => s + polygonArea(p.polygon), 0), 60 - 4.5);
    assert.ok(faces.every(f => f.polygon.length >= 3 && typeof f.a === 'number'));
});

test('dach POLY z obrysu skośnego: okap, rynny i linie', () => {
    const roof = skewRoof({ overhang: 0.5 });
    const faces = roofFaces([roof]);
    near(undersideAt(faces, 5, -0.4).top, 3 - 0.4);
    const runs = eaveRuns(visibleRoofPieces([roof]));
    const perimeter = 10 + 3 + 3 * Math.SQRT2 + 7 + 6;
    assert.ok(runs.reduce((s, r) => s + r.length, 0) > perimeter, 'rynny dookoła okapu');
    const lines = roofLines(visibleRoofPieces([roof]));
    assert.ok(lines.length >= 5, 'narożniki i kalenica');
});

test('dach POLY: obrys z punktów o bokach prostopadłych równa się dachowi z prostokątów', () => {
    const outline = [{ x: 0, z: 0 }, { x: 10, z: 0 }, { x: 10, z: 4 }, { x: 4, z: 4 }, { x: 4, z: 10 }, { x: 0, z: 10 }];
    const a = roofFaces([poly(L)]), b = roofFaces([poly([], { outline })]);
    for (const [x, z] of [[7, 2], [3, 3], [2, 9.5], [1, 1], [9, 3.5], [2, 6]]) near(undersideAt(a, x, z).top, undersideAt(b, x, z).top);
});
