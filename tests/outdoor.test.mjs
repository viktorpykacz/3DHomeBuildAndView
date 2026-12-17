import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../StandaloneApp/wwwroot/outdoor.js', import.meta.url), 'utf8');
const { groundAround, groundHatch, groundLevel, groundStorey, hasTerrain, openSpans, plinth, plinthArea } =
    await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);

const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
const floors = (...levels) => levels.map(elevationY => ({ elevationY }));

test('projekt bez ustawionego terenu ma go równo z podłogą i nie ma cokołu', () => {
    assert.equal(hasTerrain({}), false);
    assert.equal(groundLevel({}), 0);
    assert.deepEqual(plinth(floors(0, 3), 0, 0.22), { index: 0, height: 0, isBuilt: false });
});

test('poziom terenu jest ograniczony, a zła wartość oznacza brak', () => {
    assert.equal(groundLevel({ outdoor: { ground: -0.3 } }), -0.3);
    assert.equal(groundLevel({ outdoor: { ground: -9 } }), -1.5);
    assert.equal(groundLevel({ outdoor: { ground: 2 } }), 0);
    assert.equal(groundLevel({ outdoor: { ground: 'x' } }), 0);
    assert.equal(groundLevel({ outdoor: { ground: null } }), 0);
});

test('cokół jest pod parterem; niższy od płyty podłogi nie potrzebuje osobnej bryły', () => {
    const high = plinth(floors(0, 3.24), -0.3, 0.22);
    assert.equal(high.index, 0);
    near(high.height, 0.3);
    assert.equal(high.isBuilt, true);
    assert.equal(plinth(floors(0, 3.24), -0.15, 0.22).isBuilt, false);
});

test('nad piwnicą cokół jest pod parterem i obejmuje tylko strop', () => {
    const p = plinth(floors(-2.8, 0, 3), -0.3, 0.3);
    assert.deepEqual([p.index, p.isBuilt], [1, false]);
    const edges = [{ x0: 0, z0: 0, x1: 10, z1: 0 }];
    near(plinthArea(edges, p), 3);
    near(plinthArea(edges, plinth(floors(0), -0.5, 0.22)), 5);
});

test('sam dom pod ziemią albo wysoko nad nią nie ma kondygnacji na terenie', () => {
    assert.equal(groundStorey(floors(-3), 0), -1);
    assert.equal(groundStorey(floors(3), 0), -1);
    assert.equal(groundStorey([], 0), -1);
    assert.equal(plinth(floors(3), 0, 0.22).height, 0);
});

test('grunt otacza dom, a pod nim go nie ma', () => {
    const house = [{ x0: -2, z0: -1, x1: 2, z1: 1 }, { x0: 0, z0: 1, x1: 2, z1: 3 }];
    const rects = groundAround(house, 10), contains = (x, z) => rects.filter(r => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1).length;
    near(rects.reduce((s, r) => s + (r.x1 - r.x0) * (r.z1 - r.z0), 0), 400 - 8 - 4);
    assert.deepEqual([contains(1, 0), contains(1, 2), contains(-1, 2), contains(9, 9)], [0, 0, 1, 1]);
    assert.equal(groundAround([], 5).length, 1);
});

test('linia terenu omija dom i ma kreski tylko pod sobą', () => {
    assert.deepEqual(openSpans(0, 10, [[6, 8], [2, 4], [3, 5]]), [[0, 2], [5, 6], [8, 10]]);
    assert.deepEqual(openSpans(0, 10, [[-1, 11]]), []);
    assert.deepEqual(openSpans(0, 1, []), [[0, 1]]);
    const hatch = groundHatch([[0, 1]], -0.3);
    assert.equal(hatch.length, 3);
    assert.ok(hatch.every(([p, q]) => p.y < q.y && q.y === -0.3 && q.u <= 1));
});
