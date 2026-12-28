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
    const beside = (cx, z = 0.12 + 0.175) => ({ ...piece(2.17, z), rect: { cx, cz: z, w: 0.6, d: 0.35 } });
    assert.equal(checkWindows([win], [beside(0.9)]).length, 0, 'szafka tuż obok okna go nie zasłania');
    assert.equal(checkWindows([win], [beside(1.0)]).length, 0, 'szafka 10 cm od okna');
    assert.equal(checkWindows([win], [beside(0.8)]).length, 1, 'szafka zachodzi 10 cm na okno');
    const turned = { ...win, a: { x: 0, z: -0.6 }, b: { x: 0, z: 0.6 } }; // okno w ścianie prostopadłej
    assert.equal(checkWindows([turned], [{ ...piece(2), rect: { cx: 0.3, cz: 0.9, w: 0.35, d: 0.6 } }]).length, 0);
    assert.equal(checkWindows([turned], [{ ...piece(2), rect: { cx: 0.3, cz: 0.5, w: 0.35, d: 0.6 } }]).length, 1);
    const ok = { key: 'k', name: 'Kuchnia', sink: { x: 0, z: 0 }, hob: { x: 1.8, z: 0 }, fridge: { x: 0.9, z: 2 } };
    assert.equal(checkKitchens([ok]).length, 0);
    const far = checkKitchens([{ ...ok, fridge: { x: 5, z: 0 } }]);
    assert.equal(far.length, 1);
    assert.ok(far[0].message.includes('lodówka–zlew 5,00 m'));
});

const room = (w, d, extra = []) => [ // pokój w x d między ścianami 10 cm
    { cx: w / 2, cz: -0.05, w: w + 0.2, d: 0.1 }, { cx: w / 2, cz: d + 0.05, w: w + 0.2, d: 0.1 },
    { cx: -0.05, cz: d / 2, w: 0.1, d: d + 0.2 }, { cx: w + 0.05, cz: d / 2, w: 0.1, d: d + 0.2 }, ...extra
];

test('szerokość przejścia od drzwi do mebla', async () => {
    const { checkPassages } = await import('../StandaloneApp/wwwroot/checks.js');
    const door = { key: 'd', name: 'do: Hol', x: 1.5, z: 0, nx: 0, nz: 1, width: 0.9 };
    const bed = { cx: 1.5, cz: 4, w: 1.6, d: 2 };
    // Przegroda z mebli w połowie pokoju zostawia przejście `gap` przy prawej ścianie
    const run = gap => checkPassages({ walls: room(3, 5), doors: [door], targets: [{ key: 'bed', name: 'Łóżko', rect: bed }], furniture: [bed, { cx: (3 - gap) / 2, cz: 2, w: 3 - gap, d: 0.4 }] });
    assert.deepEqual(run(0.8), []);
    assert.deepEqual(run(0.61), []);
    const [narrow, ...rest] = run(0.45);
    assert.equal(rest.length, 0);
    assert.equal(narrow.key, 'bed');
    assert.ok(Math.abs(narrow.width - 0.45) < 0.02, `${narrow.width}`);
    assert.ok(narrow.x > 2.5 && Math.abs(narrow.z - 2) < 0.35, 'miejsce przewężenia');
    assert.match(run(0)[0].message, /zastawiają/);
});

test('przejście między drzwiami i mebel przy cienkiej ścianie sąsiedniego pokoju', async () => {
    const { checkPassages } = await import('../StandaloneApp/wwwroot/checks.js');
    const doors = [{ key: 'a', name: 'na zewnątrz', x: 0.7, z: 0, nx: 0, nz: 1, width: 0.9 }, { key: 'b', name: 'do: Pokój', x: 0.7, z: 5, nx: 0, nz: -1, width: 0.9 }];
    const run = w => checkPassages({ walls: room(1.4, 5), doors, targets: [], furniture: [{ cx: w / 2, cz: 2.5, w, d: 1 }] });
    assert.deepEqual(run(0.55), []);
    const [issue] = run(0.75);
    assert.ok(Math.abs(issue.width - 0.65) < 0.02 && /między drzwiami/.test(issue.message));
    // Szafa w pokoju bez drzwi, za ścianą: droga nie prowadzi przez ścianę
    const wall = { cx: 1.5, cz: 2.5, w: 3.2, d: 0.1 }, chest = { cx: 1.5, cz: 2.8, w: 1, d: 0.4 };
    const door = { key: 'd', name: '', x: 1.5, z: 0, nx: 0, nz: 1, width: 0.9 };
    assert.deepEqual(checkPassages({ walls: room(3, 5, [wall]), doors: [door], targets: [{ key: 'c', name: 'Komoda', rect: chest }], furniture: [chest] }), []);
});

test('mebel zatrzymuje skrzydło okna otwierane do środka', async () => {
    const { checkSashes } = await import('../StandaloneApp/wwwroot/checks.js');
    const sash = { key: 'w', hinge: { x: 0, z: 0 }, along: [1, 0], inward: [0, 1], length: 0.6, sill: 0.9, top: 2.4 };
    const tap = (z, y1 = 1.2, x = 0.3) => ({ key: 't', name: 'Bateria', rect: { cx: x, cz: z, w: 0.04, d: 0.04 }, y0: 0.9, y1 });
    const [issue] = checkSashes([sash], [tap(0.3)]);
    assert.ok(issue.angle >= 40 && issue.angle <= 50, `${issue.angle}`);
    assert.equal(checkSashes([sash], [tap(0.3, 0.9)]).length, 0, 'niższa niż parapet');
    assert.equal(checkSashes([sash], [tap(0.7)]).length, 0, 'poza zasięgiem');
    assert.equal(checkSashes([sash], [tap(0.4, 1.2, 0)]).length, 0, 'skrzydło otwiera się do kąta prostego');
});

test('do mebla wystarczy dojść z jednej strony', async () => {
    const { checkPassages } = await import('../StandaloneApp/wwwroot/checks.js');
    // Szafa i komoda zostawiają 46 cm, dalej łóżko: do jego nóg prowadzi 46 cm, obok łóżka jest luźniej, ale za węższym przejściem
    const bed = { cx: 2.3, cz: 1, w: 1.6, d: 2 }, furniture = [bed, { cx: 0.79, cz: 2.58, w: 1.58, d: 0.6 }, { cx: 2.72, cz: 2.505, w: 1.36, d: 0.45 }];
    const [issue, ...rest] = checkPassages({ walls: room(3.4, 5), furniture, doors: [{ key: 'd', name: '', x: 1.7, z: 5, nx: 0, nz: -1, width: 0.9 }], targets: [{ key: 'bed', name: 'Łóżko', rect: bed }] });
    assert.equal(rest.length, 0);
    assert.ok(Math.abs(issue.width - 0.46) < 0.02, `${issue.width}`);
});
