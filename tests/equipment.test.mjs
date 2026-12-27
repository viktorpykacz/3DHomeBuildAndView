import test from 'node:test';
import assert from 'node:assert/strict';
import {
    EQUIPMENT_SYMBOLS,
    EQUIPMENT_TYPES,
    RACK_ITEMS,
    batteryLayout,
    equipmentParts,
    rackLayout,
    viewCone
} from '../StandaloneApp/wwwroot/equipment.js';

const ALLOWED_MATS = new Set(['body', 'metal', 'white', 'glow', 'red', 'dark', 'glass']);
const ALLOWED_SHAPES = new Set(['box', 'tube']);

const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `${a} zamiast ${b}`);

function assertPartsFit(parts, size, mount, label) {
    assert.ok(Array.isArray(parts) && parts.length >= 2, `${label}: brak brył`);
    const sx = size.w;
    const sy = mount === 'WALL' ? size.h : size.d;
    const sz = mount === 'WALL' ? size.d : size.h;
    for (const p of parts) {
        assert.ok(ALLOWED_SHAPES.has(p.shape), `${label}: niedozwolony kształt ${p.shape}`);
        assert.ok(ALLOWED_MATS.has(p.mat), `${label}: niedozwolony materiał ${p.mat}`);
        assert.ok([p.w, p.h, p.d].every(v => Number.isFinite(v) && v > 0), `${label}: wymiary <= 0`);
        assert.ok([p.x, p.y, p.z].every(Number.isFinite), `${label}: współrzędne NaN`);
        assert.ok(p.x - p.w / 2 >= -sx / 2 - 1e-9 && p.x + p.w / 2 <= sx / 2 + 1e-9, `${label}: wyjście w X`);
        assert.ok(p.y >= -1e-9 && p.y + p.h <= sy + 1e-9, `${label}: wyjście w Y`);
        assert.ok(p.z - p.d / 2 >= -sz / 2 - 1e-9 && p.z + p.d / 2 <= sz / 2 + 1e-9, `${label}: wyjście w Z`);
    }
}

test('EQUIPMENT_TYPES i EQUIPMENT_SYMBOLS pokrywają wszystkie wymagane urządzenia', () => {
    assert.deepEqual(Object.keys(EQUIPMENT_TYPES), ['INVERTER', 'BATTERY', 'SUBBOARD', 'RACK', 'CAMERA']);
    assert.deepEqual(Object.keys(EQUIPMENT_SYMBOLS), ['INVERTER', 'BATTERY', 'SUBBOARD', 'RACK', 'CAMERA']);
    assert.equal(EQUIPMENT_TYPES.INVERTER.layer, 'POWER');
    assert.equal(EQUIPMENT_TYPES.CAMERA.outdoor, true);
    assert.equal(EQUIPMENT_TYPES.CAMERA.elev, 2.7);
    assert.equal(EQUIPMENT_TYPES.RACK.resizable, true);

    for (const [id, type] of Object.entries(EQUIPMENT_TYPES)) {
        assert.ok(type.size.w > 0 && type.size.h > 0 && type.size.d > 0, id);
        for (const mount of type.mounts) {
            const s = (mount === 'WALL' && type.wallSize) || type.size;
            const depth = mount === 'WALL' ? s.d : s.h;
            const lines = EQUIPMENT_SYMBOLS[id]({ w: s.w, h: depth });
            assert.ok(Array.isArray(lines) && lines.length >= 2, `${id} symbol`);
            const pts = lines.flat();
            const us = pts.map(p => p[0]);
            const vs = pts.map(p => p[1]);
            assert.ok(pts.every(([u, v]) => Number.isFinite(u) && Number.isFinite(v)), id);
            assert.ok(Math.max(...us) > Math.min(...us) && Math.max(...vs) > Math.min(...vs), id);
            if (type.mounts.length === 1 && mount === 'WALL') {
                assert.ok(Math.min(...vs) >= -1e-9, `${id} wchodzi w ścianę`);
            }
        }
    }
});

test('equipmentParts mieści bryły każdego typu i montażu w przekazanym size oraz zwraca null dla innych', () => {
    for (const [id, type] of Object.entries(EQUIPMENT_TYPES)) {
        for (const mount of type.mounts) {
            const size = { ...((mount === 'WALL' && type.wallSize) || type.size) };
            const parts = equipmentParts(id, size, { mount });
            assertPartsFit(parts, size, mount, `${id}/${mount}`);
        }
    }
    const swSize = { w: 0.45, h: 0.6, d: 0.1 };
    const swParts = equipmentParts('SWITCHBOARD', swSize, { mount: 'WALL' });
    assertPartsFit(swParts, swSize, 'WALL', 'SWITCHBOARD/WALL');
    assert.ok(swParts.some(p => p.mat === 'glass'), 'SWITCHBOARD ma okienko');

    assert.equal(equipmentParts('SOCKET_230', { w: 0.08, h: 0.08, d: 0.02 }), null);
    assert.equal(equipmentParts('NIEZNANY', { w: 0.2, h: 0.2, d: 0.2 }), null);
});

test('batteryLayout i equipmentParts skalują kWh, wysokość i liczbę brył dla 1–8 modułów', () => {
    const b2 = batteryLayout(2);
    const b5 = batteryLayout(5);
    assert.equal(b2.modules, 2);
    assert.equal(b5.modules, 5);
    near(b2.kwh, 5.12);
    near(b5.kwh, 12.8);
    assert.ok(b5.size.d > b2.size.d);
    assert.equal(batteryLayout(0).modules, 1);
    assert.equal(batteryLayout(12).modules, 8);

    const p2 = equipmentParts('BATTERY', b2.size, { modules: 2 });
    const p5 = equipmentParts('BATTERY', b5.size, { modules: 5 });
    assertPartsFit(p2, b2.size, 'FLOOR', 'BATTERY/2');
    assertPartsFit(p5, b5.size, 'FLOOR', 'BATTERY/5');
    assert.equal(p5.length - p2.length, 3);

    const customSize = { w: 0.5, h: 0.28, d: 1.1 };
    assertPartsFit(equipmentParts('BATTERY', customSize, { modules: 7 }), customSize, 'FLOOR', 'BATTERY/custom');
});

test('rackLayout układa sprzęt od dołu (UPS najniżej, patch panel najwyżej) i wykrywa przepełnienie', () => {
    assert.deepEqual(
        Object.keys(RACK_ITEMS).sort(),
        ['MINI_PC', 'NVR', 'PATCH_PANEL', 'PDU', 'SWITCH_POE', 'UPS']
    );

    const items = ['PATCH_PANEL', 'SWITCH_POE', 'NVR', 'UPS'];
    const layout = rackLayout(12, items);
    assert.equal(layout.fits, true);
    assert.equal(layout.free, 6);
    assert.equal(layout.rows[0].id, 'UPS');
    assert.equal(layout.rows[0].u, 1);
    assert.equal(layout.rows.at(-1).id, 'PATCH_PANEL');
    assert.equal(layout.rows.at(-1).u, 6);
    assert.ok(layout.powerW > 0);

    const over = rackLayout(6, ['PATCH_PANEL', 'SWITCH_POE', 'NVR', 'MINI_PC', 'UPS', 'PDU']);
    assert.equal(over.fits, false);
    assert.equal(over.free, 0);

    const rackSize = EQUIPMENT_TYPES.RACK.size;
    const fewShelves = equipmentParts('RACK', rackSize, { units: 15, items: ['UPS'] });
    const moreShelves = equipmentParts('RACK', rackSize, { units: 15, items: ['UPS', 'NVR', 'SWITCH_POE', 'PATCH_PANEL'] });
    assert.equal(moreShelves.length - fewShelves.length, 3);
    assertPartsFit(moreShelves, rackSize, 'FLOOR', 'RACK/shelves');
    assertPartsFit(equipmentParts('RACK', rackSize, { units: 6, items: ['PATCH_PANEL', 'SWITCH_POE', 'NVR', 'MINI_PC', 'UPS', 'PDU'] }), rackSize, 'FLOOR', 'RACK/overflow');
});

test('viewCone ma promień range bez ścian, pomija ścianę macierzystą < 0.02 m i skraca na ścianie w poprzek', () => {
    const origin = { x: 2, z: 3 };
    const dir = { x: 1, z: 0 };
    const open = viewCone(origin, dir, { fov: 90, range: 10, walls: [] });
    assert.deepEqual(open[0], [2, 3]);
    assert.ok(open.length >= 40, 'gęstość promieni co ok. 2°');
    for (const [px, pz] of open.slice(1)) {
        near(Math.hypot(px - origin.x, pz - origin.z), 10, 1e-6);
    }

    const hostAndCrossWalls = [
        [[2.005, 0], [2.005, 6]], // lico ściany, na której wisi kamera (< 0.02 m)
        [[6, -10], [6, 16]]       // ściana przegradzająca w odległości 4 m
    ];
    const clipped = viewCone(origin, dir, { fov: 60, range: 10, walls: hostAndCrossWalls });
    assert.deepEqual(clipped[0], [2, 3]);
    for (const [px, pz] of clipped.slice(1)) {
        near(px, 6, 1e-6);
        assert.ok(Math.hypot(px - origin.x, pz - origin.z) < 10);
    }

    const halfWall = [[[5, -10], [5, 3]]]; // zasłania tylko połówkę z <= 3
    const partial = viewCone(origin, dir, { fov: 90, range: 10, walls: halfWall });
    assert.ok(partial.slice(1).some(([px, pz]) => pz < 2.5 && Math.hypot(px - origin.x, pz - origin.z) < 6));
    assert.ok(partial.slice(1).some(([px, pz]) => pz > 3.5 && Math.abs(Math.hypot(px - origin.x, pz - origin.z) - 10) < 1e-6));
});

test('funkcje nie mutują przekazanych argumentów', () => {
    const size = Object.freeze({ w: 0.6, h: 0.6, d: 0.8 });
    const items = Object.freeze(['PATCH_PANEL', 'SWITCH_POE', 'UPS']);
    const opts = Object.freeze({ mount: 'FLOOR', units: 12, items, modules: 3 });
    const origin = Object.freeze({ x: 1, z: 2 });
    const dir = Object.freeze({ x: 0, z: 1 });
    const walls = Object.freeze([Object.freeze([Object.freeze([-5, 5]), Object.freeze([5, 5])])]);
    const coneOpts = Object.freeze({ fov: 90, range: 12, walls });
    const symArg = Object.freeze({ w: 0.5, h: 0.25 });

    assert.doesNotThrow(() => {
        rackLayout(12, items);
        batteryLayout(3, 2.56);
        equipmentParts('RACK', size, opts);
        equipmentParts('BATTERY', size, opts);
        viewCone(origin, dir, coneOpts);
        for (const fn of Object.values(EQUIPMENT_SYMBOLS)) fn(symArg);
    });
});
