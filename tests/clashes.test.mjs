import test from 'node:test';
import assert from 'node:assert/strict';
import { CLASH_RULES, findClashes, findPassages, passageRows, sleeveSize } from '../StandaloneApp/wwwroot/clashes.js';

const run = (kind, system, path, more = {}) => ({ id: kind, kind, system, floor: 0, path, ...more });
const wall = (id, x0, z0, x1, z1) => ({ id, start: { x: x0, z: z0 }, end: { x: x1, z: z1 }, thickness: 0.25, openings: [] });
const floors = [{ elevation: 0, height: 2.7, walls: [wall('w', 5, -5, 5, 5)] }, { elevation: 3, height: 2.7, walls: [] }];

test('kolizja: skrzyżowanie grubych przewodów na tej samej wysokości, nie cienkich i nie na innej', () => {
    const duct = run('DUCT_SUPPLY', 'VENT', [[0, 2.7, 0], [4, 2.7, 0]]);
    const at = (kind, system, y, x = 2) => run(kind, system, [[x, y, -2], [x, y, 2]]);
    assert.equal(findClashes({ runs: [duct, at('SEWAGE_110', 'SEWAGE', 2.7)], floors }).length, 1);
    assert.deepEqual(findClashes({ runs: [duct, at('SEWAGE_110', 'SEWAGE', 2.4)], floors }), []);
    assert.deepEqual(findClashes({ runs: [at('WATER_COLD', 'WATER', 0), run('HEATING_SUPPLY', 'HEATING', [[0, 0, 0], [4, 0, 0]])], floors }), []);
    // przy końcu trasy (rozdzielacz, anemostat) przewody się schodzą i to nie kolizja
    assert.deepEqual(findClashes({ runs: [duct, at('SEWAGE_110', 'SEWAGE', 2.7, 0.1)], floors }), []);
    // biegnące wzdłuż siebie układa się obok
    assert.deepEqual(findClashes({ runs: [duct, run('SEWAGE_110', 'SEWAGE', [[0, 2.7, 0], [4, 2.7, 0]])], floors }), []);
});

test('kolizja ma miejsce, opis i nie powtarza się obok siebie', () => {
    const duct = run('DUCT_SUPPLY', 'VENT', [[0, 2.7, 0], [4, 2.7, 0]]);
    const pipes = [2, 2.1].map((x, i) => run('SEWAGE_110', 'SEWAGE', [[x, 2.7, -2], [x, 2.7, 2]], { id: `s${i}` }));
    const found = findClashes({ runs: [duct, ...pipes], floors });
    assert.equal(found.length, 1);
    assert.deepEqual([found[0].floor, found[0].x, found[0].z, found[0].type], [0, 2, 0, 'CLASH']);
    assert.match(found[0].text, /2,7 m/);
});

test('w ziemi: za blisko obok siebie i skrzyżowanie na jednej głębokości; prąd z gazem sprawdza przyłącze', () => {
    const water = run('WATER_BURIED', 'WATER', [[0, -1.2, 0], [10, -1.2, 0]]);
    const sewer = z => run('SEWAGE_BURIED', 'SEWAGE', [[0, -1.2, z], [10, -1.2, z]]);
    assert.match(findClashes({ runs: [water, sewer(0.3)], floors })[0].text, /obok/);
    assert.deepEqual(findClashes({ runs: [water, sewer(CLASH_RULES.spacing.sewage + 0.2)], floors }), []);
    const cross = y => run('GAS_BURIED', 'GAS', [[5, y, -3], [5, y, 3]]);
    assert.match(findClashes({ runs: [water, cross(-1.2)], floors })[0].text, /krzyżują/);
    assert.deepEqual(findClashes({ runs: [water, cross(-0.8)], floors }), []);
    assert.deepEqual(findClashes({ runs: [run('POWER_BURIED', 'POWER', water.path), run('GAS_BURIED', 'GAS', water.path)], floors }), []);
});

test('przepusty: ściana, strop i fundament; rury w jednym miejscu to jeden przepust', () => {
    const edges = [{ x0: 8, z0: -5, x1: 8, z1: 5 }];
    const through = kind => run(kind, 'AIRCON', [[4, 2.5, 1], [6, 2.5, 1]]);
    const riser = run('SEWAGE_110', 'SEWAGE', [[1, 0, 1], [1, 3, 1]]);
    const buried = run('WATER_BURIED', 'WATER', [[10, -1.2, 0], [8, -1.2, 0]]);
    const found = findPassages({ runs: [through('REFRIGERANT_GAS'), through('REFRIGERANT_LIQUID'), riser, buried], floors, edges, ground: 0 });
    assert.deepEqual(found.map(p => [p.through, p.floor, p.kinds.length]), [['fundament', 0, 1], ['ściana', 0, 2], ['strop', 1, 1]]);
    assert.equal(found[2].sleeve, sleeveSize([110]));
    assert.ok(sleeveSize([110]) >= 130 && sleeveSize([9.52, 6.35]) >= 32);
});

test('wiersze zestawienia przepustów mają numery i nazwy', () => {
    const found = findPassages({ runs: [run('SEWAGE_110', 'SEWAGE', [[1, 0, 1], [1, 3, 1]])], floors, edges: [], ground: 0 });
    assert.deepEqual(passageRows(found, ['Parter', 'Poddasze'], () => 'Hol'), [['P1', 'Poddasze', 'Hol', 'strop', 'Kanalizacja 110 mm', '160', '0']]);
});

test('cienki kabel mija kanał, a opis kolizji nie powtarza średnicy', () => {
    const duct = run('DUCT_SUPPLY', 'VENT', [[0, 2.7, 0], [4, 2.7, 0]]);
    const across = (kind, system) => run(kind, system, [[2, 2.7, -2], [2, 2.7, 2]]);
    assert.deepEqual(findClashes({ runs: [duct, across('AUDIO_LAN', 'AUDIO')], floors }), []);
    const [hit] = findClashes({ runs: [duct, across('HDMI', 'AUDIO')], floors });
    assert.ok(hit.text.includes('HDMI w peszlu Ø40 przecina') || hit.text.includes('z: HDMI w peszlu Ø40,'), hit.text);
});

test('pion kanalizacyjny na piętrze daje przepust przez strop, także gdy nie ma osobnej rury pionowej', () => {
    const withStacks = floors.map((f, i) => ({ ...f, points: [{ id: `p${i}`, category: 'STACK', x: 1, z: 1 }] }));
    const riser = run('SEWAGE_110', 'SEWAGE', [[1, 0, 1], [1, 3, 1]]);
    for (const runs of [[], [riser]]) {
        const found = findPassages({ runs, floors: withStacks, edges: [], ground: 0 });
        assert.deepEqual(found.map(p => [p.through, p.floor, p.kinds]), [['strop', 1, ['SEWAGE_110']]]);
    }
});

test('wysokość kolizji w niższym pokoju liczy się od jego podłogi', () => {
    const run = (kind, system, path) => ({ kind, system, floor: 0, path });
    const runs = [run('SEWAGE_110', 'SEWAGE', [[0, 1, 2], [4, 1, 2]]), run('DUCT_SUPPLY', 'VENT', [[2, 1, 0], [2, 1, 4]])];
    const [hit] = findClashes({ runs, floors: [{ elevation: 0, lowered: [{ level: -0.15, rects: [{ x0: 0, x1: 4, z0: 0, z1: 4 }] }] }] });
    assert.match(hit.text, /1,15 m nad posadzką/);
});
