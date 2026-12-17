import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultRisers, defaultWinders, recognizeStairs, stairFromCorners, stairLayout, stairTreads, treadHeightAt } from '../StandaloneApp/wwwroot/stairs.js';

const near = (a, b, eps = 0.01) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
const area = p => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a.x * b.z - b.x * a.z; }, 0)) / 2;
const U = { x0: 0, z0: 0, x1: 2.3, z1: 2.77, shape: 'U', entry: 'N', turn: 'RIGHT', winders: 5, turnDepth: 1.15, risers: 18 };

test('liczba podniesień i stopni zabiegowych', () => {
    assert.equal(defaultRisers(3.15), 18);
    assert.equal(defaultWinders(18), 5);
    assert.equal(defaultWinders(17), 6);
});

test('schody proste: równe stopnie rosnące od wejścia', () => {
    const s = { x0: 0, z0: 0, x1: 1, z1: 4, shape: 'STRAIGHT', entry: 'S', risers: 17 };
    const treads = stairTreads(s, 3.4);
    assert.equal(treads.length, 16);
    near(treadHeightAt(treads, 0.5, 3.9), 0.2);
    near(treadHeightAt(treads, 0.5, 0.1), 3.2);
    assert.equal(treadHeightAt(treads, 1.5, 2), null);
});

test('schody dwubiegowe zabiegowe wypełniają prostokąt bez nakładania', () => {
    const treads = stairTreads(U, 3.24);
    assert.equal(treads.length, 17);
    near(treads.reduce((s, t) => s + area(t.polygon), 0), 2.3 * 2.77);
    near(treads[0].y, 0.18);
    near(stairLayout(U).going, 0.27);
});

test('skręt w prawo: pierwszy bieg po lewej ręce wchodzącego', () => {
    const treads = stairTreads(U, 3.24); // wejście od N, lewa ręka to większe x
    near(treadHeightAt(treads, 2, 0.1), 0.18);
    near(treadHeightAt(treads, 0.3, 0.1), 17 * 0.18);
    near(treadHeightAt(stairTreads({ ...U, turn: 'LEFT' }, 3.24), 0.3, 0.1), 0.18);
});

test('spocznik to jeden stopień na całą szerokość', () => {
    const treads = stairTreads({ ...U, winders: 0, risers: 16 }, 2.8);
    assert.equal(treads.length, 15);
    near(Math.max(...treads.map(t => area(t.polygon))), 2.3 * 1.15);
});

test('obrys z dwóch kliknięć: pierwsze wskazuje wejście', () => {
    assert.equal(stairFromCorners({ x: 0, z: 4 }, { x: 1, z: 0 }, 'STRAIGHT').entry, 'S');
    assert.equal(stairFromCorners({ x: 0, z: 1 }, { x: 4, z: 0 }, 'STRAIGHT').entry, 'W');
});

// Rysunek: oś Y w górę, skala 1
const seg = (x1, z1, x2, z2) => ({ x1, y1: -z1, x2, y2: -z2 });
const plan = (segments, name = 'A_schody wewn') => recognizeStairs({ layers: [{ name, segments }], scale: 1, cx: 0, cy: 0 });
const flight = (xa, xb, z0, n) => Array.from({ length: n + 1 }, (_, i) => seg(xa, z0 + i * 0.27, xb, z0 + i * 0.27));
const turnZ = 6 * 0.27;
const U_PLAN = [
    ...flight(0, 1.15, 0, 6), ...flight(1.15, 2.3, 0, 6),
    seg(0, turnZ + 1.15, 2.3, turnZ + 1.15),
    ...[36, 72, 108, 144].map(a => a * Math.PI / 180).map(a => {
        const t = Math.min(1.15 / Math.abs(Math.cos(a)), 1.15 / Math.sin(a));
        return seg(1.15, turnZ, 1.15 + Math.cos(a) * t, turnZ + Math.sin(a) * t);
    }),
    seg(0.575, 0, 0, 0.27) // grot strzałki na końcu lewego biegu
];

test('rzut: schody zabiegowe z liczbą stopni i kierunkiem', () => {
    const { stairs, partial } = plan(U_PLAN);
    assert.equal(stairs.length, 1);
    assert.equal(partial, false);
    const [s] = stairs;
    assert.deepEqual([s.shape, s.entry, s.turn, s.winders, s.risers, s.uncertain], ['U', 'N', 'RIGHT', 5, 18, false]);
    near(s.z1, 2.77);
});

test('rzut obrócony o 90° daje te same schody', () => {
    const turned = U_PLAN.map(s => ({ x1: s.y1, y1: -s.x1, x2: s.y2, y2: -s.x2 }));
    const [s] = plan(turned).stairs;
    assert.deepEqual([s.shape, s.turn, s.winders, s.risers], ['U', 'RIGHT', 5, 18]);
});

test('rzut: przecięty bieg nie daje schodów', () => {
    assert.deepEqual(plan(flight(0, 1.15, 0, 5)), { stairs: [], partial: true });
});

test('rzut: długi bieg to schody proste', () => {
    const { stairs } = plan(flight(0, 1, 0, 15));
    assert.deepEqual([stairs[0].shape, stairs[0].risers, stairs[0].uncertain], ['STRAIGHT', 16, true]);
});

test('schody zewnętrzne i inne warstwy są pomijane', () => {
    assert.equal(plan(U_PLAN, 'A_tarasy i schody zewn').stairs.length, 0);
    assert.equal(plan(U_PLAN, 'A_sciany').stairs.length, 0);
});
