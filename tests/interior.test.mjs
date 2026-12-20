import test from 'node:test';
import assert from 'node:assert/strict';
import { baseboardRuns, insetOutline, readInterior, runsLength, INTERIOR_DEFAULTS } from '../StandaloneApp/wwwroot/interior.js';

const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} ≠ ${b}`);
const room = [[0, 0], [5, 0], [5, 4], [0, 4]];

test('listwy bez drzwi obiegają cały pokój', () => {
    const runs = baseboardRuns(room);
    assert.equal(runs.length, 4);
    near(runsLength(runs), 18);
});

test('normalne listew wskazują do środka niezależnie od kierunku obrysu', () => {
    for (const outline of [room, [...room].reverse()]) {
        for (const r of baseboardRuns(outline)) {
            const mx = (r.a[0] + r.b[0]) / 2 + r.nx * 0.1, mz = (r.a[1] + r.b[1]) / 2 + r.nz * 0.1;
            assert.ok(mx > 0 && mx < 5 && mz > 0 && mz < 4, JSON.stringify(r));
        }
    }
});

test('drzwi przerywają listwę na swojej szerokości', () => {
    // drzwi 90 cm w ścianie z = 0 (oś ściany 12 cm za licem)
    const runs = baseboardRuns(room, [{ x: 2, z: -0.12, width: 0.9 }]);
    assert.equal(runs.length, 5);
    near(runsLength(runs), 18 - 0.9);
    const bottom = runs.filter(r => r.a[1] === 0 && r.b[1] === 0);
    near(bottom[0].b[0], 1.55);
    near(bottom[1].a[0], 2.45);
});

test('drzwi przy narożniku i daleko od boku', () => {
    const corner = baseboardRuns(room, [{ x: 0.3, z: -0.12, width: 0.9 }]);
    near(runsLength(corner), 18 - 0.75); // przerwa od 0 do 0,75
    const far = baseboardRuns(room, [{ x: 2, z: -2, width: 0.9 }]);
    near(runsLength(far), 18);
});

test('wnęka sufitu: obrys przesunięty do środka', () => {
    const inner = insetOutline(room, 0.4);
    assert.deepEqual(inner.map(p => p.map(v => Math.round(v * 1000) / 1000)), [[0.4, 0.4], [4.6, 0.4], [4.6, 3.6], [0.4, 3.6]]);
    assert.equal(insetOutline(room, 2.5), null);
});

test('wnęka w pokoju w kształcie L', () => {
    const L = [[0, 0], [6, 0], [6, 3], [3, 3], [3, 6], [0, 6]];
    const inner = insetOutline(L, 0.5);
    assert.equal(inner.length, 6);
    assert.deepEqual(inner[3].map(v => Math.round(v * 1000) / 1000), [2.5, 2.5]);
});

test('ustawienia: dom i pokój nadpisują domyślne, granice', () => {
    assert.deepEqual(readInterior(), INTERIOR_DEFAULTS);
    const r = readInterior({ crown: 0.06, drop: 0.1, led: true }, { base: 0.12 });
    assert.equal(r.base, 0.12);
    assert.equal(r.crown, 0.06);
    assert.equal(r.led, true);
    assert.equal(readInterior({ led: true }).led, false); // bez obniżenia nie ma wnęki
    assert.equal(readInterior({ base: 5 }).base, 0.3);
});
