import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PIPE_SYSTEMS, pipeRows, planPiping } from '../StandaloneApp/wwwroot/piping.js';

const pt = (id, category, x, y, z, mount = 'WALL') => ({ id, category, x, y, z, mount });
const storey = (points, elevation = 0) => ({ elevation, height: 3, walls: [], points });
const of = (plan, id) => plan.runs.filter(r => r.id === id);

test('woda: zimna i ciepła osobno od rozdzielacza', () => {
    const plan = planPiping({ floors: [storey([
        pt('m', 'WATER_MANIFOLD', 0, 0.5, 0), pt('c', 'WATER_COLD', 3, 0.5, 0), pt('h', 'WATER_HOT', 0, 0.5, 2)
    ])] });
    assert.deepEqual(of(plan, 'c').map(r => [r.kind, r.system, r.floor, r.length]), [['WATER_COLD', 'WATER', 0, 4]]);
    assert.deepEqual(of(plan, 'h').map(r => [r.kind, r.length]), [['WATER_HOT', 3]]);
    assert.deepEqual(plan.missing, []);
});

test('ogrzewanie: zasilanie i powrót do grzejnika i od źródła ciepła do rozdzielacza', () => {
    const plan = planPiping({ floors: [storey([
        pt('src', 'HEAT_SOURCE', 0, 0, 0, 'FLOOR'), pt('m', 'MANIFOLD', 2, 0, 0, 'FLOOR'), pt('r', 'RADIATOR', 2, 0, 3, 'FLOOR')
    ])] });
    assert.deepEqual(of(plan, 'r').map(r => [r.kind, r.from, r.length]), [['HEATING_SUPPLY', 'm', 3], ['HEATING_RETURN', 'm', 3]]);
    assert.deepEqual(of(plan, 'm').map(r => [r.kind, r.from, r.length]), [['HEATING_SUPPLY', 'src', 2], ['HEATING_RETURN', 'src', 2]]);
});

test('brak źródła trafia do missing', () => {
    const plan = planPiping({ floors: [storey([pt('c', 'WATER_COLD', 1, 0.5, 0), pt('o', 'SEWAGE_50', 1, 0.4, 0), pt('n', 'VENT_SUPPLY', 1, 3, 0, 'CEILING')])] });
    assert.deepEqual(plan.runs, []);
    assert.deepEqual(plan.missing, ['WATER', 'SEWAGE', 'VENT']);
});

test('piętro bez źródła dostaje pion w jego miejscu', () => {
    const plan = planPiping({ floors: [
        storey([pt('m', 'WATER_MANIFOLD', 0, 0.5, 0)]),
        storey([pt('c', 'WATER_COLD', 2, 0, 0, 'FLOOR')], 3)
    ] });
    const riser = plan.runs.filter(r => r.riser);
    assert.deepEqual(riser.map(r => [r.floor, r.kind, r.path, r.length]), [[0, 'WATER_COLD', [[0, 0, 0], [0, 3, 0]], 3]]);
    assert.deepEqual(of(plan, 'c').map(r => [r.floor, r.length]), [[1, 2]]);
});

test('kanalizacja: spadek pod posadzką, a rura za podejściem 110 ma 110', () => {
    const plan = planPiping({ floors: [storey([
        pt('s', 'STACK', 0, 0, 0, 'FLOOR'), pt('u', 'SEWAGE_50', 2, 0.4, 0), pt('wc', 'SEWAGE_110', 4, 0.2, 0)
    ])] });
    assert.equal(of(plan, 'u')[0].kind, 'SEWAGE_110');
    assert.equal(of(plan, 'wc')[0].kind, 'SEWAGE_110');
    const low = Math.min(...of(plan, 'u')[0].path.map(p => p[1]));
    assert.equal(low, -0.35);
    assert.deepEqual(plan.steep, []);
});

test('kanalizacja: za długie podejście jest zgłaszane', () => {
    const plan = planPiping({ floors: [storey([pt('s', 'STACK', 0, 0, 0, 'FLOOR'), pt('u', 'SEWAGE_50', 30, 0.4, 0)])] });
    assert.deepEqual(plan.steep, ['u']);
});

test('wentylacja: kanały pod stropem od rekuperatora', () => {
    const plan = planPiping({ floors: [storey([pt('rek', 'RECUPERATOR', 0, 1.3, 0), pt('n', 'VENT_SUPPLY', 2, 3, 0, 'CEILING'), pt('w', 'VENT_EXHAUST', 0, 3, 1, 'CEILING')])] });
    assert.deepEqual(of(plan, 'n').map(r => [r.kind, r.length]), [['DUCT_SUPPLY', 3.7]]);
    assert.deepEqual(of(plan, 'w').map(r => [r.kind, r.length]), [['DUCT_EXHAUST', 2.7]]);
});

test('punkt pośredni prowadzi trasę przez siebie', () => {
    const floors = [storey([pt('m', 'WATER_MANIFOLD', 0, 0, 0, 'FLOOR'), pt('c', 'WATER_COLD', 2, 0, 0, 'FLOOR')])];
    assert.equal(planPiping({ floors, via: { c: [{ x: 1, z: 1 }] } }).runs[0].length, 4);
});

test('zestawienie: długości z zapasem i przejścia przez ściany', () => {
    const floor = storey([pt('m', 'WATER_MANIFOLD', 0, 0, 0, 'FLOOR'), pt('c', 'WATER_COLD', 4, 0, 0, 'FLOOR')]);
    floor.walls = [{ id: 'w', start: { x: 2, z: -1 }, end: { x: 2, z: 1 }, thickness: 0.2, openings: [] }];
    const rows = pipeRows(planPiping({ floors: [floor] }));
    assert.deepEqual(rows, [{ kind: 'WATER_COLD', system: 'WATER', name: 'Woda zimna', material: 'PEX', diameter: 16, length: 4.4, elbows: 0, tees: 0, sleeves: 1 }]);
});

test('systemy mają nazwy i warstwy', () => {
    assert.deepEqual(Object.keys(PIPE_SYSTEMS), ['WATER', 'SEWAGE', 'HEATING', 'VENT', 'AIRCON', 'AUDIO', 'GAS', 'POWER']);
});

test('kanalizacja: piętro bez pionu korzysta z pionu z dołu, a pion trafia do zestawienia', () => {
    const plan = planPiping({ floors: [
        storey([pt('s', 'STACK', 0, 0, 0, 'FLOOR')]),
        storey([pt('u', 'SEWAGE_50', 2, 0.4, 0)], 3)
    ] });
    assert.deepEqual(plan.missing, []);
    assert.equal(of(plan, 'u')[0].floor, 1);
    assert.deepEqual(plan.runs.filter(r => r.riser).map(r => [r.floor, r.kind, r.path, r.length]), [[0, 'SEWAGE_110', [[0, 0, 0], [0, 3, 0]], 3]]);
});

const LOW = [{ level: -0.15, rects: [{ x0: -1, x1: 2, z0: -1, z1: 5 }] }], lowStorey = points => ({ ...storey(points), lowered: LOW });

test('niższa podłoga: rury w posadzce schodzą z nią, a kanalizacja leży tyle samo pod nią', () => {
    const plan = planPiping({ floors: [lowStorey([
        pt('m', 'WATER_MANIFOLD', 0, 0.35, 0), pt('c', 'WATER_COLD', 4, 0.5, 0), pt('s', 'STACK', 0, -0.15, 0, 'FLOOR'), pt('u', 'SEWAGE_50', 1, 0.25, 0)
    ])] });
    assert.deepEqual(of(plan, 'c')[0].path, [[0, 0.35, 0], [0, -0.15, 0], [2, -0.15, 0], [2, 0, 0], [4, 0, 0], [4, 0.5, 0]]);
    assert.deepEqual(of(plan, 'u')[0].path.at(-1), [0, -0.5, 0]);
    assert.deepEqual(plan.steep, []);
});

test('niższa podłoga: podejście wychodzące ponad nią jest za długie', () => {
    const steep = x => planPiping({ floors: [lowStorey([pt('s', 'STACK', x, 0, 0, 'FLOOR'), pt('u', 'SEWAGE_50', 0, 0.25, 0)])] }).steep;
    assert.deepEqual([steep(17), steep(18)], [[], ['u']]);
});

test('niższa podłoga: przejście przez ścianę między niższymi pokojami trafia do zestawienia', () => {
    const wall = { id: 'w', start: { x: 0.5, z: -1 }, end: { x: 0.5, z: 1 }, thickness: 0.1, openings: [] };
    const plan = planPiping({ floors: [{ ...lowStorey([pt('m', 'WATER_MANIFOLD', 0, 0.35, 0), pt('c', 'WATER_COLD', 1, 0.35, 0)]), walls: [wall] }] });
    assert.deepEqual(plan.sleeves.map(s => [s.wallId, s.kind, s.at[1]]), [['w', 'WATER_COLD', -0.15]]);
});
