import test from 'node:test';
import assert from 'node:assert/strict';
import { SUPPLY_RULES, axonometrySvg, planSupply, supplyChecks, voltageDrop } from '../StandaloneApp/wwwroot/supply.js';

const wall = (id, x1, z1, x2, z2, openings = []) => ({ id, start: { x: x1, z: z1 }, end: { x: x2, z: z2 }, thickness: 0.24, openings });
const walls = [wall('n', 0, 0, 10, 0), wall('e', 10, 0, 10, 8), wall('s', 10, 8, 0, 8), wall('w', 0, 8, 0, 0)];
const edges = [{ x0: 0, z0: 0, x1: 10, z1: 0 }, { x0: 10, z0: 0, x1: 10, z1: 8 }, { x0: 10, z0: 8, x1: 0, z1: 8 }, { x0: 0, z0: 8, x1: 0, z1: 0 }];
const pt = (id, category, x, y, z, mount = 'WALL', more = {}) => ({ id, category, mount, x, y, z, ...more });
const house = (inside, outside = [], via = {}) => planSupply({
    floors: [{ elevation: 0, height: 2.7, walls, points: [...inside, ...outside] }], ground: 0, edges, via, groundAt: () => -0.3
});
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} != ${b}`);
const runsOf = (plan, id) => plan.runs.filter(r => r.id === id);

test('gaz: rura w ziemi od skrzynki do ściany, w domu osobne rury do kotła i płyty', () => {
    const plan = house([pt('k', 'GAS_BOILER', 1, 1.2, 1), pt('p', 'GAS_HOB', 8, 0.9, 1, 'FURNITURE')], [pt('g', 'GAS_BOX', 5, -0.3, -6, 'GROUND')]);
    const [buried] = runsOf(plan, 'g');
    assert.equal(buried.kind, 'GAS_BURIED');
    near(Math.min(...buried.path.map(p => p[1])), -0.3 - SUPPLY_RULES.GAS.depth);
    assert.deepEqual([buried.path.at(-1)[0], buried.path.at(-1)[2]], [5, 0]);
    const [boiler] = runsOf(plan, 'k'), [hob] = runsOf(plan, 'p');
    assert.equal(boiler.kind, 'GAS');
    assert.deepEqual([boiler.diameter, hob.diameter], [SUPPLY_RULES.GAS.boiler, SUPPLY_RULES.GAS.hob]);
    assert.deepEqual(boiler.path[0], buried.path.at(-1)); // rura w domu zaczyna się tam, gdzie kończy wykop
    assert.deepEqual(plan.missing, []);
});

test('punkt trasy przyłącza prowadzi wykop przez wskazane miejsce', () => {
    const plan = house([pt('k', 'GAS_BOILER', 1, 1.2, 1)], [pt('g', 'GAS_BOX', 5, -0.3, -6, 'GROUND')], { g: [{ x: 2, z: -4 }] });
    assert.ok(runsOf(plan, 'g')[0].path.some(p => p[0] === 2 && p[2] === -4));
});

test('gaz bez skrzynki i złącze bez rozdzielnicy są zgłaszane', () => {
    assert.deepEqual(house([pt('k', 'GAS_BOILER', 1, 1.2, 1)]).missing, ['GAS']);
    assert.deepEqual(house([], [pt('z', 'METER_BOX', 5, -0.3, -6, 'GROUND')]).missing, ['POWER']);
    assert.deepEqual(house([pt('s', 'SOCKET_230', 1, 0.3, 1)]), { runs: [], missing: [] });
});

test('prąd: kabel ziemny od złącza do rozdzielnicy; skrzynka na ścianie nie ma wykopu', () => {
    const buried = house([pt('r', 'SWITCHBOARD', 2, 1.2, 0.2)], [pt('z', 'METER_BOX', 5, -0.3, -6, 'GROUND')]);
    assert.deepEqual(buried.runs.map(r => [r.id, r.kind]), [['z', 'POWER_BURIED'], ['r', 'POWER_BURIED']]);
    const onWall = house([pt('r', 'SWITCHBOARD', 2, 1.2, 0.2)], [pt('z', 'METER_BOX', 5, 1, -0.12, 'WALL')]);
    assert.deepEqual(onWall.runs.map(r => r.id), ['r']);
});

test('spadek napięcia trójfazowo w miedzi', () => {
    near(voltageDrop(17000, 30, 10), 100 * 17000 * 30 / (56 * 10 * 400 * 400));
});

test('kontrole: skrzynka przy oknie, mała kuchnia bez czujnika i wywiewu, spadek napięcia', () => {
    const open = [wall('n', 0, 0, 10, 0, [{ type: 'WINDOW', dist: 5, width: 1.5 }]), ...walls.slice(1)];
    const floors = [{ elevation: 0, height: 2.4, walls: open, points: [
        pt('g', 'GAS_BOX', 6, 1, -0.12), pt('p', 'GAS_HOB', 1, 0.9, 1, 'FURNITURE'), pt('z', 'METER_BOX', 60, -0.3, -20, 'GROUND', { section: 4, power: 20 }), pt('r', 'SWITCHBOARD', 2, 1.2, 0.2)
    ] }];
    const plan = planSupply({ floors, ground: 0, edges, groundAt: () => -0.3 });
    const rooms = [{ floor: 0, name: 'Kuchnia', height: 2.4, area: 3, outline: [[0, 0], [2, 0], [2, 1.5], [0, 1.5]] }];
    const texts = supplyChecks({ floors, ground: 0, edges, plan, rooms, groundAt: () => -0.3 }).map(c => c.text).join(' | ');
    for (const part of ['od okna', '8 m³', 'czujnik', 'wywiew', 'Spadek napięcia']) assert.ok(texts.includes(part), `brak: ${part} w ${texts}`);
});

test('aksonometria: SVG z linią dla każdej rury i opisami długości', () => {
    const plan = house([pt('k', 'GAS_BOILER', 1, 1.2, 1)], [pt('g', 'GAS_BOX', 5, -0.3, -6, 'GROUND')]);
    const svg = axonometrySvg({ x: 10, y: 10, w: 200, h: 150 }, plan.runs, { k: 'Kocioł', g: 'Skrzynka' });
    assert.equal((svg.match(/<polyline/g) || []).length, plan.runs.length);
    assert.ok(svg.includes('Kocioł') && svg.includes('Ø22') && !svg.includes('NaN'));
});

test('gaz w domu biegnie wewnątrz obrysu, nie po elewacji', () => {
    for (const box of [pt('g', 'GAS_BOX', 5, -0.3, -6, 'GROUND'), pt('g', 'GAS_BOX', 5, 1, -0.12, 'WALL')]) {
        const plan = house([pt('k', 'GAS_BOILER', 1, 1.2, 1), pt('p', 'GAS_HOB', 8, 0.9, 1, 'FURNITURE')], [box]);
        for (const id of ['k', 'p']) {
            const [run] = runsOf(plan, id);
            for (const [x, , z] of run.path.slice(1)) assert.ok(x > 0.2 && x < 9.8 && z > 0.2 && z < 7.8, `${box.mount} ${id}: ${x}, ${z}`);
        }
    }
});

test('niższa podłoga: kabel w posadzce do rozdzielnicy schodzi z nią', () => {
    const points = [{ id: 'zk', category: 'METER_BOX', mount: 'WALL', x: 0, y: 1, z: 0 }, { id: 'r', category: 'SWITCHBOARD', mount: 'WALL', x: 5, y: 1.35, z: 0 }];
    const { runs } = planSupply({ floors: [{ elevation: 0, height: 2.7, walls: [], points, lowered: [{ level: -0.15, rects: [{ x0: 3, x1: 6, z0: -1, z1: 1 }] }] }] });
    const own = runs.find(r => r.id === 'r');
    assert.ok(own.path.some(p => p[1] === -0.15 && p[0] === 3) && own.path.some(p => p[1] === 0 && p[0] === 3));
});
