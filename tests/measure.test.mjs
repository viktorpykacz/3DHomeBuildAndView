import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clearSpan, dimensionDrawing, dimensionOffset, formatLength, insideWall, lockToAxis, measureBetween, measureText, snapToGeometry, wallCorners } from '../StandaloneApp/wwwroot/measure.js';

const p = (x, y, z) => ({ x, y, z });
const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} ≠ ${b}`);
/** Plan: 100 pikseli na metr, widok z góry. */
const plan = q => ({ x: q.x * 100, y: q.z * 100, w: 1 });
const wall = (x1, z1, x2, z2, thickness = 0.2) => ({ start: { x: x1, z: z1 }, end: { x: x2, z: z2 }, thickness });

test('narożnik wygrywa z krawędzią, nawet gdy krawędź jest bliżej', () => {
    const found = snapToGeometry({ cursor: { x: 8, y: 1 }, project: plan, points: [p(0, 0, 0)], segments: [[p(0, 0, 0), p(5, 0, 0)]] });
    assert.deepEqual(found, { p: p(0, 0, 0), kind: 'POINT' });
});

test('na krawędzi bez punktu początkowego liczy się miejsce pod kursorem', () => {
    const found = snapToGeometry({ cursor: { x: 250, y: 6 }, project: plan, segments: [[p(0, 0, 0), p(5, 0, 0)]] });
    assert.equal(found.kind, 'EDGE');
    near(found.p.x, 2.5);
    near(found.p.z, 0);
});

test('drugi punkt na przeciwnej ścianie trafia dokładnie naprzeciw pierwszego', () => {
    const found = snapToGeometry({ cursor: { x: 207, y: 398 }, project: plan, from: p(2, 0, 0), segments: [[p(0, 2.7, 4), p(5, 2.7, 4)]] });
    assert.equal(found.kind, 'FOOT');
    near(found.p.x, 2);
    near(measureBetween(p(2, 0, 0), found.p, 'PLAN').total, 4);
});

test('poza tolerancją nic nie przyciąga, a zasłonięty punkt jest pomijany', () => {
    const geometry = { project: plan, points: [p(0, 0, 0), p(0.05, 0, 0)] };
    assert.equal(snapToGeometry({ ...geometry, cursor: { x: 40, y: 0 } }), null);
    assert.equal(snapToGeometry({ ...geometry, cursor: { x: 0, y: 0 }, isVisible: q => q.x > 0 }).p.x, 0.05);
});

test('w perspektywie punkt na krawędzi leży pod kursorem, także na odcinku biegnącym w głąb', () => {
    const project = q => q.z <= 0 ? null : { x: 500 * q.x / q.z, y: 500 * q.y / q.z, w: q.z };
    const found = snapToGeometry({ cursor: { x: 250, y: 0 }, project, segments: [[p(1, 0, 1), p(1, 0, 10)]] });
    near(found.p.z, 2, 1e-6);
    assert.equal(snapToGeometry({ cursor: { x: 250, y: 0 }, project, segments: [[p(1, 0, -1), p(1, 0, 10)]] }), null);
});

test('Shift zostawia tylko odległość wzdłuż dłuższej osi', () => {
    assert.deepEqual(lockToAxis(p(1, 0, 1), p(4, 0, 1.4), [p(1, 0, 0), p(0, 0, 1)]), p(4, 0, 1));
    assert.deepEqual(lockToAxis(p(1, 0, 1), p(1.1, 2, 1), [p(1, 0, 0), p(0, 1, 0)]), p(1, 2, 1));
});

test('odległość: plan pomija wysokość, widok ściany głębokość, 3D podaje poziom i pion', () => {
    const a = p(0, 0, 0), b = p(3, 2, 4);
    near(measureBetween(a, b, 'PLAN').total, 5);
    near(measureBetween(a, b, 'WALL', p(1, 0, 0)).total, Math.hypot(3, 2));
    const all = measureBetween(a, b);
    assert.equal(measureText(all), '5,39 m (poziom 5,00 m, pion 2,00 m)');
    assert.equal(measureText(measureBetween(a, p(0, 2.75, 0))), '2,75 m');
    assert.equal(formatLength(0.1249), '0,12 m');
});

test('linia wymiarowa przechodzi przez wskazane miejsce po obu stronach', () => {
    for (const [a, b] of [[{ x: 0, z: 0 }, { x: 4, z: 0 }], [{ x: 1, z: 5 }, { x: 1, z: 2 }], [{ x: 0, z: 0 }, { x: 3, z: 4 }]]) {
        for (const pt of [{ x: 2, z: 3 }, { x: -2, z: -1 }]) {
            const offset = dimensionOffset(a, b, pt), { line: [c, d], length } = dimensionDrawing({ a, b, offset });
            near(((pt.x - c.x) * (d.z - c.z) - (pt.z - c.z) * (d.x - c.x)) / length, 0, 1e-3);
            near(Math.hypot(d.x - c.x, d.z - c.z), length);
        }
    }
});

test('napis czyta się od dołu albo od prawej, niezależnie od kolejności punktów', () => {
    const angleOf = (x, z) => dimensionDrawing({ a: { x: 0, z: 0 }, b: { x, z }, offset: 0.5 });
    near(angleOf(3, 0).angle, 0);
    near(angleOf(-3, 0).angle, 0);
    near(angleOf(0, 3).angle, Math.PI / 2);
    near(angleOf(0, -3).angle, Math.PI / 2);
    assert.ok(Math.abs(angleOf(-3, -3).angle) < Math.PI / 2);
});

test('wymiary w świetle ścian liczą się od lica do lica', () => {
    const walls = [wall(0, 0, 5, 0), wall(5, 0, 5, 4, 0.4), wall(5, 4, 0, 4), wall(0, 4, 0, 0)];
    const span = clearSpan(walls, 2, 1);
    near(span.x1 - span.x0, 4.7);
    near(span.z1 - span.z0, 3.8);
    assert.equal(clearSpan(walls, 5, 2), null, 'punkt w ścianie');
    assert.equal(clearSpan(walls, 7, 2), null, 'poza domem');
    assert.equal(clearSpan(walls.slice(1), 2, 1), null, 'brak ściany z jednej strony');
});

test('pokój w kształcie L ma wymiary w miejscu wskazania, a skośna ściana skraca pomiar', () => {
    const walls = [wall(0, 0, 6, 0), wall(6, 0, 6, 2), wall(6, 2, 3, 2), wall(3, 2, 3, 5), wall(3, 5, 0, 5), wall(0, 5, 0, 0)];
    near(clearSpan(walls, 1, 1).x1, 5.9);
    near(clearSpan(walls, 1, 4).x1, 2.9);
    const slanted = clearSpan([...walls, wall(0, 3, 3, 6, 0.2)], 1, 1);
    near(slanted.z1, 4 - 0.1 * Math.SQRT2);
});

test('ścianka dochodząca do boku innej ściany ma dwa narożniki na jej licu', () => {
    const walls = [{ ...wall(0, 0, 6, 0, 0.4), height: 2.7 }, { ...wall(2, 0, 2, 4, 0.1), height: 2.5 }];
    const found = wallCorners(walls).map(c => [c.x, c.z, c.height].map(v => +v.toFixed(3))).sort((a, b) => a[0] - b[0]);
    assert.deepEqual(found, [[1.95, 0.2, 2.5], [2.05, 0.2, 2.5]]);
    assert.ok(insideWall(walls, 1.95, 0.1), 'koniec ścianki w murze');
    assert.ok(!insideWall(walls, 1.95, 0.2), 'narożnik na licu');
});

test('narożnik dwóch ścian ma punkt po stronie wewnętrznej', () => {
    const walls = [{ ...wall(0, 0, 5, 0), height: 2.7 }, { ...wall(0, 0, 0, 5), height: 2.7 }];
    assert.ok(wallCorners(walls).some(c => Math.abs(c.x - 0.1) < 1e-6 && Math.abs(c.z - 0.1) < 1e-6));
});
