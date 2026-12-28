// Szafy, garderoby i szafki łazienkowe dla stolarza oraz ruch ich drzwi: node --test "tests/joiner-fitted.test.mjs"
import test from 'node:test';
import assert from 'node:assert/strict';
import { basinCutouts, cabinetBoards, cabinetHardware, cardsSvg, fittedNotes, wardrobeBoards, wardrobeHardware } from '../StandaloneApp/wwwroot/joiner.js';
import { WARDROBE_PRESETS, newWardrobe, wardrobeModel } from '../StandaloneApp/wwwroot/wardrobe.js';
import { checkFrontMoves } from '../StandaloneApp/wwwroot/kitchen-checks.js';

const near = (a, b, msg = '') => assert.ok(Math.abs(a - b) < 1e-6, `${msg}: ${a} != ${b}`);
const count = (list, re) => list.filter(b => re.test(b.name)).reduce((s, b) => s + b.count, 0);
const SIZE = { x: 1.8, y: 2.4, z: 0.6 }, one = (id, more = {}) => ({ doors: 'NONE', columns: [{ zones: WARDROBE_PRESETS[id].make() }], ...more });

test('korpus szafy składa się na szerokość, wysokość i głębokość', () => {
    for (const doors of ['NONE', 'HINGED', 'SLIDING']) {
        const config = newWardrobe(SIZE.x, SIZE.y, doors), n = config.columns.length, boards = wardrobeBoards(SIZE, config), get = name => boards.filter(b => b.name === name);
        near(get('Wieniec dolny')[0].a, SIZE.x); near(get('Wieniec górny')[0].a, SIZE.x);
        near(get('Bok')[0].a + 0.036 + 0.08, SIZE.y, 'bok, wieńce i cokół');
        assert.equal(get('Bok')[0].count, 2);
        assert.equal(count(boards, /^Przegroda pionowa$/), n - 1);
        near(get('Plecy').reduce((s, b) => s + b.count * b.b, 0), SIZE.x, 'plecy');
        assert.equal(count(boards, /^Skrzydło przesuwne$/), doors === 'SLIDING' ? 2 : 0);
        assert.equal(count(boards, /^Drzwi/) > 0, doors === 'HINGED');
        const deep = { NONE: 0, HINGED: 0.022, SLIDING: 0.09 }[doors];
        near(get('Bok')[0].b + 0.003 + deep, SIZE.z, 'głębokość');
    }
});

test('każde gotowe wnętrze daje formatki i okucia bez pustych wymiarów', () => {
    for (const id of Object.keys(WARDROBE_PRESETS)) for (const doors of ['NONE', 'HINGED', 'SLIDING']) for (const x of [0.4, 0.9, 1.8]) {
        const size = { ...SIZE, x }, config = one(id, { doors }), label = `${id} ${doors} ${x}`;
        for (const b of wardrobeBoards(size, config)) assert.ok(b.a > 0.01 && b.b > 0.01 && b.t > 0 && b.count > 0 && b.material, `${label} ${b.name}`);
        for (const h of wardrobeHardware(size, config, { handle: 'BAR' })) assert.ok(h.count > 0 && !/NaN|undefined/.test(h.name), `${label} ${h.name}`);
    }
});

test('szuflady, półki, drążki i klapy zgadzają się z wnętrzem, także gdy drzwi blokują wysuw', () => {
    const boards = wardrobeBoards({ ...SIZE, x: 0.8 }, one('DRAWERS')), hardware = wardrobeHardware({ ...SIZE, x: 0.8 }, one('DRAWERS'));
    assert.equal(count(boards, /^Front szuflady$/), 4); assert.equal(count(boards, /^Dno szuflady$/), 4); assert.equal(count(hardware, /^Prowadnice szuflady/), 4);
    assert.equal(count(wardrobeHardware({ ...SIZE, x: 0.8 }, one('DOUBLE')), /^Drążek \d+ mm$/), 2);
    assert.equal(count(wardrobeHardware({ ...SIZE, x: 0.8 }, one('FLAPS')), /klap/i), 2);
    const middle = one('DRAWERS', { doors: 'SLIDING' });
    assert.ok(wardrobeModel(SIZE, middle).blocked.length > 0);
    assert.equal(count(wardrobeBoards(SIZE, middle), /^Front szuflady$/), 4);
    assert.match(fittedNotes('wardrobe_built', SIZE, middle).join(), /zablokowane/);
});

test('lustro, widoczne boki, zawiasy i system drzwi przesuwnych', () => {
    const mirrored = wardrobeBoards(SIZE, one('SHELVES', { doors: 'SLIDING', mirror: 'ALL' }));
    assert.equal(count(mirrored, /^Lustro$/), 2);
    assert.equal(mirrored.find(b => b.name === 'Lustro').material, 'MIRROR');
    assert.equal(wardrobeBoards(SIZE, one('SHELVES'), { sides: 'LR' }).find(b => b.name === 'Bok widoczny').count, 2);
    assert.equal(count(wardrobeHardware({ ...SIZE, x: 0.5 }, one('SHELVES', { doors: 'HINGED' })), /^Zawias$/), 5);
    assert.equal(count(wardrobeHardware(SIZE, one('SHELVES', { doors: 'SLIDING' })), /^System drzwi przesuwnych/), 1);
});

test('za długie płyty: uwaga o podziale na moduły', () => {
    assert.match(fittedNotes('wardrobe_built', { ...SIZE, x: 3.2 }, newWardrobe(3.2, 2.4)).join(), /arkusz/);
    assert.doesNotMatch(fittedNotes('wardrobe_built', SIZE, newWardrobe(1.8, 2.4)).join(), /arkusz/);
    assert.match(fittedNotes('wardrobe_built', SIZE, { inside: ['RAIL'], doors: 'SLIDING' }).join(), /Urządź szafę/);
});

test('szafka pod umywalkę: blat, trawersy pod misą i zawieszki', () => {
    const dims = { x: 0.8, y: 0.85, z: 0.48 }, inset = cabinetBoards('bath_vanity', dims), bowl = cabinetBoards('bath_vanity', dims, { bath: { basin: 'BOWL' } }), ceramic = cabinetBoards('bath_vanity', dims, { bath: { basin: 'CERAMIC' } });
    assert.equal(count(inset, /^Trawers$/), 2); assert.equal(count(inset, /^Wieniec górny$/), 0);
    assert.equal(count(bowl, /^Wieniec górny$/), 1); assert.equal(count(bowl, /^Trawers$/), 0);
    assert.deepEqual([inset, bowl, ceramic].map(b => count(b, /^Blat$/)), [1, 1, 0]);
    near(inset.find(b => b.name === 'Blat').t, 0.03);
    assert.equal(count(cabinetHardware('bath_vanity', dims), /^Zawieszka szafki$/), 2);
    assert.equal(count(cabinetHardware('bath_vanity', dims, { bath: { mount: 'PLINTH' } }), /^Nóżka$/), 4);
    assert.equal(count(cabinetHardware('bath_tall', { x: 0.35, y: 1.8, z: 0.35 }), /^Zawieszka szafki$/), 2);
    assert.match(fittedNotes('bath_vanity', dims).join(), /syfon.* 180 × \d+ mm/);
    assert.ok(cabinetHardware('bath_tall', { x: 0.35, y: 1.8, z: 0.35 }, { columns: [{ zones: [{ front: 'PULL', fitting: 'LAUNDRY' }] }] }).some(h => /^Kosz na pranie/.test(h.name)));
});

test('wycięcia w blacie na umywalkę, odpływ i baterię', () => {
    const dims = { x: 1.4, y: 0.85, z: 0.48 }, kinds = bath => basinCutouts(dims, { bath }).map(c => c.kind).sort().join();
    assert.equal(kinds({ count: 2 }), 'BASIN,BASIN,TAP,TAP');
    assert.equal(kinds({ basin: 'BOWL', tap: 'WALL' }), 'DRAIN');
    assert.equal(kinds({ basin: 'CERAMIC' }), '');
    for (const c of basinCutouts(dims, { bath: { count: 2 } })) assert.ok(c.u0 > 0 && c.u1 < dims.x && c.v0 > 0 && c.v1 < dims.z && c.u1 > c.u0);
});

test('karty szafy i szafki pod umywalkę', () => {
    const cards = [['wardrobe_built', SIZE, newWardrobe(1.8, 2.4)], ['bath_vanity', { x: 0.8, y: 0.85, z: 0.48 }, null]].map(([assetId, size, config], i) => ({ numbers: [i + 8], title: 'Mebel', assetId, size, config, boards: assetId === 'wardrobe_built' ? wardrobeBoards(size, config) : cabinetBoards(assetId, size, config), hardware: [], notes: [] }));
    const svg = cardsSvg({ x: 0, y: 0, w: 270, h: 170 }, cards);
    assert.doesNotMatch(svg, /NaN|undefined/);
    assert.match(svg, /Nr 8/); assert.match(svg, /Nr 9/); assert.match(svg, />320</);
});

// Ruch: szafa przy ścianie z = 0, przodem w stronę +z
const unit = (config, more = {}) => ({ key: 'furn:1', name: 'Szafa nr 1', assetId: 'wardrobe_built', size: { x: 0.8, y: 2.4, z: 0.6 }, config, x: 0, y: 0, z: 0, angle: 0, ...more });
const block = (x0, x1, z0, z1) => ({ key: 'wall:1', name: 'ściana', rect: { cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, angle: 0 }, y0: 0, y1: 2.6 });
const moves = (u, ...o) => checkFrontMoves([u], o).map(i => i.message).join();

test('drzwi, szuflady za drzwiami, klapy i drążek opuszczany szafy', () => {
    const far = block(-2, 2, 2, 2.1), close = block(-2, 2, 0.8, 0.9);
    for (const id of ['SHELVES', 'DRAWERS', 'FLAPS', 'LIFT', 'BASKETS', 'TROUSERS']) for (const doors of ['NONE', 'HINGED', 'SLIDING']) assert.equal(moves(unit(one(id, { doors })), far), '', `${id} ${doors}`);
    assert.match(moves(unit(one('SHELVES', { doors: 'HINGED' })), close), /drzwiczki otworzą się/);
    assert.match(moves(unit(one('DRAWERS')), close), /szuflada wysunie się tylko/);
    assert.match(moves(unit(one('FLAPS')), block(-2, 2, 0.65, 0.7)), /klap/);
    assert.match(moves(unit(one('LIFT')), close), /drążek/);
    assert.match(moves(unit(one('BASKETS')), close), /kosz wysunie się tylko/);
    assert.equal(moves(unit(one('SHELVES')), close), '');
    assert.equal(moves(unit(one('SHELVES', { doors: 'SLIDING' })), close), '');
    // same drzwi mają miejsce, szuflada za nimi już nie
    assert.match(moves(unit(one('DRAWERS', { doors: 'HINGED' })), block(-0.2, 0.2, 1.05, 1.1)), /szuflada|drzwiczki/);
});

test('szafka pod umywalkę wisi: niska przeszkoda pod nią nie przeszkadza', () => {
    const vanity = { ...unit(null), assetId: 'bath_vanity', size: { x: 0.8, y: 0.85, z: 0.48 } };
    assert.equal(moves(vanity, { ...block(-1, 1, 0.6, 0.7), y1: 0.25 }), '');
    assert.match(moves(vanity, block(-1, 1, 0.7, 0.8)), /szuflada wysunie się tylko/);
    const wall = { ...block(-1, 1, 0.55, 0.6), y1: 0.25 }, other = { ...vanity, key: 'furn:2', name: 'Szafka 2', x: 0, z: 1.1, angle: Math.PI };
    assert.equal(checkFrontMoves([vanity, other], [wall]).length, 2);
});
