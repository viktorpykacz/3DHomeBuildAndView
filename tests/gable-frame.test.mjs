import test from 'node:test';
import assert from 'node:assert/strict';
import { frameSolid, readFrame } from '../StandaloneApp/wwwroot/gable-frame.js';

const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

const signedArea = pts => pts.reduce((s, p, i) => {
    const q = pts[(i + 1) % pts.length];
    return s + p.s * q.y - q.s * p.y;
}, 0) / 2;

const ROOF_X = { id: 'rx', type: 'GABLE', x0: 0, z0: 0, x1: 20, z1: 8, ridge: 'X', pitch: 45, eave: 5, overhang: 0.5, thickness: 0.3 };
const ROOF_Z = { id: 'rz', type: 'GABLE', x0: 0, z0: 0, x1: 8, z1: 20, ridge: 'Z', pitch: 45, eave: 5, overhang: 0.5, thickness: 0.3 };

test('readFrame: wartości domyślne, przycinanie zakresów, finish i błędne dane', () => {
    assert.equal(readFrame(null), null);
    assert.equal(readFrame(undefined), null);
    assert.equal(readFrame({}), null);
    assert.equal(readFrame({ end: 2 }), null);
    assert.equal(readFrame({ end: -1 }), null);
    assert.equal(readFrame({ end: '0' }), null);
    assert.equal(readFrame({ end: 0, depth: 0 }), null);
    assert.equal(readFrame({ end: 1, depth: -0.4 }), null);

    // Wartości domyślne przy braku lub nieliczbie
    assert.deepEqual(readFrame({ end: 0 }), { end: 0, depth: 0.25, width: 0.6, band: 0.45 });
    assert.deepEqual(
        readFrame({ end: 1, depth: 'abc', width: NaN, band: null }),
        { end: 1, depth: 0.25, width: 0.6, band: 0.45 }
    );

    // Przycinanie: depth 0.05..1.5, width 0.1..2, band 0.1..2
    assert.deepEqual(
        readFrame({ end: 0, depth: 0.01, width: 0.02, band: -1 }),
        { end: 0, depth: 0.05, width: 0.1, band: 0.1 }
    );
    assert.deepEqual(
        readFrame({ end: 1, depth: 4, width: 5, band: 3.2 }),
        { end: 1, depth: 1.5, width: 2, band: 2 }
    );

    // Zachowanie finish tylko wtedy, gdy była podana
    const withFinish = readFrame({ end: 0, depth: 0.4, width: 0.5, band: 0.35, finish: { id: 'plaster', color: '#26292e' } });
    assert.deepEqual(withFinish, {
        end: 0, depth: 0.4, width: 0.5, band: 0.35,
        finish: { id: 'plaster', color: '#26292e' }
    });
    assert.equal(Object.hasOwn(readFrame({ end: 0 }), 'finish'), false);
});

test('frameSolid: dach 20 x 8 m, 45°, eave 5, grubość 0,3 — oba kierunki kalenicy, oba szczyty, narożniki i pola policzone ręcznie', () => {
    // Ręczny rachunek dla W = 8 (s: 0..8, sm = 4), pitch = 45° (tan = 1, sec = sqrt(2)), eave = 5, thickness = 0.3,
    // base = 0, depth = 0.25, width = 0.6, band = 0.45:
    // vt = 0.3 * sqrt(2), vb = 0.45 * sqrt(2)
    // yEave = 5 - 0.3 * sqrt(2)
    // yRidge = 9 - 0.3 * sqrt(2)
    // yCorner = 5 - 0.3 * sqrt(2) + 0.6 - 0.45 * sqrt(2) = 5.6 - 0.75 * sqrt(2)
    // yInnerRidge = 9 - 0.75 * sqrt(2)
    // Pole wielokąta (przód):
    //   zewnętrzny pięciokąt: 8 * (5 - 0.3*sqrt(2)) + 8 * 4 / 2 = 56 - 2.4 * sqrt(2)
    //   wewnętrzny pięciokąt (szer. 6.8): 6.8 * (5.6 - 0.75*sqrt(2)) + 6.8 * 3.4 / 2 = 49.64 - 5.1 * sqrt(2)
    //   różnica = 6.36 + 2.7 * sqrt(2)
    // Powierzchnie boczne przy depth = 0.25:
    //   2 boki zewnętrzne słupków: 2 * (5 - 0.3*sqrt(2)) * 0.25 = 2.5 - 0.15 * sqrt(2)
    //   2 boki wewnętrzne słupków: 2 * (5.6 - 0.75*sqrt(2)) * 0.25 = 2.8 - 0.375 * sqrt(2)
    //   2 spody pasów (dł. 3.4 * sqrt(2) każdy): 2 * 3.4 * sqrt(2) * 0.25 = 1.7 * sqrt(2)
    //   razem area = (6.36 + 2.7*sqrt(2)) + (5.3 + 1.175*sqrt(2)) = 11.66 + 3.875 * sqrt(2)
    const sq2 = Math.SQRT2;
    const expectedPoints = [
        { s: 0, y: 0 },
        { s: 0.6, y: 0 },
        { s: 0.6, y: 5.6 - 0.75 * sq2 },
        { s: 4, y: 9 - 0.75 * sq2 },
        { s: 7.4, y: 5.6 - 0.75 * sq2 },
        { s: 7.4, y: 0 },
        { s: 8, y: 0 },
        { s: 8, y: 5 - 0.3 * sq2 },
        { s: 4, y: 9 - 0.3 * sq2 },
        { s: 0, y: 5 - 0.3 * sq2 }
    ];
    const expectedFrontArea = 6.36 + 2.7 * sq2;
    const expectedTotalArea = 11.66 + 3.875 * sq2;

    for (const [roof, axis] of [[ROOF_X, 'X'], [ROOF_Z, 'Z']]) {
        for (const [end, expFrom, expTo] of [[0, -0.25, 0], [1, 20, 20.25]]) {
            const solid = frameSolid(roof, { end }, 0);
            assert.ok(solid, `${axis} end=${end}`);
            assert.equal(solid.end, end);
            assert.equal(solid.axis, axis);
            assert.ok(solid.from < solid.to);
            near(solid.from, expFrom);
            near(solid.to, expTo);
            assert.equal(solid.outline.length, 10);

            // Brak powtórzeń punktów i stały kierunek obiegu
            const keys = new Set(solid.outline.map(p => `${p.s.toFixed(6)},${p.y.toFixed(6)}`));
            assert.equal(keys.size, 10);
            const polyArea = signedArea(solid.outline);
            assert.ok(Math.abs(polyArea) > 0);
            near(Math.abs(polyArea), expectedFrontArea);
            near(solid.area, expectedTotalArea);

            for (let i = 0; i < 10; i++) {
                near(solid.outline[i].s, expectedPoints[i].s);
                near(solid.outline[i].y, expectedPoints[i].y);
            }
        }
    }

    // Podniesiona podstawa base = 1.2 zmniejsza przód o 2 * 0.6 * 1.2, a 4 pionowe boki słupków o 4 * 1.2 * 0.25
    const raised = frameSolid(ROOF_X, { end: 0 }, 1.2);
    near(Math.abs(signedArea(raised.outline)), expectedFrontArea - 2 * 0.6 * 1.2);
    near(raised.area, expectedTotalArea - 2 * 0.6 * 1.2 - 4 * 1.2 * 0.25);

    // Ten sam obrys 20 x 8 m z kalenicą wzdłuż krótszego boku Z (szczyt szerokości 20 m, wysokość kalenicy 15 - 0.3*sqrt(2))
    const wideGable = frameSolid({ ...ROOF_X, ridge: 'Z' }, { end: 1, depth: 0.5, width: 1, band: 0.5 }, 0);
    assert.equal(wideGable.axis, 'Z');
    near(wideGable.from, 8);
    near(wideGable.to, 8.5);
    near(Math.max(...wideGable.outline.map(p => p.y)), 15 - 0.3 * sq2);
});

test('frameSolid: null dla FLAT, HIP, za wąskiego szczytu, za wysokiej podstawy i błędnej ramy', () => {
    assert.equal(frameSolid({ ...ROOF_X, type: 'FLAT' }, { end: 0 }, 0), null);
    assert.equal(frameSolid({ ...ROOF_X, type: 'HIP' }, { end: 0 }, 0), null);
    assert.equal(frameSolid({ ...ROOF_X, type: 'HALF_HIP' }, { end: 0 }, 0), null);
    assert.equal(frameSolid(ROOF_X, { end: 0, depth: 0 }, 0), null);
    assert.equal(frameSolid(ROOF_X, { end: 2, depth: 0.5 }, 0), null);

    // Za wąski szczyt: 2 * width >= szerokość - 0,2 (dla width = 1.9 granica szerokości to 4.0)
    const narrowEq = { ...ROOF_X, z0: 2, z1: 6 }; // szerokość 4.0 -> 2 * 1.9 = 3.8 >= 4.0 - 0.2 = 3.8 => null
    assert.equal(frameSolid(narrowEq, { end: 0, width: 1.9 }, 0), null);
    const narrowGt = { ...ROOF_X, z0: 2, z1: 5.5 };
    assert.equal(frameSolid(narrowGt, { end: 0, width: 1.9 }, 0), null);
    const justWideEnough = { ...ROOF_X, z0: 2, z1: 6.01 }; // 3.8 < 3.81 => mieści się
    assert.ok(frameSolid(justWideEnough, { end: 0, width: 1.9 }, 0));

    // Za wysoka podstawa: wewnętrzny narożnik słupka yCorner = 5.6 - 0.75 * sqrt(2) ≈ 4.53934 < base + 0.5
    const yCorner = 5.6 - 0.75 * Math.SQRT2;
    assert.equal(frameSolid(ROOF_X, { end: 0 }, yCorner - 0.49), null);
    assert.ok(frameSolid(ROOF_X, { end: 0 }, yCorner - 0.51));
});

test('readFrame i frameSolid nie zmieniają przekazanych argumentów', () => {
    const finish = Object.freeze({ id: 'plaster', color: '#ffffff' });
    const frame = Object.freeze({ end: 1, depth: 3, width: 0.05, band: 0.4, finish });
    const roof = Object.freeze({ ...ROOF_X, frames: Object.freeze([frame]) });
    const snapRoof = JSON.stringify(roof);
    const snapFrame = JSON.stringify(frame);

    const parsed = readFrame(frame);
    const solid = frameSolid(roof, frame, 0.2);
    parsed.finish.color = '#000000';
    solid.outline[0].s = 999;

    assert.equal(JSON.stringify(roof), snapRoof);
    assert.equal(JSON.stringify(frame), snapFrame);
});
