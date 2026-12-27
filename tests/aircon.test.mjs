import test from 'node:test';
import assert from 'node:assert/strict';
import { AC_RULES, acChecks, acFittings, acSchemeSvg, indoorSize, outdoorSize, pipeSizes, planAircon, roomCooling } from '../StandaloneApp/wwwroot/aircon.js';

const edges = [{ x0: 0, z0: 0, x1: 10, z1: 0 }, { x0: 10, z0: 0, x1: 10, z1: 8 }, { x0: 10, z0: 8, x1: 0, z1: 8 }, { x0: 0, z0: 8, x1: 0, z1: 0 }];
const room = (name, x0, z0, x1, z1, glass, floor = 0) => ({ floor, name, outline: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], area: (x1 - x0) * (z1 - z0), glass });
const pt = (id, category, x, y, z, mount = 'WALL', more = {}) => ({ id, category, x, y, z, mount, ...more });
const storey = (points, elevation = 0) => ({ elevation, height: 2.7, walls: [], points });
const rooms = [room('Salon', 0, 0, 6, 5, 6), room('Sypialnia', 0, 5, 4, 8, 2), room('Pokój', 0, 0, 4, 3, 1, 1)];
const house = (more = {}) => [
    storey([pt('out', 'AC_OUTDOOR', 11, 0.4, 2, 'GROUND', more), pt('a', 'AC_WALL', 3, 2.3, 0.2), pt('b', 'AC_WALL', 1, 2.3, 6), pt('pion', 'STACK', 5, 0, 6, 'FLOOR')]),
    storey([pt('c', 'AC_CASSETTE', 2, 2.7, 1, 'CEILING')], 3)
];
const plan = floors => planAircon({ floors, rooms, ground: 0, edges });
const of = (p, id, kind) => p.runs.filter(r => r.id === id && r.kind === kind);

test('moc: z powierzchni i szyb, dalej typowe wielkości jednostek i rur', () => {
    assert.equal(roomCooling(30, 8), 30 * AC_RULES.perArea + 8 * AC_RULES.perGlass);
    assert.deepEqual([1.2, 2.6, 3.6, 9].map(indoorSize), [2, 3.5, 5, 7]);
    assert.deepEqual([outdoorSize([3.5]), outdoorSize([3.5, 2, 2])], [3.5, 7]);
    assert.deepEqual([pipeSizes(3.5), pipeSizes(5)], [{ liquid: 6.35, gas: 9.52 }, { liquid: 6.35, gas: 12.7 }]);
});

test('jednostki: moc z pokoju, rury, przewód i skropliny od każdej wewnętrznej', () => {
    const p = plan(house());
    assert.deepEqual(p.units.map(u => [u.id, u.room, u.size, u.outdoor]), [['a', 'Salon', 3.5, 'out'], ['b', 'Sypialnia', 2, 'out'], ['c', 'Pokój', 2, 'out']]);
    assert.deepEqual(p.outdoors.map(o => [o.id, o.count, o.size]), [['out', 3, 7]]);
    assert.equal(p.totalKw, 7.5);
    for (const u of p.units) for (const kind of ['REFRIGERANT_LIQUID', 'REFRIGERANT_GAS', 'AC_CABLE', 'CONDENSATE']) assert.equal(of(p, u.id, kind).length, 1, `${u.id} ${kind}`);
    assert.deepEqual(p.missing, []);
});

test('trasa wchodzi przez ścianę i schodzi do jednostki zewnętrznej, także z piętra', () => {
    const p = plan(house());
    const path = of(p, 'c', 'REFRIGERANT_GAS')[0].path;
    assert.deepEqual(path.at(-1), [11, -2.6, 2]);                     // 0,4 m nad terenem, czyli 2,6 pod podłogą piętra
    assert.ok(path.some(q => q[0] === 10 && q[1] > 2), JSON.stringify(path)); // przez wschodnią ścianę pod sufitem
    assert.equal(p.units.find(u => u.id === 'c').rise, 5.3);
});

test('skropliny spadają w stronę pionu', () => {
    const [run] = of(plan(house()), 'a', 'CONDENSATE');
    assert.ok(run.path.at(-1)[1] < run.path[0][1]);
    assert.deepEqual([run.path.at(-1)[0], run.path.at(-1)[2]], [5, 6]);
});

test('brak jednostki zewnętrznej trafia do missing', () => {
    const p = plan([storey([pt('a', 'AC_WALL', 3, 2.3, 0.2)])]);
    assert.deepEqual([p.missing, p.runs], [['AIRCON'], []]);
});

test('kontrole: za mała jednostka, długość i przewyższenie z karty, skropliny bez pionu', () => {
    assert.deepEqual(acChecks({ plan: plan(house()), floors: house(), edges }), []);
    const floors = house({ maxLength: 5, maxRise: 3 });
    floors[0].points = floors[0].points.filter(q => q.category !== 'STACK');
    floors[0].points[1].cooling = 2;
    const texts = acChecks({ plan: plan(floors), floors, edges }).map(c => c.text).join('\n');
    for (const part of ['Salon: jednostka 2 kW', 'powyżej 5 m', 'powyżej 3 m', 'skroplin']) assert.ok(texts.includes(part), `${part}\n${texts}`);
});

test('zestawienie i schemat', () => {
    const p = plan(house());
    assert.deepEqual(acFittings({ plan: p }).map(f => f.count), [1, 2, 1, 3]); // zewnętrzna, 2 kW, 3,5 kW, syfony
    const svg = acSchemeSvg({ x: 0, y: 0, w: 390, h: 270 }, p);
    for (const part of ['Salon', 'Sypialnia', 'Zewnętrzna 7 kW', 'Ø6,35']) assert.ok(svg.includes(part), part);
    assert.ok(!svg.includes('NaN') && !svg.includes('undefined'));
});

test('zasilanie i energia: zewnętrzna ma własny obwód, a chłodzenie trafia do zużycia', async () => {
    const { planCircuits } = await import('../StandaloneApp/wwwroot/circuits.js');
    const { consumption } = await import('../StandaloneApp/wwwroot/energy.js');
    const planned = planCircuits({ points: [{ id: 'o', category: 'AC_OUTDOOR', floor: 0 }, { id: 'i', category: 'AC_WALL', floor: 0 }] });
    assert.deepEqual(planned.circuits.map(c => [c.name, c.points]), [['Klimatyzacja', ['o']]]);
    assert.deepEqual(planned.unassigned, []);
    const [part] = consumption({ cooling: { kw: 6 } }).parts;
    assert.equal(part.id, 'cooling');
    assert.equal(Math.round(part.kwh), 6 * AC_RULES.hours / AC_RULES.seer);
    assert.equal(part.months[0], 0);
});
