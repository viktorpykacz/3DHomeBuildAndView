import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WIRING_RULES, routeCircuit } from '../StandaloneApp/wwwroot/wiring.js';

const wall = (id, x0, z0, x1, z1, openings = []) => ({ id, start: { x: x0, z: z0 }, end: { x: x1, z: z1 }, thickness: 0.2, openings });
const door = { dist: 3, width: 1, height: 2.05, sill: 0 };
const window_ = { dist: 3, width: 1.2, height: 1.4, sill: 0.85 };
const point = (id, x, y, z, wallId) => ({ id, x, y, z, ...(wallId && { wallId }) });
const A = wall('a', 0, 0, 6, 0), B = wall('b', 4, 0, 4, 3);
const corner = [wall('a', 0, 0, 4, 0), B];
const run = args => routeCircuit({ height: 2.7, ...args });

test('dwa gniazda na jednej ścianie: łamana, długość i zapas', () => {
    const r = run({ walls: [A], source: point('s', 1, 0.3, 0.105, 'a'), points: [point('p', 3, 0.3, 0.105, 'a')] });
    assert.deepEqual(r.routes, [{ from: 's', to: 'p', path: [[1, 0.3, 0.105], [1, 0.3, 0], [3, 0.3, 0], [3, 0.3, 0.105]], length: 2.21 }]);
    assert.equal(r.length, 2.21);
    assert.equal(r.cable, 2.81);
    assert.deepEqual(r.unreached, []);
    assert.equal(WIRING_RULES.frame, 0.15);
});

test('punkty ponad strefą schodzą do niej i wracają', () => {
    const r = run({ walls: [A], source: point('s', 1, 1.1, 0.105, 'a'), points: [point('p', 3, 1.1, 0.105, 'a')] });
    assert.equal(r.length, 3.81);
    assert.equal(run({ walls: [A], zone: 'MIDDLE', source: point('s', 1, 1.1, 0.105, 'a'), points: [point('p', 3, 1.1, 0.105, 'a')] }).length, 2.31);
});

test('przejście przez narożnik i przez połączenie w T', () => {
    const s = point('s', 1, 0.3, 0.105, 'a');
    const bent = run({ walls: corner, source: s, points: [point('p', 3.895, 0.3, 2, 'b')] });
    assert.deepEqual(bent.routes[0].path, [[1, 0.3, 0.105], [1, 0.3, 0], [4, 0.3, 0], [4, 0.3, 2], [3.895, 0.3, 2]]);
    assert.equal(bent.length, 5.21);
    // ściana c kończy się na licu a, nie na jej osi
    const tee = run({ walls: [A, wall('c', 2, 0.1, 2, 3)], source: s, points: [point('p', 2.105, 0.3, 1.5, 'c')] });
    assert.deepEqual(tee.routes[0].path, [[1, 0.3, 0.105], [1, 0.3, 0], [2, 0.3, 0], [2, 0.3, 1.5], [2.105, 0.3, 1.5]]);
});

test('drzwi na drodze: w górę przed ościeżnicą i w dół za nią', () => {
    const r = run({ walls: [wall('a', 0, 0, 6, 0, [door])], source: point('s', 1, 0.3, 0.105, 'a'), points: [point('p', 5, 0.3, 0.105, 'a')] });
    assert.deepEqual(r.routes[0].path, [[1, 0.3, 0.105], [1, 0.3, 0], [2.35, 0.3, 0], [2.35, 2.4, 0], [3.65, 2.4, 0], [3.65, 0.3, 0], [5, 0.3, 0], [5, 0.3, 0.105]]);
    assert.equal(r.length, 8.41);
});

test('otwór do samego stropu zamyka drogę przez ścianę', () => {
    const tall = { ...door, height: 2.7 };
    const r = run({ walls: [wall('a', 0, 0, 6, 0, [tall])], source: point('s', 1, 0.3, 0.105, 'a'), points: [point('p', 5, 0.3, 0.105, 'a')] });
    assert.deepEqual(r.unreached, ['p']);
    assert.deepEqual(r.routes, []);
});

test('gniazdo pod oknem prowadzone do góry omija okno bokiem', () => {
    const r = run({ walls: [wall('a', 0, 0, 6, 0, [window_])], zone: 'TOP', source: point('s', 1, 2.4, 0.105, 'a'), points: [point('p', 3, 0.3, 0.105, 'a')] });
    assert.deepEqual(r.routes[0].path, [[1, 2.4, 0.105], [1, 2.4, 0], [2.25, 2.4, 0], [2.25, 0.3, 0], [3, 0.3, 0], [3, 0.3, 0.105]]);
    assert.equal(r.length, 4.31);
});

test('w posadzce i w stropie: najpierw X, potem Z', () => {
    const args = { walls: corner, source: point('s', 1, 0.3, 0.105, 'a'), points: [point('p', 3.895, 0.3, 2, 'b')] };
    const floor = run({ ...args, via: 'FLOOR' });
    assert.deepEqual(floor.routes[0].path, [[1, 0.3, 0.105], [1, 0.3, 0], [1, 0, 0], [4, 0, 0], [4, 0, 2], [4, 0.3, 2], [3.895, 0.3, 2]]);
    assert.equal(floor.length, 5.81);
    assert.equal(run({ ...args, via: 'CEILING' }).length, 10.01);
});

test('lampa sufitowa bez ściany: strop, prostopadle do najbliższej ściany', () => {
    const r = run({ walls: corner, zone: 'TOP', source: point('s', 1, 1.1, 0.105, 'a'), points: [point('l', 2, 2.68, 1.5)] });
    assert.deepEqual(r.routes[0].path, [[1, 1.1, 0.105], [1, 1.1, 0], [1, 2.4, 0], [2, 2.4, 0], [2, 2.7, 0], [2, 2.7, 1.5], [2, 2.68, 1.5]]);
    assert.equal(r.length, 4.225);
});

test('łańcuch dołącza najbliższy punkt, a gwiazda prowadzi każdy od źródła', () => {
    const args = { walls: [A], source: point('s', 0.5, 0.3, 0.105, 'a'), points: [point('far', 5, 0.3, 0.105, 'a'), point('near', 2, 0.3, 0.105, 'a')] };
    const chain = run(args);
    assert.deepEqual(chain.routes.map(r => [r.from, r.to]), [['s', 'near'], ['near', 'far']]);
    assert.equal(chain.length, 4.92);
    const star = run({ ...args, star: true });
    assert.deepEqual(star.routes.map(r => [r.from, r.to]), [['s', 'far'], ['s', 'near']]);
    assert.equal(star.length, 6.42);
    assert.equal(star.cable, 7.62);
});

test('punkt na osobnej ścianie trafia do unreached, reszta się liczy', () => {
    const r = run({ walls: [A, wall('d', 10, 10, 12, 10)], source: point('s', 1, 0.3, 0.105, 'a'), points: [point('lost', 11, 0.3, 10.105, 'd'), point('p', 3, 0.3, 0.105, 'a')] });
    assert.deepEqual(r.unreached, ['lost']);
    assert.equal(r.length, 2.21);
});

test('wynik nie zależy od kolejności, a argumenty zostają', () => {
    const args = { walls: [wall('a', 0, 0, 4, 0, [{ ...door, dist: 2 }]), B], source: point('s', 0.5, 0.3, 0.105, 'a'), points: [point('p', 3.895, 0.3, 2, 'b'), point('q', 3.5, 0.3, 0.105, 'a')] };
    const before = JSON.stringify(args);
    const r = run(args);
    assert.equal(JSON.stringify(args), before);
    assert.deepEqual(run({ ...args, walls: [...args.walls].reverse(), points: [...args.points].reverse() }), r);
    assert.equal(run({ ...args, options: { frame: 0.2 } }).routes[0].path[2][0], 1.3);
});
