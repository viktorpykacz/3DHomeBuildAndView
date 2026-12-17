import { test } from 'node:test';
import assert from 'node:assert/strict';
import { boundary, coverPosts, describeRaised, doorSteps, gateRamp, surfaceHeight, outdoorLayout, outdoorShape, outsideOfOpening, railLength, railRuns, raisedAt, rampSlope, stepsFor } from '../StandaloneApp/wwwroot/terrace.js';
import { piecesArea } from '../StandaloneApp/wwwroot/paving.js';

const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} zamiast ${b}`);
const pts = (list, steps = []) => list.map(([x, z], i) => ({ x, z, ...(steps.includes(i) && { steps: true }) }));
const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const terrace = (points, steps, extra = {}) => ({ id: 't', kind: 'AREA', level: 0, points: pts(points, steps), finish: { id: 'deck' }, ...extra });
const ramp = (a, b, width, extra = {}) => ({ id: 'r', kind: 'RAMP', level: 0, points: pts([a, b]), width, finish: { id: 'paver' }, ...extra });
const house = [{ x0: 0, z0: 0, x1: 10, z1: 8 }];

test('liczba stopni wynika z różnicy wysokości', () => {
    assert.deepEqual([0.1, 0.15, 0.3, 0.31, 0.6].map(h => stepsFor(h).count), [1, 1, 2, 3, 4]);
    near(stepsFor(0.31).riser, 0.31 / 3);
});

test('pole bez poziomu albo równo z terenem zostaje płaskie', () => {
    const flat = { id: 'a', kind: 'AREA', points: pts(rect(0, 0, 4, 3)) };
    assert.equal(outdoorShape(flat, [], -0.3).parts, undefined);
    assert.equal(outdoorShape(terrace(rect(0, 0, 4, 3)), [], 0).parts, undefined);
});

test('stopnie z przodu dokładają pas, a na narożniku łączą się', () => {
    const front = outdoorShape(terrace(rect(0, 0, 4, 3), [2]), [], -0.6); // 4 podniesienia, 3 stopnice po 35 cm
    near(piecesArea(front.pieces), 12 + 4 * 1.05);
    assert.deepEqual(front.parts.map(p => Math.round(p.y * 100)), [60, 45, 30, 15]);
    const corner = outdoorShape(terrace(rect(0, 0, 4, 3), [1, 2]), [], -0.3);
    near(piecesArea(corner.pieces), 12 + 3 * 0.35 + 4 * 0.35 + 0.35 * 0.35);
});

test('kolejność punktów nie zmienia boku ze stopniami', () => {
    const a = outdoorShape(terrace([[0, 0], [4, 0], [4, 3], [0, 3]], [2]), [], -0.3);
    const b = outdoorShape(terrace([[0, 0], [0, 3], [4, 3], [4, 0]], [1]), [], -0.3); // bok (0,3)-(4,3)
    near(piecesArea(a.pieces), piecesArea(b.pieces));
    for (const s of [a, b]) near(raisedAt([s], 2, 3.2), 0.15);
    assert.equal(raisedAt([b], 2, -0.2), null);
});

test('stopnie we wklęsłym narożniku nie liczą się dwa razy', () => {
    const l = [[0, 0], [6, 0], [6, 6], [3, 6], [3, 3], [0, 3]];
    const { pieces } = outdoorShape(terrace(l, [3, 4]), [], -0.3); // boki (3,6)-(3,3) i (3,3)-(0,3)
    near(piecesArea(pieces), 27 + 3 * 0.35 * 2 - 0.35 * 0.35);
});

test('taras przykrywa płaskie pola i nie wchodzi pod dom', () => {
    const lawn = { id: 'g', kind: 'AREA', points: pts(rect(-2, 8, 12, 14)), finish: { id: 'lawn' } };
    const layout = outdoorLayout([terrace(rect(2, 7, 8, 11), [2]), lawn], house, -0.3);
    assert.deepEqual(layout.map(l => l.area.id), ['g', 't']);
    near(layout[1].size, 6 * 3 + 6 * 0.35);
    near(layout[0].size, 14 * 6 - layout[1].size);
    near(layout[1].parts.reduce((s, p) => s + piecesArea(p.pieces), 0), layout[1].size);
});

test('obrys części nie ma szwów w środku', () => {
    const { parts } = outdoorShape(terrace([[0, 0], [6, 0], [6, 6], [3, 6], [3, 3], [0, 3]]), [], -0.3);
    near(boundary(parts[0]).reduce((s, [a, b]) => s + Math.hypot(b[0] - a[0], b[1] - a[1]), 0), 24, 1e-3);
});

test('pochylnia opada równo do terenu', () => {
    const area = ramp([5, 8], [5, 10], 3), [item] = outdoorLayout([area], house, -0.3);
    near(item.size, 6);
    near(raisedAt([item], 5, 8.01), 0.2985);
    near(raisedAt([item], 6.4, 9), 0.15);
    near(surfaceHeight(item.parts[0], [5, 10]), 0);
    near(rampSlope(area, -0.3), 0.15);
    assert.equal(raisedAt([item], 7, 9), null);
});

test('uwagi do przepisów', () => {
    assert.deepEqual(describeRaised(ramp([0, 0], [0, 2], 3), -0.3), { text: 'spadek 15%', warnings: [] });
    assert.match(describeRaised(ramp([0, 0], [0, 1.5], 3), -0.3).warnings[0], /karbowana/);
    assert.match(describeRaised(ramp([0, 0], [0, 1], 3), -0.3).warnings[0], /Za stroma/);
    assert.deepEqual(describeRaised(terrace(rect(0, 0, 4, 3), [2]), -0.3), { text: '30 cm nad terenem, 2 stopnie po 15 cm', warnings: [] });
    assert.match(describeRaised(terrace(rect(0, 0, 1, 3), [2], { tread: 0.28 }), -0.3).warnings.join(), /32 cm.*1,2 m/);
    assert.match(describeRaised(terrace(rect(0, 0, 4, 3), [], { rail: 'NONE' }), -0.6).warnings[0], /balustrada/);
});

test('balustrada dopiero powyżej 50 cm i tylko na wolnych bokach', () => {
    const area = terrace(rect(2, 8, 6, 11), [2]), runs = ground => { const l = outdoorLayout([area], house, ground); return railRuns(l[0], l, house, ground); };
    assert.equal(runs(-0.5).length, 0);
    const high = runs(-0.6); // dwa boki tarasu i dwa boki stopni
    assert.equal(high.length, 4);
    near(high.filter(r => r.ya === r.yb).reduce((s, r) => s + Math.hypot(r.b[0] - r.a[0], r.b[1] - r.a[1]), 0), 2 * 2.9);
    for (const r of high.filter(r => r.ya !== r.yb)) { near(r.ya, 0.6); near(r.yb, 0.15); near(Math.abs(r.b[1] - r.a[1]), 1.05); }
    assert.ok(railLength(high) > 7.9);
    const chosen = outdoorLayout([{ ...area, rail: 'GLASS' }], house, -0.3);
    assert.equal(railRuns(chosen[0], chosen, house, -0.3).length, 4);
});

test('między tarasem a pochylnią i drugim tarasem nie ma balustrady', () => {
    const areas = [terrace(rect(2, 8, 6, 11)), { ...terrace(rect(6, 8, 9, 11)), id: 'u' }, ramp([4, 11], [4, 15], 2)];
    const layout = outdoorLayout(areas, house, -0.6), runs = railRuns(layout.find(l => l.area.id === 't'), layout, house, -0.6);
    near(runs.reduce((s, r) => s + Math.hypot(r.b[0] - r.a[0], r.b[1] - r.a[1]), 0), 2.9 + 0.9 * 2);
});

test('schody i pochylnia przed otworem', () => {
    const wall = { start: { x: 0, z: 7.8 }, end: { x: 10, z: 7.8 }, thickness: 0.4 }, place = outsideOfOpening(wall, { dist: 4 }, house);
    assert.deepEqual(place.p.map(v => +v.toFixed(3)), [4, 8]);
    near(place.dir[1], 1);
    const steps = outdoorShape(terrace([], [], { points: doorSteps(place, 1) }), house, -0.3);
    near(piecesArea(steps.pieces), 2 * 1.2 + 2 * 0.35);
    near(raisedAt([steps], 4, 9.3), 0.15);
    assert.deepEqual(gateRamp(place, 0.3), [{ x: 4, z: 8 }, { x: 4, z: 10 }]);
    assert.equal(outsideOfOpening({ start: { x: 5, z: 1 }, end: { x: 5, z: 7 }, thickness: 0.1 }, { dist: 3 }, house), null);
});

test('słupy zadaszenia omijają ścianę domu', () => {
    assert.equal(coverPosts({ x0: 2, z0: 8, x1: 6, z1: 11 }, house).length, 2);
    assert.equal(coverPosts({ x0: 2, z0: 10, x1: 6, z1: 13 }, house).length, 4);
    assert.equal(coverPosts({ x0: 2, z0: 10, x1: 8, z1: 13 }, house).length, 6);
});

test('na spadku taras liczy stopnie od terenu u ich stóp, a wysokości zostają względem wspólnego terenu', () => {
    // Dom stoi na -0,3, a przed stopniami teren opada do -0,6
    const t = terrace(rect(0, 8, 4, 11), [2], { level: 0 }), groundOf = a => a.id === 't' ? -0.6 : -0.3;
    const [item] = outdoorLayout([t], house, -0.3, groundOf);
    assert.equal(item.parts.length, 4, 'cztery podniesienia na 60 cm: taras i trzy stopnie');
    near(surfaceHeight(item.parts[0], [2, 9]), 0.3, 1e-9); // wierzch tarasu: ±0,00 nad terenem przy domu
    near(raisedAt([item], 2, 9), 0.3);
    const lowest = item.parts.at(-1);
    near(surfaceHeight(lowest, lowest.pieces[0][0]), 0.15 - 0.3, 1e-9); // najniższy stopień 15 cm nad terenem u stóp
    assert.equal(describeRaised(t, -0.6).text, '60 cm nad terenem, 4 stopnie po 15 cm');
});

test('bez rozróżnienia terenu układ jest taki sam jak wcześniej', () => {
    const t = terrace(rect(0, 8, 4, 11), [2], { level: 0 });
    assert.deepEqual(outdoorLayout([t], house, -0.45), outdoorLayout([t], house, -0.45, () => -0.45));
});

test('pochylnia na spadku kończy się na terenie u dołu', () => {
    const r = ramp([0, 9], [0, 13], 1.2, { level: 0 }), [item] = outdoorLayout([r], [], -0.2, () => -0.5);
    near(surfaceHeight(item.parts[0], [0, 9]), 0.2, 1e-9);   // góra: ±0,00 względem terenu przy domu (-0,2)
    near(surfaceHeight(item.parts[0], [0, 13]), -0.3, 1e-9); // dół: teren u dołu (-0,5)
    near(rampSlope(r, -0.5), 0.5 / 4);
});

test('balustrada na spadku stoi na tarasie, a nie na terenie przy domu', () => {
    const t = terrace(rect(0, 8, 4, 11), [], { level: 0 }), layout = outdoorLayout([t], house, -0.2, () => -0.8);
    const runs = railRuns(layout[0], layout, house, -0.2);
    assert.ok(runs.length > 0, '80 cm nad terenem pod tarasem wymaga balustrady');
    for (const r of runs) { near(r.ya, 0.2, 1e-9); near(r.yb, 0.2, 1e-9); }
    assert.equal(railRuns(...(l => [l[0], l, house, -0.2])(outdoorLayout([t], house, -0.2))).length, 0, 'bez spadku 20 cm nie wymaga');
});
