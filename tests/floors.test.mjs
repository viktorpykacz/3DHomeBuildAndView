import test from 'node:test';
import assert from 'node:assert/strict';
import { bandCells, floorFootprint, outerWalls, outerOutlines, alignToFloor, snapToWallFaces, slabThickness, createFloor, nextFloorElevation, sortFloors, guessFloorFromFileName, balconyDirection, railingEdges
} from '../StandaloneApp/wwwroot/floors.js';

const wall = (x1, z1, x2, z2, thickness = 0.4) => ({ id: `${x1},${z1},${x2},${z2}`, start: { x: x1, z: z1 }, end: { x: x2, z: z2 }, thickness, height: 2.75, openings: [] });
const loop = (pts, t) => pts.map((p, i) => wall(...p, ...pts[(i + 1) % pts.length], t));
const near = (a, b, eps = 0.01) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

const L_SHAPE = loop([[0, 0], [10, 0], [10, 6], [4, 6], [4, 12], [0, 12]]);

test('strop domu w kształcie L nie wypełnia prostokąta', () => {
    const f = floorFootprint(L_SHAPE);
    near(f.area, 10.4 * 6.4 + 4.4 * 6);
    assert.ok(f.contains(2, 10));
    assert.ok(!f.contains(8, 10));
});

test('prostokąty stropu pokrywają dokładnie jego powierzchnię', () => {
    const f = floorFootprint(L_SHAPE);
    near(f.rects.reduce((s, r) => s + (r.x1 - r.x0) * (r.z1 - r.z0), 0), f.area);
    near(f.edges.reduce((s, e) => s + Math.hypot(e.x1 - e.x0, e.z1 - e.z0), 0), 2 * (10.4 + 12.4));
});

test('otwór w stropie zmniejsza powierzchnię i dodaje krawędzie', () => {
    const f = floorFootprint(L_SHAPE, [{ x0: 3, z0: 4, x1: 1, z1: 1 }]);
    near(f.area, 10.4 * 6.4 + 4.4 * 6 - 6);
    assert.ok(!f.contains(2, 2));
    near(f.edges.reduce((s, e) => s + Math.hypot(e.x1 - e.x0, e.z1 - e.z0), 0), 2 * (10.4 + 12.4) + 10);
});

test('niedomknięty obrys: strop pod całym zakresem ścian', () => {
    const f = floorFootprint([wall(0, 0, 10, 0), wall(0, 0, 0, 6)]);
    assert.equal(f.closed, false);
    assert.ok(f.contains(5, 3));
});

test('strop nie wystaje za wolny koniec ściany', () => {
    const f = floorFootprint([...L_SHAPE, wall(10, 0, 13, 0)]);
    assert.ok(f.contains(12.95, 0));
    assert.ok(!f.contains(13.05, 0));
});

test('brak ścian: brak stropu', () => assert.equal(floorFootprint([]).area, 0));

test('mała szczelina w narożniku nie otwiera obrysu', () => {
    const f = floorFootprint([wall(0, 0, 9.8, 0), wall(10, 0.1, 10, 6), wall(10, 6, 0, 6), wall(0, 6, 0, 0)]);
    assert.equal(f.closed, true);
});

test('ściany pod kątem 45°', () => {
    const f = floorFootprint(loop([[0, 0], [5, 5], [0, 10], [-5, 5]]));
    assert.equal(f.closed, true);
    near(f.area, (Math.SQRT2 * 5 + 0.4) ** 2, 2);
    assert.ok(!f.contains(4, 1));
});

test('ściany zewnętrzne: bez działowych i bez otworów', () => {
    const inner = wall(0, 6, 4, 6, 0.12);
    const out = outerWalls([...L_SHAPE, inner]);
    assert.equal(out.length, 6);
    assert.ok(!out.some(w => w.id === inner.id));
});

test('wyrównanie do piętra niżej odzyskuje przesunięcie', () => {
    const upper = loop([[0, 0], [10, 0], [10, 6], [0, 6]]).map(w => wall(w.start.x - 1.3, w.start.z + 0.7, w.end.x - 1.3, w.end.z + 0.7));
    const a = alignToFloor(upper, L_SHAPE);
    near(a.dx, 1.3); near(a.dz, -0.7);
    assert.equal(a.confident, true);
});

test('wyrównanie nie rusza rzutu, który już pasuje', () => {
    const a = alignToFloor(L_SHAPE, L_SHAPE);
    assert.deepEqual([a.dx, a.dz, a.confident], [0, 0, true]);
});

test('rzuty bez wspólnych ścian: brak przesunięcia i brak pewności', () => {
    const a = alignToFloor(loop([[0, 0], [3.1, 0], [3.1, 2.3], [0, 2.3]]), loop([[0, 0], [20, 0], [20, 13], [0, 13]]));
    assert.deepEqual([a.dx, a.dz, a.confident], [0, 0, false]);
});

test('narożnik otworu przyciąga się do lica ściany', () => {
    const p = snapToWallFaces({ x: 0.31, z: 3.02 }, L_SHAPE);
    near(p.x, 0.2); near(p.z, 3.0);
});

test('strop wypełnia przestrzeń między kondygnacjami', () => {
    const floors = [{ elevationY: 0, defaultHeight: 2.75 }, { elevationY: 3.24, defaultHeight: 2.5 }, { elevationY: 5.74, defaultHeight: 2.5 }];
    near(slabThickness(floors, 0), 0.22);
    near(slabThickness(floors, 1), 0.49);
    near(slabThickness(floors, 2), 0.22); // piętro tuż nad ścianami
});

test('nowe piętro stoi nad ostatnim, a piwnica trafia na początek', () => {
    const floors = [createFloor({ id: 'a', name: 'Parter' })];
    near(nextFloorElevation(floors), 3.05);
    const p = { floors: [floors[0], createFloor({ id: 'b', name: 'Piwnica', elevationY: -2.8 })], activeFloorIndex: 0 };
    sortFloors(p);
    assert.deepEqual(p.floors.map(f => f.id), ['b', 'a']);
    assert.equal(p.activeFloorIndex, 1);
});

test('piętro docelowe z nazwy pliku', () => {
    const one = [{ name: 'Parter' }], two = [{ name: 'Parter' }, { name: 'Piętro 1' }];
    assert.equal(guessFloorFromFileName('RZUT PARTERU.pdf', two, 1), 0);
    assert.equal(guessFloorFromFileName('RZUT PODDASZA.pdf', one, 0), 'new');
    assert.equal(guessFloorFromFileName('RZUT PODDASZA.pdf', two, 0), 1);
    assert.equal(guessFloorFromFileName('rzut piętra.pdf', two, 0), 1);
    assert.equal(guessFloorFromFileName('A-01.pdf', two, 1), 1);
});

// Balkon nad kotłownią: z lewej ściana lukarny, od południa przedłużona ściana domu
const BALCONY = { x0: 3.9, z0: -7.03, x1: 5.94, z1: -0.75 };
const BALCONY_WALLS = [
    { start: { x: 3.68, z: -0.43 }, end: { x: 3.68, z: -6.81 }, thickness: 0.44, height: 2.75 },
    { start: { x: 3.68, z: -0.53 }, end: { x: 7.1, z: -0.53 }, thickness: 0.44, height: 2.75 }
];

test('balustrada tylko na krawędziach bez ściany', () => {
    const edges = railingEdges(BALCONY, BALCONY_WALLS);
    assert.deepEqual(edges.map(e => e.side).sort(), ['E', 'N']);
    assert.deepEqual(edges.find(e => e.side === 'N'), { x0: 3.9, z0: -7.03, x1: 5.94, z1: -7.03, side: 'N' });
});

test('balustrada: krótsza ściana, murek i sąsiedni balkon', () => {
    const short = [{ ...BALCONY_WALLS[0], end: { x: 3.68, z: -4 } }];
    const west = railingEdges(BALCONY, short).find(e => e.side === 'W');
    assert.ok(Math.abs(west.z1 - -4.22) < 1e-6 && west.z0 === -7.03);
    assert.equal(railingEdges(BALCONY, BALCONY_WALLS.map(w => ({ ...w, height: 0.5 }))).length, 4);
    const next = { x0: 5.94, z0: -7.03, x1: 8, z1: -0.75 };
    assert.ok(!railingEdges(BALCONY, BALCONY_WALLS, [next]).some(e => e.side === 'E'));
});

test('otwór wychodzący na balkon', () => {
    const [wall] = BALCONY_WALLS;
    assert.equal(balconyDirection(wall, { dist: 2.58 }, { x: 1, z: 0 }, [BALCONY]), 1);
    assert.equal(balconyDirection(wall, { dist: 2.58 }, { x: -1, z: 0 }, [BALCONY]), -1);
    assert.equal(balconyDirection(wall, { dist: 2.58 }, { x: 1, z: 0 }, []), 0);
});

const ring = (pts, thickness = 0.3) => pts.map((p, i) => {
    const q = pts[(i + 1) % pts.length];
    return { id: `w${i}`, start: { x: p[0], z: p[1] }, end: { x: q[0], z: q[1] }, thickness, height: 2.7, openings: [] };
});

test('outerOutlines: prostokąt po zewnętrznych licach', () => {
    const [outline] = outerOutlines(ring([[0, 0], [10, 0], [10, 6], [0, 6]]));
    assert.equal(outline.length, 4);
    const xs = outline.map(p => p.x), zs = outline.map(p => p.z);
    assert.deepEqual([Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)], [-0.15, 10.15, -0.15, 6.15]);
});

test('outerOutlines: ściana pod kątem, ściana działowa i ściany w jednej linii', () => {
    const walls = ring([[0, 0], [5, 0], [10, 0], [10, 3], [7, 6], [0, 6]]);
    walls.push({ id: 'p', start: { x: 5, z: 0 }, end: { x: 5, z: 6 }, thickness: 0.12, height: 2.7, openings: [] });
    const [outline, other] = outerOutlines(walls);
    assert.equal(other, undefined);
    assert.equal(outline.length, 5, JSON.stringify(outline));
    // narożnik przy skośnej ścianie leży na odsuniętej o 0,15 m prostej x + z = 13
    const onSkew = outline.filter(q => q.x > 6.5 && q.z > 2.5);
    assert.equal(onSkew.length, 2);
    for (const p of onSkew) assert.ok(Math.abs((p.x + p.z - 13) / Math.SQRT2 - 0.15) < 1e-3, JSON.stringify(p));
});

test('outerOutlines: dwa budynki, ściany niezamknięte', () => {
    const two = [...ring([[0, 0], [6, 0], [6, 6], [0, 6]]), ...ring([[10, 0], [16, 0], [16, 4], [13, 7], [10, 4]]).map(w => ({ ...w, id: `b${w.id}` }))];
    const outlines = outerOutlines(two);
    assert.deepEqual(outlines.map(o => o.length).sort(), [4, 5]);
    assert.deepEqual(outerOutlines(ring([[0, 0], [10, 0], [10, 6], [0, 6]]).slice(0, 3)), []);
});

const faceOf = (w, normal, rank = 0, ranges = [[-Infinity, Infinity]]) => {
    const length = Math.hypot(w.end.x - w.start.x, w.end.z - w.start.z);
    return { start: w.start, dir: { x: (w.end.x - w.start.x) / length, z: (w.end.z - w.start.z) / length }, normal, length, half: w.thickness / 2, rank, ranges: () => ranges };
};

test('pas stropu należy do ściany pod nim, a bez niej do ściany nad nim', () => {
    const edge = { x0: -0.2, z0: 6.2, x1: 10.2, z1: 6.2, nx: 0, nz: 1 };
    const below = faceOf(wall(6, 6.004, 0, 6.004), { x: 0, z: 1 }), above = faceOf(wall(0, 6, 10, 6), { x: 0, z: 1 }, 1);
    const cells = bandCells([edge], [above, below]);
    assert.deepEqual(cells.map(c => c.face), [below, above]);
    near(cells[0].x0, -0.2);
    near(cells[0].x1, 6.35, 0.001); // lico w narożniku wychodzi poza oś
    near(cells[1].x1, 10.2);
    near(cells[0].u0, 6.2); // ściana biegnie w przeciwną stronę niż krawędź
    near(cells[1].u1, 10.2);
});

test('pas stropu: dwie ściany w linii dzielą się na styku, lico od środka i ściana cofnięta nie pasują', () => {
    const edge = { x0: 0, z0: 0.2, x1: 10, z1: 0.2, nx: 0, nz: 1 };
    const a = faceOf(wall(0, 0, 4, 0), { x: 0, z: 1 }), b = faceOf(wall(4, 0, 10, 0), { x: 0, z: 1 });
    const cells = bandCells([edge], [a, b]);
    assert.deepEqual(cells.map(c => c.face), [a, b]);
    near(cells[0].x1, 4, 0.001);
    assert.deepEqual(bandCells([edge], [faceOf(wall(0, 0, 10, 0), { x: 0, z: -1 }), faceOf(wall(0, -2, 10, -2), { x: 0, z: 1 })]).map(c => c.face), [null]);
    const partly = bandCells([edge], [faceOf(wall(0, 0, 10, 0), { x: 0, z: 1 }, 0, [[3, Infinity]])]); // do 3 m stoi przed nią inna część domu
    assert.deepEqual(partly.map(c => !!c.face), [false, true]);
    near(partly[1].x0, 3);
});

test('pas stropu sięga do końca lica ściany, które w narożniku wychodzi poza jej oś', () => {
    const edge = { x0: 0, z0: 0.2, x1: 10, z1: 0.2, nx: 0, nz: 1 };
    const a = { ...faceOf(wall(0, 0, 7, 0), { x: 0, z: 1 }), from: 0, to: 7.22 }, b = { ...faceOf(wall(7, 0, 10, 0), { x: 0, z: 1 }), from: 0.22, to: 3 };
    const cells = bandCells([edge], [b, a]);
    assert.deepEqual(cells.map(c => c.face), [a, b]);
    near(cells[0].x1, 7.22, 0.001);
});

test('pas stropu nad czołem ściany: każda połowa należy do swojego lica, najpierw ściana pod stropem', () => {
    const edge = { x0: 10, z0: -0.2, x1: 10, z1: 0.2, nx: 1, nz: 0 };
    const w = wall(0, 0, 10, 0), front = faceOf(w, { x: 0, z: 1 }), back = faceOf(w, { x: 0, z: -1 });
    const cells = bandCells([edge], [faceOf(w, { x: 0, z: 1 }, 1), front, back]);
    assert.deepEqual(cells.map(c => [c.face, c.isCap]), [[back, true], [front, true]]);
    near(cells[0].z1, 0);
    near(cells[1].z1, 0.2);
    cells.forEach(c => near(c.u0, 10));
    assert.deepEqual(bandCells([{ ...edge, nx: -1 }], [front, back]).map(c => c.face), [null]); // czoło patrzy w drugą stronę
});
