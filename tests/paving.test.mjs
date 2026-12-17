import test from 'node:test';
import assert from 'node:assert/strict';
import { areaShape, convexPieces, isSimple, kerbStrips, outsideSpans, pavingLayout, pavingTotals, piecesArea, roundCorners, stitchPieces, subtractPieces } from '../StandaloneApp/wwwroot/paving.js';

const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} ≠ ${b}`);
const pts = (...list) => list.map(([x, z]) => ({ x, z }));
const rect = (x0, z0, x1, z1) => pts([x0, z0], [x1, z0], [x1, z1], [x0, z1]);
const area = (points, more = {}) => ({ id: 'a', kind: 'AREA', points, finish: { id: 'paver' }, ...more });
const path = (points, width, more = {}) => ({ id: 'p', kind: 'PATH', points, width, finish: { id: 'gravel' }, ...more });
const isConvex = p => p.every((a, i) => { const b = p[(i + 1) % p.length], c = p[(i + 2) % p.length]; return (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) > -1e-9; });

test('pole w kształcie L dzieli się na części wypukłe bez zmiany powierzchni', () => {
    for (const points of [[[0, 0], [6, 0], [6, 2], [2, 2], [2, 5], [0, 5]], [[0, 5], [2, 5], [2, 2], [6, 2], [6, 0], [0, 0]]]) {
        const pieces = convexPieces(points);
        near(piecesArea(pieces), 18);
        assert.ok(pieces.every(isConvex));
        assert.ok(pieces.length <= 3);
    }
});

test('pole o przecinających się bokach jest odrzucane', () => {
    assert.equal(isSimple([[0, 0], [2, 2], [2, 0], [0, 2]]), false);
    assert.match(areaShape(area(pts([0, 0], [2, 2], [2, 0], [0, 2]))).error, /przecinają/);
    assert.match(areaShape(area(pts([0, 0], [2, 0]))).error, /za małe/);
    assert.equal(areaShape(area(rect(0, 0, 2, 2))).error, undefined);
});

test('zaokrąglone narożniki odejmują od kwadratu tyle, ile wynika z promienia', () => {
    const shape = areaShape(area(rect(0, 0, 4, 4), { round: 1 }));
    near(piecesArea(shape.pieces), 16 - (4 - Math.PI), 0.02);
    // Za duży promień maleje do połowy boku, więc z kwadratu robi się koło
    near(piecesArea(areaShape(area(rect(0, 0, 4, 4), { round: 9 })).pieces), Math.PI * 4, 0.08);
    assert.deepEqual(roundCorners([[0, 0], [1, 0]], 1, false), [[0, 0], [1, 0]]);
});

test('zaokrąglenie wklęsłego narożnika dodaje powierzchnię', () => {
    const l = pts([0, 0], [6, 0], [6, 3], [3, 3], [3, 6], [0, 6]), sharp = piecesArea(areaShape(area(l)).pieces), round = piecesArea(areaShape(area(l, { round: 1 })).pieces);
    near(round, sharp - 4 * (1 - Math.PI / 4), 0.02); // 5 narożników wypukłych odejmuje, jeden wklęsły dodaje
});

test('nawierzchnia nie wchodzi pod dom', () => {
    const house = [{ x0: 2, z0: 2, x1: 8, z1: 6 }, { x0: 2, z0: 6, x1: 5, z1: 9 }];
    const [l] = pavingLayout([area(rect(0, 0, 10, 10))], house);
    near(l.size, 100 - 24 - 9);
    near(pavingLayout([area(rect(3, 3, 4, 4))], house)[0].size, 0);
    assert.equal(pavingLayout([area(rect(8, 2, 12, 6))], house)[0].pieces.length, 1); // samo stykanie niczego nie dzieli
});

test('powierzchnia wspólna dwóch pól liczy się raz, dla pola na wierzchu', () => {
    const low = area(rect(0, 0, 5, 4)), top = area(pts([3, 1], [7, 1], [5, 6]), { id: 'b' });
    const [a, b] = pavingLayout([low, top]);
    near(b.size, 10);
    const union = a.size + b.size, grid = 0.02;
    let cells = 0;
    const inTop = (x, z) => z > 1 && 2.5 * (x - 3) > z - 1 && -2.5 * (x - 7) > z - 1;
    for (let x = grid / 2; x < 8; x += grid) for (let z = grid / 2; z < 7; z += grid) if ((x < 5 && z < 4) || inTop(x, z)) cells++;
    near(union, cells * grid * grid, 0.05);
    near(pavingLayout([top, low]).reduce((s, l) => s + l.size, 0), union, 1e-6);
});

test('prosta ścieżka i ścieżka z narożnikiem mają powierzchnię z długości i szerokości', () => {
    near(piecesArea(areaShape(path(pts([0, 0], [5, 0]), 1.2)).pieces), 6);
    near(piecesArea(areaShape(path(pts([0, 0], [5, 0], [5, 5]), 1)).pieces), 10);
    const curved = areaShape(path(pts([0, 0], [5, 0], [5, 5]), 1, { round: 2 }));
    near(piecesArea(curved.pieces), 6 + Math.PI, 0.02);
    assert.ok(curved.pieces.every(isConvex));
});

test('ścieżka przecinająca samą siebie nie liczy skrzyżowania podwójnie', () => {
    near(piecesArea(areaShape(path(pts([0, 0], [6, 0], [6, 3], [3, 3], [3, -3]), 1)).pieces), 18 - 1);
});

test('zbyt ostry skręt ścieżki daje komunikat', () => {
    assert.match(areaShape(path(pts([0, 0], [5, 0], [0, 0.3]), 2)).error, /za ostro/);
    assert.equal(areaShape(path(pts([0, 0], [0.4, 0], [0.4, 0.4]), 1.5, { round: 2 })).error !== undefined, true);
});

test('opaska biegnie wokół domu w kształcie L i leży pod innymi polami', () => {
    const house = [{ x0: 0, z0: 0, x1: 10, z1: 5 }, { x0: 0, z0: 5, x1: 4, z1: 8 }], strip = { id: 's', kind: 'STRIP', width: 0.5, finish: { id: 'gravel' }, kerb: true };
    const [only] = pavingLayout([strip], house);
    near(only.size, 36 * 0.5 + 4 * 0.25); // obwód 36 m, w narożach wypukłych dochodzi po 0,25 m², a we wklęsłym ubywa
    near(only.kerbLength, 40);
    const [low, drive] = pavingLayout([area(rect(10, 1, 14, 4)), strip], house);
    assert.equal(low.area, strip);
    near(drive.size, 12);
    near(low.size, only.size - 1.5);
    near(low.kerbLength, 37);
    assert.deepEqual(pavingLayout([strip], [])[0].pieces, []);
});

test('krawężnik omija ścianę domu i nie powtarza się na wspólnej krawędzi', () => {
    const house = [{ x0: 0, z0: 0, x1: 10, z1: 5 }];
    near(pavingLayout([area(rect(10, 1, 14, 4), { kerb: true })], house)[0].kerbLength, 11);
    const two = pavingLayout([area(rect(0, 10, 4, 14), { kerb: true }), area(rect(4, 10, 8, 14), { id: 'b', kerb: true })]);
    near(two[0].kerbLength + two[1].kerbLength, 28);
    near(pavingLayout([area(rect(0, 10, 4, 14), { kerb: true }), area(rect(4, 10, 8, 14), { id: 'b' })])[0].kerbLength, 16);
    near(pavingLayout([path(pts([0, 0], [6, 0], [6, 3], [3, 3], [3, -3]), 1, { kerb: true })])[0].kerbLength, 2 * 18 - 4);
    near(pavingLayout([path(pts([0, 10], [5, 10]), 1, { kerb: true })])[0].kerbLength, 10); // na końcach ścieżki go nie ma
});

test('odcinek poza wielokątami', () => {
    assert.deepEqual(outsideSpans([[0, 0.5], [10, 0.5]], [[[2, 0], [4, 0], [4, 1], [2, 1]]]), [[[0, 0.5], [2, 0.5]], [[4, 0.5], [10, 0.5]]]);
    assert.deepEqual(outsideSpans([[0, 0], [10, 0]], []), [[[0, 0], [10, 0]]]);
});

test('wierzchołki sąsiednich części trafiają na wspólne boki', () => {
    const pieces = subtractPieces([[[0, 0], [6, 0], [6, 6], [0, 6]]], [[[2, 2], [4, 2], [4, 4], [2, 4]]]), stitched = stitchPieces(pieces);
    near(piecesArea(stitched), 32);
    const all = stitched.flat();
    for (const p of stitched) p.forEach((a, i) => {
        const b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        assert.ok(!all.some(q => { const t = ((q[0] - a[0]) * (b[0] - a[0]) + (q[1] - a[1]) * (b[1] - a[1])) / l; return t > 1e-3 && t < l - 1e-3 && Math.abs((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0])) / l < 1e-6; }));
    });
});

test('suma utwardzonych i zielonych', () => {
    const layout = pavingLayout([area(rect(0, 0, 4, 4), { kerb: true }), area(rect(6, 0, 8, 4), { id: 'b', finish: { id: 'lawn' } })]);
    const totals = pavingTotals(layout, f => f.id === 'lawn');
    near(totals.hard, 16); near(totals.green, 8); near(totals.kerb, 16);
});

test('krawężnik skręca na narożniku bez szczelin i zachodzenia', () => {
    const square = [[0, 0], [2, 0], [2, 2], [0, 2]].map((p, i, all) => [p, all[(i + 1) % 4]]), strips = kerbStrips(square, 0.1);
    near(piecesArea(strips), 4 - 1.8 * 1.8);
    strips[0][2].forEach((v, i) => near(v, [1.9, 0.1][i]));
    near(piecesArea(kerbStrips([[[0, 0], [2, 0]]], 0.1)), 0.2);
});
