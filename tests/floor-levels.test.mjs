import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_DROP, blockReason, clampLevel, doorLevel, isPassage, levelAt, lowerPath, lowerRuns, loweredSpaces, setRoomLevel, slabLevels } from '../StandaloneApp/wwwroot/floor-levels.js';
import { floorFootprint } from '../StandaloneApp/wwwroot/floors.js';

const wall = (x1, z1, x2, z2, thickness, openings = []) => ({ start: { x: x1, z: z1 }, end: { x: x2, z: z2 }, thickness, openings });
const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
const gate = { type: 'GARAGE_DOOR', dist: 3, width: 4, height: 2.4, sill: 0 }, inner = { type: 'DOOR', dist: 2, width: 0.9, height: 2, sill: 0 };
const boiler = { type: 'DOOR', dist: 2.5, width: 0.8, height: 2, sill: 0 }, pane = { type: 'WINDOW', dist: 5.2, width: 0.6, height: 2.4, sill: 0 };

// Garaż x 0..5, z 0..6; dom x 5..11, z 0..6; kotłownia x 0..5, z 6..9
const WEST = wall(0, 0, 0, 6, 0.4, [gate, pane]), MIDDLE = wall(5, 0, 5, 6, 0.2, [inner]), SOUTH = wall(0, 6, 5, 6, 0.2, [boiler]);
const WALLS = [WEST, MIDDLE, SOUTH, wall(0, 0, 11, 0, 0.4), wall(11, 0, 11, 6, 0.4), wall(5, 6, 11, 6, 0.4), wall(0, 6, 0, 9, 0.4), wall(0, 9, 5, 9, 0.4), wall(5, 9, 5, 6, 0.4)];
const box = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const GARAGE = { name: 'Garaż', outline: box(0.2, 0.2, 4.9, 5.9) }, HALL = { name: 'Hol', outline: box(5.1, 0.2, 10.8, 5.8) }, BOILER = { name: 'Kotłownia', outline: box(0.2, 6.1, 4.8, 8.8) };
const rooms = [GARAGE, HALL, BOILER], base = { walls: WALLS, rooms, lowest: -0.25 };
const area = rects => rects.reduce((s, r) => s + (r.x1 - r.x0) * (r.z1 - r.z0), 0);
const lowered = levels => loweredSpaces({ ...base, levels });
const BOTH = [{ x: 2, z: 3, level: -0.15 }, { x: 2, z: 7, level: -0.15 }];

test('obniżenie sięga lic ścian, a nie obrysu z rzutu', () => {
    const shifted = { ...GARAGE, outline: box(0.25, 0.25, 4.85, 5.85) };
    const [space] = loweredSpaces({ ...base, rooms: [shifted, HALL, BOILER], levels: [BOTH[0]] });
    near(area(space.rects), 4.7 * 5.7, 0.02); // ściana kotłowni wchodzi w narożnik o 10 × 10 cm
    assert.equal(space.level, -0.15);
});

test('drzwi stoją na wyższej z dwóch podłóg, teren się nie liczy, okno zostaje', () => {
    const spaces = lowered(BOTH), house = floorFootprint(WALLS);
    assert.equal(doorLevel(spaces, house, WEST, gate), -0.15);
    assert.equal(doorLevel(spaces, house, MIDDLE, inner), 0);
    assert.equal(doorLevel(spaces, house, SOUTH, boiler), -0.15);
    assert.equal(doorLevel(spaces, house, WEST, pane), 0);
    assert.equal(doorLevel(lowered([BOTH[0]]), house, SOUTH, boiler), 0);
    assert.equal(doorLevel(lowered([BOTH[0], { x: 2, z: 7, level: -0.05 }]), house, SOUTH, boiler), -0.05);
});

test('płyta dzieli się na poziomy bez nakładania i bez szpar, z progami w grubości ściany', () => {
    const levels = slabLevels(WALLS, [], lowered(BOTH)), whole = floorFootprint(WALLS);
    assert.deepEqual(levels.map(l => l.level), [0, -0.15]);
    near(levels.reduce((s, l) => s + l.footprint.area, 0), whole.area);
    const [top, low] = levels.map(l => l.footprint);
    assert.ok(low.contains(0, 3) && !top.contains(0, 3), 'pod bramą');
    assert.ok(low.contains(2.5, 6) && !top.contains(2.5, 6), 'pod drzwiami garaż–kotłownia');
    assert.ok(top.contains(5, 2) && !low.contains(5, 2), 'próg drzwi do domu');
    assert.ok(top.contains(0, 5.3), 'pod oknem');
    assert.ok(low.edges.some(e => e.nx === -1 && Math.abs(e.x0 + 0.2) < 1e-6), 'krawędź pod bramą jest na elewacji');
});

test('bez obniżeń jest jedna płyta taka jak dotąd', () => {
    const [only, ...rest] = slabLevels(WALLS, [], lowered([]));
    assert.equal(rest.length, 0);
    assert.deepEqual(only.footprint.rects, floorFootprint(WALLS).rects);
});

test('otwór w podłodze przecina także niższą płytę', () => {
    const hole = { x0: 1, z0: 1, x1: 2, z1: 2 }, levels = slabLevels(WALLS, [hole], loweredSpaces({ ...base, holes: [hole], levels: BOTH }));
    assert.ok(levels.every(l => !l.footprint.contains(1.5, 1.5)));
    near(levels.reduce((s, l) => s + l.footprint.area, 0), floorFootprint(WALLS).area - 1);
});

test('poziom mieści się między podłogą kondygnacji a terenem i jednym krokiem', () => {
    assert.equal(clampLevel(-0.15, -0.25), -0.15);
    assert.equal(clampLevel(-0.4, -0.25), -0.25);
    assert.equal(clampLevel(-1, -2), -MAX_DROP);
    assert.equal(clampLevel(0.2, -0.25), 0);
    assert.equal(clampLevel(NaN, -0.25), 0);
});

test('nie da się obniżyć pokoju otwartego, ze schodami, bez terenu ani przy ścianach pod kątem', () => {
    const reason = more => blockReason({ ...base, room: GARAGE, ...more });
    assert.equal(reason(), '');
    assert.match(reason({ walls: WALLS.filter(w => w !== MIDDLE) }), /zamknięt/);
    assert.match(reason({ walls: WALLS.filter(w => w !== WEST) }), /zamknięt/);
    assert.match(reason({ stairs: [{ x0: 1, z0: 1, x1: 2, z1: 4 }] }), /schod/);
    assert.match(reason({ lowest: 0 }), /teren/);
    const askew = [...WALLS, wall(6, 1, 7, 2, 0.1)]; // ścianka w holu, nie przy garażu
    assert.equal(reason({ walls: askew }), '');
    assert.match(reason({ walls: askew, room: HALL }), /kątem/);
    const levels = slabLevels(askew, [], loweredSpaces({ ...base, walls: askew, levels: BOTH }));
    near(levels.reduce((s, l) => s + l.footprint.area, 0), floorFootprint(askew).area);
    assert.ok(levels[1].footprint.contains(0, 3) && levels[1].footprint.contains(2.5, 6));
    assert.equal(loweredSpaces({ ...base, walls: WALLS.filter(w => w !== MIDDLE), levels: [BOTH[0]] }).length, 0);
});

test('zapis: jeden wpis na pokój, zero go usuwa', () => {
    const floor = {};
    setRoomLevel(floor, GARAGE, -0.1);
    setRoomLevel(floor, GARAGE, -0.15);
    setRoomLevel(floor, BOILER, -0.15);
    assert.deepEqual(floor.roomLevels.map(l => l.level), [-0.15, -0.15]);
    setRoomLevel(floor, GARAGE, 0);
    assert.equal(floor.roomLevels.length, 1);
    setRoomLevel(floor, BOILER, 0);
    assert.ok(!('roomLevels' in floor));
});

test('poziom w punkcie: w obniżonym pokoju niżej, w ścianie, obok i na dworze zero', () => {
    const spaces = lowered(BOTH);
    assert.equal(levelAt(spaces, 2, 3), -0.15);
    assert.equal(levelAt(spaces, 2, 7), -0.15);
    assert.equal(levelAt(spaces, 5, 3), 0);
    assert.equal(levelAt(spaces, 8, 3), 0);
    assert.equal(levelAt(spaces, -3, 3), 0);
    assert.equal(levelAt([], 2, 3), 0);
});

test('listwa przerywa się przy drzwiach na poziomie podłogi, a pod progiem przechodzi, jeśli się zmieści', () => {
    assert.ok(isPassage(0, 0, 0.08));
    assert.ok(!isPassage(0.9, 0, 0.08));
    assert.ok(isPassage(-0.15, -0.15, 0.08), 'brama na poziomie garażu');
    assert.ok(!isPassage(0, -0.15, 0.08), 'próg 15 cm nad listwą 8 cm');
    assert.ok(isPassage(0, -0.15, 0.2), 'listwa wyższa niż próg');
    assert.ok(!isPassage(0.05, 0, 0.2), 'bez obniżenia granica jest taka jak dotąd');
});

const LOW = [{ level: -0.15, rects: [{ x0: 0, x1: 4, z0: 0, z1: 4 }] }], TWO = [...LOW, { level: -0.1, rects: [{ x0: 4.2, x1: 8, z0: 0, z1: 4 }] }];

test('trasa w podłodze schodzi na poziom niższego pokoju i wraca przy ścianie', () => {
    assert.deepEqual(lowerPath([[1, 0.3, 1], [1, 0, 1], [6, 0, 1], [6, 0.3, 1]], LOW), [[1, 0.3, 1], [1, -0.15, 1], [4, -0.15, 1], [4, 0, 1], [6, 0, 1], [6, 0.3, 1]]);
});

test('punkt na niższej podłodze nie ma zbędnego odcinka w górę', () => {
    assert.deepEqual(lowerPath([[1, -0.15, 1], [1, 0, 1], [3, 0, 1], [3, 0, 3], [3, 0.5, 3]], LOW), [[1, -0.15, 1], [3, -0.15, 1], [3, -0.15, 3], [3, 0.5, 3]]);
});

test('w ścianie między dwoma niższymi pokojami trasa trzyma wyższą z podłóg', () => {
    assert.deepEqual(lowerPath([[1, 0, 1], [7, 0, 1]], TWO), [[1, -0.15, 1], [4, -0.15, 1], [4, -0.1, 1], [7, -0.1, 1]]);
});

test('trasa pod stropem, w ziemi i bez obniżeń zostaje bez zmian', () => {
    const high = [[1, 2.7, 1], [6, 2.7, 1]], under = [[1, -0.35, 1], [6, -0.4, 1]], flat = [[1, 0, 1], [6, 0, 1]];
    assert.deepEqual(lowerPath(high, LOW), high);
    assert.deepEqual(lowerPath(under, LOW), under);
    assert.equal(lowerPath(flat, []), flat);
});

test('przebiegi: długość rośnie o piony, zapas zostaje, rury w ziemi i podejścia kanalizacji pominięte', () => {
    const run = (kind, system, more) => ({ kind, system, floor: 0, path: [[1, 0, 1], [6, 0, 1]], length: 5.5, ...more }), floors = [{ lowered: LOW }];
    const [water, buried, sewage, riser] = lowerRuns([run('WATER_COLD', 'WATER'), run('WATER_BURIED', 'WATER'), run('SEWAGE_50', 'SEWAGE'),
        run('SEWAGE_110', 'SEWAGE', { riser: true, path: [[1, 0, 1], [1, 3, 1]], length: 3 })], floors);
    near(water.length, 5.65);
    assert.equal(buried.length, 5.5);
    assert.equal(sewage.length, 5.5);
    near(riser.length, 3.15);
    const same = [run('WATER_COLD', 'WATER')];
    assert.equal(lowerRuns(same, [{}])[0], same[0]);
});
