// Wysokość mebla pod skosem: node --test "tests/under-roof.test.mjs"
import test from 'node:test';
import assert from 'node:assert/strict';
import { heightUnder, roofFaces, undersideAt } from '../StandaloneApp/wwwroot/roof.js';

const faces = roofFaces([{ id: 'r', type: 'GABLE', x0: -5, x1: 5, z0: -4, z1: 4, pitch: 45, eave: 5, overhang: 0, thickness: 0.2, ridge: 'X' }]);
const size = { x: 1.5, y: 2.3, z: 0.6 }, at = (z, rotY = 0) => ({ x: 0, z, rotY });

test('skos opadający do tyłu obniża mebel do najniższego rogu, z luzem 2 cm', () => {
    const low = undersideAt(faces, 0, -3.8).y - 3.2;
    assert.ok(low < 2.3);
    assert.ok(Math.abs(heightUnder(faces, at(-3.8), size, 3.2) - (low - 0.02)) < 1e-9);
});
test('skos opadający w bok liczy się po niższym końcu', () => {
    const low = Math.min(...[-3.8, -2.3].map(z => undersideAt(faces, 0, z).y)) - 3.2;
    assert.ok(Math.abs(heightUnder(faces, at(-3.05, Math.PI / 2), size, 3.2) - (low - 0.02)) < 1e-9);
});
test('pod kalenicą, bez dachu i na niższej kondygnacji zostaje zapisana wysokość', () => {
    assert.equal(heightUnder(faces, at(0), size, 3.2), 2.3);
    assert.equal(heightUnder([], at(-3.8), size, 3.2), 2.3);
    assert.equal(heightUnder(faces, at(-3.8), size, 0), 2.3);
});
