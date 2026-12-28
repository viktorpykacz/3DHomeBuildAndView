// Uruchomienie z katalogu głównego: node --test "tests/cabinet.test.mjs"
import test from 'node:test';
import assert from 'node:assert/strict';
import { CABINET_PRESETS, FITTINGS, cabinetModel, cabinetZones, fitDoors, frontTarget, isCabinet, kitchenCabinet, mirrorCabinet, openReach, packCabinet, presetsFor, readCabinet, splitSizes, toggleFront, cabinetDevices, fittingsFor, frontsFor, handledFronts, sidePanels, underLight } from '../StandaloneApp/wwwroot/cabinet.js';
import { FURNITURE, frontHandles, furnitureParts } from '../StandaloneApp/wwwroot/furniture.js';

const near = (a, b, msg = '') => assert.ok(Math.abs(a - b) < 1e-6, `${msg}: ${a} != ${b}`);
const BASE = { x: 0.8, y: 0.86, z: 0.58 };
const one = (...zones) => ({ columns: [{ zones }] });
const inside = (parts, b, tol = 1e-6) => parts.every(p => p.x - p.w / 2 >= b.x0 - tol && p.x + p.w / 2 <= b.x1 + tol && p.y >= b.y0 - tol && p.y + p.h <= b.y1 + tol && p.z - p.d / 2 >= b.z0 - tol && p.z + p.d / 2 <= b.z1 + tol);

// Wygląd sprzed wnętrz szafek: stary projekt ma się nie zmienić.
const box = (mat, x, y, z, w, h, d) => ({ mat, x, y, z, w, h, d });
function before(w, h, d, { module = 0.6, plinth = 0, rows = 1 } = {}) {
    const t = 0.02, rowH = (h - plinth) / rows, n = Math.max(1, Math.round(w / module)), step = w / n;
    return [...(plinth ? [box('dark', 0, 0, (d - 0.06) / 2, w - 0.02, plinth, d - 0.06)] : []), box('white', 0, plinth, (d - t) / 2, w, h - plinth, d - t),
        ...Array.from({ length: n }, (_, i) => Array.from({ length: rows }, (_, r) => box('front', -w / 2 + step * (i + 0.5), plinth + r * rowH + 0.003, d - t / 2, step - 0.006, rowH - 0.006, t))).flat()];
}
const OLD = {
    kitchen_base: (w, h, d) => before(w, h, d, { plinth: 0.1, module: w }),
    kitchen_drawers: (w, h, d) => before(w, h, d, { plinth: 0.1, module: w, rows: 3 }),
    kitchen_dishwasher: (w, h, d) => before(w, h, d, { plinth: 0.1, module: w }),
    kitchen_fridge: (w, h, d) => before(w, h, d, { plinth: 0.1, module: w, rows: 2 }),
    kitchen_tall: (w, h, d) => before(w, h, d, { plinth: 0.1, rows: 2 }),
    kitchen_wall: (w, h, d) => before(w, h, d),
    kitchen_worktop: (w, h, d) => [...before(w, h - 0.04, d - 0.02, { plinth: 0.1 }), box('wood', 0, h - 0.04, d / 2, w, 0.04, d)],
    kitchen_island: (w, h, d) => [...before(w - 0.04, h - 0.04, d * 0.7, { plinth: 0.1 }).map(p => ({ ...p, z: p.z + d * 0.3 - 0.01 })), box('wood', 0, h - 0.04, d / 2, w, 0.04, d)]
};
const key = p => [p.mat, ...['x', 'y', 'z', 'w', 'h', 'd'].map(k => (Math.round(p[k] * 1e5) / 1e5 + 0).toFixed(5))].join(' ');
for (const [id, old] of Object.entries(OLD)) test(`${FURNITURE[id].name}: bez ustawień wygląda jak dotąd`, () => {
    for (const k of [0.5, 1, 1.5, 2.2]) {
        const { y, z } = FURNITURE[id].size, w = FURNITURE[id].size.x * k;
        assert.deepEqual(furnitureParts(id, { x: w, y, z }).map(key).sort(), old(w, y, z).map(key).sort());
    }
});

test('podział wysokości: stałe zostają, reszta po równo, bez reszty rośnie najwyższa', () => {
    assert.deepEqual(splitSizes(0.76, [0.14, null, null]).map(v => Math.round(v * 1000)), [140, 310, 310]);
    assert.deepEqual(splitSizes(1, [0.2, 0.5]).map(v => Math.round(v * 1000)), [200, 800]);
    const tight = splitSizes(0.5, [0.4, 0.4, null]);
    near(tight.reduce((a, b) => a + b, 0), 0.5);
    assert.ok(tight.every(v => v > 0.04));
});

test('strefy wypełniają front szafki bez dziur, od dołu do góry', () => {
    const zones = cabinetZones('kitchen_drawers', BASE, one({ front: 'DRAWER' }, { front: 'DRAWER' }, { front: 'DRAWER', height: 0.14 }));
    near(zones[0].y0, 0.1); near(zones.at(-1).y1, 0.86); near(zones[2].y1 - zones[2].y0, 0.14);
    zones.slice(1).forEach((z, i) => near(z.y0, zones[i].y1));
});

test('odczyt odrzuca nieznane wartości i nie pozwala na zmywarkę z szufladami', () => {
    const c = readCabinet({ columns: [{ zones: [{ front: 'XXX', shelves: 99, drawers: -2, fitting: 'BZDURA', height: 'a' }] }] }, 'kitchen_base', BASE);
    assert.equal(c.columns[0].zones[0].front, 'LEFT');
    assert.deepEqual([c.columns[0].zones[0].shelves, c.columns[0].zones[0].drawers, c.columns[0].zones[0].fitting, c.columns[0].zones[0].height], [6, 0, 'NONE', null]);
    assert.deepEqual(readCabinet(one({ front: 'DRAWER' }), 'kitchen_dishwasher', BASE).columns[0].zones.map(z => z.front), ['DROP']);
    assert.ok(!isCabinet('kitchen_sink') && isCabinet('kitchen_tall'));
});

test('każda szuflada wysuwa się osobno i mieści się w szafce', () => {
    const m = cabinetModel('kitchen_drawers', BASE, one({ front: 'DRAWER' }, { front: 'DRAWER', height: 0.2 }, { front: 'DRAWER', height: 0.14, fitting: 'CUTLERY' }));
    assert.equal(m.moving.length, 3);
    for (const p of m.moving) {
        assert.equal(p.motion.kind, 'SLIDE');
        assert.ok(p.motion.dist >= 0.45 && p.motion.dist <= 0.55);
        assert.ok(p.inside.length >= 4 && inside(p.inside, { x0: -0.4 + 0.018, x1: 0.4 - 0.018, y0: 0.1, y1: 0.86, z0: 0, z1: 0.58 }));
    }
    const [a, b] = m.moving.map(p => [Math.min(...p.inside.map(q => q.y)), Math.max(...p.inside.map(q => q.y + q.h))]);
    assert.ok(a[1] < b[0], 'szuflady się nie przenikają');
});

test('szuflady za drzwiczkami: bez uchwytu, za frontem, z półką nad nimi', () => {
    const size = { x: 0.6, y: 0.86, z: 0.58 }, m = cabinetModel('kitchen_base', size, one({ front: 'LEFT', drawers: 2, shelves: 1 }));
    const door = m.moving.find(p => p.front.length), inner = m.moving.filter(p => p.behind.length);
    assert.equal(inner.length, 2);
    assert.ok(inner.every(p => p.behind[0] === door.id && !p.front.length && inside(p.inside, { x0: -0.282, x1: 0.282, y0: 0.1, y1: 0.86, z0: 0, z1: 0.56 })));
    const top = Math.max(...inner.flatMap(p => p.inside.map(q => q.y + q.h)));
    assert.ok(m.shell.some(p => p.mat === 'white' && p.h < 0.02 && p.y >= top - 1e-6 && p.y < 0.8), 'półka nad szufladami');
    assert.equal(frontHandles('kitchen_base', size, 'BAR', one({ front: 'LEFT', drawers: 2 })).length, 1);
});

test('drzwi podwójne: dwa skrzydła, szuflada w środku czeka na oba', () => {
    const m = cabinetModel('kitchen_base', BASE, one({ front: 'PAIR', drawers: 1 })), leaves = m.moving.filter(p => p.front.length);
    assert.equal(leaves.length, 2);
    assert.ok(leaves[0].motion.angle < 0 && leaves[1].motion.angle > 0, 'skrzydła otwierają się na zewnątrz');
    assert.deepEqual(m.moving.find(p => p.behind.length).behind, leaves.map(p => p.id));
});

test('szuflada ukryta w dużej szufladzie czeka na jej front', () => {
    const m = cabinetModel('kitchen_drawers', BASE, one({ front: 'DRAWER', inner: true }, { front: 'DRAWER' }));
    const inner = m.moving.find(p => p.behind.length), outer = m.moving[0];
    assert.deepEqual(inner.behind, [outer.id]);
    const top = Math.max(...outer.inside.map(p => p.y + p.h));
    assert.ok(Math.min(...inner.inside.map(p => p.y)) >= top - 1e-6);
});

test('okucia: cargo i kosze jadą z frontem, karuzela się kręci, front do góry ma oś u góry', () => {
    const cargo = cabinetModel('kitchen_base', { x: 0.3, y: 0.86, z: 0.58 }, one({ front: 'PULL', fitting: 'CARGO' })).moving;
    assert.ok(cargo.length === 1 && cargo[0].motion.kind === 'SLIDE' && cargo[0].inside.length > 4);
    assert.ok(cabinetModel('kitchen_base', BASE, one({ front: 'PULL', fitting: 'BINS' })).moving[0].inside.filter(p => p.mat === 'dark').length >= 2);
    const spin = cabinetModel('kitchen_base', { x: 0.9, y: 0.86, z: 0.58 }, one({ front: 'LEFT', fitting: 'CAROUSEL' })).moving.find(p => p.motion.kind === 'SPIN');
    assert.ok(spin && spin.behind.length === 1);
    const lift = cabinetModel('kitchen_wall', { x: 0.8, y: 0.4, z: 0.35 }, one({ front: 'LIFT' })).moving[0];
    near(lift.motion.y, 0.4); assert.ok(lift.motion.angle < 0);
});

test('witryna i szafka bez frontu pokazują wnętrze także zamknięte', () => {
    const size = FURNITURE.kitchen_wall.size;
    assert.equal(cabinetModel('kitchen_wall', size, one({ front: 'LEFT' })).isSeeThrough, false);
    const glass = cabinetModel('kitchen_wall', size, one({ front: 'LEFT', glass: true }));
    assert.ok(glass.isSeeThrough && glass.moving[0].front.some(p => p.mat === 'glass'));
    const open = cabinetModel('kitchen_wall', size, one({ front: 'OPEN', shelves: 2 }));
    assert.ok(open.isSeeThrough && !open.moving.length);
    assert.ok(furnitureParts('kitchen_wall', size, one({ front: 'OPEN' })).length > 4);
});

test('każdy gotowy zestaw i każde okucie daje poprawne bryły w każdej szerokości', () => {
    for (const id of ['kitchen_base', 'kitchen_wall', 'kitchen_tall']) for (const { id: preset } of presetsFor(id)) for (const x of [0.3, 0.45, 0.6, 0.9, 1.2]) {
        const size = { ...FURNITURE[id].size, x }, m = cabinetModel(id, size, CABINET_PRESETS[preset].make(size)), all = [...m.shell, ...m.body, ...m.moving.flatMap(p => [...p.front, ...p.inside])];
        assert.ok(all.every(p => [p.w, p.h, p.d].every(v => v > 0) && [p.x, p.y, p.z].every(Number.isFinite)), `${id} ${preset} ${x}`);
        assert.ok(inside(all, { x0: -x / 2, x1: x / 2, y0: 0, y1: size.y, z0: 0, z1: size.z + (/OVEN/.test(preset) ? 0.035 : 0) }), `${id} ${preset} ${x} wystaje`);
        assert.equal(new Set(m.moving.map(p => p.id)).size, m.moving.length);
        assert.ok(m.moving.every(p => p.name && p.behind.every(b => m.moving.some(q => q.id === b))));
    }
    assert.ok(Object.values(FITTINGS).every(list => list.length));
});

test('odbicie lustrzane zamienia strony drzwi i kolejność kolumn', () => {
    const c = { columns: [{ zones: [{ front: 'LEFT' }] }, { zones: [{ front: 'DRAWER' }] }] };
    assert.deepEqual(mirrorCabinet(c).columns.map(k => k.zones[0].front), ['DRAWER', 'RIGHT']);
    assert.equal(mirrorCabinet(undefined), undefined);
});

// ---- Kolejność otwierania ----
const states = () => new Map([['d', { id: 'd', behind: [], isOpen: false, value: 0 }], ['s', { id: 's', behind: ['d'], isOpen: false, value: 0 }]]);

test('szuflada otwierana przy zamkniętych drzwiach najpierw otwiera drzwi', () => {
    const all = states();
    toggleFront(all, 's');
    assert.ok(all.get('d').isOpen && all.get('s').isOpen);
    assert.deepEqual([frontTarget(all, all.get('d')), frontTarget(all, all.get('s'))], [1, 0]);
    all.get('d').value = 0.95;
    assert.equal(frontTarget(all, all.get('s')), 1);
});

test('zamykane drzwi czekają, aż szuflada się schowa', () => {
    const all = states();
    for (const s of all.values()) Object.assign(s, { isOpen: true, value: 1 });
    toggleFront(all, 'd');
    assert.equal(all.get('s').isOpen, false);
    assert.deepEqual([frontTarget(all, all.get('d')), frontTarget(all, all.get('s'))], [1, 0]);
    all.get('s').value = 0;
    assert.equal(frontTarget(all, all.get('d')), 0);
});

test('szufladę w środku zamyka się bez zamykania drzwi', () => {
    const all = states();
    for (const s of all.values()) Object.assign(s, { isOpen: true, value: 1 });
    toggleFront(all, 's');
    assert.ok(all.get('d').isOpen && !all.get('s').isOpen);
});

// ---- Kreator i zapis ----
test('zaślepka narożnika: stały front bez uchwytu, drzwi tylko w dostępnej części', () => {
    const size = { x: 0.9, y: 0.86, z: 0.58 }, c = kitchenCabinet('CORNER', 0.9), m = cabinetModel('kitchen_base', size, c);
    const zones = cabinetZones('kitchen_base', size, c);
    assert.deepEqual(zones.map(z => z.front), ['LEFT', 'BLIND']);
    near(zones[0].x1 - zones[0].x0, 0.3);
    assert.equal(frontHandles('kitchen_base', size, 'BAR', c).length, 1);
    assert.equal(furnitureParts('kitchen_base', size, c).filter(p => p.mat === 'front').length, 2);
    assert.ok(m.shell.some(p => p.mat === 'front'), 'zaślepka zostaje po otwarciu drzwi');
});

test('kreator dobiera wnętrze do rodzaju szafki', () => {
    const fronts = (...a) => kitchenCabinet(...a)?.columns[0].zones.map(z => z.front).join(' ');
    assert.equal(fronts('CABINET', 0.6, 'SHELF'), undefined);
    assert.equal(fronts('CABINET', 0.8, 'SHELF'), 'PAIR');
    assert.equal(fronts('CABINET', 0.6, 'DRAWERS'), 'DRAWER DRAWER DRAWER');
    assert.equal(kitchenCabinet('CABINET', 0.6, 'BEHIND').columns[0].zones[0].drawers, 3);
    assert.equal(kitchenCabinet('SINK', 0.8, 'DRAWERS').columns[0].zones[0].fitting, 'SINK');
    assert.equal(fronts('HOB', 0.6, 'SHELF'), 'DRAWER DRAWER DRAWER');
    assert.equal(kitchenCabinet('DISHWASHER', 0.6), undefined);
});

test('zapis pomija wartości domyślne, a szafka domyślna nie zapisuje się wcale', () => {
    const size = FURNITURE.kitchen_base.size;
    assert.equal(packCabinet(readCabinet(null, 'kitchen_base', size), 'kitchen_base', size), undefined);
    const packed = packCabinet(readCabinet(one({ front: 'LEFT', drawers: 2 }, { front: 'DRAWER', height: 0.1400001 }), 'kitchen_base', size), 'kitchen_base', size);
    assert.deepEqual(packed, one({ front: 'LEFT', drawers: 2 }, { front: 'DRAWER', height: 0.14 }));
    assert.deepEqual(readCabinet(packed, 'kitchen_base', size).columns[0].zones[0].drawers, 2);
});

test('„Otwórz wszystkie” wysuwa szuflady schodkami, od dołu najdalej', () => {
    const r = openReach(cabinetModel('kitchen_drawers', BASE, null).moving);
    assert.deepEqual([...r.values()], [1, 0.65, 0.3]);
    assert.deepEqual([...openReach(cabinetModel('kitchen_base', BASE, null).moving).values()], [1]);
    const row = { columns: [{ zones: [{ front: 'DRAWER' }, { front: 'DRAWER' }] }, { zones: [{ front: 'PULL' }] }] };
    assert.deepEqual([...openReach(cabinetModel('kitchen_base', BASE, row).moving).values()], [1, 0.3, 1], 'każda kolumna osobno');
});

test('zmiana szerokości: drzwi pojedyncze i podwójne według nowej szerokości', () => {
    const size = x => ({ ...BASE, x }), fronts = c => c?.columns[0].zones.map(z => z.front).join(' ');
    assert.equal(fronts(fitDoors(undefined, 'kitchen_base', size(0.6), size(0.8))), 'PAIR');
    assert.equal(fitDoors(one({ front: 'PAIR', shelves: 1 }), 'kitchen_base', size(0.8), size(0.6)), undefined, 'domyślna szafka bez zapisu');
    assert.equal(fronts(fitDoors(one({ front: 'RIGHT', drawers: 2 }), 'kitchen_base', size(0.5), size(0.6))), 'RIGHT');
    assert.equal(fronts(fitDoors(one({ front: 'DRAWER' }, { front: 'DRAWER' }), 'kitchen_base', size(0.5), size(0.9))), 'DRAWER DRAWER');
    assert.equal(fronts(fitDoors(one({ front: 'PAIR', fitting: 'SINK' }), 'kitchen_base', size(0.8), size(0.5))), 'LEFT');
});

const appliances = (assetId, size, id) => cabinetDevices(assetId, size, CABINET_PRESETS[id].make(size)).map(d => d.kind).join(' ');
test('słupek na piekarnik: piekarnik na wysokości blatu, mikrofala nad nim, strefy bez dziur', () => {
    const size = { x: 0.6, y: 2.17, z: 0.6 }, zones = cabinetZones('kitchen_tall', size, CABINET_PRESETS.TALL_OVEN_MICRO.make(size)), oven = zones.find(z => z.front === 'OVEN');
    assert.ok(oven.y0 > 0.75 && oven.y0 < 0.95, `${oven.y0}`);
    near(oven.y1 - oven.y0, 0.595);
    near(zones.at(-1).y1, 2.17);
    assert.equal(appliances('kitchen_tall', size, 'TALL_OVEN_MICRO'), 'OVEN MICROWAVE');
    assert.equal(appliances('kitchen_tall', size, 'TALL_OVEN'), 'OVEN');
});

test('piekarnik pod płytą, pralka i okap w szafce są urządzeniami, a nie frontami do pomalowania', () => {
    const base = { ...BASE, x: 0.6 }, wall = { x: 0.6, y: 0.72, z: 0.35 };
    assert.equal(appliances('kitchen_base', base, 'OVEN_BASE'), 'OVEN');
    assert.equal(appliances('kitchen_base', base, 'WASHER'), 'WASHER');
    assert.equal(appliances('kitchen_wall', wall, 'WALL_HOOD'), 'HOOD');
    assert.equal(cabinetDevices('kitchen_base', base, null).length, 0);
    const model = cabinetModel('kitchen_base', base, CABINET_PRESETS.OVEN_BASE.make(base)), oven = model.moving.find(m => m.name === 'piekarnik');
    assert.equal(oven.motion.kind, 'LIFT');
    assert.ok(oven.motion.angle > 0, 'drzwi opadają w dół');
    assert.ok(oven.front.every(p => p.mat !== 'front'));
    assert.equal(handledFronts('kitchen_base', base, CABINET_PRESETS.OVEN_BASE.make(base)).length, 1, 'uchwyt tylko na szufladzie');
});

test('w szerszej szafce piekarnik ma 60 cm, a boki domyka front', () => {
    const size = { ...BASE, x: 0.8 }, model = cabinetModel('kitchen_base', size, CABINET_PRESETS.OVEN_BASE.make(size)), door = model.moving.find(m => m.name === 'piekarnik').front[0];
    assert.ok(door.w <= 0.6 && door.w > 0.58);
    assert.equal(model.shell.filter(p => p.mat === 'front').length, 2);
});

test('piekarnik tylko tam, gdzie się mieści', () => {
    assert.ok(frontsFor('kitchen_tall').includes('OVEN') && !frontsFor('kitchen_wall').includes('OVEN') && frontsFor('kitchen_wall').includes('MICRO'));
    assert.ok(!fittingsFor('kitchen_wall', 'LEFT').includes('WASHER') && fittingsFor('kitchen_wall', 'LEFT').includes('HOOD') && !fittingsFor('kitchen_base', 'LEFT').includes('HOOD'));
});

test('gotowe zestawy słupków i szafki narożnej z kreatora', () => {
    const size = { x: 0.6, y: 2.17, z: 0.6 }, first = c => c.columns[0].zones[0];
    assert.equal(kitchenCabinet('OVEN', 0.6).columns[0].zones.filter(z => z.front === 'OVEN').length, 1);
    assert.equal(first(kitchenCabinet('PANTRY', 0.6)).front, 'LEFT');
    assert.equal(first(kitchenCabinet('WASHER', 0.6)).fitting, 'WASHER');
    assert.equal(first(CABINET_PRESETS.TALL_BROOM.make(size)).fitting, 'BROOM');
    const corner = kitchenCabinet('WALL_CORNER', 0.9);
    near(corner.columns[1].width, 0.35);
    assert.equal(corner.columns[1].zones[0].front, 'BLIND');
    assert.equal(first(kitchenCabinet('WALL_CABINET', 0.8)).front, 'PAIR');
    assert.equal(kitchenCabinet('WALL_CABINET', 0.6), undefined);
});

test('boki wykończeniowe zakrywają oba boki, od podłogi i na całą głębokość', () => {
    const sides = sidePanels('kitchen_base', BASE);
    assert.equal(sides.length, 2);
    for (const p of sides) { assert.equal(p.mat, 'side'); near(p.y, 0); near(p.h, BASE.y); }
    assert.equal(sidePanels('kitchen_hood', BASE).length, 0);
});

test('listwa LED świeci pod szafką, przy przedniej krawędzi, na całej szerokości', () => {
    const parts = underLight({ x: 0.8, y: 0.72, z: 0.35 });
    assert.ok(parts.some(p => p.mat === 'led') && parts.every(p => p.y < 0 && p.y > -0.02 && p.z > 0.2 && p.z < 0.35));
    near(Math.max(...parts.map(p => p.w)), 0.8);
});
