import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { enclosedAreas, floorRooms, keepRenamed, labelPlace, polygonArea, polygonContains, readableName, recognizeRooms, traceOutlines } from '../StandaloneApp/wwwroot/rooms.js';

const wall = (x1, z1, x2, z2, thickness = 0.2) => ({ start: { x: x1, z: z1 }, end: { x: x2, z: z2 }, thickness });
const poly = (...p) => p.map(([x, y], i) => { const [a, b] = p[(i + 1) % p.length]; return { x1: x, y1: y, x2: a, y2: b }; });
const rect = (x0, y0, x1, y1) => poly([x0, y0], [x1, y0], [x1, y1], [x0, y1]);
const text = (text, x, y) => ({ text, x, y });
const at = { scale: 1, cx: 0, cy: 0 };
const house = [wall(0, 0, 8, 0), wall(8, 0, 8, 5), wall(8, 5, 0, 5), wall(0, 5, 0, 0), wall(5, 0, 5, 5)];
const read = (segments, textItems) => recognizeRooms({ layers: [{ name: 'POMIESZCZENIA', segments: segments.flat() }, { name: 'OPISY', segments: [], textItems }], ...at });

// Dwa pokoje 4x5 i 3x5 oraz zestawienie obok, czytane z dołu do góry jak na rzutach obróconych w PDF
const two = [rect(0, 0, 4, 5), rect(5, 0, 8, 5)];
const turnedTable = [['0.01', 'SALON', '20.00'], ['0.02', 'ŁAZIENKA', '15.00']]
    .flatMap(([n, name, area], i) => [text(n, 20 + i, 9), text(name, 20 + i, 8), text(area, 20 + i, 5)]);

test('obrys i wiersz zestawienia dają pokój z numerem, nazwą i powierzchnią', () => {
    const { rooms, warnings } = read(two, turnedTable);
    assert.deepEqual(rooms.map(r => [r.number, r.name, r.area, r.uncertain]), [['0.01', 'Salon', 20, false], ['0.02', 'Łazienka', 15, false]]);
    assert.deepEqual(warnings, []);
    assert.ok(polygonContains(rooms[1].outline, 6, -2));
});
test('zestawienie poziome i opis wpisany w pokój', () => {
    const flat = [['1', 'Hol', '20,00 m²'], ['2', 'Biuro', '15,00 m²']].flatMap(([n, name, area], i) => [text(n, 20, i), text(name, 21, i), text(area, 25, i)]);
    assert.deepEqual(read(two, flat).rooms.map(r => r.name), ['Hol', 'Biuro']);
    const inside = read(two, [text('Kuchnia', 1, 3), text('20.01 m2', 1, 2), text('Spiżarnia', 6, 3), text('4.00 m2', 6, 2)]).rooms;
    assert.deepEqual(inside.map(r => [r.name, r.uncertain]), [['Kuchnia', false], ['', true]]);
});
test('opis bez obrysu trafia do ostrzeżeń, a nie do losowego pokoju', () => {
    const { rooms, warnings } = read([two[0], rect(5, 0, 8, 5).slice(0, 3)], turnedTable);
    assert.deepEqual(rooms.map(r => r.name), ['Salon']);
    assert.match(warnings[0], /Łazienka \(15 m²\)/);
});
test('pokoje o tej samej powierzchni: różne nazwy są niepewne, jednakowe mają uwagę o numerze', () => {
    const same = names => read([rect(0, 0, 4, 5), rect(5, 0, 9, 5)], names.flatMap((name, i) => [text(`1.0${i + 1}`, 20, i), text(name, 21, i), text('20.00', 25, i)])).rooms;
    assert.ok(same(['GABINET', 'SYPIALNIA']).every(r => r.uncertain));
    assert.ok(same(['POKÓJ', 'POKÓJ']).every(r => !r.uncertain && /zamienione/.test(r.note)));
});
test('obrys składa się także z odcinków w innej kolejności i kierunku', () => {
    const [a, b, c, d] = rect(0, 0, 4, 5), flipped = { x1: c.x2, y1: c.y2, x2: c.x1, y2: c.y1 };
    assert.deepEqual(traceOutlines([a, flipped, d, b]).map(polygonArea), [20]);
    assert.deepEqual(traceOutlines([a, b, c]), []);
});
test('bez warstwy z obrysami pokoje biorą się ze ścian', () => {
    const { rooms } = recognizeRooms({ layers: [{ name: 'OPISY', textItems: [text('1', 20, 0), text('SALON', 21, 0), text('23.04', 25, 0)] }], walls: house, ...at });
    assert.deepEqual(rooms.map(r => [r.name, r.area]), [['Salon', 23.04]]);
    assert.deepEqual(recognizeRooms({ layers: [], walls: [], ...at }), { rooms: [], warnings: [] });
});
test('nazwy wielkimi literami stają się czytelne', () => {
    assert.equal(readableName('GARAŻ - 2-STAN.'), 'Garaż - 2-stan.');
    assert.equal(readableName('Pokój Zosi'), 'Pokój Zosi');
});
test('zamknięte układy ścian: lica, otwarty narożnik, ściany skośne, otwór w stropie', () => {
    assert.deepEqual(enclosedAreas(house).map(a => [a.area, polygonArea(a.outline).toFixed(2)]), [[23.04, '23.04'], [13.44, '13.44']]);
    assert.deepEqual(enclosedAreas(house.slice(0, 2)), []);
    assert.deepEqual(enclosedAreas([]), []);
    assert.deepEqual(enclosedAreas(house, [{ x0: 0, z0: 0, x1: 5, z1: 5 }]).map(a => a.area), [13.44]);
    const [triangle] = enclosedAreas([wall(0, 0, 6, 0), wall(6, 0, 0, 6), wall(0, 6, 0, 0)]);
    assert.ok(Math.abs(triangle.area - 15.9) < 1, String(triangle.area));
});
test('pokój w kształcie L ma podpis w środku', () => {
    const l = [[0, 0], [1, 0], [1, 4], [5, 4], [5, 6], [0, 6]], place = labelPlace(l);
    assert.ok(polygonContains(l, place.x, place.z) && place.z > 4 && place.width > 4.9);
});
test('dom rysowany ręcznie: pokoje 1, 2, a nadana nazwa zostaje po zmianie ścian', () => {
    assert.deepEqual(floorRooms({ walls: house }).map(r => r.name), ['Pokój 1', 'Pokój 2']);
    const rooms = [{ id: 'r1', name: 'Warsztat', x: 7, z: 2 }];
    const moved = house.map((w, i) => i === 4 ? wall(4, 0, 4, 5) : w);
    assert.deepEqual(floorRooms({ walls: moved, rooms }).map(r => [r.name, r.area]), [['Pokój 1', 18.24], ['Warsztat', 18.24]]);
    assert.deepEqual(floorRooms({}), []);
});
test('pokoje z rzutu zastępują przestrzeń między ścianami, a dorysowana ściana je podważa', () => {
    const planned = (x0, x1, name) => ({ id: name, fromPlan: true, name, area: 1, outline: [[x0, 0.1], [x1, 0.1], [x1, 4.9], [x0, 4.9]] });
    const rooms = [planned(0.1, 2, 'Kuchnia'), planned(2, 4.9, 'Jadalnia')];
    const all = floorRooms({ walls: house, rooms });
    assert.deepEqual(all.map(r => [r.name, !!r.unlisted]), [['Kuchnia', false], ['Jadalnia', false], ['Bez opisu', true]]);
    const named = floorRooms({ walls: house, rooms: [...rooms, { id: 'r', name: 'Schowek', x: 7, z: 2 }] });
    assert.deepEqual([named[2].name, !!named[2].unlisted], ['Schowek', false]);
    const split = floorRooms({ walls: [...house, wall(3, 0, 3, 5, 0.1)], rooms });
    assert.deepEqual(split.map(r => !!r.uncertain), [false, true, true]);
});
test('ponowny import zachowuje zmienione nazwy', () => {
    const outline = [[0, 0], [4, 0], [4, 5], [0, 5]], room = (number, name, extra) => ({ number, name, outline, ...extra });
    const old = [room('0.01', 'Pokój Zosi', { fromPlan: true, renamed: true }), room('0.02', 'Stara', { fromPlan: true })];
    assert.deepEqual(keepRenamed([room('0.01', 'Pokój'), room('0.02', 'Łazienka')], old).map(r => [r.name, !!r.renamed]), [['Pokój Zosi', true], ['Łazienka', false]]);
    assert.equal(keepRenamed([room('', '')], [room('', 'Schowek', { fromPlan: true, renamed: true })])[0].name, 'Schowek');
});

// --- Prawdziwe rzuty: dane z ostatnich importów w aplikacji ------------------
function realPlan(fileName, envName) {
    const dir = path.join(process.env.LOCALAPPDATA || '', '3DHomeBuildAndView', 'cache');
    const files = process.env[envName] ? [process.env[envName]]
        : fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => f.endsWith('.json')).map(f => path.join(dir, f)) : [];
    for (const f of files) {
        const data = JSON.parse(fs.readFileSync(f, 'utf8')).pdfData;
        if (data?.FileName === fileName && data.BoundsMinX > 0) return data;
    }
    return null;
}
const list = plan => {
    const { rooms, warnings } = recognizeRooms({ layers: plan.Layers, scale: plan.ScaleFactor, cx: plan.BuildingCenterX, cy: plan.BuildingCenterY });
    assert.deepEqual(warnings, []);
    assert.ok(rooms.every(r => !r.uncertain && Math.abs(polygonArea(r.outline) - r.area) < 0.03));
    return rooms.map(r => `${r.number} ${r.name} ${r.area}`);
};
const ground = realPlan('RZUT PARTERU.pdf', 'BIM_PLAN_JSON'), attic = realPlan('RZUT PODDASZA.pdf', 'BIM_ATTIC_JSON');
test('RZUT PARTERU: pomieszczenia', { skip: !ground && 'najpierw zaimportuj rzut w aplikacji' }, () => {
    assert.deepEqual(list(ground), ['0.01 Wiatrołap 7.94', '0.02 Łazienka 4.1', '0.03 Gabinet 9', '0.04 Kuchnia brudna 9.96', '0.05 Kuchnia/hol 23.72',
        '0.06 Jadalnia 12.81', '0.07 Salon 30.36', '0.08 Kotłownia 5.65', '0.09 Garaż - 2-stan. 36.24']);
});
test('RZUT PODDASZA: pomieszczenia', { skip: !attic && 'najpierw zaimportuj rzut w aplikacji' }, () => {
    assert.deepEqual(list(attic), ['1.01 Korytarz 17.34', '1.02 Łazienka dziecka 5.23', '1.03 Pokój dziecka 11.85', '1.04 Pokój dziecka 11.85', '1.05 Łazienka dziecka 5.23',
        '1.06 Pokój dziecka 11.95', '1.07 Pralnia 3.53', '1.08 Pokój do pracy 7.22', '1.09 Sypialnia rodziców 14.01', '1.10 Garderoba 4.99', '1.11 Łazienka 8.59']);
});
