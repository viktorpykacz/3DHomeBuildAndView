import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { beyondLimit, limitCheck, movePoints, nearest, northFor, planAngle, plotBalance, plotDistances, plotShape, plotSides, recognizePlot, resizeSide } from '../StandaloneApp/wwwroot/plot.js';
import { recognizePlan } from '../StandaloneApp/wwwroot/bim-recognition.js';
import { floorFootprint } from '../StandaloneApp/wwwroot/floors.js';
import { polygonArea } from '../StandaloneApp/wwwroot/rooms.js';

const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} zamiast ${b}`);
const pts = (list, road = []) => list.map(([x, z], i) => ({ x, z, ...(road.includes(i) && { road: true }) }));
const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const plot = (list, road, extra = {}) => ({ id: 'p', kind: 'PLOT', points: pts(list, road), ...extra });
const limit = list => ({ id: 'l', kind: 'LIMIT', points: pts(list) });
const wallsOf = r => [
    { kind: 'WALL', name: 'góra', normal: [0, -1], lines: [[[r.x0, r.z0], [r.x1, r.z0]]] }, { kind: 'WALL', name: 'prawa', normal: [1, 0], lines: [[[r.x1, r.z0], [r.x1, r.z1]]] },
    { kind: 'WALL', name: 'dół', normal: [0, 1], lines: [[[r.x1, r.z1], [r.x0, r.z1]]] }, { kind: 'WALL', name: 'lewa', normal: [-1, 0], lines: [[[r.x0, r.z1], [r.x0, r.z0]]] }];
const house = { x0: 0, z0: 0, x1: 10, z1: 8 };

test('najkrótsze połączenie odcinków', () => {
    near(nearest([[0, 0], [2, 0]], [[1, -1], [1, 1]]).d, 0);
    const link = nearest([[0, 0], [10, 0]], [[-5, 3], [15, 3]]);
    near(link.d, 3); near(link.p[0], 5); near(link.q[0], 5); // równoległe łączą się pośrodku
    near(nearest([[0, 0], [1, 0]], [[4, 4], [4, 9]]).d, 5);
});

test('kierunek na zewnątrz nie zależy od kolejności punktów', () => {
    for (const list of [rect(-4, -4, 14, 12), rect(-4, -4, 14, 12).reverse()]) {
        for (const s of plotSides(plot(list))) near(nearest([[5 + s.out[0] * 3, 4 + s.out[1] * 3], [5 + s.out[0] * 3, 4 + s.out[1] * 3]], [s.a, s.b]).d, (Math.abs(s.out[0]) ? 9 : 8) - 3);
    }
});

test('odległości liczą się tylko względem boków, w które ściana jest zwrócona', () => {
    const sides = plotDistances(plot(rect(-4, -3, 14, 10.5)), wallsOf(house));
    assert.deepEqual(sides.map(s => s.items.map(i => [i.name, Math.round(i.d * 100) / 100, i.isOk])), [[['góra', 3, true]], [['prawa', 4, true]], [['dół', 2.5, false]], [['lewa', 4, true]]]);
});

test('okno wymaga 4 m, okap i taras 1,5 m', () => {
    const at = (kind, z) => ({ kind, name: kind, normal: [0, 1], lines: [[[1, z], [3, z]]] });
    const [, , bottom] = plotDistances(plot(rect(-9, -9, 19, 11.9)), [at('WALL', 8), at('OPENING', 8), at('EAVE', 8.7), at('OTHER', 10.6)]);
    assert.deepEqual(bottom.items.map(i => [i.kind, i.isOk]), [['OTHER', false], ['OPENING', false], ['WALL', true], ['EAVE', true]]);
});

test('od drogi odległości nie obowiązują, ale element za granicą zawsze jest błędem', () => {
    const p = plot(rect(-1, -9, 19, 19), [3]), [, , , left] = plotDistances(p, wallsOf(house));
    assert.equal(left.items[0].isOk, true);
    const [, , , crossed] = plotDistances(p, [{ kind: 'OTHER', name: 'taras', lines: [[[-2, 1], [2, 1]]] }]);
    assert.deepEqual([crossed.items[0].isOk, crossed.items[0].isOutside], [false, true]);
});

test('krzywe i zbyt małe granice są błędem', () => {
    assert.equal(plotShape(plot([[0, 0], [10, 10], [10, 0], [0, 10]])).error, 'Granice się przecinają');
    assert.equal(plotShape(plot(rect(0, 0, 0.5, 0.5))).error, 'Działka jest za mała');
    assert.equal(plotShape(plot(rect(0, 0, 20, 20))).error, undefined);
});

test('linia zabudowy odcina część od strony drogi', () => {
    const p = plot(rect(-10, -10, 20, 20), [0]), line = limit([[-10, -2], [20, -2]]);
    near(polygonArea(beyondLimit(p, line, [5, 4])), 240);
    const edges = wallsOf(house).map(w => w.lines[0]), ok = limitCheck(p, line, [house], edges);
    near(ok.d, 2); assert.equal(ok.isOk, true);
    const bad = limitCheck(p, limit([[-10, 1], [20, 1]]), [house], edges);
    near(bad.over, 10, 1e-3); assert.equal(bad.isOk, false);
    assert.equal(beyondLimit(p, limit([[0, 0], [5, 0]]), [5, 4]), null); // nie sięga granic
    near(polygonArea(beyondLimit(plot(rect(-10, -10, 20, 20)), line, [5, 4])), 240); // bez drogi: część bez domu
    near(polygonArea(beyondLimit(plot(rect(-10, -10, 20, 20), [0, 2]), line, [5, 4])), 240); // droga po obu stronach
});

test('bilans działki z nawierzchnią wychodzącą poza granice', () => {
    const p = plot(rect(0, 0, 20, 10), [], { limits: { built: 30, green: 50 } });
    const layout = [{ area: { green: false }, pieces: [rect(15, 0, 25, 4)] }, { area: { green: true }, pieces: [rect(0, 8, 5, 10)] }];
    const b = plotBalance(p, 50, layout, a => a.green);
    near(b.area, 200); near(b.hard, 20); near(b.green, 130); near(b.builtShare, 25); near(b.greenShare, 65);
    assert.deepEqual([b.builtOk, b.greenOk], [true, true]);
    assert.deepEqual(Object.values((({ builtOk, greenOk }) => ({ builtOk, greenOk }))(plotBalance({ ...p, limits: { built: 20, green: 70 } }, 50, layout, a => a.green))), [false, false]);
});

test('azymut boku wyznacza północ', () => {
    near(planAngle([0, 0], [0, -5]), 0); near(planAngle([0, 0], [5, 0]), 90);
    near(northFor([0, 0], [5, 0], 90), 0); near(northFor([0, 0], [5, 0], 120), -30); near(northFor([0, 0], [0, -5], 350), 10);
});

test('przesunięcie, obrót i długość boku', () => {
    const turned = movePoints(pts([[2, 0]], [0]), { deg: 90, dx: 1 });
    assert.deepEqual(turned, [{ x: 1, z: 2, road: true }]);
    assert.deepEqual(resizeSide(pts(rect(0, 0, 10, 8)), 0, 12)[1], { x: 12, z: 0 });
});

/** Linia przerywana z kresek i kropek, a gruba jako prostokąty z przekątną, tak jak rysują je programy CAD. */
function drawing(name) {
    const Segments = [], add = (a, b) => Segments.push({ X1: a[0], Y1: -a[1], X2: b[0], Y2: -b[1] }), ring = rect(-8, -9, 16, 13);
    const run = (a, b, step, make) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], at = (t, w = 0) => [a[0] + u[0] * t - u[1] * w, a[1] + u[1] * t + u[0] * w]; for (let t = 0; t < l - 1e-9; t += step) make(at, t, Math.min(l, t + step * 0.7)); };
    ring.forEach((p, i) => run(p, ring[(i + 1) % 4], 0.5, (at, s, e) => add(at(s), at(e))));
    run([-8, -4], [16, -4], 1.2, (at, s, e) => { const c = [at(s, -0.06), at(e, -0.06), at(e, 0.06), at(s, 0.06)]; c.forEach((p, i) => add(p, c[(i + 1) % 4])); add(c[0], c[2]); });
    return { Tag: 'g', Name: name, Segments };
}
const walls = rect(0, 0, 10, 8).map(([x, z], i, all) => ({ x1: x, z1: z, x2: all[(i + 1) % 4][0], z2: all[(i + 1) % 4][1] }));

test('granica i linia zabudowy z kresek', () => {
    const r = recognizePlot({ layers: [drawing('A-PLOT BOUNDARY')], walls, scale: 1, cx: 0, cy: 0 });
    assert.equal(r.plot.length, 4); near(polygonArea(r.plot), 24 * 22, 0.5);
    assert.deepEqual(r.road.length, 1);
    assert.equal(r.limit.length, 2); near(r.limit[0][1], -4, 0.01); near(r.limit[1][1], -4, 0.01);
});

test('bez warstwy z granicą albo z domem poza obrysem niczego nie ma', () => {
    assert.equal(recognizePlot({ layers: [drawing('Meble')], walls, scale: 1, cx: 0, cy: 0 }), null);
    assert.equal(recognizePlot({ layers: [drawing('Granica działki')], walls: walls.map(w => ({ ...w, x1: w.x1 + 10, x2: w.x2 + 10 })), scale: 1, cx: 0, cy: 0 }), null);
    assert.equal(recognizePlot({ layers: [drawing('Granica działki')], walls: [], scale: 1, cx: 0, cy: 0 }), null);
});

function realPlan(fileName, envName) {
    const dir = path.join(process.env.LOCALAPPDATA || '', '3DHomeBuildAndView', 'cache');
    const files = process.env[envName] ? [process.env[envName]] : fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => f.endsWith('.json')).map(f => path.join(dir, f)) : [];
    for (const f of files) {
        const data = JSON.parse(fs.readFileSync(f, 'utf8')).pdfData;
        // Starszy odczyt nie znał nazw warstw z polskimi literami
        if (data?.FileName === fileName && data.Layers.some(l => /granic/i.test(l.Name))) return data;
    }
    return null;
}

const plan = realPlan('RZUT PARTERU.pdf', 'BIM_PLAN_JSON');
test('RZUT PARTERU: odległości jak w wymiarach na rysunku', { skip: !plan && 'najpierw zaimportuj rzut w aplikacji' }, () => {
    const layer = tag => plan.Layers.find(l => l.Tag === tag), params = {
        layers: plan.Layers, wallLayer: layer(plan.RecommendedWallLayer), windowLayer: layer(plan.RecommendedWindowLayer), doorLayer: layer(plan.RecommendedDoorLayer),
        scale: plan.ScaleFactor, cx: plan.BuildingCenterX, cy: plan.BuildingCenterY
    };
    const { walls } = recognizePlan(params), r = recognizePlot({ ...params, walls }), p = plot(r.plot, r.road);
    const { edges, rects } = floorFootprint(walls.map(w => ({ start: { x: w.x1, z: w.z1 }, end: { x: w.x2, z: w.z2 }, thickness: w.thickness, openings: [] })), []);
    const sides = plotDistances(p, edges.map(e => ({ kind: 'WALL', name: '', normal: [e.nx, e.nz], lines: [[[e.x0, e.z0], [e.x1, e.z1]]] })));
    assert.deepEqual(r.road, [4, 5]);
    [5.025, 4.345, 4.845].forEach((written, i) => near(sides[i].items[0].d, written, 0.01));
    near(sides[4].items[0].d, 5.065, 0.01);
    near(sides[3].items[0].d, 4.10, 0.05); // wymiar napisany jest przy prawym końcu ściany, a granica biegnie ukośnie
    assert.ok(sides.every(s => s.items.every(i => i.isOk)));
    const check = limitCheck(p, limit(r.limit), rects, edges.map(e => [[e.x0, e.z0], [e.x1, e.z1]]));
    assert.equal(check.isOk, true); near(check.d, 1.16, 0.02);
});
