import test from 'node:test';
import assert from 'node:assert/strict';
import { PLUMBING_RULES, developmentSvg, plumbingChecks, plumbingFittings } from '../StandaloneApp/wwwroot/plumbing.js';
import { planPiping } from '../StandaloneApp/wwwroot/piping.js';

const wall = (id, x1, z1, x2, z2) => ({ id, start: { x: x1, z: z1 }, end: { x: x2, z: z2 }, thickness: 0.24, openings: [] });
const walls = [wall('n', 0, 0, 10, 0), wall('e', 10, 0, 10, 8), wall('s', 10, 8, 0, 8), wall('w', 0, 8, 0, 0)];
const edges = [{ x0: 0, z0: 0, x1: 10, z1: 0 }, { x0: 10, z0: 0, x1: 10, z1: 8 }, { x0: 10, z0: 8, x1: 0, z1: 8 }, { x0: 0, z0: 8, x1: 0, z1: 0 }];
const pt = (id, category, x, z, mount = 'WALL', more = {}) => ({ id, category, x, y: 0.5, z, mount, ...more });
const storey = (points, elevation = 0) => ({ elevation, height: 2.7, walls, points });
const plan = (floors, more = {}) => planPiping({ floors, ground: 0, edges, groundAt: () => -0.3, ...more });
const of = (p, id, kind) => p.runs.filter(r => r.id === id && !r.riser && (!kind || r.kind === kind));
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-3, `${a} != ${b}`);

const fullHouse = (tank = {}) => [
    storey([
        pt('con', 'WATER_CONNECTION', 5, -6, 'GROUND'), pt('met', 'WATER_METER', 5, 1), pt('tank', 'DHW_TANK', 9, 1, 'FLOOR', tank),
        pt('m0', 'WATER_MANIFOLD', 8, 1), pt('c0', 'WATER_COLD', 2, 6), pt('h0', 'WATER_HOT', 2, 6)
    ]),
    storey([pt('m1', 'WATER_MANIFOLD', 6, 3), pt('h1', 'WATER_HOT', 1, 7)], 3)
];

test('woda: przyłącze w ziemi, wodomierz, rozdzielacze pięter i zasobnik c.w.u.', () => {
    const p = plan(fullHouse());
    const [buried] = of(p, 'con');
    assert.equal(buried.kind, 'WATER_BURIED');
    near(Math.min(...buried.path.map(q => q[1])), -0.3 - PLUMBING_RULES.WATER.depth);
    assert.equal(of(p, 'met')[0].diameter, PLUMBING_RULES.WATER.main);
    assert.deepEqual(['m0', 'm1', 'tank'].map(id => of(p, id, 'WATER_COLD')[0].from), ['met', 'met', 'met']);
    assert.deepEqual(['m0', 'm1'].map(id => [of(p, id, 'WATER_HOT')[0].from, of(p, id, 'WATER_HOT')[0].diameter]), [['tank', 20], ['tank', 20]]);
    assert.equal(of(p, 'h1')[0].from, 'm1');
    assert.ok(p.runs.some(r => r.riser && r.kind === 'WATER_HOT'));
    assert.deepEqual(p.missing, []);
});

test('cyrkulacja biegnie od najdalszego punktu do zasobnika i można ją wyłączyć', () => {
    const on = plan(fullHouse()).runs.filter(r => r.kind === 'WATER_CIRC' && !r.riser);
    assert.deepEqual(on.map(r => [r.id, r.from]), [['tank', 'h1']]);
    assert.equal(plan(fullHouse({ circulation: '0' })).runs.filter(r => r.kind === 'WATER_CIRC').length, 0);
});

test('długa rura ciepłej wody bez cyrkulacji i brak zasobnika są zgłaszane', () => {
    // 8 m zasilania 20 mm i 14 m podejścia 16 mm to ok. 3,2 l
    const floors = [storey([pt('tank', 'DHW_TANK', 9, 1, 'FLOOR', { circulation: '0' }), pt('far', 'WATER_MANIFOLD', 1, 1), pt('h9', 'WATER_HOT', 9, 7)])];
    const texts = plumbingChecks({ floors, plan: plan(floors) }).map(c => c.text).join(' | ');
    assert.ok(texts.includes('cyrkulacj'), texts);
    const bare = [storey([pt('m', 'WATER_MANIFOLD', 8, 1), pt('h', 'WATER_HOT', 7, 1)])];
    assert.ok(plumbingChecks({ floors: bare, plan: plan(bare) }).some(c => c.text.includes('zasobnik')));
});

const drains = [
    storey([pt('well', 'SEWER_WELL', 5, -8, 'GROUND'), pt('s1', 'STACK', 2, 6, 'FLOOR'), pt('s2', 'STACK', 8, 6, 'FLOOR'), pt('u', 'SEWAGE_50', 3, 6)]),
    storey([pt('s3', 'STACK', 5, 5, 'FLOOR'), pt('wc', 'SEWAGE_110', 6, 5)], 3)
];

test('kanalizacja: piony łączy przewód pod posadzką ze spadkiem, dalej przykanalik do studzienki', () => {
    const p = plan(drains);
    const under = p.runs.filter(r => r.kind === 'SEWAGE_UNDER'), [out] = p.runs.filter(r => r.kind === 'SEWAGE_BURIED');
    assert.deepEqual(under.map(r => r.id).sort(), ['s1', 's2', 's3']);
    for (const r of under) assert.ok(r.path.every(q => q[1] <= -0.35 + 1e-6), JSON.stringify(r.path));
    near(out.path[0][1], p.levels.exit);
    near(out.path.at(-1)[1], p.levels.well);
    near(out.path.at(-1)[2], -8);
    assert.ok(p.levels.well < p.levels.exit);
    // pion z piętra bez odpowiednika na parterze schodzi w dół
    assert.ok(p.runs.some(r => r.riser && r.id === 's3' && r.floor === 0));
    assert.deepEqual(plumbingFittings({ floors: drains, plan: p }).filter(f => /Rewizja|Wywiewka/.test(f.name)).map(f => f.count), [3, 3]);
});

test('trasa nie wychodzi poza dom, gdy druga łamana zostaje w obrysie', () => {
    const L = [{ x0: 0, z0: 0, x1: 10, z1: 0 }, { x0: 10, z0: 0, x1: 10, z1: 8 }, { x0: 10, z0: 8, x1: 6, z1: 8 }, { x0: 6, z0: 8, x1: 6, z1: 4 }, { x0: 6, z0: 4, x1: 0, z1: 4 }, { x0: 0, z0: 4, x1: 0, z1: 0 }];
    const floors = [{ elevation: 0, height: 2.7, walls: [], points: [pt('m', 'WATER_MANIFOLD', 8, 7), pt('c', 'WATER_COLD', 1, 2)] }];
    const [run] = of(planPiping({ floors, ground: 0, edges: L }), 'c');
    assert.ok(run.path.every(([x, , z]) => !(x < 6 && z > 4)), JSON.stringify(run.path));
});

test('rozwinięcie: linia i podpis dla każdego przewodu, rzędna posadzki', () => {
    const p = plan(drains);
    const runs = p.runs.filter(r => r.system === 'SEWAGE' && r.kind !== 'SEWAGE_BURIED');
    const svg = developmentSvg({ x: 0, y: 0, w: 300, h: 200 }, runs, { u: 'Umywalka', wc: 'WC' }, [0, 3]);
    assert.equal((svg.match(/<polyline/g) || []).length, runs.filter(r => !r.riser).length);
    assert.ok(svg.includes('Umywalka') && svg.includes('±0,00') && !svg.includes('NaN'));
});

test('przykanalik wychodzi z domu z przykryciem, także przy wysokim terenie', () => {
    for (const ground of [-0.3, 0.2]) {
        const p = planPiping({ floors: drains, ground: 0, edges, groundAt: () => ground });
        assert.ok(p.levels.exit <= ground - PLUMBING_RULES.SEWAGE.cover + 1e-6, `${ground}: ${p.levels.exit}`);
        assert.ok(!plumbingChecks({ floors: drains, plan: p, groundAt: () => ground }).some(c => c.text.includes('Przykanalik')));
    }
});
