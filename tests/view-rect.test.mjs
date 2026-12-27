import test from 'node:test';
import assert from 'node:assert/strict';
import { viewRect, ndcOf, screenOf, clampSide, SIDE } from '../StandaloneApp/wwwroot/view-rect.js';

test('viewRect: rysunek zaczyna się za kolumną i sięga do prawej krawędzi', () => {
    assert.deepEqual(viewRect(1400, 900, 280), { left: 280, width: 1120, height: 900 });
    assert.deepEqual(viewRect(1400, 900, 0), { left: 0, width: 1400, height: 900 });
});

test('ndcOf i screenOf: środek i rogi rysunku, a przeliczenie w obie strony wraca do punktu', () => {
    const rect = viewRect(1400, 900, 280);
    assert.deepEqual(ndcOf(rect, 840, 450), { x: 0, y: 0 });
    assert.deepEqual(ndcOf(rect, 280, 0), { x: -1, y: 1 });
    assert.deepEqual(ndcOf(rect, 1400, 900), { x: 1, y: -1 });
    const back = screenOf(rect, ndcOf(rect, 1000, 300));
    assert.ok(Math.abs(back.x - 1000) < 1e-9 && Math.abs(back.y - 300) < 1e-9);
});

test('clampSide: kolumna ma granice i nie zjada więcej niż 40% okna', () => {
    assert.equal(clampSide(10, 1400), SIDE.min);
    assert.equal(clampSide(900, 2000), SIDE.max);
    assert.equal(clampSide(480, 900), 360);
    assert.equal(clampSide(undefined, 1400), SIDE.initial);
});
