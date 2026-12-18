import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    cloneWithNewIds, countByType, dragMode, hasItem, itemKey, rectSelect, selectionSummary, toggleItem, withoutCovered
} from '../StandaloneApp/wwwroot/selection.js';

const NAMES = {
    FURNITURE: ['mebel', 'meble', 'mebli'],
    WALL: ['ściana', 'ściany', 'ścian'],
    OPENING: ['otwór', 'otwory', 'otworów']
};

test('itemKey, hasItem i toggleItem zarządzają listą bez zmiany tablicy wejściowej', () => {
    const wall = { type: 'WALL', id: 'w1' };
    assert.equal(itemKey(wall), 'WALL:w1');

    const empty = [];
    const emptyCopy = [...empty];
    const added = toggleItem(empty, wall);
    assert.deepEqual(added, [wall]);
    assert.deepEqual(empty, emptyCopy);
    assert.equal(hasItem(added, { type: 'WALL', id: 'w1' }), true);
    assert.equal(hasItem(added, { type: 'WALL', id: 'w2' }), false);

    const addedCopy = [...added];
    const removed = toggleItem(added, { type: 'WALL', id: 'w1' });
    assert.deepEqual(removed, []);
    assert.deepEqual(added, addedCopy);
});

test('withoutCovered pomija otwory ścian obecnych w zaznaczeniu', () => {
    const input = [
        { type: 'WALL', id: 'w1' },
        { type: 'OPENING', id: 'o1', wallId: 'w1' },
        { type: 'OPENING', id: 'o2', wallId: 'w2' }
    ];
    assert.deepEqual(withoutCovered(input), [
        { type: 'WALL', id: 'w1' },
        { type: 'OPENING', id: 'o2', wallId: 'w2' }
    ]);
});

test('countByType liczy rodzaje w kolejności pierwszego wystąpienia', () => {
    const list = [
        { type: 'FURNITURE', id: 'f1' },
        { type: 'WALL', id: 'w1' },
        { type: 'FURNITURE', id: 'f2' }
    ];
    assert.deepEqual(countByType(list), [
        { type: 'FURNITURE', count: 2 },
        { type: 'WALL', count: 1 }
    ]);
});

test('selectionSummary odmienia polskie liczebniki i obsługuje nieznane rodzaje', () => {
    const make = (type, n) => Array.from({ length: n }, (_, i) => ({ type, id: `${type}_${i}` }));

    const mixed = [...make('FURNITURE', 5), ...make('WALL', 4), ...make('OPENING', 1)];
    assert.equal(selectionSummary(mixed, NAMES), 'Zaznaczono 10: 5 mebli, 4 ściany, 1 otwór');
    assert.equal(selectionSummary(make('FURNITURE', 22), NAMES), 'Zaznaczono 22: 22 meble');
    assert.equal(selectionSummary(make('FURNITURE', 12), NAMES), 'Zaznaczono 12: 12 mebli');
    assert.equal(selectionSummary(make('FURNITURE', 1), NAMES), 'Zaznaczono 1: 1 mebel');
    assert.equal(selectionSummary(make('COLUMN', 2), NAMES), 'Zaznaczono 2: 2 COLUMN');
});

test('dragMode rozróżnia przeciąganie w prawo (WINDOW) i w lewo (CROSSING)', () => {
    assert.equal(dragMode(10, 50), 'WINDOW');
    assert.equal(dragMode(50, 10), 'CROSSING');
    assert.equal(dragMode(25, 25), 'WINDOW');
});

test('rectSelect obsługuje odcinki, wielokąty, otwarte łamane i punkty w obu trybach', () => {
    const segment = { key: 'a', points: [[0, 0], [4, 0]], closed: false };
    const middleRect = { x0: 1, z0: -1, x1: 2, z1: 1 };
    const reversedContainingRect = { x0: 5, z0: 1, x1: -1, z1: -1 };

    assert.deepEqual(rectSelect([segment], middleRect, 'CROSSING'), ['a']);
    assert.deepEqual(rectSelect([segment], middleRect, 'WINDOW'), []);
    assert.deepEqual(rectSelect([segment], reversedContainingRect, 'WINDOW'), ['a']);

    const squarePoints = [[0, 0], [10, 0], [10, 10], [0, 10]];
    const closedSquare = { key: 'k', points: squarePoints, closed: true };
    const openSquare = { key: 'k', points: squarePoints, closed: false };
    const innerRect = { x0: 4, z0: 4, x1: 6, z1: 6 };

    assert.deepEqual(rectSelect([closedSquare], innerRect, 'CROSSING'), ['k']);
    assert.deepEqual(rectSelect([closedSquare], innerRect, 'WINDOW'), []);
    assert.deepEqual(rectSelect([openSquare], innerRect, 'CROSSING'), []);

    const closingEdgeRect = { x0: -1, z0: 4, x1: 1, z1: 6 };
    assert.deepEqual(rectSelect([closedSquare], closingEdgeRect, 'CROSSING'), ['k']);
    assert.deepEqual(rectSelect([openSquare], closingEdgeRect, 'CROSSING'), []);

    const point = { key: 'p', points: [[3, 3]], closed: false };
    const pointRect = { x0: 0, z0: 0, x1: 5, z1: 5 };
    assert.deepEqual(rectSelect([point], pointRect, 'WINDOW'), ['p']);
    assert.deepEqual(rectSelect([point], pointRect, 'CROSSING'), ['p']);
});

test('cloneWithNewIds tworzy głęboką kopię i nadaje nowe id na każdym poziomie', () => {
    const original = { id: 'w', start: { x: 0 }, openings: [{ id: 'o' }] };
    let seq = 0;
    const cloned = cloneWithNewIds(original, () => `n${++seq}`);

    assert.deepEqual(cloned, { id: 'n1', start: { x: 0 }, openings: [{ id: 'n2' }] });
    assert.deepEqual(original, { id: 'w', start: { x: 0 }, openings: [{ id: 'o' }] });
    assert.notStrictEqual(cloned, original);
    assert.notStrictEqual(cloned.start, original.start);
    assert.notStrictEqual(cloned.openings, original.openings);
    assert.notStrictEqual(cloned.openings[0], original.openings[0]);
});
