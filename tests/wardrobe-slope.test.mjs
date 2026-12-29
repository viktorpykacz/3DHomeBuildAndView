// Szafa z górą po skosie opadającym w bok: node --test "tests/wardrobe-slope.test.mjs"
import test from 'node:test';
import assert from 'node:assert/strict';
import { roofFaces, slopeOver } from '../StandaloneApp/wwwroot/roof.js';
import { alignToSlope, fullWardrobe, newWardrobe, packWardrobe, slopeColumn, wardrobeFronts, wardrobeModel, wardrobeNotes, wardrobeSides, wardrobeZones, WARDROBE_PRESETS } from '../StandaloneApp/wwwroot/wardrobe.js';
import { frontHandles } from '../StandaloneApp/wwwroot/furniture.js';
import { checkFrontMoves } from '../StandaloneApp/wwwroot/kitchen-checks.js';

// Szafa 2,8 m: płasko 2,3 m do u = 0,9, dalej 45° w dół do 1,8 m
const SIZE = { x: 2.8, y: 2.3, z: 0.6, slope: [[-1.4, 2.3, 0.9, 2.3], [0.9, 2.3, 1.4, 1.8]] };
const topAt = u => u <= 0.9 ? 2.3 : 2.3 - (u - 0.9);
const near = (a, b, msg = '') => assert.ok(Math.abs(a - b) < 1e-6, `${msg}: ${a} != ${b}`);
const make = doors => alignToSlope(SIZE, { ...newWardrobe(2.3, 2.3, doors), top: 'SLOPE' });
const all = m => [...m.body, ...m.shell, ...m.moving.flatMap(p => [...p.front, ...p.inside])];
const corners = p => p.points || [[p.x - p.w / 2, p.y], [p.x + p.w / 2, p.y], [p.x + p.w / 2, p.y + p.h], [p.x - p.w / 2, p.y + p.h]];

test('zarys z dachu: płaski odcinek i skos, z luzem', () => {
    const faces = roofFaces([{ id: 'r', type: 'GABLE', x0: -5, x1: 5, z0: -4, z1: 4, pitch: 45, eave: 5, overhang: 0, thickness: 0.2, ridge: 'X' }]), size = { x: 2.8, y: 2.3, z: 0.6 };
    const slope = slopeOver(faces, { x: 0, z: -2.5, rotY: -Math.PI / 2 }, size, 3.2, 0.02);
    assert.equal(slope.length, 2);
    near(Math.max(...slope.flatMap(s => [s[1], s[3]])), 2.3);
    near(slope[0][0], -1.4); near(slope.at(-1)[2], 1.4);
    const wide = slopeOver(faces, { x: 0, z: -2.5, rotY: -Math.PI / 2 }, size, 3.2, 0.12);
    near(Math.min(...slope.flatMap(s => [s[1], s[3]])) - Math.min(...wide.flatMap(s => [s[1], s[3]])), 0.1, 'większy luz');
    assert.equal(slopeOver(faces, { x: 0, z: -3.8, rotY: 0 }, size, 3.2), null, 'skos do tyłu');
    assert.equal(slopeOver(faces, { x: 0, z: 0, rotY: 0 }, size, 3.2), null, 'pod kalenicą');
});

test('przegroda staje w załamaniu, zawiasy po wyższej stronie, nic nie wystaje ponad skos', () => {
    for (const doors of ['NONE', 'HINGED', 'SLIDING']) {
        const config = make(doors), m = wardrobeModel(SIZE, config);
        assert.ok(m.columns.some(c => Math.abs(c.x0 - 0.9) < 0.001), doors);
        for (const p of all(m)) for (const [x, y] of corners(p)) assert.ok(y <= topAt(x) + 0.0015, `${doors} ${p.mat} ${x} ${y}`);
    }
    const right = wardrobeModel(SIZE, make('HINGED')).moving.filter(p => p.motion.kind === 'HINGE').at(-1);
    near(right.motion.x, 0.9, 'zawias'); assert.ok(right.motion.angle < 0);
    assert.equal(right.front[0].points.length, 4);
    // lustrzany skos: zawias z prawej
    const left = { ...SIZE, slope: [[-1.4, 1.8, -0.9, 2.3], [-0.9, 2.3, 1.4, 2.3]] }, door = wardrobeModel(left, alignToSlope(left, newWardrobe(2.3, 2.3, 'HINGED'))).moving.find(p => p.motion.kind === 'HINGE');
    near(door.motion.x, -0.9); assert.ok(door.motion.angle > 0);
});

test('drzwi przesuwne tylko przed częścią pełnej wysokości, pod skosem uchylne', () => {
    const m = wardrobeModel(SIZE, make('SLIDING')), leaves = m.moving.filter(p => p.motion.kind === 'SHIFT'), doors = m.moving.filter(p => p.motion.kind === 'HINGE');
    assert.equal(leaves.length, 2); assert.equal(doors.length, 1);
    for (const l of leaves) for (const at of [0, l.motion.dist]) { const [f] = l.front; assert.ok(f.x + at - f.w / 2 > -1.4 - 1e-6 && f.x + at + f.w / 2 < 0.9 + 0.001); }
    assert.deepEqual(m.blocked, []);
    const steep = { ...SIZE, slope: [[-1.4, 2.3, 1.4, 0.9]] };
    assert.equal(wardrobeModel(steep, newWardrobe(2.8, 2.3)).moving.filter(p => p.motion.kind === 'SHIFT').length, 0);
    assert.match(wardrobeNotes(steep, newWardrobe(2.8, 2.3)).join(), /przesuwne/);
});

test('wnętrze kolumny pod skosem kończy się na niższym boku', () => {
    const config = make('NONE'), last = config.columns.length - 1;
    for (const id of Object.keys(WARDROBE_PRESETS)) {
        config.columns[last].zones = WARDROBE_PRESETS[id].make();
        near(Math.max(...wardrobeZones(SIZE, config).filter(z => z.column === last).map(z => z.y1)), 1.8, id);
        for (const p of all(wardrobeModel(SIZE, config))) { assert.ok(p.w > 0 && p.h > 0 && p.d > 0, id); for (const [x, y] of corners(p)) assert.ok(y <= topAt(x) + 0.0015, `${id} ${p.mat}`); }
    }
});

test('za niska kolumna ma stały panel zamiast drzwi', () => {
    const size = { ...SIZE, slope: [[-1.4, 2.3, -0.5, 2.3], [-0.5, 2.3, 1.4, 0.35]] }, m = wardrobeModel(size, alignToSlope(size, newWardrobe(0.9, 2.3, 'HINGED'))), last = m.columns.length - 1;
    assert.ok(!m.moving.some(p => p.id.startsWith(`D${last}`)));
    assert.ok(m.body.some(p => p.mat === 'front') && m.shell.some(p => p.mat === 'front'));
    assert.match(wardrobeNotes(size, alignToSlope(size, newWardrobe(0.9, 2.3, 'HINGED'))).join(), /panel/);
});

test('stojąca szafa: wnętrza zostają, dochodzą kolumny pod skosem, drugi raz nic się nie zmienia', () => {
    const before = { doors: 'HINGED', columns: [{ zones: [{ kind: 'SHOES' }] }, { zones: [{ kind: 'BASKETS' }] }] }, once = alignToSlope(SIZE, before), twice = alignToSlope(SIZE, once);
    assert.deepEqual(once.columns.slice(0, 2).map(c => c.zones[0].kind), ['SHOES', 'BASKETS']);
    assert.equal(once.columns.length, 3); assert.equal(twice.columns.length, 3);
    assert.equal(slopeColumn(SIZE, once, 2).isSloped, true); assert.equal(slopeColumn(SIZE, once, 0).isSloped, false);
});

test('załamanie w środku kolumny: uwaga i front z pięcioma rogami', () => {
    const config = { doors: 'HINGED', columns: [{ zones: [{ kind: 'OPEN' }] }, { width: 0.8, zones: [{ kind: 'OPEN' }] }] }, m = wardrobeModel(SIZE, config);
    assert.equal(m.moving.at(-1).front[0].points.length, 5);
    assert.match(wardrobeNotes(SIZE, config).join(), /środku kolumny 2.*50 cm/);
    assert.doesNotMatch(wardrobeNotes(SIZE, make('HINGED')).join(), /środku kolumny/);
});

test('zapis: tylko top i gap, bez zarysu', () => {
    const packed = packWardrobe({ ...make('SLIDING'), gap: 0.05 }, SIZE);
    assert.equal(packed.top, 'SLOPE'); assert.equal(packed.gap, 0.05); assert.equal(packed.slope, undefined);
    assert.deepEqual(fullWardrobe(packWardrobe(fullWardrobe(packed, SIZE), SIZE), SIZE), fullWardrobe(packed, SIZE));
    const flat = packWardrobe(newWardrobe(2.8, 2.3), { x: 2.8, y: 2.3, z: 0.6 });
    assert.ok(!('top' in flat) && !('gap' in flat));
    assert.equal(packWardrobe({ ...make('NONE'), gap: 0.02 }, SIZE).gap, undefined);
});

test('uchwyt przy niższym brzegu, boki i sprawdzanie ruchu', () => {
    const config = make('HINGED'), front = wardrobeFronts(SIZE, config).at(-1);
    assert.equal(front.side, 1); assert.ok(front.at < 1.8);
    for (const type of ['EDGE', 'KNOB', 'BAR']) for (const p of frontHandles('wardrobe_built', SIZE, type, config).flat()) assert.ok(p.y + p.h <= topAt(p.x) + 0.0015, type);
    assert.deepEqual(wardrobeSides(SIZE).map(p => p.h), [2.3, 1.8]);
    const u = { key: 'furn:1', name: 'Szafa', assetId: 'wardrobe_built', size: SIZE, config, x: 0, y: 0, z: 0, angle: 0 }, wall = z => ({ key: 'w', name: 'ściana', rect: { cx: 0, cz: z, w: 4, d: 0.1, angle: 0 }, y0: 0, y1: 2.6 });
    assert.equal(checkFrontMoves([u], [wall(2)]).length, 0); assert.ok(checkFrontMoves([u], [wall(0.8)]).length > 0);
});

test('uskok przy sąsiednim dachu: jedna uwaga na kolumnę', () => {
    const size = { ...SIZE, slope: [[-1.4, 2.3, 0.4, 2.3], [0.4, 2.3, 1.2, 1.5], [1.2, 1.38, 1.36, 1.38], [1.36, 1.38, 1.4, 1.34]] }, notes = wardrobeNotes(size, alignToSlope(size, newWardrobe(1.8, 2.3, 'HINGED')));
    assert.equal(notes.filter(n => /uskok/.test(n)).length, 1);
    assert.equal(notes.filter(n => /środku kolumny/.test(n)).length, 0);
});
