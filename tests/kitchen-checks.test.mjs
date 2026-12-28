// Uruchomienie z katalogu głównego: node --test "tests/kitchen-checks.test.mjs"
import test from 'node:test';
import assert from 'node:assert/strict';
import { KITCHEN_RULES, checkFrontMoves, checkHoods, checkKitchenPoints, checkOpenDishwasher } from '../StandaloneApp/wwwroot/kitchen-checks.js';

// Szafka przy ścianie z = 0, frontem w stronę +z; x to środek
const unit = (no, x, zones, more = {}) => ({ key: `furn:${no}`, name: `Szafka ${no}`, assetId: 'kitchen_base', size: { x: 0.6, y: 0.86, z: 0.58 }, config: zones && { columns: [{ zones }] }, x, y: 0, z: 0, angle: 0, ...more });
const block = (x0, x1, z0, z1, more = {}) => ({ key: 'wall:1', name: 'ściana', rect: { cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, angle: 0 }, y0: 0, y1: 2.6, ...more });

test('szuflada z wolnym miejscem przed sobą nie zgłasza problemu', () => {
    assert.deepEqual(checkFrontMoves([unit(1, 0, [{ front: 'DRAWER' }])], [block(-0.42, -0.3, 0, 3), block(-3, 3, 1.4, 1.5)]), []);
});

test('szuflada uderza w przeszkodę przed szafką', () => {
    const [issue, ...rest] = checkFrontMoves([unit(1, 0, [{ front: 'DRAWER' }, { front: 'DRAWER' }])], [block(-1, 1, 0.88, 1)]);
    assert.equal(rest.length, 0, 'jeden wpis na szafkę i przeszkodę');
    assert.match(issue.message, /Szafka 1: szuflada wysunie się tylko na (28|29|30) cm .*ściana/);
    assert.equal(issue.key, 'furn:1');
});

test('szuflada w narożniku zawadza o uchwyty sąsiedniego ciągu', () => {
    const next = handle => unit(2, 0, [{ front: 'DRAWER' }], { x: -0.905, z: 0.98, angle: Math.PI / 2, handle }); // front na x = -0,325, tuż obok szuflady
    assert.equal(checkFrontMoves([unit(1, 0, [{ front: 'DRAWER' }]), next('NONE')], []).filter(i => i.key === 'furn:1').length, 0);
    const [issue] = checkFrontMoves([unit(1, 0, [{ front: 'DRAWER' }]), next('BAR')], []).filter(i => i.key === 'furn:1');
    assert.match(issue.message, /uchwyt.*Szafka 2/);
});

test('drzwi przy ścianie bocznej: zawiasy po stronie ściany pozwalają otworzyć, po przeciwnej też', () => {
    for (const front of ['LEFT', 'RIGHT']) assert.deepEqual(checkFrontMoves([unit(1, 0, [{ front, shelves: 1 }])], [block(-0.42, -0.3, 0, 3)]), [], front);
});

test('drzwi zatrzymane przez wystającą ścianę, ostrzej gdy za nimi są szuflady', () => {
    const wall = block(-0.6, -0.27, 0.62, 3);
    const [issue] = checkFrontMoves([unit(1, 0, [{ front: 'LEFT', drawers: 2 }])], [wall]);
    assert.match(issue.message, /drzwiczki otworzą się tylko do ok\. \d+°/);
    const far = block(-1, 1, 1.0, 1.2);
    assert.ok(checkFrontMoves([unit(1, 0, [{ front: 'LEFT', shelves: 1 }])], [far]).length === 1);
});

test('przeszkoda na innej wysokości nie przeszkadza', () => {
    assert.deepEqual(checkFrontMoves([unit(1, 0, [{ front: 'DRAWER' }])], [block(-1, 1, 0.7, 1, { y0: 1.4, y1: 2.1 })]), []);
});

test('okap: za nisko nad płytą, gazowa potrzebuje więcej', () => {
    const hob = (isGas, top = 0.9) => ({ key: 'furn:h', x: 0, z: 0.3, top, isGas }), hood = bottom => ({ key: 'furn:o', x: 0.05, z: 0.2, bottom });
    assert.deepEqual(checkHoods([hob(false)], [hood(0.9 + KITCHEN_RULES.hood)]), []);
    assert.match(checkHoods([hob(false)], [hood(1.4)])[0].message, /50 cm nad płytą/);
    assert.equal(checkHoods([hob(true)], [hood(0.9 + KITCHEN_RULES.hood)]).length, 1);
    assert.deepEqual(checkHoods([hob(true)], [{ ...hood(1.4), x: 2 }]), []);
});

test('zmywarka: przejście przy otwartej klapie', () => {
    const dish = unit(4, 0, null, { assetId: 'kitchen_dishwasher', name: 'Zmywarka 4' });
    assert.deepEqual(checkOpenDishwasher([dish], [block(-2, 2, 2.2, 2.3)]), []);
    assert.match(checkOpenDishwasher([dish], [block(-2, 2, 1.6, 1.7)])[0].message, /zostaje \d+ cm/);
    assert.deepEqual(checkOpenDishwasher([dish], [block(-2, 2, 1.1, 1.2)]), [], 'klapy, która się nie otwiera, pilnuje sprawdzenie frontów');
});

const socket = (x, y, more = {}) => ({ id: 'p', name: 'Gniazdo 230 V', category: 'SOCKET_230', x, y, z: 0, ...more });
test('gniazdko za szafką jest niedostępne, przy sprzęcie jest w porządku', () => {
    const plain = unit(1, 0), dish = unit(2, 0.6, null, { assetId: 'kitchen_dishwasher' }), far = unit(3, 3);
    assert.match(checkKitchenPoints({ units: [plain, far], points: [socket(0, 0.3)] })[0].message, /Gniazdo 230 V.*za: Szafka 1/);
    assert.deepEqual(checkKitchenPoints({ units: [plain, dish], points: [socket(0, 0.3)] }), []);
    assert.deepEqual(checkKitchenPoints({ units: [plain], points: [socket(0, 1.15)] }), []);
    assert.deepEqual(checkKitchenPoints({ units: [plain], points: [socket(0, 0.3, { z: -1 })] }), [], 'druga strona pokoju');
});

test('gniazdko na wysokości blatu i zbyt blisko zlewu', () => {
    const tops = [{ x: 0, z: 0, angle: 0, w: 3, d: 0.6, y0: 0.86, y1: 0.94 }], sinks = [{ key: 'furn:s', name: 'zlewu', x: 0, z: 0, angle: 0, w: 0.8, y: 0.9 }];
    assert.match(checkKitchenPoints({ units: [], tops, points: [socket(1.2, 0.9)] })[0].message, /na wysokości blatu/);
    assert.match(checkKitchenPoints({ units: [], tops, sinks, points: [socket(0.6, 1.15)] })[0].message, /20 cm od zlewu/);
    assert.deepEqual(checkKitchenPoints({ units: [], tops, sinks, points: [socket(1.1, 1.15)] }), []);
});

test('woda i odpływ zlewu, tylko gdy w projekcie jest instalacja', () => {
    const sinks = [{ key: 'furn:s', name: 'zlewu', x: 0, z: 0, angle: 0, w: 0.8, y: 0.9 }], cold = { id: 'c', name: 'Woda zimna', category: 'WATER_COLD', x: 0.1, y: 0.55, z: 0 };
    assert.deepEqual(checkKitchenPoints({ units: [], sinks, points: [] }), []);
    assert.match(checkKitchenPoints({ units: [], sinks, points: [cold] })[0].message, /brak w zasięgu 60 cm: woda ciepła/);
    const hidden = checkKitchenPoints({ units: [unit(1, 2)], points: [{ ...cold, x: 2 }] });
    assert.match(hidden[0].message, /Woda zimna.*za: Szafka 1/);
});
