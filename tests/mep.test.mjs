import test from 'node:test';
import assert from 'node:assert/strict';
import { DEVICE_MODULES } from '../StandaloneApp/wwwroot/devices-style.js';
import {
    MEP_LAYERS, MEP_TYPES, MOUNTS, cornerDistance, defaultSize, facePosition, groundParts, hatch, heatingField, lightHeight, mepReport, nearestFace, openingUnder, reattachPoints, symbolBox, symbolLines, symbolShifts,
    cameraCone, canRotatePoint, facingOf, pointSettings, pointSize
} from '../StandaloneApp/wwwroot/mep.js';

const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) <= e, `${a} zamiast ${b}`);
const wall = (x1, z1, x2, z2, extra = {}) => ({ id: `${x1},${z1}`, start: { x: x1, z: z1 }, end: { x: x2, z: z2 }, thickness: 0.2, openings: [], mep: [], ...extra });
const box = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

test('każdy rodzaj ma warstwę, miejsce, wymiary i symbol', () => {
    for (const [id, type] of Object.entries(MEP_TYPES)) {
        assert.ok(MEP_LAYERS[type.layer], id);
        if (!type.isField) assert.ok(type.size.w > 0 && type.size.h > 0 && type.size.d > 0, id);
        if (type.mounts.includes('WALL')) assert.ok(type.elev >= 0, id);
        for (const mount of type.mounts) {
            const b = symbolBox(symbolLines(id, mount));
            assert.ok([b.u0, b.u1, b.v0, b.v1].every(Number.isFinite) && b.u1 > b.u0, id);
            if (mount === 'WALL') assert.ok(b.v0 >= -1e-9, `${id} wchodzi w ścianę`);
        }
    }
});

test('punkt leży na licu po stronie kursora, także gdy kursor jest w środku ściany', () => {
    const w = wall(0, 0, 4, 0);
    near(facePosition(w, { x: 1, z: 0.03 }).z, 0.105);
    near(facePosition(w, { x: 1, z: -0.03 }).z, -0.105);
    near(facePosition(w, { x: 9, z: 1 }).along, 4);
    near(facePosition(w, { x: 1, z: 0.03 }, { x: 0, z: -1 }).z, -0.105);
});

test('na planie wybiera najbliższe lico, a z daleka żadnego', () => {
    const walls = [wall(0, 0, 4, 0), wall(4, 0, 4, 3)];
    assert.equal(nearestFace(walls, { x: 2, z: 0.3 }).wall, walls[0]);
    assert.equal(nearestFace(walls, { x: 3.8, z: 1.5 }).wall, walls[1]);
    assert.equal(nearestFace(walls, { x: 2, z: 1.5 }), null);
});

test('punkt w świetle okna jest wykryty, a grzejnik pod nim nie', () => {
    const w = wall(0, 0, 4, 0, { openings: [{ dist: 2, width: 1.2, sill: 0.85, height: 1.4 }] });
    const size = defaultSize('SOCKET_230', 'WALL');
    assert.ok(openingUnder(w, 2, 1.1, size));
    assert.equal(openingUnder(w, 2, 0.3, size), null);
    assert.equal(openingUnder(w, 3, 1.1, size), null);
    assert.equal(openingUnder(w, 2, 0.12, defaultSize('RADIATOR', 'WALL'), true), null);
});

test('ponowny import przenosi punkty na nowe ściany, a pozostałych nie gubi', () => {
    const mep = (id, x, z, nx, nz) => ({ id, category: 'SOCKET_230', elev: 0.3, worldPos: { x, y: 0.3, z }, normal: { x: nx, y: 0, z: nz } });
    const old = [wall(0, 0, 4, 0, { mep: [mep('a', 1, 0.105, 0, 1)] }), wall(2, 0, 2, 3, { mep: [mep('b', 2.105, 2, 1, 0)] })];
    const fresh = [wall(0, 0.05, 4, 0.05, { thickness: 0.3 })];
    const loose = reattachPoints(old, fresh);
    assert.equal(fresh[0].mep.length, 1);
    near(fresh[0].mep[0].worldPos.z, 0.205);
    near(fresh[0].mep[0].worldPos.x, 1);
    assert.deepEqual(loose.map(p => [p.id, p.mount]), [['b', 'WALL']]);
    assert.equal(old[0].mep.length, 1);
});

test('symbole jeden nad drugim odsuwają się od ściany, a po dwóch stronach nie', () => {
    const b = symbolBox(symbolLines('SOCKET_230')), p = (x, z, nz) => ({ x, z, normal: { x: 0, z: nz }, box: b });
    const [a, above, beside, behind] = symbolShifts([p(1, 0.1, 1), p(1.05, 0.1, 1), p(2, 0.1, 1), p(1, -0.1, -1)]);
    assert.deepEqual([a, beside, behind], [0, 0, 0]);
    assert.ok(above >= b.v1);
    assert.deepEqual(symbolShifts([{ x: 0, z: 0, normal: null, box: b }, { x: 0, z: 0, normal: null, box: b }]), [0, 0]);
});

test('pole podłogówki kończy się na ścianach pokoju, także w kształcie L', () => {
    const room = { name: 'Salon', outline: [[0, 0], [4, 0], [4, 2], [2, 2], [2, 4], [0, 4]] }, other = { name: 'Hol', outline: box(4.1, 0, 6, 4) };
    const all = heatingField({ x0: -1, z0: -1, x1: 4.5, z1: 5 }, [room, other]);
    assert.equal(all.room.name, 'Salon');
    near(all.area, 12);
    near(heatingField({ x0: 0.5, z0: 0.5, x1: 1.5, z1: 2.5 }, [room]).area, 2);
    assert.equal(heatingField({ x0: 10, z0: 10, x1: 12, z1: 12 }, [room, other]), null);
    const length = hatch(all.outline, 0.25).reduce((s, [p, q]) => s + Math.hypot(q[0] - p[0], q[1] - p[1]), 0);
    near(length * 0.25, 12, 0.3);
});

test('odległość liczy się od narożnika pokoju, patrząc na ścianę', () => {
    const outline = [[0.1, 0.1], [2, 0.1], [4.9, 0.1], [4.9, 3.9], [0.1, 3.9]]; // punkt w środku boku nie jest narożnikiem
    const north = cornerDistance({ x: 1.1, z: 0.105, normal: { x: 0, z: 1 } }, outline);
    assert.equal(north.side, 'lewego');
    near(north.distance, 1);
    const south = cornerDistance({ x: 1.1, z: 3.895, normal: { x: 0, z: -1 } }, outline);
    assert.equal(south.side, 'prawego');
    near(south.distance, 1);
    near(cornerDistance({ x: 1, z: -0.105, normal: { x: 0, z: -1 }, wall: wall(0, 0, 4, 0) }).distance, 1);
});

test('zestawienie: pokoje, pustka, sumy i kolejność', () => {
    const salon = { name: 'Salon', outline: box(0.1, 0.1, 4.9, 3.9) }, gallery = { name: 'Galeria', outline: box(0.1, 0.1, 2.4, 3.9) };
    const socket = (x, z, nz) => ({ category: 'SOCKET_230', mount: 'WALL', x, z, elev: 0.3, normal: { x: 0, z: nz } });
    const report = mepReport([
        { name: 'Parter', rooms: [salon], points: [{ category: 'WATER_COLD', mount: 'FLOOR', x: 1.1, z: 0.6, elev: 0 }, socket(1.1, 0.105, 1), socket(1, -0.105, -1)], fields: [{ room: salon, area: 12.5 }] },
        { name: 'Piętro', rooms: [gallery], voids: [{ x0: 2.5, z0: 0.1, x1: 4.9, z1: 3.9 }], points: [socket(4, 0.105, 1)] }
    ]);
    assert.deepEqual(report.counts.map(c => [c.category, c.perFloor, c.unit]), [['SOCKET_230', [2, 1], 'szt.'], ['WATER_COLD', [1, 0], 'szt.'], ['FLOOR_HEATING', [12.5, 0], 'm²']]);
    assert.deepEqual(report.rooms.map(r => [r.floor, r.room, r.items.length]), [['Parter', 'Salon', 3], ['Parter', 'Poza pokojami', 1], ['Piętro', 'Salon', 1]]);
    const [first, water] = report.rooms[0].items;
    assert.deepEqual([first.height, first.place], ['30 cm', '100 cm od lewego narożnika']);
    assert.equal(water.place, 'podłoga, 100 cm i 50 cm od ścian');
});

const GROUND_TYPES = ['GARDEN_LIGHT', 'DRIVE_LIGHT', 'SOCKET_POST', 'GARDEN_TAP', 'HOT_TUB_SUPPLY', 'SAUNA_SUPPLY', 'GATE_SUPPLY', 'EV_CHARGER', 'METER_BOX', 'GAS_BOX', 'WATER_CONNECTION', 'SEWER_WELL', 'AC_OUTDOOR'];

test('rodzaje zewnętrzne na terenie mają outdoor, GROUND i symbole w kwadracie ±0.21', () => {
    assert.equal(MOUNTS.GROUND, 'teren');
    assert.equal(MEP_TYPES.SOCKET_OUTDOOR.outdoor, true);
    assert.deepEqual(Object.keys(MEP_TYPES).slice(-GROUND_TYPES.length), GROUND_TYPES);
    for (const id of GROUND_TYPES) {
        const type = MEP_TYPES[id];
        assert.equal(type.outdoor, true, id);
        assert.ok(type.mounts.includes('GROUND'), id);
        const lines = symbolLines(id, 'GROUND');
        assert.ok(Array.isArray(lines) && lines.length >= 2, id);
        for (const poly of lines) {
            assert.ok(Array.isArray(poly) && poly.length >= 2, id);
            for (const [u, v] of poly) {
                assert.ok(Number.isFinite(u) && Number.isFinite(v), id);
                assert.ok(Math.abs(u) <= 0.21 && Math.abs(v) <= 0.21, `${id}: [${u}, ${v}]`);
            }
        }
    }
});

test('defaultSize zwraca kopię groundSize, wallSize albo size zależnie od montażu', () => {
    const evGround = defaultSize('EV_CHARGER', 'GROUND');
    const evWall = defaultSize('EV_CHARGER', 'WALL');
    const tapWall = defaultSize('GARDEN_TAP', 'WALL');
    const tapGround = defaultSize('GARDEN_TAP', 'GROUND');
    assert.deepEqual(evGround, MEP_TYPES.EV_CHARGER.groundSize);
    assert.deepEqual(evWall, MEP_TYPES.EV_CHARGER.size);
    assert.deepEqual(tapWall, MEP_TYPES.GARDEN_TAP.wallSize);
    assert.deepEqual(tapGround, MEP_TYPES.GARDEN_TAP.size);
    evGround.d = 99;
    evWall.w = 99;
    tapWall.w = 99;
    tapGround.d = 99;
    assert.equal(MEP_TYPES.EV_CHARGER.groundSize.d, 1.4);
    assert.equal(MEP_TYPES.EV_CHARGER.size.w, 0.3);
    assert.equal(MEP_TYPES.GARDEN_TAP.wallSize.w, 0.08);
    assert.equal(MEP_TYPES.GARDEN_TAP.size.d, 0.7);
});

test('groundParts zwraca 1–6 poprawnych brył w obrysie z dozwolonymi materiałami', () => {
    const allowedMats = new Set(['body', 'metal', 'glow', 'white', 'red']);
    const allowedShapes = new Set(['box', 'tube']);
    for (const id of GROUND_TYPES) {
        const size = defaultSize(id, 'GROUND');
        const parts = groundParts(id, size);
        assert.ok(Array.isArray(parts) && parts.length >= 1 && parts.length <= 6, id);
        for (const p of parts) {
            assert.ok(allowedShapes.has(p.shape), `${id}: ${p.shape}`);
            assert.ok(allowedMats.has(p.mat), `${id}: ${p.mat}`);
            assert.ok([p.w, p.h, p.d].every(v => Number.isFinite(v) && v > 0), id);
            assert.ok([p.x, p.y, p.z].every(Number.isFinite), id);
            assert.ok(p.x - p.w / 2 >= -size.w / 2 - 0.01 && p.x + p.w / 2 <= size.w / 2 + 0.01, `${id} x`);
            assert.ok(p.z - p.d / 2 >= -size.h / 2 - 0.01 && p.z + p.d / 2 <= size.h / 2 + 0.01, `${id} z`);
            assert.ok(p.y >= -0.01 && p.y + p.h <= size.d + 0.01, `${id} y`);
        }
        const top = Math.max(...parts.map(p => p.y + p.h));
        assert.ok(Math.abs(top - size.d) <= 0.05, `${id} top=${top}`);
        if (MEP_TYPES[id].isLamp) assert.ok(parts.some(p => p.mat === 'glow'), `${id} glow`);
    }
    assert.equal(groundParts('SOCKET_230', defaultSize('SOCKET_230', 'WALL')), null);
    assert.equal(groundParts('SOCKET_OUTDOOR', defaultSize('SOCKET_OUTDOOR', 'WALL')), null);
});

test('lightHeight podaje wysokość źródła światła tylko dla lamp na terenie', () => {
    const hGarden = lightHeight('GARDEN_LIGHT', defaultSize('GARDEN_LIGHT', 'GROUND'));
    const hDrive = lightHeight('DRIVE_LIGHT', defaultSize('DRIVE_LIGHT', 'GROUND'));
    assert.equal(typeof hGarden, 'number');
    assert.equal(typeof hDrive, 'number');
    near(hGarden, 0.55);
    near(hDrive, 0.07);
    assert.equal(lightHeight('SOCKET_POST', defaultSize('SOCKET_POST', 'GROUND')), null);
    assert.equal(lightHeight('CEILING_LIGHT', defaultSize('CEILING_LIGHT', 'CEILING')), null);
});

test('mepReport tworzy grupę Na zewnątrz na końcu kondygnacji i liczy odległość od domu', () => {
    const room = { name: 'Salon', outline: box(0, 0, 10, 8) };
    const report = mepReport([{
        name: 'Parter',
        rooms: [room],
        points: [
            { category: 'GARDEN_LIGHT', mount: 'GROUND', x: 13, z: 4 },
            { category: 'SOCKET_OUTDOOR', mount: 'WALL', x: 10, z: 2, elev: 0.5, normal: { x: 1, z: 0 } },
            { category: 'SOCKET_230', mount: 'WALL', x: 2, z: 0.1, elev: 0.3, normal: { x: 0, z: 1 } }
        ]
    }]);
    const outside = report.rooms.at(-1);
    assert.equal(outside.room, 'Na zewnątrz');
    assert.equal(outside.outdoor, true);
    assert.deepEqual(outside.items.map(it => it.category), ['SOCKET_OUTDOOR', 'GARDEN_LIGHT']);
    const lamp = outside.items.find(it => it.category === 'GARDEN_LIGHT');
    assert.equal(lamp.place, 'teren, 300 cm od domu');
    assert.equal(lamp.height, '0 cm');
    const lampCount = report.counts.find(c => c.category === 'GARDEN_LIGHT');
    assert.ok(lampCount);
    assert.equal(lampCount.total, 1);

    const noRooms = mepReport([{ name: 'Działka', rooms: [], points: [{ category: 'GARDEN_LIGHT', mount: 'GROUND', x: 5, z: 5 }] }]);
    assert.equal(noRooms.rooms[0].items[0].place, 'teren');
});

test('urządzenia: wymiary z modułów i wysokości w U, obrót, zestawienie z nazwą i parametrami', () => {
    near(pointSize({ category: 'BATTERY', mount: 'FLOOR', modules: 2 }).d, 0.57);
    near(pointSize({ category: 'RACK', mount: 'FLOOR' }).d, 0.8);
    const onWall = pointSize({ category: 'RACK', mount: 'WALL', units: 12 });
    near(onWall.h, 0.67);
    near(onWall.d, 0.45);
    assert.ok(symbolBox(symbolLines('RACK', 'WALL', onWall)).v0 >= -1e-9, 'szafa na ścianie nie wchodzi w ścianę');
    const camera = { category: 'CAMERA', mount: 'WALL', normal: { x: 0, y: 0, z: 1 }, angle: 90 };
    near(facingOf(camera).x, 1);
    near(facingOf(camera).z, 0);
    assert.equal(facingOf({ category: 'SOCKET_230', mount: 'FLOOR' }), null);
    const cone = cameraCone({ ...camera, angle: 0, worldPos: { x: 0, z: 0 } }, [wall(-20, 2, 20, 2)]);
    assert.ok(Math.max(...cone.map(p => p[1])) <= 2 + 1e-6, 'ściana obcina pole widzenia');
    assert.deepEqual(pointSettings({ id: 'a', category: 'BATTERY', modules: 3, elev: 0 }), { modules: 3 });
    const report = mepReport([{ name: 'Parter', rooms: [], points: [
        { id: 's', category: 'SUBBOARD', mount: 'WALL', x: 0, z: 0, normal: { x: 0, z: 1 }, elev: 1.2, name: 'R1', size: { w: 0.35, h: 0.4 } },
        { id: 'b', category: 'BATTERY', mount: 'FLOOR', x: 1, z: 1, modules: 4 }
    ] }]);
    const items = report.rooms.flatMap(r => r.items);
    assert.equal(items.find(i => i.category === 'SUBBOARD').name, 'Podrozdzielnica „R1”');
    assert.equal(items.find(i => i.category === 'BATTERY').size, '4 mod., 10,24 kWh');
});

test('skrzynka gazowa i złącze prądowe w gruncie obracają się, na ścianie nie', () => {
    for (const category of ['METER_BOX', 'GAS_BOX']) {
        assert.ok(canRotatePoint(category, 'GROUND'), category);
        assert.ok(!canRotatePoint(category, 'WALL'), category);
        near(facingOf({ category, mount: 'GROUND' }).z, 1);
        near(facingOf({ category, mount: 'GROUND', angle: 90 }).x, 1);
    }
});

test('każdy rodzaj osprzętu z ramką ma typ, wymiary pola i własny symbol', () => {
    const symbols = Object.keys(DEVICE_MODULES).map(category => {
        const type = MEP_TYPES[category];
        assert.ok(type, category);
        assert.equal(type.size.w, DEVICE_MODULES[category].gangs === 2 ? 0.153 : 0.082, category);
        return JSON.stringify(symbolLines(category));
    });
    assert.equal(new Set(symbols).size, symbols.length);
});

test('oprawa na elewacji: nazwa i wymiary z rodzaju, podbitka i ściana zewnętrzna w grupie „Na zewnątrz”', () => {
    assert.equal(MOUNTS.SOFFIT, 'podbitka okapu');
    assert.ok(pointSize({ category: 'FACADE_LIGHT', mount: 'WALL', fixture: 'PLINTH_LINE', length: 3 }).w > 2.9);
    assert.ok(pointSize({ category: 'FACADE_LIGHT', mount: 'GROUND', fixture: 'BOLLARD' }).d > 0.4);
    assert.equal(pointSettings({ category: 'FACADE_LIGHT', text: '12A' }).text, '12A');
    const floors = [{
        name: 'Parter', rooms: [{ name: 'Salon', outline: box(0, 0, 5, 4) }], voids: [], fields: [], points: [
            { category: 'FACADE_LIGHT', mount: 'WALL', fixture: 'WALL_UP_DOWN', x: 5.2, z: 2, elev: 1.8, normal: { x: 1, z: 0 } },
            { category: 'FACADE_LIGHT', mount: 'SOFFIT', x: 5.5, z: 1, elev: 2.6, normal: { x: 0, y: -1, z: 0 } }
        ]
    }];
    const [group] = mepReport(floors).rooms;
    assert.equal(group.outdoor, true);
    assert.deepEqual(group.items.map(i => i.name), ['Oświetlenie elewacji: kinkiet góra-dół', 'Oświetlenie elewacji: oczko w podbitce']);
    assert.deepEqual([group.items[1].place, group.items[1].height], ['podbitka okapu', '260 cm']);
});
