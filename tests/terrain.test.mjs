import { test } from 'node:test';
import assert from 'node:assert/strict';
import { contourStep, delaunay, levelLabel, polygonArea, terrainSurface } from '../StandaloneApp/wwwroot/terrain.js';

const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} ≠ ${b}`);

test('bez rzędnych nie ma powierzchni', () => {
    assert.equal(terrainSurface([]), null);
    assert.equal(terrainSurface(undefined), null);
});

test('jedna rzędna daje płaski teren na tej wysokości', () => {
    const s = terrainSurface([{ x: 3, z: 4, y: -0.4 }]);
    for (const [x, z] of [[0, 0], [100, -40], [-249, 249], [400, 0]]) near(s.heightAt(x, z), -0.4);
});

test('trójkąty Delaunaya pokrywają kwadrat bez dziur', () => {
    const pts = [{ x: 0, z: 0 }, { x: 1, z: 0 }, { x: 1, z: 1 }, { x: 0, z: 1 }, { x: 0.5, z: 0.4 }];
    const tris = delaunay(pts);
    const area = tris.reduce((s, t) => s + Math.abs(polygonArea(t.map(i => [pts[i].x, pts[i].z]))), 0);
    near(area, 1);
    assert.equal(tris.length, 4);
});

test('spadek odtwarza płaszczyznę wpisaną trzema punktami i zachowuje rzędne', () => {
    // y = 0.05 x - 0.02 z - 0.3
    const plane = (x, z) => 0.05 * x - 0.02 * z - 0.3;
    const levels = [[-10, -10], [10, -10], [10, 10], [-10, 10], [2, 3]].map(([x, z]) => ({ x, z, y: plane(x, z) }));
    const s = terrainSurface(levels);
    for (const l of levels) near(s.heightAt(l.x, l.z), l.y);
    for (const [x, z] of [[0, 0], [5, -7], [-9, 9.5]]) near(s.heightAt(x, z), plane(x, z));
});

test('poza punktami teren jest ciągły i dochodzi do narożników', () => {
    const s = terrainSurface([{ x: 0, z: 0, y: 0 }, { x: 10, z: 0, y: -1 }, { x: 0, z: 10, y: -0.5 }]);
    const a = s.heightAt(10.001, 0), b = s.heightAt(9.999, 0);
    near(a, b, 1e-3);
    near(s.heightAt(250, -250), -1); // najbliższy punkt (10, 0)
});

test('cięcie wielokąta po trójkątach zachowuje pole i wysokości leżą na powierzchni', () => {
    const s = terrainSurface([{ x: 0, z: 0, y: 0 }, { x: 4, z: 0, y: -0.4 }, { x: 4, z: 4, y: 0.2 }, { x: 0, z: 4, y: 0.1 }, { x: 2, z: 2, y: 0.5 }]);
    const square = [[0.5, 0.5], [3.5, 0.5], [3.5, 3.5], [0.5, 3.5]];
    const pieces = s.clip(square);
    near(pieces.reduce((sum, p) => sum + Math.abs(polygonArea(p)), 0), 9);
    assert.ok(pieces.length >= 4);
    for (const p of pieces) for (const [x, z, y] of p) near(y, s.heightAt(x, z), 1e-6);
});

test('warstwice przechodzą przez punkty o danej wysokości', () => {
    const s = terrainSurface([{ x: 0, z: 0, y: 0 }, { x: 10, z: 0, y: -1 }, { x: 10, z: 10, y: -1 }, { x: 0, z: 10, y: 0 }]);
    const lines = s.contours(0.5);
    assert.deepEqual(lines.map(c => c.y), [-0.5]); // na skrajnych rzędnych linia leżałaby na brzegu
    const half = lines.find(c => c.y === -0.5);
    for (const seg of half.lines) for (const [x] of seg) near(x, 5, 1e-6);
});

test('krok warstwic i podpis rzędnej', () => {
    assert.equal(contourStep([0, 0.8]), 0.1);
    assert.equal(contourStep([-1, 2]), 0.25);
    assert.equal(contourStep([-3, 4]), 0.5);
    assert.equal(levelLabel(0.351), '+0,35');
    assert.equal(levelLabel(-1.2), '−1,20');
    assert.equal(levelLabel(0.001), '±0,00');
});

test('dwa punkty w jednym miejscu: liczy się ostatni', () => {
    const s = terrainSurface([{ x: 1, z: 1, y: -0.2 }, { x: 1.001, z: 1, y: -0.6 }, { x: 5, z: 1, y: 0 }, { x: 1, z: 5, y: 0 }]);
    near(s.heightAt(1, 1), -0.6, 1e-2);
});
