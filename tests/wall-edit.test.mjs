import test from 'node:test';
import assert from 'node:assert/strict';
import { moveWall, moveWallEnd, clearances, clearanceDelta, snapOffset } from '../StandaloneApp/wwwroot/wall-edit.js';

const wall = (id, x1, z1, x2, z2, extra = {}) => ({ id, start: { x: x1, z: z1 }, end: { x: x2, z: z2 }, thickness: 0.24, openings: [], ...extra });
/** Prostokąt 6 × 4 m: a góra, b prawa, c dół, d lewa. */
const house = () => [wall('a', 0, 0, 6, 0), wall('b', 6, 0, 6, 4), wall('c', 6, 4, 0, 4), wall('d', 0, 4, 0, 0)];
const get = (walls, id) => walls.find(w => w.id === id);
const line = w => [w.start.x, w.start.z, w.end.x, w.end.z];

test('przesunięta ściana ciągnie za sobą narożniki, a ruch wzdłuż niej jest przy przeciąganiu pomijany przez wywołującego', () => {
    const walls = moveWall(house(), 'a', { x: 0, z: -1 });
    assert.deepEqual(line(get(walls, 'a')), [0, -1, 6, -1]);
    assert.deepEqual(line(get(walls, 'b')), [6, -1, 6, 4]);
    assert.deepEqual(line(get(walls, 'd')), [0, 4, 0, -1]);
    assert.deepEqual(line(get(walls, 'c')), [6, 4, 0, 4]);
});

test('ruch w dowolnym kierunku zachowuje kąty proste', () => {
    const walls = moveWall(house(), 'a', { x: 1, z: -1 });
    assert.deepEqual(line(get(walls, 'a')), [1, -1, 7, -1]);
    assert.deepEqual(line(get(walls, 'b')), [7, -1, 7, 4]);
    assert.deepEqual(line(get(walls, 'd')), [1, 4, 1, -1]);
});

test('ścianka działowa dobijająca w środek idzie za ścianą, a ściana oparta o bok zostaje na nim', () => {
    const list = [...house(), wall('t', 3, 0, 3, 4, { thickness: 0.12 })];
    assert.deepEqual(line(get(moveWall(list, 'a', { x: 0, z: -1 }), 't')), [3, -1, 3, 4]);
    const walls = moveWall(list, 't', { x: 1, z: 0 });
    assert.deepEqual(line(get(walls, 't')), [4, 0, 4, 4]);
    assert.deepEqual(line(get(walls, 'a')), [0, 0, 6, 0]);
});

test('ścianka dochodząca do lica, nie do osi, zachowuje odstęp od osi', () => {
    const list = [...house(), wall('t', 3, 0.12, 3, 3.88, { thickness: 0.12 })];
    assert.deepEqual(line(get(moveWall(list, 'a', { x: 0, z: -1 }), 't')), [3, -0.88, 3, 3.88]);
});

test('odcinki w jednej linii przesuwają się razem', () => {
    const list = [wall('a1', 0, 0, 3, 0), wall('a2', 3, 0, 6, 0), ...house().slice(1), wall('t', 3, 0, 3, 4)];
    const walls = moveWall(list, 'a1', { x: 0, z: -0.5 });
    assert.deepEqual(line(get(walls, 'a2')), [3, -0.5, 6, -0.5]);
    assert.deepEqual(line(get(walls, 't')), [3, -0.5, 3, 4]);
});

test('Alt przesuwa tylko tę ścianę', () => {
    const walls = moveWall(house(), 'a', { x: 0, z: -1 }, { alone: true });
    assert.deepEqual(line(get(walls, 'a')), [0, -1, 6, -1]);
    assert.deepEqual(line(get(walls, 'b')), [6, 0, 6, 4]);
});

test('żadna ściana nie skraca się poniżej 20 cm', () => {
    const walls = moveWall(house(), 'a', { x: 0, z: 10 });
    assert.ok(Math.abs(get(walls, 'a').start.z - 3.8) < 0.002);
    assert.ok(Math.abs(get(walls, 'b').end.z - get(walls, 'b').start.z - 0.2) < 0.002);
});

test('przeciągnięcie końca w narożniku przesuwa prostopadłą ścianę', () => {
    const walls = moveWallEnd(house(), 'a', 'end', { x: 7, z: 0.3 });
    assert.deepEqual(line(get(walls, 'a')), [0, 0, 7, 0]);
    assert.deepEqual(line(get(walls, 'b')), [7, 0, 7, 4]);
    assert.deepEqual(line(get(walls, 'c')), [7, 4, 0, 4]);
});

test('wolny koniec i koniec z Alt albo Shift', () => {
    assert.deepEqual(line(moveWallEnd([wall('a', 0, 0, 2, 0)], 'a', 'start', { x: -1, z: 0 })[0]), [-1, 0, 2, 0]);
    assert.deepEqual(line(get(moveWallEnd(house(), 'a', 'end', { x: 7, z: 0 }, { alone: true }), 'b')), [6, 0, 6, 4]);
    const free = moveWallEnd(house(), 'a', 'end', { x: 7, z: 1 }, { free: true });
    assert.deepEqual(line(get(free, 'a')), [0, 0, 7, 1]);
    assert.deepEqual(line(get(free, 'b')), [7, 1, 6, 4]);
});

test('okno zostaje w tym samym miejscu domu, gdy zmienia się początek ściany', () => {
    const list = house();
    list[0].openings = [{ id: 'o', dist: 2, width: 1 }];
    list[0].finishes = [{ at: 1 }];
    const a = get(moveWall(list, 'd', { x: -1, z: 0 }), 'a');
    assert.equal(a.openings[0].dist, 3);
    assert.equal(a.finishes[0].at, 2);
    assert.equal(list[0].openings[0].dist, 2, 'dane wejściowe bez zmian');
});

test('otwór przesuwa się dopiero, gdy nie mieści się w skróconej ścianie', () => {
    const list = house();
    list[0].openings = [{ id: 'o', dist: 4, width: 1 }];
    assert.equal(get(moveWallEnd(list, 'a', 'end', { x: 4.6, z: 0 }), 'a').openings[0].dist, 4);
    assert.equal(get(moveWallEnd(list, 'a', 'end', { x: 4, z: 0 }), 'a').openings[0].dist, 3.5);
});

test('odstęp w świetle do równoległych ścian i jego zmiana', () => {
    const list = [...house(), wall('t', 2, 0, 2, 4, { thickness: 0.12 })];
    const found = clearances(list, 't');
    assert.deepEqual(found.map(c => Math.round(c.distance * 1000) / 1000).sort(), [1.82, 3.82]);
    const near = found.reduce((a, b) => (a.distance < b.distance ? a : b));
    const walls = moveWall(list, 't', clearanceDelta(list, 't', near.side, 2.5));
    assert.equal(get(walls, 't').start.x, 2.68);
});

test('przesuwana ściana przyciąga się do linii innej ściany, poza tym co 5 cm', () => {
    const list = [wall('a', 0, 0, 2, 0), wall('b', 3, 1.02, 5, 1.02)];
    assert.ok(Math.abs(snapOffset(list, 'a', 0.95) - 1.02) < 1e-9);
    assert.ok(Math.abs(snapOffset(list, 'a', 0.52) - 0.5) < 1e-9);
});
