// Uruchomienie z katalogu głównego: node --test "tests/*.test.mjs"
import test from 'node:test';
import assert from 'node:assert/strict';
import { FURNITURE, FURNITURE_GROUPS, furnitureParts } from '../StandaloneApp/wwwroot/furniture.js';

const bounds = parts => ({
    x: [Math.min(...parts.map(p => p.x - p.w / 2)), Math.max(...parts.map(p => p.x + p.w / 2))],
    y: [Math.min(...parts.map(p => p.y)), Math.max(...parts.map(p => p.y + p.h))],
    z: [Math.min(...parts.map(p => p.z - p.d / 2)), Math.max(...parts.map(p => p.z + p.d / 2))]
});
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} != ${b}`);

for (const [id, item] of Object.entries(FURNITURE)) {
    test(`${item.name}: model wypełnia podany wymiar, także zmieniony`, () => {
        assert.ok(FURNITURE_GROUPS[item.group]);
        for (const k of [1, 0.8, 1.3]) {
            const size = { x: item.size.x * k, y: item.size.y * k, z: item.size.z * k }, parts = furnitureParts(id, size);
            assert.ok(parts.length >= (['kitchen_countertop', 'kitchen_filler'].includes(id) ? 1 : 2));
            for (const p of parts) assert.ok([p.w, p.h, p.d].every(v => v > 0) && [p.x, p.y, p.z].every(Number.isFinite));
            const b = bounds(parts);
            near(b.x[0], -size.x / 2, 0.03, 'lewy bok'); near(b.x[1], size.x / 2, 0.03, 'prawy bok');
            near(b.y[0], 0, 0.3, 'spód'); near(b.y[1], size.y, id === 'tv_unit' ? 0.5 : 0.01, 'wierzch');
            near(b.z[0], 0, 0.05, 'tył'); near(b.z[1], size.z, 0.04, 'przód');
        }
    });
}

test('mebel bez własnego modelu nie ma brył', () => {
    assert.equal(furnitureParts('cabinet_base_60', { x: 0.6, y: 0.85, z: 0.6 }), null);
});
