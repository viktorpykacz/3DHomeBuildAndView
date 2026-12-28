import test from 'node:test';
import assert from 'node:assert/strict';
import {
    moveWall, moveWallEnd, clearances, clearanceDelta, snapOffset,
    splitWall, trimWalls, offsetWall, lengthPoint, rectangleWalls, rectangleCorner, parseSize,
} from '../StandaloneApp/wwwroot/wall-edit.js';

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
    list[0].mouldings = [{ side: 1, at: 1, part: 'BASE', height: 0 }];
    const a = get(moveWall(list, 'd', { x: -1, z: 0 }), 'a');
    assert.equal(a.openings[0].dist, 3);
    assert.equal(a.finishes[0].at, 2);
    assert.equal(a.mouldings[0].at, 2);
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

test('podział ściany rozdziela otwory, płytki, wykończenia i punkty po obu stronach w tym samym miejscu listy', () => {
    const list = house();
    list[0] = wall('a', 0, 0, 6, 0, {
        height: 2.8,
        assembly: 'brick_etics',
        openings: [
            { id: 'o1', type: 'WINDOW', dist: 1, width: 1, origin: { u: 0.2, y: 0 } },
            { id: 'o2', type: 'DOOR', dist: 4.5, width: 0.9, origin: { u: 4, y: 0 } },
        ],
        finishes: [
            { side: 1, finish: { id: 'paint' }, origin: { u: 0.5, y: 0 } },
            { side: -1, at: 1.2, finish: { id: 'plaster' } },
            { side: -1, at: 4.2, finish: { id: 'brick' }, origin: { u: 3.5, y: 0 } },
        ],
        fields: [
            { side: 1, y0: 0, y1: 2.8, finish: { id: 'slats' }, origin: { u: 0.4, y: 0 }, start: { u: 0.1, y: 0 } },
            { side: 1, u0: 0.2, u1: 1.5, y0: 0, y1: 1.2, finish: { id: 'tile1' } },
            { side: 1, u0: 1.5, u1: 4.5, y0: 0, y1: 1.2, finish: { id: 'tile2' }, origin: { u: 1.5, y: 0 }, start: { u: 1.5, y: 0.1 }, group: 'g1' },
            { side: -1, u0: 3.2, u1: 5.8, y0: 0, y1: 1.5, finish: { id: 'tile3' }, start: { u: 3.2, y: 0 } },
            { side: -1, u0: 1.9, u1: 2.505, y0: 0, y1: 1, finish: { id: 'narrow_tail' } },
        ],
        mep: [
            { id: 'm1', worldPos: { x: 1.8, y: 0.3, z: 0.12 }, normal: { x: 0, y: 0, z: 1 } },
            { id: 'm2', worldPos: { x: 5.1, y: 1.1, z: 0.12 }, normal: { x: 0, y: 0, z: 1 } },
        ],
    });
    const res = splitWall(list, 'a', 2.5, 'a2');
    assert.deepEqual(res.walls.map(w => w.id), ['a', 'a2', 'b', 'c', 'd']);
    const w1 = get(res.walls, 'a'), w2 = get(res.walls, 'a2');
    assert.deepEqual(line(w1), [0, 0, 2.5, 0]);
    assert.deepEqual(line(w2), [2.5, 0, 6, 0]);
    assert.equal(w2.assembly, 'brick_etics');
    assert.equal(w2.height, 2.8);
    assert.deepEqual(w1.openings.map(o => [o.id, o.dist]), [['o1', 1]]);
    assert.deepEqual(w2.openings.map(o => [o.id, o.dist, o.origin.u]), [['o2', 2, 1.5]]);
    assert.deepEqual(w1.finishes.map(f => [f.finish.id, f.at ?? null, f.origin?.u ?? null]), [['paint', null, 0.5], ['plaster', 1.2, null]]);
    assert.deepEqual(w2.finishes.map(f => [f.finish.id, f.at ?? null, f.origin?.u ?? null]), [['paint', null, -2], ['brick', 1.7, 1]]);
    assert.deepEqual(w1.fields.map(f => [f.finish.id, f.u0 ?? null, f.u1 ?? null]), [
        ['slats', null, null],
        ['tile1', 0.2, 1.5],
        ['tile2', 1.5, 2.5],
        ['narrow_tail', 1.9, 2.5],
    ]);
    assert.deepEqual(w2.fields.map(f => [f.finish.id, f.u0 ?? null, f.u1 ?? null, f.origin?.u ?? null, f.start?.u ?? null]), [
        ['slats', null, null, -2.1, -2.4],
        ['tile2', 0, 2, -1, -1],
        ['tile3', 0.7, 3.3, null, 0.7],
    ]);
    assert.deepEqual(w1.mep.map(m => m.id), ['m1']);
    assert.deepEqual(w2.mep, [{ id: 'm2', worldPos: { x: 5.1, y: 1.1, z: 0.12 }, normal: { x: 0, y: 0, z: 1 } }]);
    assert.equal(list[0].end.x, 6, 'dane wejściowe bez zmian');
});

test('odmowa podziału w otworze, na zbyt krótkiej części i dla nieistniejącej ściany', () => {
    const list = [wall('a', 0, 0, 4, 0, { openings: [{ id: 'o', type: 'WINDOW', dist: 2, width: 1 }] })];
    assert.deepEqual(splitWall(list, 'a', 2, 'a2'), { error: 'OPENING' });
    assert.deepEqual(splitWall(list, 'a', 1.51, 'a2'), { error: 'OPENING' });
    assert.ok(splitWall(list, 'a', 1.5, 'a2').walls, 'krawędź otworu jest dozwolona');
    assert.deepEqual(splitWall(list, 'a', 0.19, 'a2'), { error: 'SHORT' });
    assert.deepEqual(splitWall(list, 'a', 3.85, 'a2'), { error: 'SHORT' });
    assert.deepEqual(splitWall(list, 'brak', 2, 'a2'), { error: 'SHORT' });
});

test('narożnik z dwóch ścian mijających się i z dwóch niedochodzących zachowuje zawartość w domu', () => {
    const crossed = [
        wall('a', 0, 1, 6, 1, { openings: [{ id: 'o', type: 'WINDOW', dist: 2, width: 1 }] }),
        wall('b', 4, 0, 4, 5, { fields: [{ side: 1, u0: 2, u1: 4, y0: 0, y1: 1.2, finish: { id: 't' } }] }),
    ];
    const trimmed = trimWalls(crossed, 'a', { x: 1.5, z: 1 }, 'b', { x: 4, z: 3.5 });
    assert.deepEqual(line(get(trimmed.walls, 'a')), [0, 1, 4, 1]);
    assert.deepEqual(line(get(trimmed.walls, 'b')), [4, 1, 4, 5]);
    assert.equal(get(trimmed.walls, 'a').openings[0].dist, 2);
    assert.deepEqual([get(trimmed.walls, 'b').fields[0].u0, get(trimmed.walls, 'b').fields[0].u1], [1, 3]);
    assert.equal(crossed[0].end.x, 6, 'wejście bez zmian');

    const short = [wall('a', 0, 0, 4, 0), wall('b', 6, 1.5, 6, 4)];
    const extended = trimWalls(short, 'a', { x: 2, z: 0 }, 'b', { x: 6, z: 3 });
    assert.deepEqual(line(get(extended.walls, 'a')), [0, 0, 6, 0]);
    assert.deepEqual(line(get(extended.walls, 'b')), [6, 0, 6, 4]);
});

test('trimWalls z single zmienia tylko pierwszą ścianę i zwraca błędy dla równoległych, tej samej, krótkiej i otworu', () => {
    const list = [
        wall('a', 0, 2, 7, 2, { openings: [{ id: 'o', type: 'DOOR', dist: 5.5, width: 1 }] }),
        wall('b', 4, 0, 4, 5),
        wall('p', 0, 4, 6, 4),
    ];
    assert.deepEqual(trimWalls(list, 'a', { x: 1, z: 2 }, 'b', { x: 4, z: 1 }, { single: true }), { error: 'OPENING' });
    const keepRight = trimWalls(list, 'a', { x: 6, z: 2 }, 'b', { x: 4, z: 0.05 }, { single: true });
    assert.deepEqual(line(get(keepRight.walls, 'a')), [4, 2, 7, 2]);
    assert.equal(get(keepRight.walls, 'a').openings[0].dist, 1.5);
    assert.deepEqual(line(get(keepRight.walls, 'b')), [4, 0, 4, 5]);

    assert.deepEqual(trimWalls(list, 'a', { x: 1, z: 2 }, 'p', { x: 1, z: 4 }), { error: 'PARALLEL' });
    assert.deepEqual(trimWalls(list, 'a', { x: 1, z: 2 }, 'a', { x: 3, z: 2 }), { error: 'SAME' });
    const tiny = [wall('a', 3.9, 2, 7, 2), wall('b', 4, 0, 4, 5)];
    assert.deepEqual(trimWalls(tiny, 'a', { x: 3.95, z: 2 }, 'b', { x: 4, z: 3 }), { error: 'SHORT' });
});

test('odsunięcie ściany w świetle i punkt w zadanej długości', () => {
    const w = wall('a', 0, 0, 6, 0, { thickness: 0.24 });
    assert.deepEqual(offsetWall(w, { x: 3, z: 2 }, 2.5, 0.12), { start: { x: 0, z: 2.68 }, end: { x: 6, z: 2.68 } });
    assert.deepEqual(offsetWall(w, { x: 3, z: -1 }, 1, 0.24), { start: { x: 0, z: -1.24 }, end: { x: 6, z: -1.24 } });
    const angled = wall('s', 0, 0, 3, 4, { thickness: 0.2 });
    assert.deepEqual(offsetWall(angled, { x: -2, z: 2 }, 0.8, 0.2), { start: { x: -0.8, z: 0.6 }, end: { x: 2.2, z: 4.6 } });

    assert.deepEqual(lengthPoint({ x: 1, z: 2 }, { x: 4, z: 6 }, 2.5), { x: 2.5, z: 4 });
    assert.deepEqual(lengthPoint({ x: 1, z: 2 }, { x: 1, z: 2 }, 3), { x: 4, z: 2 });
});

test('kolejność boków prostokąta przy narożnikach podanych na odwrót, narożnik z wymiarów i za krótki bok', () => {
    const expected = [[0, 0, 6, 0], [6, 0, 6, 4], [6, 4, 0, 4], [0, 4, 0, 0]];
    assert.deepEqual(rectangleWalls({ x: 0, z: 0 }, { x: 6, z: 4 }).map(line), expected);
    assert.deepEqual(rectangleWalls({ x: 6, z: 4 }, { x: 0, z: 0 }).map(line), expected);
    assert.deepEqual(rectangleWalls({ x: 6, z: 0 }, { x: 0, z: 4 }).map(line), expected);
    assert.equal(rectangleWalls({ x: 0, z: 0 }, { x: 0.19, z: 4 }), null);
    assert.equal(rectangleWalls({ x: 1, z: 1 }, { x: 1.2, z: 1.2 }).length, 4);

    assert.deepEqual(rectangleCorner({ x: 2, z: 3 }, { x: -1, z: 5 }, 6, 4), { x: -4, z: 7 });
    assert.deepEqual(rectangleCorner({ x: 2, z: 3 }, { x: 2, z: 3 }, 6, 4), { x: 8, z: 7 });
});

test('odczyt wymiarów z klawiatury: długość, prostokąt i błędne wartości', () => {
    assert.deepEqual(parseSize('3,5'), { length: 3.5 });
    assert.deepEqual(parseSize('3.5'), { length: 3.5 });
    assert.deepEqual(parseSize('3,'), { length: 3 });
    assert.deepEqual(parseSize('100'), { length: 100 });
    assert.deepEqual(parseSize('6x4'), { width: 6, depth: 4 });
    assert.deepEqual(parseSize('6 x 4'), { width: 6, depth: 4 });
    assert.deepEqual(parseSize('6*4'), { width: 6, depth: 4 });
    assert.deepEqual(parseSize('6,5X4'), { width: 6.5, depth: 4 });
    for (const bad of ['', '   ', '0', '-2', '100,1', '6x0', '6x101', '6x', 'x4', '6x4x2', 'abc']) {
        assert.equal(parseSize(bad), null, `powinno odrzucić: ${bad}`);
    }
});

test('podział w obrębie pokoju zostawia kolor na obu częściach, a część z własnym kolorem go nie traci', () => {
    const paint = (at, id) => ({ side: 1, at, finish: { id } });
    const one = splitWall([wall('a', 0, 0, 6, 0, { finishes: [paint(1, 'white')] })], 'a', 4, 'a2');
    assert.deepEqual(get(one.walls, 'a2').finishes.map(f => [f.finish.id, f.at]), [['white', 1]]);
    const two = splitWall([wall('a', 0, 0, 6, 0, { finishes: [paint(1, 'white'), paint(5, 'blue')] })], 'a', 3, 'a2');
    assert.deepEqual(get(two.walls, 'a').finishes.map(f => f.finish.id), ['white']);
    assert.deepEqual(get(two.walls, 'a2').finishes.map(f => f.finish.id), ['blue']);
    // Listwy: każdy rodzaj osobno, obie części zachowują wyjątek ściany
    const three = splitWall([wall('a', 0, 0, 6, 0, { mouldings: [{ side: 1, at: 1, part: 'BASE', height: 0 }, { side: 1, at: 5, part: 'CROWN', height: 0.06 }] })], 'a', 3, 'a2');
    for (const id of ['a', 'a2']) assert.deepEqual(get(three.walls, id).mouldings.map(m => [m.part, m.at]).sort(), id === 'a' ? [['BASE', 1], ['CROWN', 1.5]] : [['BASE', 1.5], ['CROWN', 2]]);
    assert.ok(!get(two.walls, 'a').mouldings);
});
