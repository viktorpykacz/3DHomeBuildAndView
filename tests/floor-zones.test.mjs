import test from 'node:test';
import assert from 'node:assert/strict';
import { floorLines, layingMark, trimLength, trimOf, zoneAt, zonePieces, zoneSurface, zoneTrims } from '../StandaloneApp/wwwroot/floor-zones.js';
import { MATERIALS, patternTile, readFinish } from '../StandaloneApp/wwwroot/materials.js';
import { polygonArea, polygonContains } from '../StandaloneApp/wwwroot/rooms.js';

const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `${a} zamiast ${b}`);
const ROOM = [[0, 0], [4, 0], [4, 3], [0, 3]], L = [[0, 0], [5, 0], [5, 2], [2, 2], [2, 4], [0, 4]], SLANTED = [[0, 0], [4, 0], [3, 3], [0, 3]];
const zone = (id, x0, z0, x1, z1) => ({ id, x0, z0, x1, z1, finish: { id: 'tiles' } });
const isClean = value => JSON.stringify(value, (k, v) => { assert.ok(v !== undefined && !(typeof v === 'number' && !Number.isFinite(v)), k); return v; });
const checkSum = (outline, zones, holes = []) => {
    const copy = structuredClone([outline, zones, holes]), out = zonePieces(outline, zones, holes);
    assert.deepEqual([outline, zones, holes], copy);
    isClean(out);
    return { ...out, sum: out.main + out.zones.reduce((s, z) => s + z.visible, 0) };
};

test('pole w środku, przy ścianie i wychodzące za pokój', () => {
    const middle = checkSum(ROOM, [zone('a', 1, 1, 2, 2)]);
    near(middle.zones[0].area, 1); near(middle.zones[0].visible, 1); near(middle.main, 11); near(middle.sum, 12);
    assert.equal(middle.zones[0].polygons.length, 1);
    near(checkSum(ROOM, [zone('a', 3, -1, 6, 1)]).zones[0].area, 1);
    near(checkSum(ROOM, [zone('a', 2, 2, 1, 1)]).zones[0].area, 1); // narożniki w odwrotnej kolejności
    assert.deepEqual(checkSum(ROOM, [zone('a', 8, 8, 9, 9)]).zones[0], { id: 'a', polygons: [], area: 0, visible: 0 });
});

test('kształt L w obu kierunkach i ściana ukośna: pole liczy się tylko w obrysie', () => {
    for (const outline of [L, [...L].reverse()]) {
        const out = checkSum(outline, [zone('a', 1, 1, 3, 3)]);
        near(out.zones[0].area, 3); near(out.sum, 14);
        near(out.zones[0].polygons.reduce((s, p) => s + polygonArea(p), 0), 3);
    }
    const out = checkSum(SLANTED, [zone('a', 2, 0, 4, 3)]);
    near(out.zones[0].area, 4.5); near(out.sum, polygonArea(SLANTED));
});

test('pola nachodzące, zakryte i otwory', () => {
    const two = checkSum(ROOM, [zone('a', 0, 0, 2, 2), zone('b', 1, 1, 3, 3)]);
    near(two.zones[0].visible, 3); near(two.zones[1].visible, 4); near(two.main, 5);
    const covered = checkSum(ROOM, [zone('a', 1, 1, 2, 2), zone('b', 0, 0, 3, 3)]);
    near(covered.zones[0].visible, 0); near(covered.zones[0].area, 1); near(covered.sum, 12);
    const hole = checkSum(ROOM, [zone('a', 0, 0, 2, 2)], [{ x0: 1, z0: 1, x1: 3, z1: 2 }]);
    near(hole.zones[0].visible, 3); near(hole.sum, 10);
});

test('zoneAt: pole na wierzchu', () => {
    const zones = [zone('a', 0, 0, 2, 2), zone('b', 1, 1, 3, 3)];
    assert.equal(zoneAt(zones, 1.5, 1.5), zones[1]);
    assert.equal(zoneAt(zones, 0.5, 0.5), zones[0]);
    assert.equal(zoneAt(zones, 3.5, 0.5), null);
    assert.equal(zoneAt(null, 0, 0), null);
});

test('listwy: bez odcinków przy ścianie i bez powtórzeń na styku pól', () => {
    near(trimLength(zoneTrims(ROOM, [zone('a', 1, 1, 2, 2)])), 4);
    const corner = zoneTrims(ROOM, [zone('a', 0, 0, 2, 1)]);
    assert.equal(corner.length, 2);
    near(trimLength(corner), 3);
    const side = zoneTrims(ROOM, [zone('a', 0, 0, 1, 1), zone('b', 1, 0, 2, 1)]);
    near(trimLength(side), 4);
    assert.equal(side.filter(t => t.a[0] === 1 && t.b[0] === 1).length, 1, 'styk raz');
    const over = zoneTrims(ROOM, [zone('a', 0.5, 0.5, 2, 2), zone('b', 1, 1, 3, 2.5)]);
    near(trimLength(over), 7 + 1.5 + 1.5 + 0.5 + 0.5);
    assert.deepEqual(zoneTrims(ROOM, [zone('a', 1, 1, 2, 2), zone('b', 0, 0, 4, 3)]), []);
    near(trimLength(zoneTrims(L, [zone('a', 1, 1, 3, 3)])), 2 + 2 + 1 + 1); // góra 2 m, lewy bok 2 m, prawy i dolny po 1 m w obrysie
});

const lines = (outline, finish, extra = {}) => { const out = floorLines({ outline, finish, ...extra }); isClean(out); return out; };
const lengthOf = list => list.reduce((s, [a, b]) => s + Math.hypot(b[0] - a[0], b[1] - a[1]), 0);

test('płytki 60×60 od rogu pokoju: 4 linie pionowe i 3 poziome', () => {
    const outline = [[1, 2], [4, 2], [4, 4.4], [1, 4.4]], finish = { id: 'tiles', size: '60x60' };
    const { lines: list, isDense } = lines(outline, finish, { start: { x: 1, z: 2 } });
    assert.equal(isDense, false);
    const vertical = list.filter(([a, b]) => a[0] === b[0]), horizontal = list.filter(([a, b]) => a[1] === b[1]);
    assert.equal(vertical.length, 4); assert.equal(horizontal.length, 3); assert.equal(list.length, 7);
    vertical.forEach(([a, b], i) => { near(a[0], 1.6 + i * 0.6, 1e-4); near(Math.abs(b[1] - a[1]), 2.4, 1e-4); });
    horizontal.forEach(([a, b], i) => { near(a[1], 2.6 + i * 0.6, 1e-4); near(Math.abs(b[0] - a[0]), 3, 1e-4); });
    const moved = lines(outline, finish, { start: { x: 1.3, z: 2 } }).lines.filter(([a, b]) => a[0] === b[0]);
    assert.deepEqual(moved.map(([a]) => Math.round(a[0] * 100) / 100), [1.3, 1.9, 2.5, 3.1, 3.7]);
});

test('kierunek wzoru jest taki jak na modelu 3D: y kafla rośnie razem z z', () => {
    const finish = readFinish({ id: 'tiles', size: '60x60', layout: 'THIRD' }), tile = patternTile(finish), row = tile.cells.filter(c => Math.abs(c.y - 0.601) < 1e-6).map(c => c.x).filter(x => x > 0);
    const second = lines([[0, 0], [1.2, 0], [1.2, 1.8], [0, 1.8]], finish).lines.filter(([a, b]) => a[0] === b[0] && Math.min(a[1], b[1]) > 0.59 && Math.max(a[1], b[1]) < 1.21).map(([a]) => a[0]);
    assert.ok(second.length);
    for (const x of second) assert.ok(row.some(r => Math.abs(r - 0.001 - x) < 2e-3), `${x} nie jest krawędzią drugiego rzędu`);
});

test('cegiełka, jodełka i deski: żadnej linii wewnątrz elementu ani na sztucznym brzegu kafla', () => {
    const cases = [{ id: 'tiles', size: '60x30', layout: 'BRICK' }, { id: 'tiles', size: '30x10', layout: 'HERRINGBONE' }, { id: 'planks' }, { id: 'planks', turn: true }, { id: 'planks', size: '7x50' }];
    for (const raw of cases) {
        const finish = readFinish(raw), tile = patternTile(finish), { lines: list } = lines(ROOM, finish);
        assert.ok(list.length > 10);
        for (const [a, b] of list) for (const t of [0.13, 0.5, 0.87]) {
            const [x, z] = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], u = ((x % tile.width) + tile.width) % tile.width, v = ((z % tile.height) + tile.height) % tile.height;
            const inside = tile.cells.some(c => u > c.x + 2e-3 && u < c.x + c.w - 2e-3 && v > c.y + 2e-3 && v < c.y + c.h - 2e-3);
            assert.ok(!inside, `${JSON.stringify(raw)}: linia w elemencie przy ${x}, ${z}`);
        }
        const keys = list.map(([a, b]) => [...a, ...b].map(v => v.toFixed(3)).join());
        assert.equal(new Set(keys).size, keys.length, 'powtórzony odcinek');
    }
    // Suma długości: pół obwodu każdej płytki na jej powierzchnię
    const { lines: brick } = lines([[0, 0], [6, 0], [6, 6], [0, 6]], { id: 'tiles', size: '60x30', layout: 'BRICK' });
    near(lengthOf(brick), 36 / 0.18 * 0.9, 9);
});

test('wzór omija pola i otwory i mieści się w obrysie także przy ścianie ukośnej', () => {
    const zones = [zone('a', 0.5, 0.5, 1.7, 1.7)], holes = [{ x0: 2, z0: 1, x1: 2.8, z1: 2 }];
    for (const outline of [ROOM, L, SLANTED]) for (const [a, b] of lines(outline, { id: 'planks' }, { zones, holes }).lines) for (const t of [0.01, 0.5, 0.99]) {
        const [x, z] = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
        assert.ok(polygonContains(outline, x, z), `${x}, ${z} poza obrysem`);
        assert.ok(![...zones, ...holes].some(r => x > r.x0 + 1e-6 && x < r.x1 - 1e-6 && z > r.z0 + 1e-6 && z < r.z1 - 1e-6), `${x}, ${z} w polu`);
    }
});

test('za gęsty wzór: najwyżej limit odcinków', () => {
    const out = lines(ROOM, { id: 'planks', size: '7x50' }, { limit: 50 });
    assert.ok(out.isDense && out.lines.length > 0 && out.lines.length <= 50);
    const huge = lines([[0, 0], [300, 0], [300, 300], [0, 300]], { id: 'tiles', size: '30x10', layout: 'HERRINGBONE' });
    assert.ok(huge.isDense && huge.lines.length === 4);
});

test('kierunek układania i materiały bez wzoru', () => {
    assert.deepEqual([{ id: 'planks' }, { id: 'planks', turn: true }, { id: 'tiles', size: '120x60' }, { id: 'tiles', size: '120x60', turn: true }, { id: 'tiles', size: '60x60' }, { id: 'tiles', size: '30x10', layout: 'HERRINGBONE' }]
        .map(f => layingMark(L, f).angle), [0, 90, 0, 90, 0, 45]);
    assert.ok(polygonContains(L, ...layingMark(L, { id: 'planks' }).at));
    assert.equal(layingMark(ROOM, { id: 'carpet' }), null);
    assert.deepEqual(lines(ROOM, { id: 'carpet' }), { lines: [], isDense: false });
    for (const id of Object.keys(MATERIALS).filter(id => MATERIALS[id].where.includes('floors'))) lines(ROOM, { id });
});

test('jodełka francuska: krawędzie desek pod skosem, wspólne dla sąsiadów i równoległe do osi kolumn', () => {
    const room = [[0, 0], [3, 0], [3, 2.5], [0, 2.5]], column = 0.54 * Math.SQRT1_2, pitch = 0.09 * Math.SQRT2;
    const { lines, isDense } = floorLines({ outline: room, finish: { id: 'planks', size: '9x54', laying: 'CHEVRON' } }), slanted = lines.filter(([a, b]) => Math.abs(a[0] - b[0]) > 1e-6);
    assert.equal(isDense, false);
    assert.equal(lines.length - slanted.length, Math.floor(3 / column)); // osie kolumn w całości, bez pionów w deskach
    for (const [a, b] of slanted) near(Math.abs((b[1] - a[1]) / (b[0] - a[0])), 1, 1e-6);
    // Długość krawędzi: jedna na deskę, deska ma pole column × pitch
    const length = slanted.reduce((s, [a, b]) => s + Math.hypot(b[0] - a[0], b[1] - a[1]), 0);
    near(length, 3 * 2.5 / pitch * Math.SQRT2, length * 0.02);
    const turned = floorLines({ outline: room, finish: { id: 'planks', size: '9x54', laying: 'CHEVRON', turn: true } }).lines;
    assert.equal(turned.filter(([a, b]) => Math.abs(a[1] - b[1]) < 1e-6).length, Math.floor(2.5 / column));
    assert.deepEqual(['HERRINGBONE', 'CHEVRON'].map(laying => layingMark(room, { id: 'planks', size: '9x54', laying }).angle), [45, 90]);
});

test('wzór jednego pola i jego widoczne części', () => {
    const room = [[0, 0], [4, 0], [4, 3], [0, 3]], zones = [{ id: 'a', x0: 1, z0: 1, x1: 3, z1: 2 }, { id: 'b', x0: 2.5, z0: 0, x1: 5, z1: 1.5 }, { id: 'c', x0: 9, z0: 9, x1: 10, z1: 10 }];
    const finish = { id: 'tiles', size: '30x30', joint: 2 }, { lines } = floorLines({ outline: room, finish, within: zones[0], start: { x: 1, z: 1 }, zones: [zones[1]] });
    assert.ok(lines.length);
    for (const p of lines.flat()) assert.ok(p[0] >= 1 - 1e-6 && p[0] <= 3 + 1e-6 && p[1] >= 1 - 1e-6 && p[1] <= 2 + 1e-6 && !(p[0] > 2.5 + 1e-6 && p[1] < 1.5 - 1e-6));
    const shown = zoneSurface(room, zones);
    assert.deepEqual(shown.map(s => s.zone.id), ['a', 'b']);
    const visible = zonePieces(room, zones).zones;
    shown.forEach((s, i) => near(s.polygons.reduce((sum, p) => sum + polygonArea(p), 0), visible[i].visible, 1e-6));
    assert.deepEqual([undefined, 'x', 'BRASS', 'NONE'].map(trim => trimOf({ trim })), ['STEEL', 'STEEL', 'BRASS', 'NONE']);
    assert.deepEqual(zoneSurface(null, null), []);
});

test('puste i błędne dane', () => {
    assert.deepEqual(zonePieces([], []), { main: 0, zones: [] });
    assert.deepEqual(zonePieces(null, null), { main: 0, zones: [] });
    assert.deepEqual(zoneTrims([], [zone('a', 0, 0, 1, 1)]), []);
    assert.equal(trimLength([]), 0);
    for (const input of [undefined, {}, { outline: ROOM }, { outline: ROOM, finish: { id: 'nie_ma' } }, { outline: [], finish: { id: 'planks' } }]) assert.deepEqual(floorLines(input), { lines: [], isDense: false });
    assert.equal(layingMark(null, null), null);
    near(zonePieces(ROOM, [{ id: 'x', x0: NaN, z0: 0, x1: 1, z1: 1 }]).main, 12);
});
