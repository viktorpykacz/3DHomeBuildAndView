import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    countByType, dragMode, hasItem, itemKey, rectSelect, selectionSummary, toggleItem, withoutCovered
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

import { alignShifts, canTurn, itemsTransform } from '../StandaloneApp/wwwroot/selection.js';

test('moveItems: lustro odwraca ścianę, żeby drzwi otwierały się na odbitą stronę', () => {
    const floor = {
        walls: [{ id: 'w1', start: { x: 1, z: 0 }, end: { x: 5, z: 0 }, openings: [{ id: 'd1', type: 'DOOR', dist: 1, width: 0.9, flip: false }],
            finishes: [{ side: 1, at: 0.5, finish: { id: 'PAINT' } }], mep: [{ id: 'm1', worldPos: { x: 2, y: 0.3, z: 0.1 }, normal: { x: 0, y: 0, z: 1 } }] }],
        furnitures: [{ id: 'f1', pos: { x: 2, y: 0, z: 1 }, rotY: Math.PI / 2 }],
        stairs: [{ id: 's1', x0: 1, z0: 1, x1: 2, z1: 4, entry: 'E', turn: 'LEFT' }],
        dimensions: [{ id: 'd', a: { x: 1, y: 0, z: 0 }, b: { x: 5, y: 0, z: 0 }, offset: 0.5 }]
    };
    const areas = [{ id: 'fe', kind: 'FENCE', points: [{ x: 0, z: 0 }, { x: 3, z: 0 }], gates: [{ id: 'g', side: 0, at: 1, flip: false }] }];
    const items = [{ type: 'WALL', id: 'w1' }, { type: 'FURNITURE', id: 'f1' }, { type: 'STAIR', id: 's1' }, { type: 'DIMENSION', id: 'd' }, { type: 'PAVING', id: 'fe' }];
    moveItems(floor, areas, items, { mirror: 'X', c: { x: 0, z: 0 } });
    const w = floor.walls[0];
    assert.deepEqual([w.start, w.end], [{ x: -5, z: 0 }, { x: -1, z: 0 }]);
    assert.deepEqual([w.openings[0].dist, w.openings[0].flip, w.finishes[0].at, w.finishes[0].side], [3, true, 3.5, 1]);
    assert.deepEqual(w.mep[0].worldPos, { x: -2, y: 0.3, z: 0.1 });
    assert.ok(Math.abs(floor.furnitures[0].rotY - Math.PI * 1.5) < 1e-9, 'mebel patrzący w +x patrzy w −x');
    assert.deepEqual([floor.stairs[0].x0, floor.stairs[0].x1, floor.stairs[0].entry, floor.stairs[0].turn], [-2, -1, 'W', 'RIGHT']);
    assert.equal(floor.dimensions[0].offset, -0.5);
    assert.equal(areas[0].gates[0].flip, true);
});

test('itemsTransform i canTurn: obrót o dowolny kąt', () => {
    const t = itemsTransform({ angle: 30, c: { x: 0, z: 0 } });
    const p = t.point({ x: 1, z: 0 });
    assert.ok(Math.abs(p.x - 0.866) < 1e-3 && Math.abs(p.z + 0.5) < 1e-3);
    assert.equal(t.square, false);
    assert.equal(canTurn([{ type: 'WALL' }, { type: 'FURNITURE' }], 30), true);
    assert.equal(canTurn([{ type: 'STAIR' }], 30), false);
    assert.equal(canTurn([{ type: 'STAIR' }], 180), true);
    const floor = { stairs: [{ id: 's', x0: 0, z0: 0, x1: 1, z1: 1 }], furnitures: [{ id: 'f', pos: { x: 1, y: 0, z: 0 }, rotY: 0 }] };
    moveItems(floor, [], [{ type: 'STAIR', id: 's' }, { type: 'FURNITURE', id: 'f' }], { angle: 30 });
    assert.equal(floor.stairs[0].x1, 1, 'schody zostają przy kącie innym niż 90°');
    assert.ok(Math.abs(floor.furnitures[0].rotY - Math.PI / 6) < 1e-9);
});

test('alignShifts: wyrównanie i równe odstępy', () => {
    const boxes = [{ key: 'a', x0: 0, z0: 0, x1: 1, z1: 1 }, { key: 'b', x0: 3, z0: 2, x1: 5, z1: 3 }, { key: 'c', x0: 9, z0: 1, x1: 10, z1: 4 }];
    assert.deepEqual(alignShifts(boxes, 'LEFT').get('b'), { dx: -3, dz: 0 });
    assert.deepEqual(alignShifts(boxes, 'BOTTOM').get('a'), { dx: 0, dz: 3 });
    assert.deepEqual(alignShifts(boxes, 'CENTER_X').get('c'), { dx: -4.5, dz: 0 });
    const spread = alignShifts(boxes, 'SPREAD_X'); // odstępy: (10 - 0 - 4) / 2 = 3
    assert.deepEqual([spread.get('a').dx, spread.get('b').dx, spread.get('c').dx], [0, 1, 0]);
    assert.deepEqual(alignShifts(boxes.slice(0, 1), 'LEFT').get('a'), { dx: 0, dz: 0 });
});

test('moveItems: komin przesuwa się i obraca o 90° z zamianą wymiarów', () => {
    const chimneys = [{ id: 'k', x: 2, z: 1, width: 0.5, depth: 0.8 }, { id: 'inny', x: 0, z: 0, width: 0.5, depth: 0.5 }];
    const n = moveItems({ walls: [] }, [], [{ type: 'CHIMNEY', id: 'k' }], { dx: 1, dz: 0, quarter: 1, c: { x: 2, z: 1 } }, chimneys);
    assert.equal(n, 1);
    assert.deepEqual(chimneys[0], { id: 'k', x: 3, z: 1, width: 0.8, depth: 0.5 });
    assert.deepEqual(chimneys[1], { id: 'inny', x: 0, z: 0, width: 0.5, depth: 0.5 });
});

test('lustro ściany przenosi punkt startu płytek na drugą stronę', () => {
    const floor = { walls: [{ id: 'w', start: { x: 0, z: 0 }, end: { x: 4, z: 0 }, thickness: 0.2, fields: [{ side: 1, u0: 0, u1: 3, y0: 0, y1: 2, start: { u: 1, y: 0.2 } }] }] };
    moveItems(floor, [], [{ type: 'WALL', id: 'w' }], { mirror: 'X', c: { x: 0, z: 0 } });
    assert.deepEqual(floor.walls[0].fields[0], { side: 1, u0: 1, u1: 4, y0: 0, y1: 2, start: { u: 3, y: 0.2 } });
});
