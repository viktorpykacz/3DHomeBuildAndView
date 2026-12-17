// Uruchomienie z katalogu głównego: node --test "tests/*.test.mjs"
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { recognizePlan } from '../StandaloneApp/wwwroot/bim-recognition.js';
import { findFurnitureLayer, recognizeFurniture } from '../StandaloneApp/wwwroot/furniture-recognition.js';

// Rysunek w metrach: x w prawo, z w dół. Warstwa CAD ma y w górę, stąd zmiana znaku
const line = (x1, z1, x2, z2) => ({ x1, y1: -z1, x2, y2: -z2 });
const rect = (x1, z1, x2, z2) => [line(x1, z1, x2, z1), line(x2, z1, x2, z2), line(x2, z2, x1, z2), line(x1, z2, x1, z1)];
const cross = (x1, z1, x2, z2) => [line(x1, z1, x2, z2), line(x1, z2, x2, z1)];
const ellipse = (cx, cz, rx, rz = rx, n = 24) => Array.from({ length: n }, (_, i) => {
    const at = k => [cx + rx * Math.cos(2 * Math.PI * k / n), cz + rz * Math.sin(2 * Math.PI * k / n)];
    return line(...at(i), ...at(i + 1));
});
const arc = (x, z1, z2, bulge) => Array.from({ length: 6 }, (_, i) => {
    const at = k => [x + bulge * Math.sin(Math.PI * k / 6), z1 + (z2 - z1) * k / 6];
    return line(...at(i), ...at(i + 1));
});
const dashed = (x1, z1, x2, z2) => {
    const len = Math.hypot(x2 - x1, z2 - z1), n = Math.max(1, Math.round((len + 0.06) / 0.18)), step = (len + 0.06) / n;
    const at = d => [x1 + (x2 - x1) * d / len, z1 + (z2 - z1) * d / len];
    return Array.from({ length: n }, (_, i) => line(...at(i * step), ...at(i * step + step - 0.06)));
};
const skewSquare = (x, z, s) => [line(x - s, z - s * 0.8, x + s * 0.9, z - s), line(x + s * 0.9, z - s, x + s, z + s * 0.9), line(x + s, z + s * 0.9, x - s * 0.8, z + s), line(x - s * 0.8, z + s, x - s, z - s * 0.8)];
/** Krzesło z oparciem po stronie side (-1: od mniejszego x). */
const chair = (x, z, side = -1) => [...rect(x - 0.2, z - 0.21, x + 0.2, z + 0.21), ...arc(x - side * 0.2, z - 0.21, z + 0.21, -side * 0.05)];

// Pokój 6 x 5 m, ściany o grubości 24 cm, wewnętrzne lica w x = 0..6, z = 0..5
const walls = [
    { x1: -0.12, z1: -0.12, x2: 6.12, z2: -0.12 }, { x1: -0.12, z1: 5.12, x2: 6.12, z2: 5.12 },
    { x1: -0.12, z1: -0.12, x2: -0.12, z2: 5.12 }, { x1: 6.12, z1: -0.12, x2: 6.12, z2: 5.12 }
].map(w => ({ ...w, thickness: 0.24 }));
const recognize = segs => recognizeFurniture({ layer: { name: 'MEBLE', segments: segs.flat() }, scale: 1, cx: 0, cy: 0, walls });
const only = (items, kind) => { const list = items.filter(i => i.kind === kind); assert.equal(list.length, 1, `${kind}: ${items.map(i => i.kind)}`); return list[0]; };
const near = (item, expected) => Object.entries(expected).forEach(([k, v]) => assert.ok(Math.abs(item[k] - v) < 0.03, `${k}: ${item[k]} zamiast ${v}`));

test('prostokąt z przekątnymi przy ścianie to szafa tyłem do ściany', () => {
    const item = only(recognize([rect(1, 0, 3, 0.6), cross(1, 0, 3, 0.6)]), 'wardrobe');
    near(item, { x: 2, z: 0, width: 2, depth: 0.6, nx: 0, nz: 1 });
    assert.equal(item.uncertain, false);
});
test('płytki prostokąt z przekątnymi to regał, a sąsiednie są jednym meblem', () => {
    const item = only(recognize([rect(5.65, 1, 6, 2), cross(5.65, 1, 6, 2), rect(5.65, 2, 6, 3), cross(5.65, 2, 6, 3)]), 'shelf_unit');
    near(item, { x: 6, z: 2, width: 2, depth: 0.35, nx: -1, nz: 0 });
});
test('kreskowany prostokąt z przekątnymi to szafka wisząca', () => {
    const item = only(recognize([[[1, 0, 1.9, 0], [1, 0.32, 1.9, 0.32], [1, 0, 1, 0.32], [1.9, 0, 1.9, 0.32], [1, 0, 1.9, 0.32], [1, 0.32, 1.9, 0]].flatMap(l => dashed(...l))]), 'kitchen_wall');
    near(item, { x: 1.45, width: 0.9, depth: 0.32, nz: 1 });
    assert.equal(item.mountY, 1.45);
});
test('pusty prostokąt nie jest zgadywany', () => {
    const item = only(recognize([rect(1, 0, 2.4, 0.6)]), 'UNKNOWN');
    assert.equal(item.uncertain, true);
});
test('łóżko stoi głową tam, gdzie poduszka', () => {
    const item = only(recognize([rect(0, 1, 2, 1.9), skewSquare(0.35, 1.45, 0.27)]), 'bed_single');
    near(item, { x: 0, z: 1.45, width: 0.9, depth: 2, nx: 1, nz: 0 });
    near(only(recognize([rect(2, 3, 3.6, 5), skewSquare(2.4, 4.6, 0.27), skewSquare(3.2, 4.6, 0.27)]), 'bed_double'), { x: 2.8, z: 5, width: 1.6, depth: 2, nz: -1 });
});
test('stół z krzesłami, krzesła przodem do stołu', () => {
    const items = recognize([rect(2, 2, 3, 3.6), chair(1.7, 2.4), chair(1.7, 3.2), chair(3.3, 2.4, 1), chair(3.3, 3.2, 1)]);
    near(only(items, 'dining_table'), { width: 1.6, depth: 1 });
    const chairs = items.filter(i => i.kind === 'dining_chair');
    assert.equal(chairs.length, 4);
    for (const c of chairs) assert.equal(c.nx, c.x < 2.5 ? 1 : -1);
});
test('prostokąt z jednym wsuniętym krzesłem to biurko, przodem do krzesła', () => {
    const items = recognize([rect(0, 1, 0.6, 2.4), chair(0.75, 1.7, 1)]);
    near(only(items, 'desk'), { x: 0, z: 1.7, width: 1.4, depth: 0.6, nx: 1 });
    assert.equal(only(items, 'office_chair').nx, -1);
});
test('wyspa z hokerami ma szafki po stronie kuchni', () => {
    const items = recognize([rect(1, 2, 3.4, 2.9), ellipse(1.5, 1.85, 0.2), ellipse(2.2, 1.85, 0.2), ellipse(2.9, 1.85, 0.2)]);
    near(only(items, 'kitchen_island'), { width: 2.4, depth: 0.9, nx: 0, nz: 1 });
    assert.deepEqual(items.filter(i => i.kind === 'bar_stool').map(i => i.nz), [1, 1, 1]);
});
test('blat w kształcie L z płytą dzieli się na dwa odcinki przy ścianach', () => {
    const hob = [rect(1.2, 0.05, 1.75, 0.55), ellipse(1.33, 0.18, 0.08), ellipse(1.6, 0.18, 0.1), ellipse(1.33, 0.42, 0.1), ellipse(1.6, 0.42, 0.08)].flat();
    const items = recognize([line(0, 0, 3, 0), line(3, 0, 3, 0.6), line(3, 0.6, 0.6, 0.6), line(0.6, 0.6, 0.6, 2), line(0.6, 2, 0, 2), line(0, 2, 0, 0), hob]);
    const tops = items.filter(i => i.kind === 'kitchen_worktop').sort((a, b) => b.width - a.width);
    assert.deepEqual(tops.map(t => [t.width, t.depth, t.nx, t.nz].map(v => +v.toFixed(2))), [[3, 0.6, 0, 1], [1.4, 0.6, 1, 0]]);
    const placed = only(items, 'kitchen_hob');
    assert.equal(placed.mountY, 0.9);
    assert.equal(placed.nz, 1);
});
test('brodzik poznaje się po skośnych liniach spadku', () => {
    near(only(recognize([rect(5.1, 0, 6, 1.2), rect(5.2, 0.1, 5.9, 0.2), line(5.2, 0.2, 5.1, 1.2), line(5.9, 0.2, 6, 1.2)]), 'shower'), { depth: 0.9, width: 1.2, nx: -1 });
});
test('WC stoi tyłem do ściany, a kratka w podłodze nie jest umywalką', () => {
    const wc = [rect(0, 1.82, 0.15, 2.18), ellipse(0.4, 2, 0.26, 0.19), ellipse(0.38, 2, 0.2, 0.14), ellipse(0.27, 2, 0.02)];
    near(only(recognize(wc), 'toilet'), { x: 0, z: 2, width: 0.38, nx: 1, nz: 0 });
    const drain = [rect(3, 3, 3.2, 3.2), ellipse(3.1, 3.1, 0.04), line(3, 3, 2.9, 2.9), line(3.2, 3, 3.3, 2.9), line(3, 3.2, 2.9, 3.3), line(3.2, 3.2, 3.3, 3.3)];
    assert.deepEqual(recognize(drain).map(i => i.kind), []);
});
test('warstwa mebli po nazwie, pusta albo brakująca nic nie daje', () => {
    const layer = { name: 'A-FURNITURE', segments: rect(0, 0, 1, 1) };
    assert.equal(findFurnitureLayer([{ name: 'SCIANY', segments: rect(0, 0, 1, 1) }, layer]), layer);
    assert.equal(findFurnitureLayer([{ name: 'MEBLE', segments: [] }]), null);
    assert.deepEqual(recognizeFurniture({ layer: null, scale: 1, cx: 0, cy: 0 }), []);
    assert.deepEqual(recognizeFurniture({ layer: { name: 'MEBLE', segments: [] }, scale: 1, cx: 0, cy: 0 }), []);
});

// --- Prawdziwe rzuty: dane z ostatnich importów w aplikacji ------------------
function realPlan(fileName, envName) {
    const dir = path.join(process.env.LOCALAPPDATA || '', '3DHomeBuildAndView', 'cache');
    const files = process.env[envName] ? [process.env[envName]]
        : fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => f.endsWith('.json')).map(f => path.join(dir, f)) : [];
    for (const f of files) {
        const data = JSON.parse(fs.readFileSync(f, 'utf8')).pdfData;
        if (data?.FileName === fileName && data.BoundsMinX > 0) return data;
    }
    return null;
}
function countKinds(plan) {
    const layer = tag => plan.Layers.find(l => l.Tag === tag), at = { scale: plan.ScaleFactor, cx: plan.BuildingCenterX, cy: plan.BuildingCenterY };
    const { walls: found } = recognizePlan({
        layers: plan.Layers, wallLayer: layer(plan.RecommendedWallLayer), windowLayer: layer(plan.RecommendedWindowLayer), doorLayer: layer(plan.RecommendedDoorLayer), ...at
    });
    const counts = {};
    for (const i of recognizeFurniture({ layer: findFurnitureLayer(plan.Layers), walls: found, ...at })) counts[i.kind] = (counts[i.kind] || 0) + 1;
    return counts;
}
const ground = realPlan('RZUT PARTERU.pdf', 'BIM_PLAN_JSON'), attic = realPlan('RZUT PODDASZA.pdf', 'BIM_ATTIC_JSON');
test('RZUT PARTERU: meble', { skip: !ground && 'najpierw zaimportuj rzut w aplikacji' }, () => {
    assert.deepEqual(countKinds(ground), {
        dining_table: 1, dining_chair: 8, kitchen_island: 1, bar_stool: 4, sofa_u: 1, coffee_table: 1, tv_unit: 1, fireplace: 1, desk: 1, office_chair: 2,
        kitchen_worktop: 5, kitchen_hob: 2, kitchen_sink: 2, kitchen_tall: 2, appliance_fridge_60: 3, shelf_unit: 5, wardrobe: 1,
        shower: 1, toilet: 1, washbasin: 2, UNKNOWN: 3
    });
});
test('RZUT PODDASZA: meble', { skip: !attic && 'najpierw zaimportuj rzut w aplikacji' }, () => {
    assert.deepEqual(countKinds(attic), {
        bed_double: 1, bed_single: 3, desk: 4, office_chair: 4, wardrobe: 7, shelf_unit: 5, kitchen_wall: 2, kitchen_worktop: 1, washer: 1,
        bathtub: 1, shower: 3, toilet: 3, washbasin: 2, vanity: 1, UNKNOWN: 1
    });
});
