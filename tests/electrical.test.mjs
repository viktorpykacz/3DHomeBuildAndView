import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEVICE_KINDS, planElectrical, readWiring, spreadRoutes } from '../StandaloneApp/wwwroot/electrical.js';

const wall = { id: 'a', start: { x: 0, z: 0 }, end: { x: 6, z: 0 }, thickness: 0.2, openings: [] };
const onWall = (id, category, x, y = 0.3, extra = {}) => ({ id, category, x, y, z: 0.105, wallId: 'a', room: 'Salon', ...extra });
const storey = (elevation, points, extra = {}) => ({ elevation, height: 2.7, walls: [wall], points, devices: [], links: [], ...extra });
const board = onWall('board', 'SWITCHBOARD', 1, 1.5);

test('obwód gniazd: trasa z rozdzielnicy i długość kabla z zapasem', () => {
    const r = planElectrical({ floors: [storey(0, [board, onWall('s1', 'SOCKET_230', 3)])] });
    assert.equal(r.circuits.length, 1);
    const [c] = r.circuits;
    assert.equal(c.id, 'G1');
    // 0,105 + 1,2 w dół + 2 + 0,105 = 3,41, plus 2 × 0,3 zapasu
    assert.equal(c.length, 3.41);
    assert.equal(c.cableLength, 4.01);
    assert.equal(c.paths.length, 1);
    assert.equal(c.paths[0].floor, 0);
    assert.deepEqual(r.totals, [{ cable: '3×2,5', length: 4.01 }]);
    assert.deepEqual(r.missing, { board: false, rack: false });
});

test('bez rozdzielnicy i bez racka są obwody, ale nie ma tras', () => {
    const r = planElectrical({ floors: [storey(0, [onWall('s1', 'SOCKET_230', 3), onWall('n', 'LAN', 4)])] });
    assert.deepEqual(r.missing, { board: true, rack: true });
    assert.equal(r.circuits[0].length, 0);
    assert.deepEqual(r.circuits[0].paths, []);
    assert.equal(r.low.length, 1);
    assert.equal(r.low[0].length, 0);
});

test('druga kondygnacja idzie jednym pionem od rozdzielnicy', () => {
    const r = planElectrical({ floors: [storey(0, [board]), storey(3, [onWall('s1', 'SOCKET_230', 3)])] });
    const [c] = r.circuits;
    // na piętrze: źródło na wysokości rozdzielnicy 3,41 oraz pion 3 m
    assert.equal(c.length, 6.41);
    assert.equal(c.cableLength, 7.01);
});

test('niskoprądowe gwiazdą z racka, urządzenie z mebla ma własny obwód', () => {
    const rack = onWall('rack', 'RACK', 1);
    const r = planElectrical({ floors: [storey(0, [board, rack, onWall('n1', 'LAN', 3), onWall('n2', 'LAN', 4)], {
        devices: [{ id: 'f1', kind: DEVICE_KINDS.washer, x: 5, y: 0.6, z: 0.105, wallId: 'a', room: 'Salon' }]
    })] });
    assert.equal(r.low.length, 2);
    assert.deepEqual(r.low.map(l => l.paths[0].path[0][0]), [1, 1]);
    assert.ok(r.low[1].length > r.low[0].length);
    const washer = r.circuits.find(c => c.points.includes('f1'));
    assert.equal(washer.kind, 'DEVICE');
    assert.ok(washer.length > 4);
    assert.ok(r.totals.some(t => t.cable === 'U/UTP kat. 6'));
});

test('punkt na zewnątrz: trasa do przejścia w ścianie i odcinek na terenie', () => {
    const lamp = { id: 'g', category: 'SOCKET_POST', x: 3, y: 0, z: 4, room: '', exit: { x: 3, z: 0.105, wallId: 'a', length: 3.895 } };
    const r = planElectrical({ floors: [storey(0, [board, lamp])] });
    const [c] = r.circuits;
    assert.equal(c.length, 7.305); // 3,41 w ścianie + 3,895 na zewnątrz
    assert.deepEqual(c.paths.at(-1).path, [[3, 0.3, 0.105], [3, 0, 4]]);
    assert.deepEqual(c.unrouted, []);
});

test('ustawienie przewodów: domyślnie w ścianie, w stropie dłużej; światło w górnej strefie', () => {
    assert.deepEqual(readWiring(undefined), { via: 'WALL' });
    assert.deepEqual(readWiring({ via: 'CEILING' }), { via: 'CEILING' });
    assert.deepEqual(readWiring({ via: 'x' }), { via: 'WALL' });
    const floors = [storey(0, [board, onWall('s1', 'SOCKET_230', 3)])];
    assert.ok(planElectrical({ floors, via: 'CEILING' }).circuits[0].length > planElectrical({ floors }).circuits[0].length);
    const light = planElectrical({ floors: [storey(0, [board, onWall('k', 'WALL_LIGHT', 3, 1.8)])] });
    assert.ok(light.circuits[0].paths[0].path.some(p => p[1] === 2.4));
});

test('równoległe przewody stoją obok siebie, pojedynczy zostaje na miejscu', () => {
    const a = { id: 'G1', paths: [[[0, 0], [4, 0], [4, 2]]] }, b = { id: 'G2', paths: [[[1, 0], [3, 0]]] };
    const [one, two] = spreadRoutes([a, b], 0.1);
    assert.deepEqual(one.paths[0], [[0, -0.05], [4, -0.05], [4, 2]]);
    assert.deepEqual(two.paths[0], [[1, 0.05], [3, 0.05]]);
    assert.deepEqual(spreadRoutes([a], 0.1)[0].paths, a.paths);
    assert.deepEqual(a.paths[0][0], [0, 0]);
});

test('przewody w jednej linii, ale rozłączne, nie są rozsuwane; skok łączy różne pasy', () => {
    const [one, two] = spreadRoutes([{ id: 'a', paths: [[[0, 0], [1, 0]]] }, { id: 'b', paths: [[[2, 0], [3, 0]]] }], 0.1);
    assert.deepEqual(one.paths, [[[0, 0], [1, 0]]]);
    assert.deepEqual(two.paths, [[[2, 0], [3, 0]]]);
    // druga część tej samej linii ma sąsiada, pierwsza też należy do tego pasa
    const spread = spreadRoutes([{ id: 'a', paths: [[[0, 0], [0, 0], [2, 0]]] }, { id: 'b', paths: [[[2, 0], [0, 0]]] }], 0.1);
    assert.deepEqual(spread[0].paths, [[[0, -0.05], [2, -0.05]]]);
    assert.deepEqual(spread[1].paths, [[[2, 0.05], [0, 0.05]]]);
});

test('niższa podłoga: przewód w posadzce schodzi z nią i jest dłuższy o pion', () => {
    const floor = lowered => ({ elevation: 0, height: 2.7, walls: [], links: [], devices: [], lowered, points: [
        { id: 'b', category: 'SWITCHBOARD', x: 0, y: 1, z: 0, room: 'Hol' }, { id: 's', category: 'SOCKET_230', x: 6, y: 0.3, z: 0, room: 'Garaż' }] });
    const own = lowered => planElectrical({ floors: [floor(lowered)], via: 'FLOOR' }).circuits.find(c => c.points.includes('s'));
    const flat = own(undefined), low = own([{ level: -0.15, rects: [{ x0: 4, x1: 8, z0: -2, z1: 2 }] }]);
    assert.ok(Math.abs(low.length - flat.length - 0.3) < 1e-6);
    assert.ok(low.paths[0].path.some(p => p[1] === -0.15));
});
