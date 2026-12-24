import test from 'node:test';
import assert from 'node:assert/strict';
import { normalsFromHeight, smoothNoise, blurred } from '../StandaloneApp/wwwroot/relief.js';

const at = (pixels, w, x, y) => [...pixels.slice((y * w + x) * 4, (y * w + x) * 4 + 3)];

test('płaska wysokość daje normalną prosto w górę', () => {
    assert.deepEqual(at(normalsFromHeight(new Float32Array(16).fill(0.5), 4, 4, 1, 1), 4, 1, 1), [128, 128, 255]);
});

test('wzniesienie w prawo pochyla normalną w lewo, a w górę obrazu w dół', () => {
    const w = 8, right = Float32Array.from({ length: 64 }, (_, i) => (i % w) / w), up = Float32Array.from({ length: 64 }, (_, i) => 1 - Math.floor(i / w) / w);
    assert.ok(at(normalsFromHeight(right, w, w, 4, 4), w, 3, 3)[0] < 100);
    assert.ok(at(normalsFromHeight(up, w, w, 4, 4), w, 3, 3)[1] < 100);
});

test('brzegi łączą się jak w kafelku', () => {
    const w = 4, step = Float32Array.from({ length: 16 }, (_, i) => (i % w === 0 ? 1 : 0));
    const normals = normalsFromHeight(step, w, w, 1, 1);
    assert.ok(at(normals, w, 3, 0)[0] < 128, 'ostatnia kolumna widzi wzniesienie z pierwszej');
});

test('szum jest powtarzalny, w zakresie 0..1 i bez szwu', () => {
    const a = smoothNoise(64, 64, 8, 3);
    assert.deepEqual(a, smoothNoise(64, 64, 8, 3));
    assert.ok(a.every(v => v >= 0 && v <= 1));
    const seam = Math.max(...Array.from({ length: 64 }, (_, y) => Math.abs(a[y * 64] - a[y * 64 + 63])));
    assert.ok(seam < 0.25);
});

test('rozmycie zachowuje średnią', () => {
    const h = Float32Array.from({ length: 36 }, (_, i) => (i === 7 ? 1 : 0));
    const sum = [...blurred(h, 6, 6)].reduce((s, v) => s + v, 0);
    assert.ok(Math.abs(sum - 1) < 1e-6);
});
