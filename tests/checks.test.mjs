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

test('miejsce przed frontem szafy', async () => {
    const { checkFronts } = await import('../StandaloneApp/wwwroot/checks.js');
    const wardrobe = { key: 'w', name: 'Szafa', rect: { cx: 0, cz: 0.3, w: 1.5, d: 0.6, angle: 0 } }; // front na z = 0.6
    const bed = z => ({ key: 'b', rect: { cx: 0, cz: z, w: 1.6, d: 2, angle: 0 } });
    assert.equal(checkFronts([wardrobe], [wardrobe, bed(0.6 + 0.4 + 1)]).length, 1, '40 cm');
    assert.equal(checkFronts([wardrobe], [wardrobe, bed(0.6 + 0.7 + 1)]).length, 0, '70 cm');
    assert.equal(checkFronts([wardrobe], [wardrobe]).length, 0, 'nic przed');
    // Obrócona o 90°: front w stronę +x
    const turned = { key: 't', name: 'Komoda', rect: { cx: 0.25, cz: 0, w: 1, d: 0.5, angle: Math.PI / 2 } };
    assert.equal(checkFronts([turned], [{ key: 'x', rect: { cx: 0.5 + 0.3 + 0.5, cz: 0, w: 1, d: 2 } }]).length, 1);
});

test('mebel przy oknie i trójkąt roboczy kuchni', async () => {
    const { checkWindows, checkKitchens } = await import('../StandaloneApp/wwwroot/checks.js');
    const win = { key: 'o', a: { x: -0.6, z: 0 }, b: { x: 0.6, z: 0 }, sill: 0.9, top: 2.4, reach: 0.12 + 0.3 };
    const piece = (h, z = 0.12 + 0.3) => ({ key: 'm', name: 'Regał', rect: { cx: 0, cz: z, w: 0.9, d: 0.35 }, y0: 0, y1: h });
    assert.equal(checkWindows([win], [piece(2)]).length, 1);
    assert.equal(checkWindows([win], [piece(0.85)]).length, 0, 'niższy niż parapet');
    assert.equal(checkWindows([win], [piece(2, 1.5)]).length, 0, 'daleko od okna');
    const ok = { key: 'k', name: 'Kuchnia', sink: { x: 0, z: 0 }, hob: { x: 1.8, z: 0 }, fridge: { x: 0.9, z: 2 } };
    assert.equal(checkKitchens([ok]).length, 0);
    const far = checkKitchens([{ ...ok, fridge: { x: 5, z: 0 } }]);
    assert.equal(far.length, 1);
    assert.ok(far[0].message.includes('lodówka–zlew 5,00 m'));
});
