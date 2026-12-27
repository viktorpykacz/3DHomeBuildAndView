import test from 'node:test';
import assert from 'node:assert/strict';
import {
    cutChimneys, cutRoofWindows, expandRoofs, heightOn, roofFaces, visibleRoofPieces
} from '../StandaloneApp/wwwroot/roof.js';
import { PV_DEFAULTS, layoutPanels, pvTotals, readPv } from '../StandaloneApp/wwwroot/pv.js';
import { pieceAt, houseLayouts, panelAt, togglePanel, panelSolid } from '../StandaloneApp/wwwroot/pv.js';

const near = (a, b, eps = 1e-4) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
const dist3 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

const gable = (id, x0, z0, x1, z1, ridge, extra = {}) => ({
    id, type: 'GABLE', x0, z0, x1, z1, ridge, pitch: 30, eave: 3, overhang: 0, thickness: 0.3, ...extra
});
const hip = (id, x0, z0, x1, z1, ridge, extra = {}) => ({
    id, type: 'HIP', x0, z0, x1, z1, ridge, pitch: 45, eave: 3, overhang: 0, thickness: 0.3, ...extra
});
const flat = (id, x0, z0, x1, z1, eave = 4, extra = {}) => ({
    id, type: 'FLAT', x0, z0, x1, z1, ridge: 'X', pitch: 0, eave, overhang: 0, thickness: 0.3, ...extra
});

const buildPieces = (roofs, chimneys = []) => cutChimneys(cutRoofWindows(visibleRoofPieces(expandRoofs(roofs))), chimneys);

function deepFreeze(value) {
    if (!value || typeof value !== 'object' || Object.isFrozen(value)) return value;
    Object.freeze(value);
    for (const key of Object.keys(value)) deepFreeze(value[key]);
    return value;
}

test('readPv uzupełnia domyślne wartości i przycina liczby spoza granic', () => {
    assert.deepEqual(PV_DEFAULTS, {
        width: 1.13, height: 1.76, wp: 450, gap: 0.02, margin: 0.3, portrait: true, flatTilt: 15
    });
    const defaults = readPv();
    assert.equal(defaults.width, 1.13);
    assert.equal(defaults.height, 1.76);
    assert.equal(defaults.wp, 450);
    assert.equal(defaults.gap, 0.02);
    assert.equal(defaults.margin, 0.3);
    assert.equal(defaults.portrait, true);
    assert.equal(defaults.flatTilt, 15);
    assert.equal(defaults.flatAzimuth, 180);
    assert.deepEqual(defaults.off, []);

    const clamped = readPv({
        width: -2, height: 99, wp: 50000, gap: -0.1, margin: 10,
        portrait: false, flatTilt: 85, flatAzimuth: -90, off: ['0:1', '0:1', '']
    });
    assert.ok(clamped.width >= 0.2 && clamped.width < 1);
    assert.ok(clamped.height <= 5);
    assert.ok(clamped.wp <= 2000);
    assert.equal(clamped.gap, 0);
    assert.ok(clamped.margin <= 2);
    assert.equal(clamped.portrait, false);
    assert.ok(clamped.flatTilt <= 60);
    assert.equal(clamped.flatAzimuth, 270);
    assert.deepEqual(clamped.off, ['0:1']);

    assert.equal(readPv({ margin: null, gap: '' }).margin, 0.3);
    assert.equal(readPv({ margin: 0, gap: 0 }).margin, 0);
});

test('GABLE w obu kierunkach kalenicy: liczba paneli, moc, azymut, nachylenie i wyśrodkowanie', () => {
    // 10 x 8 m, pitch 30°: połać ma 10 m wzdłuż okapu i 4 m w rzucie (4 / cos 30° = 4,619 m po skosie).
    // Kolumny: floor((10 - 0,6 + 0,02) / (1,13 + 0,02)) = floor(9,42 / 1,15) = 8.
    // Rzędy: w rzucie hPlan = 1,76 * cos 30° = 1,5242 m, krok = 1,78 * cos 30° = 1,5415 m, dostępne 3,4 m -> 2 rzędy.
    const rx = gable('rx', 0, 0, 10, 8, 'X');
    const piecesX = buildPieces([rx]);

    const south = layoutPanels(piecesX, { roof: rx, side: 'HIGH' });
    assert.equal(south.count, 16);
    near(south.kwp, 16 * 0.45);
    assert.equal(south.tilt, 30);
    assert.equal(south.azimuth, 180);

    const north = layoutPanels(piecesX, { roof: rx, side: 'LOW' });
    assert.equal(north.count, 16);
    assert.equal(north.tilt, 30);
    assert.equal(north.azimuth, 0);

    // Wyśrodkowanie w poziomie: 8 * 1,13 + 7 * 0,02 = 9,18 m -> po 0,41 m z lewej i prawej.
    const xs = south.panels.flatMap(p => p.corners.map(c => c.x));
    near(Math.min(...xs), 0.41);
    near(10 - Math.max(...xs), 0.41);

    // Rząd 0 zaczyna się 0,3 m (margin) od południowego okapu z = 8.
    const row0 = south.panels.filter(p => p.key.startsWith('0:'));
    assert.equal(row0.length, 8);
    near(Math.max(...row0.flatMap(p => p.corners.map(c => c.z))), 8 - 0.3);

    // Wymiary 3D modułu i leżenie wszystkich narożników dokładnie na płaszczyźnie połaci.
    const southFace = roofFaces([rx]).find(f => f.side === 'HIGH');
    for (const panel of south.panels) {
        near(dist3(panel.corners[0], panel.corners[1]), 1.13);
        near(dist3(panel.corners[1], panel.corners[2]), 1.76);
        for (const c of panel.corners) near(c.y, heightOn(southFace, c.x, c.z));
    }

    // Orientacja pozioma (portrait: false): 5 kolumn x 3 rzędy = 15 paneli.
    const landscape = layoutPanels(piecesX, { roof: rx, side: 'HIGH' }, { portrait: false });
    assert.equal(landscape.count, 15);

    // Kalenica wzdłuż Z: połacie zachodnia (LOW -> 270°) i wschodnia (HIGH -> 90°).
    const rz = gable('rz', 0, 0, 8, 10, 'Z');
    const piecesZ = buildPieces([rz]);
    const west = layoutPanels(piecesZ, { roof: rz, side: 'LOW' });
    const east = layoutPanels(piecesZ, { roof: rz, side: 'HIGH' });
    assert.equal(west.count, 16);
    assert.equal(west.azimuth, 270);
    assert.equal(west.tilt, 30);
    assert.equal(east.count, 16);
    assert.equal(east.azimuth, 90);
    assert.equal(east.tilt, 30);
});

test('HIP: ręcznie policzona liczba paneli na trapezie i trójkącie', () => {
    // 12 x 8 m, pitch 45°: rzut modułu 1 x sqrt(2) ma w rzucie dokładnie 1 x 1 m.
    // Trapez HIGH (okap 12 m, kalenica 4 m, wysokość w rzucie 4 m): rzędy mieszczą 10 + 8 + 6 + 4 = 28 modułów.
    // Trójkąt END0 (okap 8 m, szczyt w (4, 4)): rzędy mieszczą 6 + 4 + 2 = 12 modułów.
    const hRoof = hip('h', 0, 0, 12, 8, 'X');
    const pieces = buildPieces([hRoof]);
    const unitPv = { width: 1, height: Math.SQRT2, gap: 0, margin: 0, wp: 500 };

    const trapHigh = layoutPanels(pieces, { roof: hRoof, side: 'HIGH' }, unitPv);
    const trapLow = layoutPanels(pieces, { roof: hRoof, side: 'LOW' }, unitPv);
    assert.equal(trapHigh.count, 28);
    assert.equal(trapLow.count, 28);
    assert.equal(trapHigh.azimuth, 180);
    assert.equal(trapLow.azimuth, 0);
    assert.equal(trapHigh.tilt, 45);
    near(trapHigh.kwp, 14);

    const triWest = layoutPanels(pieces, { roof: hRoof, side: 'END0' }, unitPv);
    const triEast = layoutPanels(pieces, { roof: hRoof, side: 'END1' }, unitPv);
    assert.equal(triWest.count, 12);
    assert.equal(triEast.count, 12);
    assert.equal(triWest.azimuth, 270);
    assert.equal(triEast.azimuth, 90);
    assert.equal(triWest.tilt, 45);
    near(triWest.kwp, 6);
});

test('FLAT: nachylenie flatTilt, azymut flatAzimuth, rozstaw rzędów bez cienia przy 20° i wysokości narożników', () => {
    // 10 x 10 m, eave 4 m, domyślne PV (width 1.13, height 1.76, margin 0.3, flatTilt 15°, flatAzimuth 180°):
    // Kolumny: 8. W rzucie: hPlan = 1.76 * cos 15° = 1.7000 m, rise = 1.76 * sin 15° = 0.4555 m,
    // odstęp na cień = rise / tan 20° = 1.2515 m, krok rzędów = 2.9516 m; w 9.4 m mieszczą się 3 rzędy -> 24 panele.
    const fRoof = flat('f', 0, 0, 10, 10, 4);
    const pieces = buildPieces([fRoof]);

    const res = layoutPanels(pieces, { roof: fRoof });
    assert.equal(res.count, 24);
    assert.equal(res.tilt, 15);
    assert.equal(res.azimuth, 180);
    near(res.kwp, 24 * 0.45);

    const rise = 1.76 * Math.sin(15 * Math.PI / 180);
    const r0 = res.panels.find(p => p.key === '0:0');
    const r1 = res.panels.find(p => p.key === '1:0');
    assert.ok(r0 && r1);

    // Dolna (południowa, większe z) krawędź leży na dachu y = 4, górna (północna) na 4 + rise.
    near(r0.corners[0].y, 4);
    near(r0.corners[1].y, 4);
    near(r0.corners[2].y, 4 + rise);
    near(r0.corners[3].y, 4 + rise);
    assert.ok(r0.corners[0].z > r0.corners[3].z);
    near(dist3(r0.corners[1], r0.corners[2]), 1.76);

    // Kąt cienia od górnej krawędzi rzędu 0 do dolnej krawędzi rzędu 1 to dokładnie 20°.
    const clearGap = r0.corners[3].z - r1.corners[0].z;
    const sunAngle = Math.atan2(r0.corners[3].y - r1.corners[0].y, clearGap) * 180 / Math.PI;
    near(sunAngle, 20, 1e-3);

    // Obrót paneli na wschód (flatAzimuth: 90°): niższa krawędź po stronie +X.
    const eastFlat = layoutPanels(pieces, { roof: fRoof }, { flatAzimuth: 90 });
    assert.equal(eastFlat.count, 24);
    assert.equal(eastFlat.azimuth, 90);
    const e0 = eastFlat.panels[0];
    assert.ok(e0.corners[0].x > e0.corners[3].x);
    near(e0.corners[0].y, 4);
    near(e0.corners[3].y, 4 + rise);
});

test('okno dachowe i komin usuwają kolidujące panele bez przesuwania pozostałych', () => {
    const baseRoof = gable('g', 0, 0, 10, 8, 'X');
    const clean = layoutPanels(buildPieces([baseRoof]), { roof: baseRoof, side: 'HIGH' });
    assert.equal(clean.count, 16);

    // Okno dachowe pośrodku połaci HIGH.
    const withWindow = {
        ...baseRoof,
        windows: [{ id: 'w1', side: 'HIGH', along: 5, dist: 1.2, width: 0.78, height: 1.4 }]
    };
    const afterWindow = layoutPanels(buildPieces([withWindow]), { roof: withWindow, side: 'HIGH' });
    assert.ok(afterWindow.count < clean.count && afterWindow.count >= 12);

    // Pozostałe panele zachowują dokładnie te same współrzędne co na czystej połaci.
    const byKey = new Map(clean.panels.map(p => [p.key, p]));
    for (const p of afterWindow.panels) {
        const orig = byKey.get(p.key);
        assert.ok(orig);
        near(p.corners[0].x, orig.corners[0].x);
        near(p.corners[0].z, orig.corners[0].z);
    }

    // Komin na połaci HIGH usuwa panele w swoim sąsiedztwie (z uwzględnieniem marginesu).
    const chimney = { id: 'c1', x: 2.2, z: 6.2, width: 0.6, depth: 0.6 };
    const afterChimney = layoutPanels(buildPieces([baseRoof], [chimney]), { roof: baseRoof, side: 'HIGH' });
    assert.ok(afterChimney.count < clean.count);
    for (const p of afterChimney.panels) {
        const xs = p.corners.map(c => c.x), zs = p.corners.map(c => c.z);
        const separated =
            Math.max(...xs) + 0.3 <= chimney.x - chimney.width / 2 + 1e-4 ||
            Math.min(...xs) - 0.3 >= chimney.x + chimney.width / 2 - 1e-4 ||
            Math.max(...zs) + 0.3 <= chimney.z - chimney.depth / 2 + 1e-4 ||
            Math.min(...zs) - 0.3 >= chimney.z + chimney.depth / 2 - 1e-4;
        assert.ok(separated, `panel ${p.key} narusza margines wokół komina`);
    }

    // Lukarna wycina połać główną i nie miesza swojego daszku z połacią główną.
    const withDormer = {
        ...baseRoof,
        dormers: [{ id: 'd1', side: 'HIGH', along: 5, width: 2, setback: 0.4, type: 'FLAT', top: 4.5, pitch: 0 }]
    };
    const afterDormer = layoutPanels(buildPieces([withDormer]), { roof: withDormer, side: 'HIGH' });
    assert.ok(afterDormer.count < clean.count);
});

test('margines ogranicza liczbę paneli przy krawędziach połaci', () => {
    const r = gable('m', 0, 0, 4, 4, 'X', { pitch: 0.1 }); // połać ~4 x 2 m
    const pieces = buildPieces([r]);
    // Moduł 1 x 1,5 m, gap 0: przy margin 0 mieszczą się 4 kolumny x 1 rząd = 4;
    // przy margin 0,25 dostępne 3,5 x 1,5 -> 3 kolumny x 1 rząd = 3;
    // przy margin 0,3 dostępne 3,4 x 1,4 < 1,5 -> 0 paneli.
    assert.equal(layoutPanels(pieces, { roof: r, side: 'HIGH' }, { width: 1, height: 1.5, gap: 0, margin: 0 }).count, 4);
    assert.equal(layoutPanels(pieces, { roof: r, side: 'HIGH' }, { width: 1, height: 1.5, gap: 0, margin: 0.25 }).count, 3);
    assert.equal(layoutPanels(pieces, { roof: r, side: 'HIGH' }, { width: 1, height: 1.5, gap: 0, margin: 0.3 }).count, 0);
});

test('wyłączone klucze pv.off mają off: true i nie wchodzą do count, kwp ani pvTotals', () => {
    const r = gable('rx', 0, 0, 10, 8, 'X');
    const pieces = buildPieces([r]);
    const south = layoutPanels(pieces, { roof: r, side: 'HIGH' }, { wp: 500, off: ['0:0', '1:3'] });
    const north = layoutPanels(pieces, { roof: r, side: 'LOW' }, { wp: 400, off: ['0:7'] });

    assert.equal(south.panels.length, 16);
    assert.equal(south.panels.filter(p => p.off).length, 2);
    assert.equal(south.panels.find(p => p.key === '0:0').off, true);
    assert.equal(south.panels.find(p => p.key === '0:1').off, false);
    assert.equal(south.count, 14);
    near(south.kwp, 7);

    assert.equal(north.panels.length, 16);
    assert.equal(north.count, 15);
    near(north.kwp, 6);

    const totals = pvTotals([south, north]);
    assert.equal(totals.count, 29);
    near(totals.kwp, 13);
    near(totals.area, 29 * 1.13 * 1.76);
    assert.deepEqual(pvTotals([]), { count: 0, kwp: 0, area: 0 });
});

test('funkcje nie mutują przekazanych argumentów', () => {
    const r = gable('immut', 0, 0, 10, 8, 'X');
    const pieces = deepFreeze(buildPieces([r]));
    const face = deepFreeze({ roof: r, side: 'HIGH' });
    const pv = deepFreeze({ width: 1.13, height: 1.76, wp: 450, off: ['0:2'] });

    const cfg = readPv(pv);
    cfg.off.push('1:1');
    assert.deepEqual(pv.off, ['0:2']);

    const layout = deepFreeze(layoutPanels(pieces, face, pv));
    const totals = pvTotals(deepFreeze([layout]));
    assert.equal(totals.count, 15);
});

const slope = { id: 'r' };
const piece = { roof: slope, side: 'LOW', a: 0, b: 0.5, c: 3, polygon: [{ x: 0, z: 0 }, { x: 8, z: 0 }, { x: 8, z: 4 }, { x: 0, z: 4 }] };

test('panele w projekcie: rozkład, wskazanie i wyłączenie modułu', () => {
    const roof = { ...slope, pv: [{ side: 'LOW', off: [] }] };
    const [layout] = houseLayouts([piece], [roof], {});
    assert.ok(layout.count > 0);
    const first = layout.panels[0];
    const x = (first.corners[0].x + first.corners[2].x) / 2, z = (first.corners[0].z + first.corners[2].z) / 2;
    assert.equal(panelAt([layout], x, z).panel.key, first.key);
    assert.equal(panelAt([layout], 100, 100), null);
    const off = togglePanel(roof.pv, 'LOW', first.key);
    assert.deepEqual(off[0].off, [first.key]);
    assert.deepEqual(togglePanel(off, 'LOW', first.key)[0].off, []);
    assert.equal(houseLayouts([piece], [{ ...slope, pv: off }], {})[0].count, layout.count - 1);
});

test('połać pod punktem to najwyższa z nakładających się', () => {
    const higher = { ...piece, side: 'HIGH', c: 5 };
    assert.equal(pieceAt([piece, higher], 1, 1), higher);
    assert.equal(pieceAt([piece], -1, 1), null);
});

test('moduł unosi się nad dach wzdłuż normalnej', () => {
    const solid = panelSolid([{ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }, { x: 1, y: 0, z: 1 }, { x: 0, y: 0, z: 1 }], 0.1, 0.05);
    assert.equal(solid.length, 8);
    assert.ok(Math.abs(solid[0].y - 0.1) < 1e-9 && Math.abs(solid[4].y - 0.15) < 1e-9);
});
