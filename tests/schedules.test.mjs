import test from 'node:test';
import assert from 'node:assert/strict';
import { joinerySchedule, joineryTableRows } from '../StandaloneApp/wwwroot/schedules.js';

const W = (id, width, height, sill, floor = 'Parter', extra = {}) => ({ id, type: 'WINDOW', width, height, sill, floor, ...extra });
const D = (id, width, height = 2.05, floor = 'Parter') => ({ id, type: 'DOOR', width, height, sill: 0, floor });

test('jednakowe okna mają jeden symbol i liczbę sztuk', () => {
    const { rows, marks } = joinerySchedule([W('a', 1.2, 1.5, 0.9), W('b', 1.2, 1.5, 0.9, 'Piętro'), W('c', 0.6, 0.6, 1.5)]);
    assert.equal(rows.length, 2);
    assert.deepEqual(rows[0], { mark: 'O1', kind: 'okno', width: 120, height: 150, sill: 90, count: 2, floors: ['Parter', 'Piętro'] });
    assert.equal(marks.get('b'), 'O1');
    assert.equal(marks.get('c'), 'O2');
});

test('inny parapet to inna pozycja, drzwi bez parapetu', () => {
    const { rows } = joinerySchedule([W('a', 1.2, 1.5, 0.9), W('b', 1.2, 1.5, 0.85), D('d', 0.9), D('e', 0.8), D('f', 0.9)]);
    assert.deepEqual(rows.map(r => r.mark), ['O1', 'O2', 'D1', 'D2']);
    assert.equal(rows[2].count, 2);
    assert.equal(rows[2].sill, null);
    assert.deepEqual(joineryTableRows(rows)[2], ['D1', 'drzwi', '90×205', '–', '2', 'Parter']);
});

test('drzwi balkonowe i brama osobno, kolejność okna → drzwi → bramy', () => {
    const { rows } = joinerySchedule([
        { id: 'g', type: 'GARAGE_DOOR', width: 2.5, height: 2.1, sill: 0, floor: 'Parter' },
        D('d', 0.9), W('b', 0.9, 2.2, 0, 'Piętro', { balconyDoor: true }), W('w', 1.5, 1.5, 0.9)
    ]);
    assert.deepEqual(rows.map(r => `${r.mark} ${r.kind}`), ['O1 drzwi balkonowe', 'O2 okno', 'D1 drzwi', 'B1 brama garażowa']);
});

test('pusta lista', () => {
    assert.deepEqual(joinerySchedule([]).rows, []);
});

test('style i kształty stolarki tworzą osobne opisy oraz oznaczenia', async () => {
    const { joineryKind } = await import('../StandaloneApp/wwwroot/schedules.js');
    assert.equal(joineryKind(W('a', 1.2, 1.5, 0.9, 'Parter', { style: 'FIXED' })), 'okno stałe');
    assert.equal(joineryKind(W('a', 1.2, 1.5, 0.9, 'Parter', { style: 'SINGLE' })), 'okno jednoskrzydłowe');
    assert.equal(joineryKind(W('a', 1.2, 1.5, 0.9, 'Parter', { style: 'DOUBLE' })), 'okno dwuskrzydłowe');
    assert.equal(joineryKind(W('a', 1.2, 1.5, 0.9, 'Parter', { style: 'TRIPLE' })), 'okno trójdzielne');
    assert.equal(joineryKind(W('a', 1.2, 1.5, 0.9, 'Parter', { style: 'SLIDING' })), 'okno przesuwne');
    const hs = moving => W('a', 5, 2.6, 0, 'Parter', { style: 'HS', moving });
    assert.equal(joineryKind(hs('LEFT')), 'okno HS, ruchome lewe (od środka)');
    assert.equal(joineryKind(hs('RIGHT')), 'okno HS, ruchome prawe (od środka)');
    assert.equal(joineryKind({ ...D('d', 1.6), style: 'DOUBLE' }), 'drzwi dwuskrzydłowe');
    assert.equal(joineryKind({ ...D('d', 0.9), style: 'SLIDING' }), 'drzwi przesuwne');
    assert.equal(joineryKind({ ...D('d', 0.9), style: 'GLASS' }), 'drzwi przeszklone');
    assert.equal(joineryKind(W('a', 1.2, 1.5, 0.9, 'Parter', { shape: 'ARCH' })), 'okno, łukowe');
    assert.equal(joineryKind(W('a', 1.0, 1.0, 1.0, 'Parter', { shape: 'ROUND' })), 'okno, okrągłe');
    assert.equal(joineryKind({ ...D('d', 0.9), style: 'GLASS', shape: 'ARCH' }), 'drzwi przeszklone, łukowe');
    assert.equal(joineryKind(W('b', 0.9, 2.2, 0, 'Parter', { balconyDoor: true, style: 'DOUBLE', shape: 'ARCH' })), 'drzwi balkonowe');

    const { rows } = joinerySchedule([
        W('w1', 1.2, 1.5, 0.9),
        W('w2', 1.2, 1.5, 0.9, 'Parter', { style: 'FIXED' }),
        W('w3', 1.2, 1.5, 0.9, 'Parter', { shape: 'ARCH' }),
        { ...D('d1', 0.9), style: 'SLIDING' },
        { ...D('d2', 0.9), style: 'GLASS', shape: 'ARCH' }
    ]);
    assert.equal(rows.length, 5);
    assert.deepEqual(rows.map(r => r.mark), ['O1', 'O2', 'O3', 'D1', 'D2']);
});
