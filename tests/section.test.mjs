import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    clearAbove, cutTriangles, fillOutline, flipSection, formatLevel, fromSection, moveSection, nextSectionName, outlineOf, outlineSpans, roomHeights, sectionFrame,
    sectionLevels, sectionSpan, spreadLabels, straightEnd, toSection
} from '../StandaloneApp/wwwroot/section.js';

const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} ≠ ${b}`);
const section = { id: 's', name: 'A', a: { x: 0, z: 5 }, b: { x: 10, z: 5 } };
const area = fills => fills.reduce((s, f) => s + (f.u1 - f.u0) * (f.t0 - f.b0 + f.t1 - f.b1) / 2, 0);

/** Prostopadłościan jako 12 trójkątów u, y, depth zwróconych na zewnątrz. */
function box(u0, u1, y0, y1, d0, d1) {
    const v = [[u0, y0, d0], [u1, y0, d0], [u1, y1, d0], [u0, y1, d0], [u0, y0, d1], [u1, y0, d1], [u1, y1, d1], [u0, y1, d1]];
    return [[0, 1, 2, 3], [5, 4, 7, 6], [4, 0, 3, 7], [1, 5, 6, 2], [3, 2, 6, 7], [4, 5, 1, 0]].flatMap(([a, b, c, d]) => [a, b, c, a, c, d]).flatMap(i => v[i]);
}
const fillsOf = points => fillOutline(outlineOf(cutTriangles(points)));

test('linia od lewej do prawej patrzy w górę planu', () => {
    const frame = sectionFrame(section);
    near(frame.look.x, 0); near(frame.look.z, -1);
    const p = toSection(frame, { x: 3, y: 2, z: 1 });
    near(p.u, 3); near(p.y, 2); near(p.depth, 4);
    const back = fromSection(frame, p);
    near(back.x, 3); near(back.z, 1);
});

test('przecięcie prostopadłościanu jest prostokątem', () => {
    const fills = fillsOf(box(1, 3, 0, 2.5, -1, 1));
    near(area(fills), 5);
    assert.equal(outlineOf(cutTriangles(box(1, 3, 0, 2.5, 0.5, 1))).length, 0);
});

test('płaszczyzna na licu bryły nie daje strzępów', () => {
    near(area(fillsOf(box(0, 2, 0, 1, 0, 1))), 0);
    near(area(fillsOf(box(0, 2, 0, 1, -1, 1e-9))), 2);
});

test('stykające się bryły mają wspólne wypełnienie bez linii w środku', () => {
    const outline = outlineOf(cutTriangles([...box(0, 1, 0, 1, -1, 1), ...box(1, 3, 0, 1, -1, 1)]));
    near(area(fillOutline(outline)), 3);
    assert.ok(!outline.some(([p, q]) => Math.abs(p.u - 1) < 1e-6 && Math.abs(q.u - 1) < 1e-6));
});

test('bryła z dwustronnych trójkątów też jest wypełniona', () => {
    const points = box(0, 1, 0, 1, -1, 1), both = [...points];
    for (let i = 0; i < points.length; i += 9) both.push(...points.slice(i, i + 3), ...points.slice(i + 6, i + 9), ...points.slice(i + 3, i + 6));
    near(area(fillsOf(both)), 1);
});

test('wysokość nad podłogą kończy się na najbliższej bryle', () => {
    const fills = [...fillsOf(box(0, 5, 2.7, 3, -1, 1)), ...fillsOf(box(0, 5, 5, 5.3, -1, 1))];
    near(clearAbove(fills, 2, 0), 2.7);
    near(clearAbove(fills, 2, 3), 2);
    assert.equal(clearAbove(fills, 2, 2.8), 0);
    assert.equal(clearAbove(fills, 7, 0), Infinity);
});

test('pokój pod skosem: najniżej przy ścianie, 1,90 m od właściwego miejsca', () => {
    const roof = [{ u0: 0, u1: 4, b0: 1, b1: 5, t0: 1.4, t1: 5.4 }, { u0: 4, u1: 8, b0: 5, b1: 1, t0: 5.4, t1: 1.4 }];
    const [room, ...rest] = roomHeights(roof, [0.5, 8], 0);
    assert.equal(rest.length, 0);
    assert.ok(room.isSloped);
    near(room.high.h, 5, 1e-3); near(room.high.u, 4, 1e-3); near(room.low.h, 1, 1e-3);
    assert.equal(room.usable.length, 1);
    near(room.usable[0][0], 0.9, 1e-3); near(room.usable[0][1], 7.1, 1e-3);
});

test('pustka dzieli pokój na część pod stropem i część otwartą do dachu', () => {
    const fills = [{ u0: 0, u1: 3, b0: 2.75, b1: 2.75, t0: 3.2, t1: 3.2 }, { u0: 0, u1: 8, b0: 6, b1: 6, t0: 6.3, t1: 6.3 }];
    const parts = roomHeights(fills, [0, 8], 0);
    assert.deepEqual(parts.map(p => [p.u0, p.u1, Number(p.low.h.toFixed(2)), p.isSloped]), [[0, 3, 2.75, false], [3, 8, 6, false]]);
    // Na piętrze podłoga jest tylko tam, gdzie strop
    const upper = roomHeights(fills, [0, 8], 3.2, [fills[0]]);
    assert.deepEqual(upper.map(p => [p.u0, p.u1]), [[0, 3]]);
});

test('linia przecina pokój w kształcie litery U w dwóch miejscach', () => {
    const outline = [[0, 0], [9, 0], [9, 6], [6, 6], [6, 3], [3, 3], [3, 6], [0, 6]];
    const spans = outlineSpans(sectionFrame(section), outline);
    assert.deepEqual(spans.map(s => s.map(v => Math.round(v * 100) / 100)), [[0, 3], [6, 9]]);
});

test('przesunięcie i odwrócenie przekroju', () => {
    const moved = moveSection(section, 1.5);
    assert.deepEqual([moved.a, moved.b], [{ x: 0, z: 3.5 }, { x: 10, z: 3.5 }]);
    const flipped = flipSection({ ...section, dimensions: [{ id: 'd', a: { u: 1, y: 0 }, b: { u: 4, y: 0 }, offset: 0.5 }] });
    near(sectionFrame(flipped).look.z, 1);
    assert.deepEqual(flipped.dimensions, [{ id: 'd', a: { u: 6, y: 0 }, b: { u: 9, y: 0 }, offset: 0.5 }]);
    // Wymiar trzyma się tych samych punktów domu
    const before = fromSection(sectionFrame(section), { u: 1 }), after = fromSection(sectionFrame(flipped), { u: 9 });
    near(before.x, after.x); near(before.z, after.z);
});

test('zakres, nazwy i prostowanie linii', () => {
    assert.deepEqual(sectionSpan(section, [{ x: -2, z: 0 }, { x: 7, z: 9 }], 0.5), [-2.5, 7.5]);
    assert.equal(nextSectionName([{ name: 'A' }, { name: 'C' }]), 'B');
    assert.deepEqual(straightEnd({ x: 0, z: 0 }, { x: 5, z: 0.6 }), { x: 5, z: 0 });
    assert.deepEqual(straightEnd({ x: 0, z: 0 }, { x: 5, z: 0.6 }, true), { x: 5, z: 0.6 });
    assert.deepEqual(straightEnd({ x: 0, z: 0 }, { x: 5, z: 4 }), { x: 5, z: 4 });
});

test('poziomy podłóg, okapu i kalenicy; dach za plecami się nie liczy', () => {
    const floors = [{ name: 'Parter', elevationY: 0 }, { name: 'Piętro', elevationY: 3.24 }];
    const roof = { type: 'GABLE', x0: 0, x1: 10, z0: 0, z1: 8, ridge: 'X', pitch: 45, eave: 4.97, thickness: 0.3 };
    const behind = { ...roof, z0: 6, z1: 9, eave: 2 };
    assert.deepEqual(sectionLevels(section, floors, [roof, { ...roof }, behind]).map(l => [l.name, formatLevel(l.y)]),
        [['Parter', '±0,00'], ['Piętro', '+3,24'], ['Okap', '+4,97'], ['Kalenica', '+8,97']]);
    assert.equal(formatLevel(-2.5), '−2,50');
    assert.deepEqual(sectionLevels(section, floors, [], -0.3).map(l => l.name), ['Teren', 'Parter', 'Piętro']);
});

test('opisy poziomów nie nachodzą na siebie', () => {
    const ys = spreadLabels([0, 3, 3.1, 3.2, 9], 0.3);
    ys.slice(1).forEach((y, i) => assert.ok(y - ys[i] >= 0.3 - 1e-9));
    near(ys[2], 3.1); near(ys[0], 0); near(ys[4], 9);
});

test('poziomy obniżonych pokoi stają przy przekroju obok kondygnacji', () => {
    const section = { a: { x: 0, z: 0 }, b: { x: 5, z: 0 } }, floors = [{ elevationY: 0, name: 'Parter' }];
    assert.deepEqual(sectionLevels(section, floors, [], -0.25, [{ y: -0.15, name: 'Garaż' }, { y: -0.15, name: 'Kotłownia' }]).map(l => [l.y, l.name]),
        [[-0.25, 'Teren'], [-0.15, 'Garaż, Kotłownia'], [0, 'Parter']]);
});
