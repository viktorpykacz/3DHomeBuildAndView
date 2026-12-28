import test from 'node:test';
import assert from 'node:assert/strict';
import { beamRuns, ceilingLayout, ceilingSummary, ledLengths, dropAt, readCeiling, shapePieces, splitByDrop, wallCeiling } from '../StandaloneApp/wwwroot/ceilings.js';
import { baseboardRuns, putHouseCeiling, putMoulding, readInterior } from '../StandaloneApp/wwwroot/interior.js';

const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} ≠ ${b}`);
const room = [[0, 0], [5, 0], [5, 4], [0, 4]], next = [[5, 0], [8, 0], [8, 4], [5, 4]];
const runs = baseboardRuns(room), side = i => [runs[i]];
const layout = (shapes, rooms = [room]) => ceilingLayout(rooms, shapes);
const edgeLength = s => s.edges.reduce((sum, e) => sum + Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]), 0);

test('cały pokój: pełna płyta bez otwartych krawędzi', () => {
    const [s] = layout([{ id: 'r', kind: 'ROOM', outline: room, drop: 0.1 }]);
    near(s.area, 20);
    assert.equal(s.edges.length, 0);
});

test('pas przy wszystkich ścianach: środek wyższy, krawędź dookoła środka', () => {
    const [s] = layout([{ id: 'r', kind: 'ROOM', outline: room, drop: 0.1, width: 0.5 }]);
    near(s.area, 20 - 4 * 3);
    near(edgeLength(s), 14);
    for (const e of s.edges) { // krawędź patrzy na środek pokoju
        const x = (e.a[0] + e.b[0]) / 2 + e.n[0] * 0.1, z = (e.a[1] + e.b[1]) / 2 + e.n[1] * 0.1;
        assert.ok(x > 0.5 && x < 4.5 && z > 0.5 && z < 3.5);
    }
});

test('pas szerszy od połowy pokoju to pełna płyta', () => {
    const [s] = layout([{ id: 'r', kind: 'ROOM', outline: room, drop: 0.1, width: 2.5 }]);
    near(s.area, 20);
});

test('pas przy jednej ścianie ma jedną otwartą krawędź', () => {
    const [s] = layout([{ id: 'b', kind: 'BAND', outline: room, runs: side(0), drop: 0.1, width: 0.6 }]);
    near(s.area, 3);
    near(edgeLength(s), 5);
    near(s.edges[0].a[1], 0.6);
});

test('dwa pasy tej samej wysokości łączą się w narożniku', () => {
    const list = layout([{ id: 'a', kind: 'BAND', outline: room, runs: side(0), drop: 0.1, width: 0.6 }, { id: 'b', kind: 'BAND', outline: room, runs: side(1), drop: 0.1, width: 0.6 }]);
    near(list.reduce((s, x) => s + x.area, 0), 3 + 2.4 - 0.36);
    near(list.reduce((s, x) => s + edgeLength(x), 0), 4.4 + 3.4);
});

test('niższy prostokąt wycina wyższą płytę i ma krawędź dookoła', () => {
    const list = layout([{ id: 'r', kind: 'ROOM', outline: room, drop: 0.1 }, { id: 'p', kind: 'RECT', rect: { x0: 1, z0: 1, x1: 3, z1: 2 }, drop: 0.2 }]);
    const by = id => list.find(s => s.id === id);
    near(by('r').area, 18);
    near(by('p').area, 2);
    near(edgeLength(by('p')), 6);
    assert.equal(by('r').edges.length, 0, 'wyższa płyta kończy się na niższej');
    near(dropAt(list, 2, 1.5), 0.2);
    near(dropAt(list, 4, 3), 0.1);
    assert.equal(dropAt(list, 9, 9), 0);
});

test('prostokąt kończy się na ścianach, a na otwartym przejściu przechodzi do sąsiedniego pokoju', () => {
    const rect = { x0: 4, z0: -1, x1: 6, z1: 2 };
    const [one] = layout([{ id: 'p', kind: 'RECT', rect, drop: 0.1 }]);
    near(one.area, 2);
    near(edgeLength(one), 1 + 2); // bok z = 0 i x = 5 stoją przy ścianie
    const [two] = layout([{ id: 'p', kind: 'RECT', rect, drop: 0.1 }], [room, next]);
    near(two.area, 4);
    near(edgeLength(two), 2 + 2 + 2);
});

test('płyta jednego pokoju w otwartej strefie ma krawędź na granicy', () => {
    const [s] = layout([{ id: 'r', kind: 'ROOM', outline: room, drop: 0.1 }], [room, next]);
    near(edgeLength(s), 4);
    near(s.edges[0].n[0], 1);
});

test('kolejność rysunku: przy równej wysokości nic się nie liczy dwa razy, zerowe obniżenie znika', () => {
    const p = { kind: 'RECT', rect: { x0: 1, z0: 1, x1: 3, z1: 3 }, drop: 0.1 };
    near(layout([{ id: 'a', ...p }, { id: 'b', ...p }]).reduce((s, x) => s + x.area, 0), 4);
    assert.equal(layout([{ id: 'a', ...p, drop: 0 }]).length, 0);
    assert.equal(shapePieces({ kind: 'RECT', rect: { x0: 10, z0: 10, x1: 12, z1: 12 } }, [room]).length, 0);
});

test('ustawienia sufitu: granice i braki', () => {
    assert.deepEqual(readCeiling({ drop: 5, width: 9, gap: 9, light: 1, color: 'x' }), { drop: 0.6, width: 3, led: false, light: 3000, color: '#f2f2f2', gap: 1 });
    assert.deepEqual(readCeiling({ drop: 0.12, width: 0.5, led: true, light: 4000, color: '#AABBCC', gap: 0.05 }), { drop: 0.12, width: 0.5, led: true, light: 4000, color: '#aabbcc', gap: 0.05 });
});

test('sufit w pokoju: starsze projekty z wnęką LED mają pas 40 cm', () => {
    assert.equal(readInterior({ drop: 0.1, led: true }).frame, 0.4);
    assert.equal(readInterior({ drop: 0.1 }).frame, 0);
    assert.equal(readInterior({ drop: 0.1, frame: 0.6 }).frame, 0.6);
    // Pokój z własnym obniżeniem sprzed pasów nie dostaje pasa z ustawień domu
    assert.equal(readInterior({ drop: 0.1, frame: 0.6 }, { drop: 0.2 }).frame, 0);
    assert.equal(readInterior({ color: '#112233' }).dropColor, '#112233');
    assert.equal(readInterior({ drop: 0, frame: 0.6 }).frame, 0);
});

test('sufit w całym domu zastępuje ustawienia pokoi, listwy zostają', () => {
    const project = { floors: [{ walls: [{ mouldings: [{ side: 1, at: 1, part: 'BASE', height: 0 }] }], finishes: { rooms: [{ x: 1, z: 1, interior: { drop: 0.3, base: 0.12, color: '#222222' } }] } }] };
    putHouseCeiling(project, { drop: 0.15, width: 0.5, led: true, light: 4000, color: '#ffffff' });
    const set = readInterior(project.interior, project.floors[0].finishes.rooms[0].interior);
    assert.deepEqual([set.drop, set.frame, set.led, set.light, set.dropColor, set.base, set.baseColor], [0.15, 0.5, true, 4000, '#ffffff', 0.12, '#222222']);
    assert.equal(project.floors[0].walls[0].mouldings.length, 1);
});

test('listwa sufitowa schodzi tam, gdzie sufit jest niżej', () => {
    const list = layout([{ id: 'p', kind: 'RECT', rect: { x0: 1, z0: -1, x1: 3, z1: 2 }, drop: 0.2 }]);
    const parts = splitByDrop(runs[0], list);
    assert.deepEqual(parts.map(p => [Math.round(p.a[0] * 100) / 100, Math.round(p.b[0] * 100) / 100, p.low]), [[0, 1, 0], [1, 3, 0.2], [3, 5, 0]]);
    assert.deepEqual(splitByDrop(runs[2], list).map(p => p.low), [0]);
    assert.deepEqual(splitByDrop(runs[0], []), [{ ...runs[0], low: 0 }]);
});

test('sufit przy ścianie: pas i taśma czytane z ustawień ściany', () => {
    const span = { side: 1, u0: 0, u1: 4 }, list = putMoulding(putMoulding(undefined, span, 'BAND', { drop: 0.15, width: 0.4 }), span, 'LED', { gap: 0.05, light: 4000 });
    assert.equal(wallCeiling(list, span, 'BAND').drop, 0.15);
    assert.equal(wallCeiling(list, span, 'LED').light, 4000);
    assert.equal(wallCeiling(list, { side: -1, u0: 0, u1: 4 }, 'BAND'), null);
    assert.equal(wallCeiling(putMoulding(list, span, 'BAND', null), span, 'BAND'), null);
});

test('sufit kończy się na otworze w stropie i ma tam krawędź', () => {
    const [s] = ceilingLayout([room], [{ id: 'r', kind: 'ROOM', outline: room, drop: 0.1 }], [{ x0: 1, z0: 1, x1: 3, z1: 2 }]);
    near(s.area, 18);
    near(edgeLength(s), 6);
    assert.equal(dropAt([s], 2, 1.5), 0);
});

test('belka jest prosta i wisi pod najniższym sufitem na swojej drodze, a pod otworem w stropie jej nie ma', () => {
    const layout = ceilingLayout([room], [{ id: 'r', kind: 'RECT', rect: { x0: 0, z0: 0, x1: 5, z1: 1 }, drop: 0.2 }]);
    const beams = beamRuns(room, 1, layout, [{ x0: 1.5, z0: 3, x1: 2.5, z1: 4 }]);
    assert.equal(new Set(beams.map(b => b.a[0])).size, 4);
    assert.equal(beams.length, 4);
    assert.ok(beams.every(b => b.low === 0.2));
    near(beams.reduce((s, b) => s + b.length, 0), 4 * 4 - 1);
    assert.ok(beamRuns(room, 1, []).every(b => b.low === 0));
});

test('zestawienie: pole obniżeń i długość taśm w pokoju, prostokąt na dwa pokoje dzieli się między nie', () => {
    const l = layout([
        { id: 'a', kind: 'RECT', rect: { x0: 4, z0: 1, x1: 6, z1: 2 }, drop: 0.2, led: true, light: 4000 },
        { id: 'b', kind: 'BAND', outline: room, runs: side(0), width: 0.5, drop: 0.1 }
    ], [room, next]);
    const leds = [{ light: 3000, runs: side(2) }], length = runs[2].length;
    const first = ceilingSummary(l, leds, room), second = ceilingSummary(l, leds, next);
    assert.deepEqual(first.drops.map(d => d.drop), [0.1, 0.2]);
    near(first.drops[1].area, 1); near(second.drops[0].area, 1);
    near(first.drops[0].area + 0, 2.5);
    assert.equal(first.isWhole, false);
    near(first.led, 1 + 1 + 1 + length); // dwa boki po 1 m, koniec 1 m i taśma przy ścianie
    near(second.led, 3);
    near(ledLengths(l, leds).get(3000), length);
    near(ledLengths(l, leds).get(4000), 6);
    assert.equal(ceilingSummary(layout([{ id: 'c', kind: 'ROOM', outline: room, drop: 0.12 }]), [], room).isWhole, true);
    assert.deepEqual(ceilingSummary([], [], room), { drops: [], isWhole: false, led: 0 });
});

test('kilkumilimetrowy pasek między otworem w stropie a ścianą nie jest sufitem', () => {
    const cut = hole => ceilingLayout([room], [{ id: 'r', kind: 'ROOM', outline: room, drop: 0.1, led: true }], [hole]);
    assert.equal(cut({ x0: 0, z0: 0, x1: 5, z1: 3.996 }).length, 0);
    const [half] = cut({ x0: 0, z0: 0, x1: 3, z1: 3.996 });
    near(half.area, 8);
    near(edgeLength(half), 4, 0.01);
    near(cut({ x0: 0, z0: 0, x1: 5, z1: 3.9 })[0].area, 0.5); // wąski, ale prawdziwy pas zostaje
});
