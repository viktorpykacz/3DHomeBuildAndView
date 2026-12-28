// Uruchomienie z katalogu głównego: node --test "tests/joiner.test.mjs"
import test from 'node:test';
import assert from 'node:assert/strict';
import { BOARD_COLUMNS, boardList, cabinetBoards, cabinetHardware, cardsSvg, edgeTotals, hardwareList, joinSpans, numberUnits, topCutouts } from '../StandaloneApp/wwwroot/joiner.js';
import { CABINET_PRESETS, isCabinet, kitchenCabinet, presetsFor } from '../StandaloneApp/wwwroot/cabinet.js';
import { FURNITURE } from '../StandaloneApp/wwwroot/furniture.js';

const near = (a, b, msg = '') => assert.ok(Math.abs(a - b) < 1e-6, `${msg}: ${a} != ${b}`);
const named = (boards, name) => boards.filter(b => b.name === name);
const count = (list, name) => list.filter(h => h.name === name).reduce((s, h) => s + h.count, 0);
const BASE = { x: 0.8, y: 0.86, z: 0.58 }, WALL = { x: 0.8, y: 0.72, z: 0.35 }, TALL = { x: 0.6, y: 2.17, z: 0.6 };
const preset = (id, size) => CABINET_PRESETS[id].make({ x: size.x });

test('korpus szafki dolnej: boki i wieniec składają się na szerokość, wysokość i głębokość', () => {
    const boards = cabinetBoards('kitchen_base', BASE, preset('DOOR', BASE)), [side] = named(boards, 'Bok'), [bottom] = named(boards, 'Wieniec dolny'), [back] = named(boards, 'Plecy');
    assert.equal(side.count, 2);
    near(bottom.a + 2 * side.t, BASE.x, 'szerokość');
    near(side.a + 0.1, BASE.y, 'bok i cokół');
    near(side.b + back.t + 0.02, BASE.z, 'głębokość z plecami i frontem');
    near(back.a, side.a, 'plecy na całą wysokość');
    assert.equal(named(boards, 'Wieniec górny').length, 0);
    assert.equal(named(boards, 'Trawers')[0].count, 2, 'pod blatem dwa trawersy');
});

test('każdy zestaw i każda szafka: fronty z luzami pokrywają całą szafkę', () => {
    for (const assetId of Object.keys(FURNITURE).filter(isCabinet)) {
        const size = assetId === 'kitchen_tall' ? TALL : { ...FURNITURE[assetId].size };
        for (const config of [undefined, ...presetsFor(assetId).map(p => CABINET_PRESETS[p.id].make(size))]) {
            const boards = cabinetBoards(assetId, size, config), label = `${assetId} ${JSON.stringify(config)}`;
            for (const b of boards) assert.ok(b.a > 0 && b.b > 0 && b.t > 0 && b.count > 0 && b.material, `${label} ${b.name}`);
            const sides = named(boards, 'Bok'), bottoms = named(boards, 'Wieniec dolny');
            if (assetId === 'kitchen_dishwasher') { assert.equal(sides.length, 0, 'zmywarka stoi bez korpusu'); continue; }
            const width = assetId === 'kitchen_island' ? size.x - 0.04 : size.x;
            near(sides.reduce((s, b) => s + b.count * b.t, 0) + bottoms.reduce((s, b) => s + b.count * b.a, 0), width, `${label} szerokość`);
        }
    }
});

test('fronty szuflad: wysokości z luzami dają wysokość szafki bez cokołu', () => {
    const boards = cabinetBoards('kitchen_drawers', BASE, preset('DRAWERS_LMH', BASE)), fronts = named(boards, 'Front szuflady');
    assert.equal(fronts.reduce((s, b) => s + b.count, 0), 3);
    near(fronts.reduce((s, b) => s + b.count * (b.a + 0.006), 0), BASE.y - 0.1);
    for (const f of fronts) near(f.b + 0.006, BASE.x);
    assert.ok(named(boards, 'Dno szuflady').length > 0 && named(boards, 'Bok szuflady').length > 0);
    assert.equal(named(boards, 'Półka').length, 0);
});

test('drzwi podwójne to dwa fronty, półka jest węższa od światła korpusu', () => {
    const boards = cabinetBoards('kitchen_base', BASE, preset('DOOR', BASE)), [door] = named(boards, 'Drzwi'), [shelf] = named(boards, 'Półka');
    assert.equal(door.count, 2);
    near(2 * (door.b + 0.006), BASE.x);
    assert.ok(shelf.a < BASE.x - 0.036 && shelf.a > BASE.x - 0.045);
    assert.deepEqual(shelf.edges, [shelf.a]);
    assert.equal(door.edges.length, 4);
});

test('piekarnik i zmywarka nie mają frontu na liście, zmywarka ma front meblowy', () => {
    const oven = cabinetBoards('kitchen_base', { ...BASE, x: 0.6 }, preset('OVEN_BASE', { x: 0.6 }));
    assert.equal(named(oven, 'Drzwi').length, 0);
    assert.equal(named(oven, 'Front szuflady')[0].count, 1);
    const dish = cabinetBoards('kitchen_dishwasher', { x: 0.6, y: 0.86, z: 0.58 });
    assert.deepEqual(dish.map(b => b.name), ['Front zmywarki']);
    assert.ok(named(cabinetBoards('kitchen_base', { ...BASE, x: 0.8 }, preset('OVEN_BASE', BASE)), 'Listwa przy sprzęcie')[0].count === 2);
});

test('widoczny bok jest z materiału frontów, a formatek nie przybywa', () => {
    const plain = cabinetBoards('kitchen_base', BASE), one = cabinetBoards('kitchen_base', BASE, undefined, { sides: 'L' });
    const total = list => list.filter(b => b.name.startsWith('Bok') && !b.name.includes('szuflady')).reduce((s, b) => s + b.count, 0);
    assert.equal(total(plain), total(one));
    assert.equal(named(one, 'Bok widoczny')[0].material, 'FRONT');
    assert.equal(named(cabinetBoards('kitchen_base', BASE, undefined, { sides: 'LR' }), 'Bok widoczny')[0].count, 2);
});

test('okucia: zawiasy, prowadnice, podnośniki, nóżki i uchwyty', () => {
    const doors = cabinetHardware('kitchen_base', BASE, preset('DOOR', BASE), { handle: 'BAR' });
    assert.equal(count(doors, 'Zawias'), 4);
    assert.equal(count(doors, 'Nóżka'), 4);
    assert.equal(count(doors, 'Relingi'), 2);
    assert.equal(count(doors, 'Podpórka półki'), 4);
    const drawers = cabinetHardware('kitchen_drawers', BASE, preset('DRAWERS_INNER', BASE));
    assert.equal(drawers.filter(h => /^Prowadnice/.test(h.name)).reduce((s, h) => s + h.count, 0), 3, 'komplet na szufladę, także ukrytą');
    assert.equal(count(cabinetHardware('kitchen_wall', WALL, preset('WALL_LIFT', WALL)), 'Podnośnik frontu (komplet)'), 1);
    assert.equal(count(cabinetHardware('kitchen_wall', WALL), 'Zawieszka szafki'), 2);
    assert.equal(count(cabinetHardware('kitchen_tall', TALL, preset('TALL_BROOM', TALL)), 'Zawias'), 5, 'wysokie drzwi');
    assert.equal(cabinetHardware('kitchen_dishwasher', { x: 0.6, y: 0.86, z: 0.58 }).length, 0);
});

test('lista łączy jednakowe formatki i podaje numery szafek', () => {
    const boards = cabinetBoards('kitchen_base', BASE), names = { BODY: 'Płyta biała', FRONT: 'Płyta szara', HDF: 'HDF', PLY: 'Sklejka' };
    const units = [1, 2].map(no => ({ no, boards, materials: names })).concat({ no: 3, boards, materials: { ...names, FRONT: 'Płyta zielona' } });
    const rows = boardList(units), side = rows.find(r => r.name === 'Bok'), doors = rows.filter(r => r.name === 'Drzwi');
    assert.equal(side.count, 6);
    assert.deepEqual(side.units, [1, 2, 3]);
    assert.equal(doors.length, 2, 'inny kolor to osobna pozycja');
    assert.equal(rows.reduce((s, r) => s + r.count, 0), units.reduce((s, u) => s + u.boards.reduce((q, b) => q + b.count, 0), 0));
    assert.equal(BOARD_COLUMNS.length, rows[0].cells.length);
    const total = edgeTotals(rows).reduce((s, r) => s + r.length, 0);
    near(total, units.reduce((s, u) => s + u.boards.reduce((q, b) => q + b.count * b.edges.reduce((p, e) => p + e, 0), 0), 0));
    assert.deepEqual(hardwareList([{ no: 1, hardware: [{ name: 'Zawias', count: 2 }] }, { no: 4, hardware: [{ name: 'Zawias', count: 3 }] }]), [{ name: 'Zawias', count: 5, units: [1, 4] }]);
});

test('numery: ścianami, od dołu do góry, od lewej do prawej', () => {
    const units = [{ id: 'g', group: 0, y: 1.45, u: 0 }, { id: 'b', group: 0, y: 0, u: 1 }, { id: 'a', group: 0, y: 0, u: 0 }, { id: 'z', group: 1, y: 0, u: -3 }];
    assert.deepEqual([...numberUnits(units)], [['a', 1], ['b', 2], ['g', 3], ['z', 4]]);
});

test('cokół: sąsiednie szafki dają jeden odcinek', () => {
    assert.deepEqual(joinSpans([[0.6, 1.2], [0, 0.6], [2, 2.6]]), [[0, 1.2], [2, 2.6]]);
});

test('wycięcia w blacie: płyta od krawędzi blatu, zlew podwieszany według misy', () => {
    const top = { u0: 0, u1: 3, depth: 0.6 };
    const [sink, hob] = topCutouts(top, [{ kind: 'HOB', u: 2, v: 0.05, width: 0.6, depth: 0.5 }, { kind: 'SINK', u: 1, v: 0.06, width: 0.8, depth: 0.5, isUnder: true }, { kind: 'SINK', u: 4, v: 0.06, width: 0.8, depth: 0.5 }]);
    assert.equal(sink.kind, 'SINK');
    near(sink.u1 - sink.u0, 0.56);
    near(hob.u0, 1.72); near(hob.u1, 2.28);
    assert.ok(hob.v0 > 0.05 && hob.v1 < 0.55);
});

test('karta szafki podaje numer, wymiary i wszystkie formatki', () => {
    const boards = cabinetBoards('kitchen_base', BASE, kitchenCabinet('CORNER', 0.9));
    const svg = cardsSvg({ x: 0, y: 0, w: 270, h: 170 }, [{ numbers: [3, 7], title: 'Szafka <dolna>', assetId: 'kitchen_base', size: BASE, config: kitchenCabinet('CORNER', 0.9), boards, hardware: [{ name: 'Zawias', count: 2 }], notes: [] }]);
    assert.match(svg, /3, 7/);
    assert.match(svg, /&lt;dolna&gt;/);
    for (const b of boards) assert.ok(svg.includes(b.name), b.name);
    assert.doesNotMatch(svg, /NaN|undefined/);
});

test('szafka narożna: kolumna z zaślepką jest w jednym korpusie z sąsiednią', () => {
    const size = { x: 0.9, y: 0.86, z: 0.58 }, config = { columns: [{ width: 0.3, zones: [{ front: 'LEFT', fitting: 'CORNER' }] }, { zones: [{ front: 'BLIND' }] }] };
    const boards = cabinetBoards('kitchen_base', size, config), of = name => boards.filter(b => b.name === name);
    assert.equal(of('Bok').reduce((s, b) => s + b.count, 0), 2);
    assert.deepEqual(of('Wieniec dolny').map(b => Math.round(b.a * 1000)), [864]);
    assert.deepEqual(of('Plecy').map(b => Math.round(b.b * 1000)), [900]);
    assert.equal(of('Zaślepka').length, 1);
    assert.equal(cabinetHardware('kitchen_base', size, config).find(h => h.name === 'Nóżka').count, 4);
});
