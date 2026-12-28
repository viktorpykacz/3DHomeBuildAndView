import test from 'node:test';
import assert from 'node:assert/strict';
import { flipFor, movingSide, SHAPES, STYLES, clipOutline, leavesOf, openingOutline, shapeBottom, shapeOf, styleOf } from '../StandaloneApp/wwwroot/joinery.js';

const near = (a, b, eps = 1e-4) => assert.ok(Math.abs(a - b) <= eps, `${a} != ${b}`);

/** Pole ze znakiem w układzie (u, y): dodatnie dla orientacji przeciwnej do ruchu wskazówek zegara. */
const signedArea = poly => poly.reduce((s, p, i) => {
    const q = poly[(i + 1) % poly.length];
    return s + p.u * q.y - q.u * p.y;
}, 0) / 2;

/** Sprawdza ścisłą wypukłość i orientację CCW oraz zaokrąglenie do 4 miejsc. */
function assertConvexCcw(poly) {
    assert.ok(poly.length >= 3);
    assert.ok(signedArea(poly) > 0, 'wielokąt musi być skierowany przeciwnie do ruchu wskazówek zegara');
    for (let i = 0; i < poly.length; i++) {
        const a = poly[i], b = poly[(i + 1) % poly.length], c = poly[(i + 2) % poly.length];
        assert.equal(a.u, Math.round(a.u * 10000) / 10000);
        assert.equal(a.y, Math.round(a.y * 10000) / 10000);
        assert.ok(Math.hypot(b.u - a.u, b.y - a.y) > 1e-5, `duplikat wierzchołka ${i}`);
        const cross = (b.u - a.u) * (c.y - b.y) - (b.y - a.y) * (c.u - b.u);
        assert.ok(cross > 0, `brak wypukłości w wierzchołku ${(i + 1) % poly.length}: cross=${cross}`);
    }
}

test('STYLES i SHAPES zawierają wymagane nazwy po polsku', () => {
    assert.deepEqual(STYLES, {
        WINDOW: { FIXED: 'Stałe', SINGLE: 'Jednoskrzydłowe', DOUBLE: 'Dwuskrzydłowe', TRIPLE: 'Trójdzielne', SLIDING: 'Przesuwne', HS: 'Przesuwne HS (jedno stałe)' },
        DOOR: { DOUBLE: 'Dwuskrzydłowe', SLIDING: 'Przesuwne', GLASS: 'Przeszklone' }
    });
    assert.deepEqual(SHAPES, {
        WINDOW: { ARCH: 'Łukowe', ROUND: 'Okrągłe' },
        DOOR: { ARCH: 'Łukowe' }
    });
});

test('styleOf i shapeOf: walidacja względem typu oraz blokada dla balconyDoor i knee', () => {
    for (const s of ['FIXED', 'SINGLE', 'DOUBLE', 'TRIPLE', 'SLIDING', 'HS']) {
        assert.equal(styleOf({ type: 'WINDOW', style: s }), s);
    }
    assert.equal(styleOf({ type: 'WINDOW', style: 'GLASS' }), null);
    assert.equal(styleOf({ type: 'WINDOW' }), null);

    for (const s of ['DOUBLE', 'SLIDING', 'GLASS']) {
        assert.equal(styleOf({ type: 'DOOR', style: s }), s);
    }
    assert.equal(styleOf({ type: 'DOOR', style: 'SINGLE' }), null);
    assert.equal(styleOf({ type: 'DOOR', style: 'FIXED' }), null);
    assert.equal(styleOf({ type: 'GARAGE_DOOR', style: 'DOUBLE' }), null);
    assert.equal(styleOf({ type: 'WINDOW', style: 'toString' }), null);

    assert.equal(shapeOf({ type: 'WINDOW', shape: 'ARCH' }), 'ARCH');
    assert.equal(shapeOf({ type: 'WINDOW', shape: 'ROUND' }), 'ROUND');
    assert.equal(shapeOf({ type: 'DOOR', shape: 'ARCH' }), 'ARCH');
    assert.equal(shapeOf({ type: 'DOOR', shape: 'ROUND' }), null);
    assert.equal(shapeOf({ type: 'GARAGE_DOOR', shape: 'ARCH' }), null);
    assert.equal(shapeOf(null), null);

    // Okno balkonowe i kolankowe ignorują style i shape
    assert.equal(styleOf({ type: 'WINDOW', style: 'DOUBLE', balconyDoor: true }), null);
    assert.equal(shapeOf({ type: 'WINDOW', shape: 'ARCH', balconyDoor: true }), null);
    assert.equal(styleOf({ type: 'WINDOW', style: 'SINGLE', knee: 1.2 }), null);
    assert.equal(shapeOf({ type: 'WINDOW', shape: 'ROUND', knee: 1.2 }), null);
});

test('ruchome skrzydło HS: strona widziana ze środka i jej zmiana', () => {
    const hs = { type: 'WINDOW', style: 'HS' };
    // flip mówi, które skrzydło jeździ wzdłuż ściany; ze środka strona zależy od tego, po której stronie ściany jest pokój
    assert.equal(movingSide(hs, 1), 'LEFT');
    assert.equal(movingSide({ ...hs, flip: true }, 1), 'RIGHT');
    assert.equal(movingSide(hs, -1), 'RIGHT');
    assert.equal(movingSide({ ...hs, flip: true }, -1), 'LEFT');
    for (const inside of [1, -1]) for (const side of ['LEFT', 'RIGHT']) assert.equal(movingSide({ ...hs, flip: flipFor(side, inside) }, inside), side);
    assert.deepEqual(leavesOf(hs, 3), []);
    assert.equal(styleOf({ type: 'DOOR', style: 'HS' }), null);
});

test('leavesOf: równe i przylegające skrzydła dla każdego stylu', () => {
    assert.deepEqual(leavesOf({ type: 'WINDOW' }, 1.2), []);
    assert.deepEqual(leavesOf({ type: 'WINDOW', style: 'SLIDING' }, 1.8), []);
    assert.deepEqual(leavesOf({ type: 'DOOR', style: 'SLIDING' }, 0.9), []);
    assert.deepEqual(leavesOf({ type: 'WINDOW', style: 'DOUBLE', balconyDoor: true }, 1.6), []);

    assert.deepEqual(leavesOf({ type: 'WINDOW', style: 'FIXED' }, 1.2), [
        { x0: -0.6, x1: 0.6, hinge: 0, opens: false }
    ]);

    assert.deepEqual(leavesOf({ type: 'WINDOW', style: 'SINGLE', flip: false }, 1.0), [
        { x0: -0.5, x1: 0.5, hinge: -1, opens: true }
    ]);
    assert.deepEqual(leavesOf({ type: 'WINDOW', style: 'SINGLE', flip: true }, 1.0), [
        { x0: -0.5, x1: 0.5, hinge: 1, opens: true }
    ]);
    assert.deepEqual(leavesOf({ type: 'DOOR', style: 'GLASS', flip: true }, 0.8), [
        { x0: -0.4, x1: 0.4, hinge: 1, opens: true }
    ]);

    const dbl = leavesOf({ type: 'DOOR', style: 'DOUBLE', flip: true }, 1.6);
    assert.deepEqual(dbl, [
        { x0: -0.8, x1: 0, hinge: -1, opens: true },
        { x0: 0, x1: 0.8, hinge: 1, opens: true }
    ]);

    const trp = leavesOf({ type: 'WINDOW', style: 'TRIPLE' }, 1.8);
    assert.equal(trp.length, 3);
    near(trp[0].x0, -0.9, 1e-9);
    assert.equal(trp[0].x1, trp[1].x0);
    assert.equal(trp[1].x1, trp[2].x0);
    near(trp[2].x1, 0.9, 1e-9);
    near(trp[0].x1 - trp[0].x0, 0.6, 1e-9);
    near(trp[1].x1 - trp[1].x0, 0.6, 1e-9);
    near(trp[2].x1 - trp[2].x0, 0.6, 1e-9);
    assert.deepEqual(trp.map(l => [l.hinge, l.opens]), [[-1, true], [0, false], [1, true]]);
});

test('openingOutline ARCH: wypukłość, orientacja CCW, pierwszy punkt lewy dolny i skrajne proporcje', () => {
    assert.equal(openingOutline({ type: 'WINDOW', dist: 2, width: 1.2, height: 1.5, sill: 0.9 }), null);
    assert.equal(openingOutline({ type: 'DOOR', shape: 'ROUND', dist: 2, width: 1, height: 2, sill: 0 }), null);
    assert.equal(openingOutline({ type: 'WINDOW', shape: 'ARCH', balconyDoor: true, dist: 2, width: 1.2, height: 2.2, sill: 0 }), null);

    // Wąskie i wysokie okno łukowe (r = width/2 = 0.5, boki pionowe do 0.9 + 1.8 - 0.5 = 2.2)
    const tall = openingOutline({ type: 'WINDOW', shape: 'ARCH', dist: 3, width: 1, height: 1.8, sill: 0.9 }, 16);
    assert.equal(tall.length, 19);
    assertConvexCcw(tall);
    assert.deepEqual(tall[0], { u: 2.5, y: 0.9 });
    assert.deepEqual(tall[1], { u: 3.5, y: 0.9 });
    assert.deepEqual(tall[2], { u: 3.5, y: 2.2 });
    assert.deepEqual(tall.at(-1), { u: 2.5, y: 2.2 });
    assert.equal(Math.min(...tall.map(p => p.u)), 2.5);
    assert.equal(Math.max(...tall.map(p => p.u)), 3.5);
    assert.equal(Math.min(...tall.map(p => p.y)), 0.9);
    assert.equal(Math.max(...tall.map(p => p.y)), 2.7);

    // Szerokie i niskie okno łukowe (width > height -> r = height/2 = 0.3, półelipsa 1.2 x 0.3 nad bokami 0.3)
    const wide = openingOutline({ type: 'WINDOW', shape: 'ARCH', dist: 2, width: 2.4, height: 0.6, sill: 1.1 }, 12);
    assert.equal(wide.length, 15);
    assertConvexCcw(wide);
    assert.deepEqual(wide[0], { u: 0.8, y: 1.1 });
    assert.deepEqual(wide[2], { u: 3.2, y: 1.4 });
    assert.deepEqual(wide.at(-1), { u: 0.8, y: 1.4 });
    assert.equal(Math.max(...wide.map(p => p.y)), 1.7);

    // Drzwi łukowe bez podanego sill (domyślnie 0) i kwadratowe proporcje
    const door = openingOutline({ type: 'DOOR', shape: 'ARCH', dist: 1.5, width: 1.2, height: 1.2 }, 8);
    assert.equal(door.length, 11);
    assertConvexCcw(door);
    assert.deepEqual(door[0], { u: 0.9, y: 0 });
    assert.equal(Math.max(...door.map(p => p.y)), 1.2);
});

test('openingOutline ROUND: 2 * segments punktów, pierwszy najniższy, wypukłość i elipsa', () => {
    const circle = openingOutline({ type: 'WINDOW', shape: 'ROUND', dist: 4, width: 1.2, height: 1.2, sill: 1.0 });
    assert.equal(circle.length, 32);
    assertConvexCcw(circle);
    assert.deepEqual(circle[0], { u: 4, y: 1 });
    assert.equal(Math.min(...circle.map(p => p.y)), 1);
    assert.equal(Math.max(...circle.map(p => p.y)), 2.2);
    assert.equal(Math.min(...circle.map(p => p.u)), 3.4);
    assert.equal(Math.max(...circle.map(p => p.u)), 4.6);

    // Elipsa z nieparzystą liczbą segmentów
    const ellipse = openingOutline({ type: 'WINDOW', shape: 'ROUND', dist: 1.25, width: 1.6, height: 0.8, sill: 0.75 }, 7);
    assert.equal(ellipse.length, 14);
    assertConvexCcw(ellipse);
    assert.deepEqual(ellipse[0], { u: 1.25, y: 0.75 });
    assert.ok(ellipse.slice(1).every(p => p.y > ellipse[0].y));
    assert.deepEqual(ellipse[7], { u: 1.25, y: 1.55 });
});

test('shapeBottom: dolna krawędź wielokąta i Infinity poza zakresem', () => {
    const arch = openingOutline({ type: 'WINDOW', shape: 'ARCH', dist: 2, width: 1, height: 1.5, sill: 0.85 });
    near(shapeBottom(arch, 1.5), 0.85);
    near(shapeBottom(arch, 2.0), 0.85);
    near(shapeBottom(arch, 2.5), 0.85);
    assert.equal(shapeBottom(arch, 1.49), Infinity);
    assert.equal(shapeBottom(arch, 2.51), Infinity);

    const round = openingOutline({ type: 'WINDOW', shape: 'ROUND', dist: 2, width: 1, height: 1, sill: 1 }, 32);
    near(shapeBottom(round, 2), 1, 1e-3);
    near(shapeBottom(round, 1.5), 1.5, 1e-3);
    near(shapeBottom(round, 2.5), 1.5, 1e-3);
    near(shapeBottom(round, 1.7), 1.1, 2e-3); // 1.5 - sqrt(0.5^2 - 0.3^2) = 1.1
    assert.equal(shapeBottom(round, 1.49), Infinity);
    assert.equal(shapeBottom(round, 2.51), Infinity);
    assert.equal(shapeBottom([], 0), Infinity);
});

test('clipOutline przycina obrys skrzydła do pasa w poziomie', () => {
    const square = [{ u: -1, y: 0 }, { u: 1, y: 0 }, { u: 1, y: 2 }, { u: 0, y: 3 }, { u: -1, y: 2 }];
    assert.deepEqual(clipOutline(square, -1, 0), [{ u: -1, y: 0 }, { u: 0, y: 0 }, { u: 0, y: 3 }, { u: -1, y: 2 }]);
    assert.deepEqual(clipOutline(square, -2, 2), square);
});
