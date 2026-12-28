import test from 'node:test';
import assert from 'node:assert/strict';
import { buildingStats, houseRows, statsToCsv } from '../StandaloneApp/wwwroot/stats.js';
import { materialReport } from '../StandaloneApp/wwwroot/materials.js';

// Dom 8,2 x 5,2 m w obrysie: pokoje 4,8 x 4,8 i 2,9 x 4,8, ściany 20 cm i działowa 10 cm
const wall = (x1, z1, x2, z2, openings = [], thickness = 0.2, height = 2.75) => ({
    start: { x: x1, z: z1 }, end: { x: x2, z: z2 }, thickness, area: Math.hypot(x2 - x1, z2 - z1) * height, openings
});
const box = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const room = (name, x0, z0, x1, z1, extra) => ({ id: name, number: '', name, outline: box(x0, z0, x1, z1), area: (x1 - x0) * (z1 - z0), ...extra });
const window = (dist, area) => ({ type: 'WINDOW', dist, area }), door = (dist, area = 2) => ({ type: 'DOOR', dist, area });
const walls = (extra = {}) => [
    wall(0, 0, 8, 0, extra.north), wall(8, 0, 8, 5, extra.east), wall(8, 5, 0, 5), wall(0, 5, 0, 0), wall(4.95, 0, 4.95, 5, extra.inner, 0.1)
];
const level = (id, elevationY, extra = {}) => ({
    id, name: id, elevationY, height: 2.75, holes: [], voids: [], walls: walls(),
    rooms: [room('Salon', 0.1, 0.1, 4.9, 4.9), room('Garaż', 5, 0.1, 7.9, 4.9)], ...extra
});
const near = (a, b, tolerance = 0.02) => assert.ok(Math.abs(a - b) <= tolerance, `${a} zamiast ${b}`);
const gable = { id: 'r', type: 'GABLE', x0: -0.1, z0: -0.1, x1: 8.1, z1: 5.1, pitch: 45, eave: 1, overhang: 0, thickness: 0.001, ridge: 'X', windows: [], dormers: [] };

test('pokój: ściany bez otworów, okna i ich stosunek do podłogi', () => {
    const { floors: [f] } = buildingStats({ floors: [level('Parter', 0, { walls: walls({ north: [window(2, 3)], inner: [door(2.5)] }) })] });
    const [salon, garage] = f.rooms;
    near(salon.wallArea, 4 * 4.8 * 2.75 - 3 - 2);
    near(garage.wallArea, 2 * (2.9 + 4.8) * 2.75 - 2);
    assert.deepEqual([salon.windows, garage.windows, garage.ratio], [1, 0, null]);
    near(salon.ratio, 23.04 / 3);
    near(salon.highArea, 23.04);
});
test('pokój z niższą podłogą ma wyższe ściany, a powierzchnię tę samą', () => {
    const own = drop => buildingStats({ floors: [level('Parter', 0, { rooms: [room('Salon', 0.1, 0.1, 4.9, 4.9), room('Garaż', 5, 0.1, 7.9, 4.9, { drop })] })] }).floors[0];
    const flat = own(undefined), low = own(-0.15);
    near(low.rooms[1].wallArea - flat.rooms[1].wallArea, 2 * (2.9 + 4.8) * 0.15);
    assert.equal(low.rooms[0].wallArea, flat.rooms[0].wallArea);
    assert.equal(low.roomArea, flat.roomArea);
});

test('piętro: ściany nośne i działowe osobno, powierzchnia między ścianami bez otworu schodów', () => {
    const { floors: [f] } = buildingStats({ floors: [level('Parter', 0, { holes: [{ x0: 0.1, z0: 0.1, x1: 1.1, z1: 2.1 }], walls: walls({ north: [window(2, 3)], inner: [door(2.5)], east: [{ type: 'GARAGE_DOOR', dist: 2.5, area: 6 }] }) })] });
    near(f.bearing.length, 26);
    near(f.bearing.area, 26 * 2.75 - 9);
    near(f.partition.area, 5 * 2.75 - 2);
    near(f.innerArea, 23.04 + 13.92 - 2);
    assert.deepEqual([f.windows, f.doors, f.gates], [1, 1, 1]);
});
test('krawędź bez ściany między otwartymi pokojami nie jest ścianą', () => {
    const rooms = [room('Salon', 0.1, 0.1, 2.5, 4.9), room('Jadalnia', 2.5, 0.1, 4.9, 4.9)];
    const { floors: [f] } = buildingStats({ floors: [level('Parter', 0, { rooms })] });
    near(f.rooms[0].wallArea, (2.4 * 2 + 4.8) * 2.75);
});
test('dom: zabudowa, garaż, dach i wysokość', () => {
    const { house } = buildingStats({ floors: [level('Parter', 0)], roofs: [{ ...gable, eave: 2.75 }] });
    near(house.builtArea, 8.2 * 5.2);
    near(house.garageArea, 13.92);
    near(house.roofArea, 8.2 * 5.2 * Math.SQRT2, 0.05);
    near(house.height, 2.75 + 2.6);
    assert.ok(houseRows(house).some(r => /bez garażu/.test(r[0])));
    const fromGround = h => houseRows(h).find(r => r[0] === 'Wysokość od terenu');
    assert.equal(fromGround(house), undefined);
    assert.equal(fromGround({ ...house, height: 8, terrain: -0.3 })[1], '8,30');
    assert.deepEqual(buildingStats({ floors: [level('Pusto', 0, { walls: [], rooms: [] })] }).floors[0].rooms, []);
});
test('pod skosem liczy się osobno część od 1,90 m, a ściany sięgają dachu', () => {
    const { floors: [f] } = buildingStats({ floors: [level('Poddasze', 0)], roofs: [gable] });
    // Spód dachu: 1 m przy licu ściany zewnętrznej, 45 stopni; 1,90 m osiąga po 0,9 m
    near(f.rooms[0].highArea, 4.8 * (5.2 - 1.8), 0.25);
    const gableWall = (1.2 + 3.6) / 2 * 2.4 * 2;
    near(f.rooms[0].wallArea, 2 * 4.8 * 1.2 + 2 * gableWall, 0.2);
});
test('pustka: okno i ściany piętra należą do pokoju pod nią, a piętro jej nie liczy', () => {
    const hole = { x0: 0.1, z0: 0.1, x1: 4.9, z1: 4.9 };
    const upper = level('Piętro', 3.05, { holes: [hole], voids: [hole], rooms: [room('Sypialnia', 5, 0.1, 7.9, 4.9), room('Bez opisu', 0, 0, 1, 1, { unlisted: true })], walls: walls({ north: [window(2, 4)] }) });
    const { floors } = buildingStats({ floors: [level('Parter', 0), upper], roofWindows: [{ x: 1, z: 1, area: 1 }, { x: 6, z: 1, area: 1 }] });
    assert.deepEqual([floors[0].rooms[0].windows, floors[1].rooms[0].windows, floors[0].rooms[1].windows], [2, 1, 0]);
    near(floors[0].rooms[0].wallArea, 2 * 4 * 4.8 * 2.75 - 4);
    near(floors[1].innerArea, 13.92);
    assert.deepEqual([floors[1].rooms.length, floors[1].unlisted, floors[0].unlisted], [1, true, false]);
});
test('CSV: średniki, przecinki, numery jako tekst i bezpieczne nazwy', () => {
    const rooms = [room('=1+1; "x"', 0.1, 0.1, 4.9, 4.9, { number: '1.10' })];
    const csv = statsToCsv(buildingStats({ floors: [level('Parter', 0, { rooms })] }), 'Dom');
    assert.match(csv, /Powierzchnia zabudowy;42,64;m²\r\n/);
    assert.match(csv, /\r\nParter;"=""1\.10""";"'=1\+1; ""x""";23,04;23,04;/);
    assert.ok(!/NaN|undefined|Infinity/.test(csv));
});
test('CSV: zestawienie materiałów z sumą dla miejsca, które ma ich kilka', () => {
    const materials = materialReport([
        { place: 'facade', finish: { id: 'plaster', color: '#34383d' }, amount: 96.25, unit: 'm²' }, { place: 'facade', finish: { id: 'boards', color: '#b9793f', size: '10' }, amount: 10.3, unit: 'm²' },
        { place: 'doors', finish: { id: 'veneer', color: '#9c6b3b' }, amount: 19, unit: 'szt.' }
    ]);
    const csv = statsToCsv(buildingStats({ floors: [level('Parter', 0)] }), 'Dom', null, materials, [[['Element', 'Szt.'], ['Krokiew', '22']]]);
    assert.ok(csv.includes('Element;Szt.\r\nKrokiew;22'));
    assert.match(csv, /Miejsce;Materiał;Ilość;Jednostka\r\nElewacja;Tynk, antracyt;96,25;m²\r\nElewacja;Deska[^;]*;10,30;m²\r\nElewacja;Razem;106,55;m²\r\n/);
    assert.match(csv, /\r\nSkrzydła drzwi;Okleina drewniana[^;]*;19;szt\.\r\n/);
});
