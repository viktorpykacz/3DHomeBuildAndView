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

test('boazeria: pełna z listwą, pod oknem do parapetu', async () => {
    const { baseboardRuns, wainscotItems } = await import('../StandaloneApp/wwwroot/interior.js');
    const runs = baseboardRuns([[0, 0], [4, 0], [4, 3], [0, 3]]);
    const items = wainscotItems(runs, { height: 1.1, windows: [{ x: 2, z: -0.12, width: 1, sill: 0.85 }], reach: 0.3 });
    const under = items.filter(i => Math.abs(i.y1 - 0.85) < 1e-9);
    assert.ok(under.length >= 1, 'pod oknem kończy się na parapecie');
    assert.ok(under.some(i => Math.abs(i.r.length - 1) < 1e-9));
    const full = items.filter(i => i.depth === 0.012 && Math.abs(i.y1 - 1.06) < 1e-9);
    assert.ok(Math.abs(full.reduce((s, i) => s + i.r.length, 0) - (14 - 1)) < 1e-9);
});

test('boazeria z ramkami: cztery listewki na ramkę, ramki co około 0,7 m', async () => {
    const { baseboardRuns, wainscotItems } = await import('../StandaloneApp/wwwroot/interior.js');
    const runs = baseboardRuns([[0, 0], [2.1, 0], [2.1, 2.1], [0, 2.1]]);
    const items = wainscotItems(runs, { height: 1, style: 'FRAMES', base: 0.08 });
    assert.equal(items.length, 4 * (1 + 3 * 4));
});

test('belki sufitowe w poprzek dłuższego boku, przycięte do obrysu L', async () => {
    const { ceilingBeams } = await import('../StandaloneApp/wwwroot/interior.js');
    const rect = ceilingBeams([[0, 0], [6, 0], [6, 4], [0, 4]], 1);
    assert.equal(rect.length, 5);
    assert.ok(rect.every(b => Math.abs(b.length - 4) < 1e-9 && Math.abs(b.a[0] - b.b[0]) < 1e-9));
    assert.deepEqual(rect.map(b => b.a[0]), [1, 2, 3, 4, 5]);
    const l = ceilingBeams([[0, 0], [6, 0], [6, 2], [3, 2], [3, 4], [0, 4]], 1);
    assert.ok(l.filter(b => b.a[0] > 3).every(b => Math.abs(b.length - 2) < 1e-9));
});

test('ustawienia boazerii i belek w granicach', async () => {
    const { readInterior } = await import('../StandaloneApp/wwwroot/interior.js');
    const set = readInterior({ wainscot: 5, panel: 'X', beams: 0.1, beamColor: 'zły' });
    assert.equal(set.wainscot, 1.8);
    assert.equal(set.panel, 'BOARD');
    assert.equal(set.beams, 0.4);
    assert.equal(set.beamColor, '#8a5a35');
    assert.equal(readInterior({}).beams, 0);
});
