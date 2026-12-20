import test from 'node:test';
import assert from 'node:assert/strict';
import { FROST_ZONES, foundationLayout, lintelLength, lintelSchedule, readFoundation } from '../StandaloneApp/wwwroot/foundations.js';

const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} ≠ ${b}`);
const rect = (w, d, t = 0.24) => [[0, 0, w, 0], [w, 0, w, d], [w, d, 0, d], [0, d, 0, 0]].map(([x0, z0, x1, z1]) => ({ start: { x: x0, z: z0 }, end: { x: x1, z: z1 }, thickness: t }));

test('ławy pod ścianami nośnymi: głębokość przemarzania, objętości po osiach', () => {
    const walls = [...rect(10, 8), { start: { x: 5, z: 0 }, end: { x: 5, z: 8 }, thickness: 0.12 }];
    const f = foundationLayout(walls, { floorLevel: 0, slab: 0.3, ground: -0.3, zone: 2 });
    assert.equal(f.runs.length, 4, 'działowa 12 cm bez ławy');
    near(f.bottom, -0.3 - FROST_ZONES[2]);
    near(f.top, f.bottom + 0.4);
    near(f.length, 36);
    near(f.footingVolume, 36 * 0.6 * 0.4);
    near(f.wallArea, 36 * (-0.3 - f.top));
    near(f.wallVolume, f.wallArea * 0.24);
    near(f.depth, 1.0);
});

test('piwnica: ława pod płytą, bez ściany fundamentowej', () => {
    const f = foundationLayout(rect(6, 6, 0.3), { floorLevel: -2.6, slab: 0.3, ground: 0, width: 0.8 });
    near(f.bottom, -2.9 - 0.4);
    near(f.wallArea, 0);
    assert.ok(f.runs.every(r => r.footingWidth === 0.8));
});

test('ława co najmniej 10 cm szersza od ściany z każdej strony', () => {
    const f = foundationLayout(rect(5, 5, 0.5), { width: 0.3 });
    assert.ok(f.runs.every(r => Math.abs(r.footingWidth - 0.7) < 1e-9));
});

test('ustawienia fundamentów w granicach', () => {
    assert.deepEqual(readFoundation({ width: 5, height: 0.01, zone: 7 }), { width: 1.5, height: 0.2, zone: 2 });
    assert.deepEqual(readFoundation(null), { width: 0.6, height: 0.4, zone: 2 });
});

test('nadproża: oparcie 15 cm na nośnej, 10 cm na działowej, długości co 25 cm', () => {
    near(lintelLength(0.9, 0.24), 1.25);
    near(lintelLength(1.2, 0.24), 1.5);
    near(lintelLength(0.8, 0.12), 1.0);
    near(lintelLength(1.0, 0.12), 1.25);
    const rows = lintelSchedule([
        { width: 0.9, thickness: 0.24 }, { width: 0.9, thickness: 0.24 }, { width: 0.8, thickness: 0.12 }, { width: 1.5, thickness: 0.24, toRoof: true }
    ]);
    assert.deepEqual(rows.map(r => [r.length, r.thickness, r.count, r.bearing]), [[1.25, 0.24, 2, true], [1, 0.12, 1, false]]);
});
