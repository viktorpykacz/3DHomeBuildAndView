import test from 'node:test';
import assert from 'node:assert/strict';
import { roomSheet, roomSides, wallView } from '../StandaloneApp/wwwroot/room-walls.js';
import { buildSheet, itemBounds, sheetSize } from '../StandaloneApp/wwwroot/drawing.js';
import { polygonArea, polygonContains } from '../StandaloneApp/wwwroot/rooms.js';

const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `${a} zamiast ${b}`);
const isClean = value => JSON.stringify(value, (k, v) => { assert.ok(v !== undefined && !(typeof v === 'number' && !Number.isFinite(v)), k); return v; });
const ROOM = [[1, 1], [5, 1], [5, 4], [1, 4]], L = [[0, 0], [5, 0], [5, 2], [2, 2], [2, 4], [0, 4]];
const side = (length = 4, mark = 'A') => ({ mark, a: [0, 0], b: [length, 0], length, normal: [0, 1] });
const view = (content, length) => { const copy = structuredClone(content), out = wallView(side(length), content); assert.deepEqual(content, copy); isClean(out); return out; };
const dims = (v, mm) => v.items.filter(i => i.type === 'dimension' && i.offsetMm === mm), size = d => Math.hypot(d.b[0] - d.a[0], d.b[1] - d.a[1]);
const total = list => list.reduce((s, d) => s + size(d), 0);
const texts = v => v.items.filter(i => i.type === 'text').map(i => i.rows.join(' | '));

test('boki prostokąta: kolejność, znaki, lewo i prawo patrzącego', () => {
    for (const outline of [ROOM, [...ROOM].reverse(), [ROOM[2], ROOM[3], ROOM[0], ROOM[1]]]) {
        const copy = structuredClone(outline), sides = roomSides(outline);
        assert.deepEqual(outline, copy);
        isClean(sides);
        assert.deepEqual(sides.map(s => [s.mark, s.a, s.b, s.length, s.normal]), [
            ['A', [1, 1], [5, 1], 4, [0, 1]], ['B', [5, 1], [5, 4], 3, [-1, 0]], ['C', [5, 4], [1, 4], 4, [0, -1]], ['D', [1, 4], [1, 1], 3, [1, 0]]
        ]);
        for (const s of sides) { // patrząc na ścianę (przeciwnie do normal), prawo to kierunek obrócony o 90° zgodnie z zegarem
            const look = [-s.normal[0], -s.normal[1]], right = [-look[1], look[0]];
            near(((s.b[0] - s.a[0]) * right[0] + (s.b[1] - s.a[1]) * right[1]) / s.length, 1);
        }
    }
});

test('kształt L, bok z trzech kawałków, ściana ukośna i uskok', () => {
    for (const outline of [L, [...L].reverse()]) {
        const sides = roomSides(outline);
        assert.deepEqual(sides.map(s => s.length), [5, 2, 3, 2, 2, 4]);
        for (const { a, b, normal } of sides) assert.ok(polygonContains(L, (a[0] + b[0]) / 2 + normal[0] * 0.01, (a[1] + b[1]) / 2 + normal[1] * 0.01));
    }
    const split = roomSides([[1, 1], [2, 1], [3.5, 1], [5, 1], [5, 1], [5, 4], [1, 4]]);
    assert.deepEqual(split.map(s => s.length), [4, 3, 4, 3]);
    const slanted = roomSides([[0, 0], [4, 0], [3, 3], [0, 3]])[1];
    near(slanted.length, Math.sqrt(10)); near(Math.hypot(...slanted.normal), 1); assert.ok(slanted.normal[0] < 0);
    assert.equal(roomSides([[0, 0], [4, 0], [4, 1], [4.05, 1], [4.05, 3], [0, 3]]).length, 5, 'uskok 5 cm pominięty');
    assert.equal(roomSides(Array.from({ length: 30 }, (_, i) => [Math.cos(i / 15 * Math.PI) * 9, Math.sin(i / 15 * Math.PI) * 9])).at(-1).mark, 'AD');
});

test('łańcuchy wymiarów dają razem długość i wysokość ściany', () => {
    const v = view({
        height: 2.7, openings: [{ u0: 1, u1: 2.2, y0: 0.9, y1: 2.3, kind: 'WINDOW', mark: 'O1' }, { u0: 3, u1: 3.9, y0: 0, y1: 2.05, kind: 'DOOR' }],
        pieces: [{ u0: 0.2, u1: 1.004, y0: 0, y1: 0.8, name: 'Komoda', depth: 0.4 }, { u0: 0.3, u1: 0.8, y0: 1.4, y1: 1.6, name: 'Półka', depth: 0.2 }]
    });
    assert.equal(v.height, 2.7);
    near(total(dims(v, 7)), 4); near(total(dims(v, 8)), 2.7);
    assert.deepEqual(dims(v, 7).map(d => d.label), ['0,20', '0,80', '1,20', '0,80', '0,90', '0,10'], 'różnica 4 mm nie daje odcinka, półka nie stoi');
    assert.deepEqual(dims(v, 14).map(size), [4, 2.7]);
    for (const d of v.items.filter(i => i.type === 'dimension')) assert.ok(size(d) >= 0.01);
    assert.equal(dims(view({ height: 2.5 }), 7).length, 0, 'pusta ściana ma tylko wymiar całkowity');
});

test('skos: wszystko pod górą ściany, wysokości z obu stron', () => {
    const top = [[0, 1], [2, 3], [4, 3]], v = view({ top, fields: [{ u0: 0, u1: 4, y0: 0, y1: 5, fill: '#eee', label: 'Tapeta', lines: [[[0, 2], [4, 2]]] }], pieces: [{ u0: 0, u1: 1, y0: 0, y1: 2.5, name: 'Szafa', depth: 0.6 }] });
    const roof = u => Math.min(3, 1 + u);
    for (const i of v.items.filter(i => i.type === 'area')) for (const [u, y] of i.polygons.flat()) assert.ok(-y <= roof(u) + 1e-6 && y <= 0 && u >= 0 && u <= 4);
    near(polygonArea(v.items[0].polygons[0]), 10);
    const pattern = v.items.find(i => i.type === 'lines' && i.lines.length === 1 && i.lines[0].length === 2 && i.width === 0.08);
    assert.deepEqual(pattern.lines, [[[1, -2], [4, -2]]]);
    assert.deepEqual(dims(v, -8).map(size), [1]);
});

test('wzór pola nie wchodzi na okno, a podpis omija to, co go zasłania', () => {
    const openings = [{ u0: 1.5, u1: 2.5, y0: 0.5, y1: 1.5, kind: 'WINDOW' }];
    const v = view({ height: 2.5, openings, fields: [{ u0: 1, u1: 3, y0: 0, y1: 2, fill: '#ddd', label: 'Płytki', lines: [[[0, 1], [4, 1]], [[2, 0], [2, 2.4]], [[1.2, 0], [1.2, 2]]] }] });
    const pattern = v.items.find(i => i.width === 0.08).lines;
    near(pattern.reduce((s, [a, b]) => s + Math.hypot(b[0] - a[0], b[1] - a[1]), 0), 1 + 1 + 2);
    assert.ok(pattern.every(([a, b]) => { const u = (a[0] + b[0]) / 2, y = -(a[1] + b[1]) / 2; return !(u > 1.5 && u < 2.5 && y > 0.5 && y < 1.5); }));
    const label = v.items.find(i => i.type === 'text');
    assert.ok(!(label.x > 1.5 && label.x < 2.5 && -label.y > 0.5 && -label.y < 1.5));
    const order = v.items.map(i => i.width);
    assert.ok(order.indexOf(0.08) < order.indexOf(0.25), 'otwór nad polem');
});

test('meble: dalszy pod bliższym, listwa przerwana w drzwiach', () => {
    const v = view({
        height: 2.6, openings: [{ u0: 1, u1: 2, y0: 0, y1: 2, kind: 'DOOR' }], strips: [{ y0: 0, y1: 0.08, name: 'Listwa' }, { y0: 2.5, y1: 2.6, name: 'Listwa sufitowa' }],
        pieces: [{ u0: 2.4, u1: 3.4, y0: 0, y1: 0.7, name: 'Bliżej', depth: 0.9 }, { u0: 2.2, u1: 3.6, y0: 0, y1: 1.8, name: 'Dalej', depth: 0.3 }]
    });
    const furniture = v.items.filter(i => i.fill === '#fbfaf8').map(i => polygonArea(i.polygons[0]));
    near(furniture[0], 1.4 * 1.8); near(furniture[1], 0.7);
    const strips = v.items.filter(i => i.fill === '#f7f7f5');
    assert.deepEqual(strips.map(s => s.polygons.length), [2, 1]);
    near(strips[0].polygons.reduce((s, p) => s + polygonArea(p), 0), 3 * 0.08);
});

test('punkty: wysokość i odległość od bliższego narożnika, wspólny opis ramki', () => {
    const p = (u, y, mark) => ({ u, y, mark, name: 'Gniazdo 230 V', w: 0.08, h: 0.08 });
    const v = view({ height: 2.6, points: [p(3.5, 1.1, 'W1'), p(0.6, 0.3, 'G1'), p(0.671, 0.3, 'G2'), p(9, 1, 'X'), { u: 2, y: 1.2, name: 'Kinkiet' }] });
    assert.deepEqual(texts(v), ['G1 h 0,30 L 0,60 | G2 h 0,30 L 0,67', 'Kinkiet h 1,20 L 2,00', 'W1 h 1,10 P 0,50']);
    assert.equal(v.items.filter(i => i.fill === '#ffe8cc').length, 4, 'punkt poza ścianą pominięty');
});

test('opisy bliskich punktów rozsuwają się i mają kreskę do znaku', () => {
    const near2 = [['E3', 1.5, 0.6], ['W1', 1.75, 0.55], ['W2', 1.98, 0.55], ['K1', 1.88, 0.42], ['E4', 1.5, 0.5]].map(([mark, u, y]) => ({ mark, u, y, w: 0.08, h: 0.08 }));
    const v = view({ height: 2.6, points: near2 }), labels = v.items.filter(i => i.type === 'text');
    const boxes = labels.map(({ x, y, rows, size, anchor, shift }) => {
        const w = Math.max(...rows.map(t => t.length)) * size * 0.027, h = rows.length * size * 0.0625, u0 = x + shift[0] * 0.05 - (anchor === 'end' ? w : 0), y0 = y + shift[1] * 0.05 - h / 2;
        return { u0, u1: u0 + w, y0, y1: y0 + h };
    });
    boxes.push(...near2.map(p => ({ u0: p.u - 0.04, u1: p.u + 0.04, y0: -p.y - 0.04, y1: -p.y + 0.04 })));
    boxes.forEach((p, i) => boxes.slice(i + 1).forEach((q, j) => assert.ok(i >= labels.length || p.u1 <= q.u0 + 1e-6 || q.u1 <= p.u0 + 1e-6 || p.y1 <= q.y0 + 1e-6 || q.y1 <= p.y0 + 1e-6, `${i} i ${i + 1 + j}`)));
    const moved = labels.filter(l => l.shift[1]), links = v.items.find(i => i.type === 'lines' && i.width === 0.1);
    assert.ok(moved.length && links.lines.length === moved.length);
});

test('obniżony sufit zakrywa górę ściany i ma swój wymiar', () => {
    const v = view({ height: 2.7, drop: 0.2, pieces: [{ u0: 0, u1: 1, y0: 0, y1: 2.7, name: 'Szafa', depth: 0.6 }] });
    near(polygonArea(v.items.find(i => i.fill === '#fbfaf8').polygons[0]), 2.5);
    assert.deepEqual(dims(v, 8).map(d => d.label), ['2,50', '0,20']);
    assert.equal(v.height, 2.7);
});

const views = (n, length = 3) => Array.from({ length: n }, (_, i) => wallView(side(length, 'ABCDEFGHIJKLMNOPQRST'[i]), { height: 2.6 }));

test('arkusz: największa skala, która mieści wszystko, kolejność i podpisy', () => {
    const { area } = sheetSize('A3'), field = { width: area.w, height: area.h };
    assert.equal(roomSheet(views(2, 2), { ...field, scale: null }).scale, 20);
    const four = roomSheet(views(4, 4.2), { room: 'Salon', ...field });
    isClean(four);
    assert.equal(four.title, 'Ściany: Salon');
    assert.equal(four.pages.length, 1);
    assert.deepEqual(four.rows.flat(), ['A', 'B', 'C', 'D']);
    assert.deepEqual(four.items.filter(i => i.bold).map(i => i.rows[0]), ['Ściana A, 4,20 m', 'Ściana B, 4,20 m', 'Ściana C, 4,20 m', 'Ściana D, 4,20 m']);
    assert.equal(roomSheet(views(1), { ...field, scale: 25 }).scale, 25);
});

test('arkusz: podział na strony, każda mieści się w buildSheet, a widoki się nie stykają', () => {
    for (const [format, n, length] of [['A4', 6, 5], ['A4', 4, 3], ['A3', 12, 6], ['A3', 3, 0.5]]) {
        const { area } = sheetSize(format), sheet = roomSheet(views(n, length), { width: area.w, height: area.h });
        assert.ok(sheet.fits);
        assert.deepEqual(sheet.pages.flatMap(p => p.rows.flat()), views(n, length).map(v => v.mark), 'każdy widok raz');
        for (const page of sheet.pages) {
            const built = buildSheet({ items: page.items, title: sheet.title, pad: page.pad }, { scale: sheet.scale, format });
            assert.ok(built.fits, `${format} ${n}`);
            assert.ok(!/NaN|undefined/.test(built.svg));
            const walls = page.items.filter(i => i.type === 'lines' && i.closed && i.width === 0.35).map(i => itemBounds([i])), gap = 30 * sheet.scale / 1000;
            walls.forEach((a, i) => walls.slice(i + 1).forEach(b => assert.ok(b.x0 - a.x1 >= gap || a.x0 - b.x1 >= gap || b.y0 - a.y1 >= gap || a.y0 - b.y1 >= gap)));
        }
    }
    const { area } = sheetSize('A4');
    assert.ok(roomSheet(views(6, 5), { width: area.w, height: area.h }).pages.length > 1);
    assert.equal(roomSheet(views(1, 30), { width: area.w, height: area.h }).fits, false, 'ściana dłuższa niż kartka');
});

test('arkusz: plan oznaczeń za widokami, listwa na części ściany i skala 1:100 dla długiej ściany', () => {
    const sides = roomSides(L).map((s, i) => i === 2 ? { ...s, mark: '', isOpen: true } : s), copy = structuredClone(sides), sheet = roomSheet(views(2, 2), { key: { outline: L, sides } });
    isClean(sheet);
    assert.deepEqual(sides, copy);
    assert.deepEqual(sheet.rows.flat(), ['A', 'B']);
    const caption = sheet.items.findIndex(i => i.rows?.[0] === 'Oznaczenia ścian'), plan = sheet.items.slice(sheet.items.findLastIndex(i => i.fill === '#f4f5f7'), caption), box = itemBounds(plan);
    near(Math.max(box.x1 - box.x0, box.y1 - box.y0) * 1000 / sheet.scale, 36, 0.01);
    assert.deepEqual(plan.filter(i => i.type === 'text').map(i => i.rows[0]), ['A', 'B', 'D', 'E', 'F']);
    assert.equal(plan.find(i => i.dash).lines.length, 1);
    const strip = view({ height: 2.6, strips: [{ y0: 0, y1: 0.1, u0: 1, u1: 2 }] }).items.find(i => i.fill === '#f7f7f5');
    near(polygonArea(strip.polygons[0]), 0.1);
    const long = roomSheet(views(1, 16));
    assert.equal(long.scale, 100);
    assert.ok(long.fits);
});

test('puste i błędne dane', () => {
    for (const bad of [[], null, undefined, [[0, 0], [1, 1]], [[0, 0], [1, 0], [2, 0]], [[0, NaN], [1, 0], [1, 1]]]) assert.deepEqual(roomSides(bad), []);
    assert.deepEqual(wallView(null).items, []);
    isClean(wallView(side(), {}));
    isClean(wallView(side(), null));
    const odd = view({ height: 2.5, openings: [null, { u0: 'x' }, { u0: 6, u1: 7, y0: 0, y1: 1 }], fields: [{ u0: 1, u1: 1, y0: 0, y1: 1 }], points: [null, {}], strips: [null], pieces: [{ u0: 3, u1: 2, y0: 0, y1: 1 }] });
    assert.equal(odd.items.filter(i => i.fill === '#fbfaf8').length, 1, 'odwrócone krawędzie są poprawione');
    assert.deepEqual(roomSheet([], {}).pages, []);
    assert.deepEqual(roomSheet(null).items, []);
});
