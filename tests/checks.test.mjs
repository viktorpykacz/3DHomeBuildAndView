import test from 'node:test';
import assert from 'node:assert/strict';
import { checkDoors, checkRooms, checkSwings, isHabitable, rectsOverlap } from '../StandaloneApp/wwwroot/checks.js';

test('doświetlenie 1:8 tylko w pomieszczeniach na pobyt ludzi', () => {
    const issues = checkRooms([
        { key: 'a', name: 'Salon', area: 30, glass: 3, height: 2.7 },   // 1:10
        { key: 'b', name: 'Sypialnia', area: 12, glass: 1.5, height: 2.7 }, // 1:8
        { key: 'c', name: 'Łazienka', area: 6, glass: 0, height: 2.7 },
        { key: 'd', name: 'Gabinet', area: 9, glass: 0, height: 2.4 }
    ]);
    assert.deepEqual(issues.map(i => `${i.key} ${i.kind}`), ['a DAYLIGHT', 'd DAYLIGHT', 'd HEIGHT']);
    assert.ok(issues[0].message.includes('1:10'));
    assert.equal(isHabitable('Korytarz'), false);
    assert.equal(isHabitable('Pokój 1'), true);
});

test('szerokości drzwi: wejściowe, do łazienki, do pokoju', () => {
    const issues = checkDoors([
        { key: 'e', width: 0.9, isEntrance: true, rooms: ['Hol'] },
        { key: 'f', width: 0.8, isEntrance: true, rooms: ['Hol'] },
        { key: 'g', width: 0.7, rooms: ['Łazienka', 'Korytarz'] },
        { key: 'h', width: 0.7, rooms: ['Sypialnia', 'Korytarz'] }
    ]);
    assert.deepEqual(issues.map(i => i.key), ['f', 'h']);
    assert.ok(issues[1].message.includes('80 cm'));
});

test('prostokąty obrócone: nakładanie i styk', () => {
    const a = { cx: 0, cz: 0, w: 1, d: 1 };
    assert.equal(rectsOverlap(a, { cx: 0.9, cz: 0, w: 1, d: 1 }), true);
    assert.equal(rectsOverlap(a, { cx: 1, cz: 0, w: 1, d: 1 }), false); // styk
    assert.equal(rectsOverlap(a, { cx: 1.2, cz: 1.2, w: 1, d: 1, angle: Math.PI / 4 }), false);
    assert.equal(rectsOverlap(a, { cx: 1.1, cz: 0, w: 1, d: 1, angle: Math.PI / 4 }), true);
});

test('mebel w polu otwierania drzwi', () => {
    const swing = [{ key: 'door', rect: { cx: 0, cz: 0.45, w: 0.9, d: 0.9 } }];
    const issues = checkSwings(swing, [{ key: 'szafa', name: 'Szafa', rect: { cx: 0.6, cz: 0.6, w: 0.6, d: 0.6 } }, { key: 'stol', name: 'Stół', rect: { cx: 3, cz: 3, w: 1, d: 1 } }]);
    assert.deepEqual(issues.map(i => i.key), ['szafa']);
});
