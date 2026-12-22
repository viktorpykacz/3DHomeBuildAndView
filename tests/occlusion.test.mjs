import test from 'node:test';
import assert from 'node:assert/strict';
import { OCCLUSION, hemisphereKernel } from '../StandaloneApp/wwwroot/occlusion.js';

test('próbki okluzji leżą w półkuli nad powierzchnią i w jej promieniu', () => {
    for (const seed of [0, 1, 7, 31]) {
        const kernel = hemisphereKernel(OCCLUSION.samples, seed);
        assert.equal(kernel.length, OCCLUSION.samples);
        for (const [x, y, z] of kernel) {
            assert.ok(z >= 0);
            assert.ok(Math.hypot(x, y, z) <= 1 + 1e-9);
        }
    }
});

test('każda klatka ma inne próbki, a ich średnia nie ciągnie w bok', () => {
    assert.notDeepEqual(hemisphereKernel(16, 1), hemisphereKernel(16, 2));
    const all = Array.from({ length: 32 }, (_, i) => hemisphereKernel(16, i)).flat();
    const mean = k => all.reduce((s, v) => s + v[k], 0) / all.length;
    assert.ok(Math.abs(mean(0)) < 0.05 && Math.abs(mean(1)) < 0.05);
});
