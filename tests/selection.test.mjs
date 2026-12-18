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

import { groupTransform, moveItems } from '../StandaloneApp/wwwroot/selection.js';

test('groupTransform: przesunięcie i obrót o 90° jak rotation.y', () => {
    const t = groupTransform({ dx: 1, dz: 2, quarter: 1, c: { x: 0, z: 0 } });
    assert.deepEqual(t.point({ x: 0, z: -1, y: 5 }), { x: 0, z: 2, y: 5 }); // północ (−Z) przechodzi na zachód (−X), potem przesunięcie
    assert.deepEqual(t.rect({ x0: 0, z0: 0, x1: 2, z1: 1, rail: 'GLASS' }), { x0: 1, z0: 0, x1: 2, z1: 2, rail: 'GLASS' });
    assert.equal(groupTransform({ quarter: -1 }).quarter, 3);
});

test('moveItems: ściana zabiera otwory i punkty, mebel bez swojej ściany traci przyczepienie', () => {
    const floor = {
        walls: [
            { id: 'w1', start: { x: 0, z: 0 }, end: { x: 4, z: 0 }, openings: [{ id: 'o1', dist: 1 }], mep: [{ id: 'm1', worldPos: { x: 1, y: 0.3, z: 0.1 }, normal: { x: 0, y: 0, z: 1 } }] },
            { id: 'w2', start: { x: 0, z: 0 }, end: { x: 0, z: 4 }, openings: [], mep: [{ id: 'm2', worldPos: { x: 0.1, y: 0.3, z: 1 }, normal: { x: 1, y: 0, z: 0 } }] }
        ],
        furnitures: [{ id: 'f1', pos: { x: 1, y: 0, z: 1 }, rotY: 0, wallId: 'w2' }, { id: 'f2', pos: { x: 3, y: 0, z: 3 } }],
        stairs: [{ id: 's1', x0: 0, z0: 0, x1: 1, z1: 3, entry: 'N' }],
        mepPoints: [{ id: 'p1', worldPos: { x: 2, y: 0, z: 2 } }]
    };
    const areas = [{ id: 'a1', kind: 'AREA', points: [{ x: 0, z: 0 }, { x: 1, z: 0 }, { x: 1, z: 1 }] }];
    const items = [{ type: 'WALL', id: 'w1' }, { type: 'OPENING', id: 'o1', wallId: 'w1' }, { type: 'MEP', id: 'm2' }, { type: 'FURNITURE', id: 'f1' },
        { type: 'STAIR', id: 's1' }, { type: 'MEP', id: 'p1' }, { type: 'PAVING', id: 'a1' }, { type: 'ROOF', id: 'r1' }];
    const n = moveItems(floor, areas, items, { dx: 1, dz: 0 });
    assert.equal(n, 5); // ściana, mebel, schody, punkt na podłodze, nawierzchnia; otwór i punkt cudzej ściany nie liczą się osobno
    assert.deepEqual(floor.walls[0].start, { x: 1, z: 0 });
    assert.equal(floor.walls[0].openings[0].dist, 1);
    assert.equal(floor.walls[0].mep[0].worldPos.x, 2);
    assert.equal(floor.walls[1].mep[0].worldPos.x, 0.1, 'punkt na niezaznaczonej ścianie zostaje');
    assert.equal(floor.furnitures[0].pos.x, 2);
    assert.equal(floor.furnitures[0].wallId, null);
    assert.equal(floor.furnitures[1].pos.x, 3);
    assert.equal(floor.stairs[0].x0, 1);
    assert.equal(floor.mepPoints[0].worldPos.x, 3);
    assert.equal(areas[0].points[1].x, 2);
});

test('moveItems: obrót grupy obraca meble, słupy, schody i normalne punktów', () => {
    const floor = {
        walls: [{ id: 'w1', start: { x: 0, z: 0 }, end: { x: 2, z: 0 }, mep: [{ id: 'm1', worldPos: { x: 1, y: 1, z: 0.1 }, normal: { x: 0, y: 0, z: 1 } }] }],
        furnitures: [{ id: 'f1', pos: { x: 1, y: 0, z: 1 }, rotY: 0, wallId: 'w1' }],
        columns: [{ id: 'c1', pos: { x: 2, z: 2 }, rotY: 0 }],
        stairs: [{ id: 's1', x0: 0, z0: 0, x1: 1, z1: 3, entry: 'N' }]
    };
    const items = ['WALL:w1', 'FURNITURE:f1', 'COLUMN:c1', 'STAIR:s1'].map(k => ({ type: k.split(':')[0], id: k.split(':')[1] }));
    moveItems(floor, [], items, { quarter: 1, c: { x: 0, z: 0 } });
    assert.deepEqual(floor.walls[0].end, { x: 0, z: -2 });
    assert.deepEqual(floor.walls[0].mep[0].normal, { x: 1, y: 0, z: 0 });
    assert.ok(Math.abs(floor.furnitures[0].rotY - Math.PI / 2) < 1e-9);
    assert.equal(floor.furnitures[0].wallId, 'w1', 'ściana jedzie z meblem');
    assert.equal(floor.columns[0].rotY, 90);
    assert.equal(floor.stairs[0].entry, 'W');
    assert.deepEqual([floor.stairs[0].x0, floor.stairs[0].z0, floor.stairs[0].x1, floor.stairs[0].z1], [0, -1, 3, 0]);
});
