import test from 'node:test';
import assert from 'node:assert/strict';
import { PERSON_RADIUS, boxSolid, clearance, movePerson, outsidePlace, startPlace, wallSolids } from '../StandaloneApp/wwwroot/walk.js';
import { floorFootprint } from '../StandaloneApp/wwwroot/floors.js';

const near = (a, b, eps = 1e-3) => assert.ok(Math.abs(a - b) <= eps, `${a} ≠ ${b}`);
const wall = (x1, z1, x2, z2, openings = [], extra = {}) => ({ id: `${x1},${z1}`, start: { x: x1, z: z1 }, end: { x: x2, z: z2 }, thickness: 0.2, height: 2.75, openings, ...extra });
// Pokój 6×4 ze ścianą działową w x = 4 i drzwiami 80 cm na środku
const door = { id: 'd', type: 'DOOR', dist: 2, width: 0.8, height: 2, sill: 0 };
const ROOM = [wall(0, 0, 6, 0), wall(6, 0, 6, 4), wall(6, 4, 0, 4), wall(0, 4, 0, 0), wall(4, 0, 4, 4, [door])];
const closed = wallSolids(ROOM, 0), open = wallSolids(ROOM, 0, () => [-0.4, 0.4]);

test('ściana zatrzymuje człowieka, także w biegu', () => {
    const p = movePerson(closed, { x: 2, y: 0, z: 1 }, 0, -50);
    near(p.z, 0.1 + PERSON_RADIUS); near(p.x, 2);
});

test('idąc na ukos, człowiek ślizga się wzdłuż ściany', () => {
    const p = movePerson(closed, { x: 1, y: 0, z: 0.5 }, 1, -1);
    near(p.z, 0.35); near(p.x, 2);
});

test('zamknięte drzwi zatrzymują, otwarte przepuszczają', () => {
    near(movePerson(closed, { x: 3, y: 0, z: 2 }, 2, 0).x, 3.9 - PERSON_RADIUS);
    near(movePerson(open, { x: 3, y: 0, z: 2 }, 2, 0).x, 5);
    near(movePerson(open, { x: 3, y: 0, z: 1 }, 2, 0).x, 3.9 - PERSON_RADIUS);
});

test('trochę nietrafiając w drzwi, człowiek ześlizguje się po ościeżnicy do środka', () => {
    let p = { x: 3.4, y: 0, z: 1.75 };
    for (let i = 0; i < 60; i++) p = { y: 0, ...movePerson(open, p, 0.05, 0) };
    assert.ok(p.x > 4.4, `zatrzymał się na x = ${p.x}`);
});

test('przejście tylko przez otwarte skrzydło', () => {
    const half = wallSolids(ROOM, 0, () => [-0.4, 0.1]), from = z => ({ x: 3, y: 0, z });
    assert.ok(movePerson(half, from(1.85), 2, 0).x > 4.5);
    assert.ok(movePerson(half, from(2.3), 0.9, 0).x < 3.9);
});

test('ściany innego piętra nie przeszkadzają, niski murek tak', () => {
    const move = (solids, y) => movePerson(solids, { x: 2, y, z: 1 }, 0, -3).z;
    near(move(wallSolids(ROOM, 3.24), 0), -2);
    near(move(closed, 3.24), -2);
    const low = h => wallSolids([wall(0, 0, 6, 0, [], { height: h })], 0);
    near(move(low(0.3), 0), -2);
    near(move(low(1.1), 0), 0.35);
});

test('na schodach zawsze zatrzymuje ściana dolnego albo górnego piętra', () => {
    const both = [...wallSolids(ROOM, 0), ...wallSolids(ROOM, 3.24)];
    for (let y = 0; y <= 3.24; y += 0.18) near(movePerson(both, { x: 2, y, z: 1 }, 0, -3).z, 0.35);
});

test('ściana pod kątem i słup', () => {
    const diagonal = wallSolids([wall(0, 0, 4, 4)], 0), p = movePerson(diagonal, { x: 3, y: 0, z: 1 }, -2, 2);
    near(clearance(diagonal, p.x, p.z), PERSON_RADIUS); assert.ok(p.x > p.z);
    near(movePerson([boxSolid(0, 0, 0.6, 0.4, 0, 2.75)], { x: -2, y: 0, z: 0 }, 4, 0).x, -0.55);
});

test('zamknięcie drzwi za blisko wypycha, zamiast uwięzić', () => {
    const p = movePerson(closed, { x: 4.02, y: 0, z: 2 }, 0, 0);
    near(p.x, 4.1 + PERSON_RADIUS);
});

test('za wąska szczelina nie przepuszcza', () => {
    const slit = wallSolids([wall(0, 0, 0, 2), wall(0, 2.4, 0, 5)], 0);
    assert.ok(movePerson(slit, { x: -1, y: 0, z: 2.2 }, 2, 0).x < 0);
});

test('start jest w pokoju z najdłuższym widokiem, z dala od ścian i mebli', () => {
    const footprint = floorFootprint(ROOM), start = startPlace(footprint, closed, 0);
    assert.ok(start.x < 4 && clearance(closed, start.x, start.z) >= 0.75, JSON.stringify(start)); // większy z dwóch pokoi
    const ahead = { x: start.x - Math.sin(start.yaw), z: start.z - Math.cos(start.yaw) };
    assert.ok(clearance(closed, ahead.x, ahead.z) > 0.3, 'patrzy w ścianę');
    const table = boxSolid(2, 2, 1.6, 0.9, 0, 0.75), moved = startPlace(footprint, closed, 0, [table]);
    assert.ok(clearance([...closed, table], moved.x, moved.z) > PERSON_RADIUS);
    const wardrobe = boxSolid(0.4, 2, 0.6, 3.6, 0, 2.2), view = startPlace(footprint, closed, 0, [wardrobe]);
    assert.ok(Math.abs(Math.cos(view.yaw)) > 0.3 || Math.sin(view.yaw) < 0, 'patrzy w szafę');
    assert.equal(startPlace(floorFootprint([]), [], 0), null);
});

test('start na zewnątrz: przed pierwszym wejściem z wolnym miejscem, twarzą do drzwi', () => {
    const door = { p: [2, 0], dir: [0, -1] }, ground = () => -0.3, start = outsidePlace([door], closed, ground);
    near(start.x, 2);
    near(start.z, -4.5);
    near(start.y, -0.3);
    near(-Math.cos(start.yaw), 1); // patrzy w stronę +z, na drzwi
    // Płot 3 m przed drzwiami: start jest po stronie domu
    assert.ok(outsidePlace([door], [...closed, boxSolid(2, -3, 6, 0.1, -0.3, 1.2)], ground).z > -3);
    // Zastawione wejście ustępuje następnemu
    const side = { p: [0, 2], dir: [-1, 0] }, next = outsidePlace([door, side], [...closed, boxSolid(2, -0.8, 3, 1.5, -0.3, 2)], ground);
    assert.ok(next.x < -1 && Math.abs(next.z - 2) < 1e-6, JSON.stringify(next));
    assert.equal(outsidePlace([door], closed, () => -Infinity), null);
    assert.equal(outsidePlace([], closed, ground), null);
});

test('ściana przycięta pod schodami przepuszcza tego, kto stoi nad nią', () => {
    const wall = { start: { x: 0, z: 0 }, end: { x: 4, z: 0 }, thickness: 0.12, height: 2.75 };
    const solids = wallSolids([wall], 0, () => null, () => [{ from: 0, to: 2, top: 1.8 }]);
    near(movePerson(solids, { x: 1, y: 1.6, z: -1 }, 0, 2).z, 1);
    assert.ok(movePerson(solids, { x: 1, y: 0, z: -1 }, 0, 2).z < 0);
    assert.ok(movePerson(solids, { x: 3, y: 1.6, z: -1 }, 0, 2).z < 0);
});
