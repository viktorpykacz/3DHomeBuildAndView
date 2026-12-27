import test from 'node:test';
import assert from 'node:assert/strict';
import { VENT_RULES, airBalance, ductSize, planVent, roomVent, unitSize, ventChecks, ventFittings, ventSchemeSvg } from '../StandaloneApp/wwwroot/ventilation.js';

const box = (name, x0, z0, x1, z1, floor = 0) => ({ floor, name, outline: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]] });
const pt = (id, category, x, z, more = {}) => ({ id, category, x, y: 2.7, z, mount: 'CEILING', ...more });
const storey = (points, elevation = 0) => ({ elevation, height: 2.7, walls: [], points });
const rooms = [box('Salon', 0, 0, 6, 5), box('Sypialnia', 6, 0, 9, 5), box('Kuchnia', 0, 5, 3, 9), box('Łazienka', 3, 5, 6, 9), box('WC', 6, 5, 8, 7), box('Hol', 6, 7, 9, 9)];

test('rola pomieszczenia i strumień wynikają z nazwy', () => {
    assert.deepEqual(['Kuchnia/hol', 'Łazienka dziecka', 'WC', 'Garderoba', 'Salon', 'Pokój 1', 'Wiatrołap', 'Garaż - 2-stan.'].map(n => [roomVent(n).kind, roomVent(n).flow]),
        [['EXHAUST', 70], ['EXHAUST', 50], ['EXHAUST', 30], ['EXHAUST', 15], ['SUPPLY', undefined], ['SUPPLY', undefined], [null, undefined], [null, undefined]]);
});

test('bilans: nawiew równa się wywiewowi i dzieli się według powierzchni', () => {
    const { rooms: list, supply, exhaust } = airBalance(rooms);
    assert.equal(supply, exhaust);
    assert.equal(exhaust, 150);
    const flow = name => list.find(r => r.name === name).flow;
    assert.equal(flow('Salon') + flow('Sypialnia'), 150);
    assert.ok(flow('Salon') > flow('Sypialnia'));
});

test('bilans: gdy pokoi jest dużo, wywiew rośnie do minimum nawiewu', () => {
    const many = [box('WC', 0, 0, 1, 2), ...[1, 2, 3].map(i => box(`Sypialnia ${i}`, i * 4, 0, i * 4 + 3, 4))];
    const { supply, exhaust } = airBalance(many);
    assert.equal(supply, 3 * VENT_RULES.minSupply);
    assert.equal(exhaust, supply);
});

test('przekrój: jeden kanał 75, jeden 90, potem kilka 90', () => {
    assert.deepEqual([30, 45, 90].map(f => [ductSize(f).diameter, ductSize(f).count]), [[75, 1], [90, 1], [90, 2]]);
    assert.ok(ductSize(90).velocity <= VENT_RULES.velocity);
    assert.equal(unitSize(150), 200);
    assert.equal(unitSize(300), 400);
});

const house = (more = []) => [storey([
    pt('rek', 'RECUPERATOR', 7, 8, { y: 1.3, mount: 'WALL' }), pt('bn', 'VENT_BOX_SUPPLY', 7, 6), pt('bw', 'VENT_BOX_EXHAUST', 7, 7.5),
    pt('cz', 'VENT_INTAKE', 9, 8, { y: 2.4, mount: 'WALL' }), pt('wy', 'VENT_OUTLET', 9, 6, { y: 2.4, mount: 'WALL' }), pt('pion', 'STACK', 4, 8, { y: 0, mount: 'FLOOR' }),
    pt('n1', 'VENT_SUPPLY', 2, 2), pt('n2', 'VENT_SUPPLY', 4, 2), pt('n3', 'VENT_SUPPLY', 7.5, 2), pt('w1', 'VENT_EXHAUST', 1, 7), pt('w2', 'VENT_EXHAUST', 4, 7), pt('w3', 'VENT_EXHAUST', 7, 6), ...more
])];
const runsOf = (plan, id) => plan.runs.filter(r => r.id === id && !r.riser);

test('kanały: anemostaty od skrzynek, skrzynki, czerpnia i wyrzutnia od centrali, skropliny do pionu', () => {
    const plan = planVent({ floors: house(), rooms });
    assert.deepEqual([...new Set(runsOf(plan, 'n1').map(r => `${r.kind} ${r.from}`))], ['DUCT_SUPPLY bn']);
    assert.equal(runsOf(plan, 'w1').length, ductSize(70).count);
    assert.deepEqual(runsOf(plan, 'w2').map(r => r.diameter), [90, 90]); // 50 m³/h to już dwa kanały
    assert.deepEqual(['bn', 'bw', 'cz', 'wy'].map(id => runsOf(plan, id)[0].kind), ['DUCT_MAIN_SUPPLY', 'DUCT_MAIN_EXHAUST', 'DUCT_INTAKE', 'DUCT_OUTLET']);
    assert.equal(runsOf(plan, 'cz')[0].diameter, 125);
    assert.deepEqual(runsOf(plan, 'rek').map(r => r.kind), ['CONDENSATE']);
    assert.deepEqual([plan.unit.total, plan.unit.capacity, plan.missing], [150, 200, []]);
    assert.deepEqual(ventChecks({ floors: house(), plan }), []);
    assert.deepEqual(ventFittings({ floors: house(), plan }).filter(f => /Tłumik|Skrzynka|Anemostat/.test(f.name)).map(f => f.count), [3, 3, 2, 2]);
});

test('piętro bez skrzynki korzysta ze skrzynki z dołu przez pion', () => {
    const floors = [...house(), storey([pt('g', 'VENT_SUPPLY', 2, 2)], 3)];
    const plan = planVent({ floors, rooms: [...rooms, box('Gabinet', 0, 0, 6, 5, 1)] });
    assert.ok(plan.runs.some(r => r.riser && r.kind === 'DUCT_SUPPLY' && r.floor === 0));
    assert.deepEqual([...new Set(runsOf(plan, 'g').map(r => [r.floor, r.from].join()))], ['1,bn']);
});

test('brakujące anemostaty dostają propozycję miejsca w pokoju', () => {
    const plan = planVent({ floors: [storey([])], rooms });
    const kitchen = plan.proposals.filter(p => p.room === 'Kuchnia');
    assert.equal(kitchen.length, 2);
    assert.ok(kitchen.every(p => p.category === 'VENT_EXHAUST' && p.x > 0 && p.x < 3 && p.z > 5 && p.z < 9));
    assert.ok(!plan.proposals.some(p => p.room === 'Hol'));
    assert.deepEqual(plan.missing, []);
});

test('kontrole: braki, zły rodzaj, czerpnia za nisko i za blisko wyrzutni, za mała centrala', () => {
    const floors = [storey([
        pt('rek', 'RECUPERATOR', 7, 8, { capacity: 100 }), pt('cz', 'VENT_INTAKE', 9, 8, { y: 0.5, mount: 'WALL' }),
        pt('wy', 'VENT_OUTLET', 9, 7.5, { y: 0.5, mount: 'WALL' }), pt('zly', 'VENT_SUPPLY', 4, 7)
    ])];
    const texts = ventChecks({ floors, plan: planVent({ floors, rooms }), groundAt: () => 0 }).map(c => c.text).join('\n');
    for (const part of ['Salon: brak nawiewu', 'Łazienka: brak wywiewu', 'Nawiew w pomieszczeniu Łazienka', 'Czerpnia jest 0,5 m', 'od wyrzutni', 'wydajność 100', 'skroplin']) assert.ok(texts.includes(part), `${part}\n${texts}`);
});

test('schemat: centrala, skrzynki i każdy anemostat z pokojem i strumieniem', () => {
    const svg = ventSchemeSvg({ x: 0, y: 0, w: 390, h: 270 }, planVent({ floors: house(), rooms }));
    for (const part of ['Centrala 200', 'Czerpnia', 'Wyrzutnia', 'Salon', 'Kuchnia', 'm³/h']) assert.ok(svg.includes(part), part);
    assert.ok(!svg.includes('NaN') && !svg.includes('undefined'));
});

test('anemostat bez strumienia (korytarz, poza pokojem) jest zgłaszany', () => {
    const floors = house([pt('h', 'VENT_SUPPLY', 7, 8), pt('x', 'VENT_EXHAUST', 20, 20)]);
    const found = ventChecks({ floors, plan: planVent({ floors, rooms }) }).filter(c => c.text.includes('strumienia')).map(c => [c.id, c.text]);
    assert.deepEqual(found.map(f => f[0]), ['h', 'x']);
    assert.match(found[0][1], /Hol.*nie ma strumienia/);
    assert.match(found[1][1], /poza pomieszczeniami/);
});
