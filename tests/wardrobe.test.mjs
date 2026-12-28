// Uruchomienie z katalogu głównego: node --test "tests/wardrobe.test.mjs"
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { frontTarget, openReach, toggleFront } from '../StandaloneApp/wwwroot/cabinet.js';
import { WARDROBE_PRESETS, WARDROBE_ZONES, bestColumns, closedWardrobe, fullWardrobe, mirrorWardrobe, newCloset, newHallway, newWardrobe, packWardrobe, wardrobeFronts, wardrobeModel, wardrobeNotes, wardrobeZones } from '../StandaloneApp/wwwroot/wardrobe.js';
import { frontHandles, furnitureParts } from '../StandaloneApp/wwwroot/furniture.js';

const near = (a, b, msg = '') => assert.ok(Math.abs(a - b) < 1e-6, `${msg}: ${a} != ${b}`);
const SIZE = { x: 2.4, y: 2.6, z: 0.65 };
const column = (...zones) => ({ zones });
const drawers = column({ kind: 'DRAWERS', count: 3, height: 0.6 }, { kind: 'RAIL' });

test('szafa sprzed kreatora: te same bryły co dotąd', () => {
    const hash = parts => createHash('sha1').update(parts.map(p => [p.shape, p.mat, ...['x', 'y', 'z', 'w', 'h', 'd'].map(k => (p[k] || 0).toFixed(4))].join(' ')).sort().join('\n')).digest('hex').slice(0, 12);
    const sizes = [[2, 2.6, 0.65], [1.6, 2.4, 0.6], [3.2, 2.7, 0.65]], configs = [null, { inside: ['DRAWERS', 'SHELVES'], doors: 'NONE' }, { inside: ['RAIL', 'DOUBLE', 'LONG', 'DRAWERS'], doors: 'HINGED' }, { inside: ['DRAWERS', 'DRAWERS', 'SHELVES'], doors: 'MIRROR' }];
    const was = [['647c16d76763', '92a5d2dbd5b5', '76a275a06236', '3ef1255ef9ca'], ['bb65b926e90f', 'dc8711f3d1f5', 'df127def948e', '33579d420802'], ['c7d1826cba38', 'aceede2c161d', 'a47539a5f05f', '6422a41a68a5']];
    sizes.forEach(([x, y, z], i) => configs.forEach((config, j) => {
        assert.equal(hash(furnitureParts('wardrobe_built', { x, y, z }, config)), was[i][j], `${x} m, ${JSON.stringify(config)}`);
        const m = wardrobeModel({ x, y, z }, config);
        assert.equal(m.moving.some(p => p.motion.kind === (config?.doors === 'HINGED' ? 'HINGE' : 'SHIFT')), config?.doors !== 'NONE', 'drzwi się otwierają');
    }));
});

test('kolumny: podane szerokości co do centymetra, reszta po równo, strefy wypełniają wysokość', () => {
    const zones = wardrobeZones(SIZE, { doors: 'NONE', columns: [{ width: 0.73, ...drawers }, drawers, drawers] }), first = zones.filter(z => z.index === 0);
    near(first[0].x1 - first[0].x0, 0.73);
    near(first[1].x1 - first[1].x0, (2.4 - 0.73) / 2);
    near(first[0].x0, -1.2); near(first[2].x1, 1.2);
    near(zones[0].y1 - zones[0].y0, 0.6); near(zones[1].y1, 2.6);
});

test('każde wnętrze mieści się w szafie, a drzwi i szuflady mają swój ruch', () => {
    for (const doors of ['SLIDING', 'HINGED', 'NONE']) for (const id of Object.keys(WARDROBE_PRESETS)) for (const x of [0.5, 0.8, 1.2]) {
        const size = { x, y: 2.5, z: 0.62 }, config = { doors, leaves: 2, columns: [{ zones: WARDROBE_PRESETS[id].make(2.5) }] }, m = wardrobeModel(size, config);
        for (const p of [...m.body, ...m.shell, ...m.moving.flatMap(q => [...q.front, ...q.inside])]) {
            assert.ok(Math.min(p.w, p.h, p.d) > 0, `${id} ${doors} ${x}: ${p.mat} ${p.w} ${p.h} ${p.d}`);
            assert.ok(p.x - p.w / 2 > -x / 2 - 1e-6 && p.x + p.w / 2 < x / 2 + 1e-6 && p.y > -1e-6 && p.y + p.h < 2.5 + 1e-6 && p.z - p.d / 2 > -1e-6 && p.z + p.d / 2 < 0.62 + 1e-6, `${id} ${doors} ${x}: ${JSON.stringify(p)}`);
        }
    }
    for (const kind of Object.keys(WARDROBE_ZONES)) assert.ok(wardrobeModel(SIZE, { doors: 'NONE', columns: [column({ kind })] }).shell.length > 5, kind);
});

const statesOf = model => new Map(model.moving.map(p => [p.id, { id: p.id, behind: p.behind, clash: p.clash, sweep: p.sweep, isLeaf: p.motion.kind === 'SHIFT', isOpen: false, value: 0 }]));
const settle = states => { for (let i = 0; i < 20; i++) for (const s of states.values()) s.value = frontTarget(states, s); return [...states.values()].filter(s => s.value).map(s => s.id).join(); };

test('drzwi przesuwne: skrzydła się wymijają, a szuflada wychodzi tylko w odsłoniętym miejscu', () => {
    const m = wardrobeModel(SIZE, { doors: 'SLIDING', leaves: 2, columns: [drawers, drawers, drawers, drawers] }), states = statesOf(m);
    assert.deepEqual(m.blocked, []);
    toggleFront(states, '0.0.0');
    assert.equal(settle(states), 'L0,0.0.0', 'szuflada otwiera skrzydło przed sobą');
    toggleFront(states, '3.0.1');
    assert.equal(settle(states), 'L1,3.0.1', 'drugie skrzydło chowa szufladę i pierwsze skrzydło');
    // skrzydło czeka, aż szuflada na jego drodze się schowa
    toggleFront(states, 'L0');
    assert.equal(frontTarget(states, states.get('L0')), 0);
    assert.equal(settle(states), 'L0');
    toggleFront(states, 'L0');
    assert.equal(settle(states), '');
});

test('trzy skrzydła: otwarte nie zasłania wysuniętej szuflady', () => {
    const m = wardrobeModel({ ...SIZE, x: 3 }, { doors: 'SLIDING', leaves: 3, columns: [drawers, drawers, drawers] }), states = statesOf(m);
    toggleFront(states, '1.0.0');
    assert.equal(settle(states), 'L1,1.0.0');
    toggleFront(states, 'L2');
    assert.equal(settle(states), 'L1,L2', 'szuflada się chowa, zanim nadjedzie skrzydło');
    toggleFront(states, '1.0.0');
    assert.equal(settle(states), 'L1,1.0.0', 'skrzydło odjeżdża, zanim wyjdzie szuflada');
});

test('kolumna na styku skrzydeł: szuflady się nie wysuną i okno o tym mówi', () => {
    const config = { doors: 'SLIDING', leaves: 2, columns: [drawers, drawers, drawers] }, m = wardrobeModel(SIZE, config);
    assert.deepEqual(m.blocked, [1]);
    assert.ok(!m.moving.some(p => p.id.startsWith('1.')));
    assert.match(wardrobeNotes(SIZE, config).join(' '), /Kolumna 2.*skrzyde/);
    assert.deepEqual(wardrobeModel(SIZE, { ...config, doors: 'HINGED' }).blocked, []);
    for (const x of [0.4, 1, 1.4, 1.8, 2.07, 2.4, 3, 3.7, 4.5, 7.4, 8]) for (const doors of ['SLIDING', 'HINGED', 'NONE']) assert.deepEqual(wardrobeNotes({ ...SIZE, x }, newWardrobe(x, 2.6, doors)), [], `nowa szafa ${x} m, ${doors}: bez uwag`);
});

test('„Otwórz wszystko” nie każe się zderzyć', () => {
    for (const [x, leaves] of [[2.4, 2], [3, 3], [4, 4], [5, 5]]) {
        const m = wardrobeModel({ ...SIZE, x }, { doors: 'SLIDING', leaves, columns: Array.from({ length: bestColumns(x, 'SLIDING', leaves) }, () => drawers) }), states = statesOf(m), reach = openReach(m.moving);
        assert.ok(reach.size > 1);
        for (const id of reach.keys()) states.get(id).isOpen = true;
        settle(states);
        for (const s of states.values()) assert.equal(s.value === 1, reach.has(s.id), `${leaves} skrzydła: ${s.id}`);
    }
});

test('drzwi uchylne: do 60 cm pojedyncze, szersze podwójne, uchwyt na wysokości ręki', () => {
    const config = { doors: 'HINGED', columns: [{ width: 0.6, hinge: 'RIGHT', ...drawers }, { width: 1, ...drawers }, { width: 0.8, ...drawers }] }, m = wardrobeModel(SIZE, config);
    assert.equal(m.moving.filter(p => p.motion.kind === 'HINGE').map(p => p.id).join(), 'D0,D1.L,D1.R,D2.L,D2.R');
    assert.ok(m.moving[0].motion.angle > 0, 'zawiasy z prawej');
    const handles = frontHandles('wardrobe_built', SIZE, 'BAR', config);
    assert.equal(handles.length, 5);
    for (const [bar] of handles) assert.ok(bar.y > 0.8 && bar.y + bar.h < 1.3, `${bar.y}`);
    assert.equal(wardrobeFronts(SIZE, null).length, 0, 'przesuwne bez uchwytów');
});

test('dawna szafa w kreatorze: to samo wnętrze w nowym zapisie, potem krótki zapis', () => {
    const full = fullWardrobe({ inside: ['DRAWERS', 'DOUBLE'], doors: 'MIRROR' }, SIZE);
    assert.equal(full.doors, 'SLIDING'); assert.equal(full.mirror, 'HALF'); assert.equal(full.columns.length, 2);
    assert.deepEqual(full.columns[1].zones.map(z => z.kind), ['RAIL', 'RAIL', 'OPEN']);
    const packed = packWardrobe(full, SIZE);
    assert.deepEqual(fullWardrobe(packed, SIZE), full);
    assert.ok(!('width' in packed.columns[0]) && !('hinge' in packed.columns[0]));
    assert.deepEqual(fullWardrobe({ columns: [{ zones: [{ kind: 'X', height: -1, count: 99 }] }], doors: 'Y' }, SIZE).columns[0].zones, [{ kind: 'OPEN', height: null, count: 0 }]);
});

test('lustro: kolumny i zawiasy po drugiej stronie', () => {
    assert.deepEqual(mirrorWardrobe({ inside: ['RAIL', 'SHELVES'], doors: 'SLIDING' }).inside, ['SHELVES', 'RAIL']);
    const m = mirrorWardrobe({ doors: 'HINGED', columns: [{ width: 0.5, zones: [{ kind: 'RAIL' }] }, { hinge: 'RIGHT', zones: [{ kind: 'OPEN' }] }] });
    assert.equal(m.columns[1].width, 0.5); assert.equal(m.columns[1].hinge, 'RIGHT'); assert.equal(m.columns[0].hinge, undefined);
    assert.equal(mirrorWardrobe(undefined), undefined);
});

test('zamknięta nowa szafa to jedna bryła z drzwiami', () => {
    const parts = closedWardrobe(SIZE, newWardrobe(2.4, 2.6));
    assert.ok(parts.length < 8, `${parts.length}`);
    near(parts.filter(p => p.mat === 'front').length, 2);
});

test('przedpokój: ławka bez drzwi obok szafy z drzwiami', () => {
    const config = newHallway(2.2, 2.6), size = { x: 2.2, y: 2.6, z: 0.6 }, m = wardrobeModel(size, config), full = fullWardrobe(config, size), open = full.columns.findIndex(c => c.open);
    assert.ok(open >= 0 && full.columns.some(c => !c.open));
    assert.deepEqual(full.columns[open].zones.map(z => z.kind), ['SHOES', 'SEAT', 'HOOKS', 'OPEN']);
    assert.ok(!m.moving.some(p => p.id === `D${open}` || p.id.startsWith(`D${open}.`)), 'nad ławką nie ma drzwi');
    assert.ok(m.isSeeThrough);
    assert.deepEqual(fullWardrobe(packWardrobe(config, size), size), full);
    // nad siedziskiem nie ma półki
    const seat = wardrobeZones(size, config).find(z => z.kind === 'SEAT');
    assert.ok(!m.shell.some(p => p.mat === 'white' && p.h < 0.03 && Math.abs(p.y + p.h / 2 - seat.y1) < 0.02 && p.x > seat.x0 && p.x < seat.x1));
    for (const x of [0.6, 1, 1.05, 1.3, 1.7, 2.2, 3.4, 5]) for (const z of [0.35, 0.45, 0.6]) assert.deepEqual(wardrobeNotes({ x, y: 2.6, z }, newHallway(x, 2.6, 'HINGED', z)), [], `${x} × ${z}`);
});

test('szuflady za drzwiami nie liczą się do frontów, a w kolumnie bez drzwi tak', () => {
    const size = { x: 1.2, y: 2.4, z: 0.6 }, fronts = config => closedWardrobe(size, config).filter(p => p.mat === 'front').length;
    assert.equal(fronts({ doors: 'HINGED', columns: [{ open: true, ...drawers }, drawers] }), 3 + 1);
    const handles = frontHandles('wardrobe_built', size, 'BAR', { doors: 'HINGED', columns: [{ open: true, ...drawers }, drawers] });
    assert.equal(handles.length, 4);
});

test('szafka uchylna na buty: klapy odchylają się do przodu i mają uchwyty', () => {
    const size = { x: 0.6, y: 1.2, z: 0.35 }, config = { doors: 'NONE', columns: [column({ kind: 'FLAPS', count: 2 })] }, flaps = wardrobeModel(size, config).moving;
    assert.equal(flaps.length, 2);
    for (const f of flaps) { assert.equal(f.motion.kind, 'LIFT'); assert.ok(f.motion.angle > 0.3 && f.motion.y <= f.front[0].y + 1e-6); }
    assert.equal(frontHandles('wardrobe_built', size, 'KNOB', config).length || frontHandles('wardrobe_built', size, 'BAR', config).length, 2);
});

test('garderoba w narożniku: do ostatniej kolumny zostaje dojście i nic się z niej nie wysuwa', () => {
    for (const z of [0.4, 0.5, 0.6]) for (const side of [1, -1]) for (const x of [1.4, 2, 2.6, 3.5, 5]) {
        const size = { x, y: 2.6, z }, corner = { side, depth: z }, config = newCloset(x, 2.6, corner), m = wardrobeModel(size, config), c = side > 0 ? m.columns.length - 1 : 0;
        assert.equal(config.doors, 'NONE');
        assert.ok(m.columns[c].x1 - m.columns[c].x0 - z >= 0.349, `${x}`);
        assert.ok(!m.moving.some(p => p.id.startsWith(`${c}.`)));
        assert.deepEqual(wardrobeNotes(size, config, corner).filter(n => !n.startsWith('W środku')), [], `${x} ${side} ${z}`);
    }
    const bad = { doors: 'NONE', columns: [drawers, { width: 0.6, ...drawers }] };
    assert.match(wardrobeNotes({ x: 2, y: 2.6, z: 0.5 }, bad, { side: 1, depth: 0.5 }).join(' '), /narożnik/);
    assert.match(wardrobeNotes({ x: 2, y: 2.6, z: 0.5 }, { ...bad, doors: 'HINGED' }, { side: 1, depth: 0.5 }).join(' '), /[Dd]rzwi/);
});
