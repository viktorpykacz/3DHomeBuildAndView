import test from 'node:test';
import assert from 'node:assert/strict';
import { bandBoxes, claddingBoxes, claddingArea, sizeOf, RELIEF } from '../StandaloneApp/wwwroot/cladding.js';

const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} ≠ ${b}`);

test('sizeOf: rozmiary z katalogu w metrach', () => {
    assert.deepEqual(sizeOf('6'), [0.06]);
    assert.deepEqual(sizeOf('60x120'), [0.6, 1.2]);
    assert.deepEqual(sizeOf(''), []);
});

test('lamele pionowe: szerokość, szczelina i liczba', () => {
    const boxes = claddingBoxes({ kind: 'SLATS', u0: 0, u1: 1, y0: 0, y1: 2, size: '6' });
    // krok 8 cm: 0, 0.08, ... 0.96 → 13 lameli, ostatnia ucięta do 4 cm
    assert.equal(boxes.length, 13);
    near(boxes[0].u1 - boxes[0].u0, 0.06);
    near(boxes[1].u0, 0.08);
    near(boxes.at(-1).u1, 1);
    assert.ok(boxes.every(b => b.y0 === 0 && b.y1 === 2 && b.depth === RELIEF.SLATS.depth));
});

test('lamele poziome biegną wzdłuż ściany', () => {
    const boxes = claddingBoxes({ kind: 'SLATS', u0: 0, u1: 3, y0: 0, y1: 0.5, size: '8', vertical: false });
    assert.ok(boxes.every(b => b.u0 === 0 && b.u1 === 3));
    near(boxes[0].y1 - boxes[0].y0, 0.08);
});

test('otwór wycina lamele', () => {
    const hole = { u0: 0.3, u1: 0.7, y0: 0.8, y1: 1.6 };
    const boxes = claddingBoxes({ kind: 'SLATS', u0: 0, u1: 1, y0: 0, y1: 2, size: '6', holes: [hole] });
    for (const b of boxes) {
        const overlaps = b.u0 < hole.u1 - 1e-6 && b.u1 > hole.u0 + 1e-6 && b.y0 < hole.y1 - 1e-6 && b.y1 > hole.y0 + 1e-6;
        assert.ok(!overlaps, JSON.stringify(b));
    }
    // lamela nad i pod oknem zostaje
    assert.ok(boxes.some(b => b.u0 >= 0.3 && b.u1 <= 0.7 && b.y1 <= 0.8));
    assert.ok(boxes.some(b => b.u0 >= 0.3 && b.u1 <= 0.7 && b.y0 >= 1.6));
});

test('blacha na rąbek: żebra co szerokość arkusza', () => {
    const boxes = claddingBoxes({ kind: 'SEAM', u0: 0, u1: 2, y0: 0, y1: 3, size: '50' });
    assert.equal(boxes.length, 3);
    near((boxes[0].u0 + boxes[0].u1) / 2, 0.5);
    near(boxes[0].u1 - boxes[0].u0, RELIEF.SEAM.rib);
});

test('płyty: siatka z fugą, dłuższy bok pionowo', () => {
    const boxes = claddingBoxes({ kind: 'PANELS', u0: 0, u1: 1.2, y0: 0, y1: 2.4, size: '60x120' });
    assert.equal(boxes.length, 4);
    near(boxes[0].u1 - boxes[0].u0, 0.6 - RELIEF.PANELS.joint);
    near(boxes[0].y1 - boxes[0].y0, 1.2 - RELIEF.PANELS.joint);
});

test('górna krawędź pod skosem przycina elementy', () => {
    const boxes = claddingBoxes({ kind: 'SLATS', u0: 0, u1: 2, y0: 0, y1: 5, size: '6', top: u => 2 + u });
    assert.ok(boxes.every(b => b.y1 <= 2 + b.u0 + 1e-9));
    near(boxes[0].y1, 2);
});

test('pole okładziny bez otworu', () => {
    near(claddingArea({ u0: 0, u1: 4, y0: 0, y1: 3, holes: [{ u0: 1, u1: 2, y0: 1, y1: 2 }] }), 11);
});

test('nieznany rodzaj i pusty prostokąt', () => {
    assert.deepEqual(claddingBoxes({ kind: 'X', u0: 0, u1: 1, y0: 0, y1: 1 }), []);
    assert.deepEqual(claddingBoxes({ kind: 'SLATS', u0: 0, u1: 0, y0: 0, y1: 1 }), []);
});

test('boniowanie: poziome pasy na całą szerokość z bruzdą, przerwa na okno', () => {
    const boxes = claddingBoxes({ kind: 'RUSTIC', u0: 0, u1: 4, y0: 0, y1: 0.9, size: '30' });
    assert.equal(boxes.length, 3);
    assert.ok(boxes.every(b => b.u0 === 0 && b.u1 === 4 && b.depth === RELIEF.RUSTIC.depth));
    assert.ok(Math.abs(boxes[1].y0 - (0.3 + RELIEF.RUSTIC.joint / 2)) < 1e-9);
    const cut = claddingBoxes({ kind: 'RUSTIC', u0: 0, u1: 4, y0: 0, y1: 0.9, size: '30', holes: [{ u0: 1, u1: 2, y0: 0.4, y1: 2 }] });
    assert.ok(cut.every(b => b.u1 <= 1 + 1e-9 || b.u0 >= 2 - 1e-9 || b.y1 <= 0.4 + 1e-9));
});

test('gzyms: pas z przerwą na drzwi balkonowe', () => {
    const boxes = bandBoxes({ u0: 0, u1: 6, y0: -0.1, y1: 0.1, depth: 0.05, holes: [{ u0: 2, u1: 3, y0: 0, y1: 2.1 }] });
    const area = boxes.reduce((s, b) => s + (b.u1 - b.u0) * (b.y1 - b.y0), 0);
    assert.ok(Math.abs(area - (6 * 0.2 - 1 * 0.1)) < 1e-9);
    assert.deepEqual(bandBoxes({ u0: 0, u1: 0.005, y0: 0, y1: 1, depth: 0.05 }), []);
});

test('wspólny początek wzoru: dwa sąsiednie pola dają ten sam rytm co jedno', () => {
    const cuts = (list, axis) => [...new Set(list.flatMap(b => [b[axis + '0'], b[axis + '1']]).map(v => Math.round(v * 1000)))].sort((a, b) => a - b);
    const origin = { u: 0, y: 0 };
    for (const [kind, size, vertical] of [['SLATS', '6', true], ['SLATS', '6', false], ['SEAM', '50', true], ['SEAM', '50', false], ['PANELS', '60x120', true], ['RUSTIC', '30', true]]) {
        const one = claddingBoxes({ kind, size, vertical, u0: 0, u1: 5, y0: 0, y1: 5, origin });
        const two = [[0, 2.13], [2.13, 5]].flatMap(([u0, u1]) => [[0, 3.24], [3.24, 5]].flatMap(([y0, y1]) => claddingBoxes({ kind, size, vertical, u0, u1, y0, y1, origin })));
        for (const [axis, cut] of [['u', 2130], ['y', 3240]]) {
            const extra = cuts(two, axis).filter(v => !cuts(one, axis).some(o => Math.abs(o - v) <= 1));
            assert.deepEqual(extra.filter(v => Math.abs(v - cut) > 13), [], `${kind} ${axis}`);
        }
    }
});

test('ściana biegnąca w przeciwną stronę ma lamele w tych samych miejscach', () => {
    const a = claddingBoxes({ kind: 'SLATS', size: '6', u0: 1, u1: 4, y0: 0, y1: 2, origin: { u: 0.03, y: 0 } });
    const b = claddingBoxes({ kind: 'SLATS', size: '6', u0: 6, u1: 9, y0: 0, y1: 2, origin: { u: 9.97, y: 0, reversed: true } }); // u' = 10 - u
    const key = list => list.map(r => [r.u0, r.u1].map(v => v.toFixed(4)).join()).sort();
    assert.deepEqual(key(b.map(r => ({ u0: 10 - r.u1, u1: 10 - r.u0 }))), key(a));
});
