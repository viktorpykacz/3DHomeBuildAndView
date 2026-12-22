import test from 'node:test';
import assert from 'node:assert/strict';
import {
    FRAME_LAP, autoRidge, chimneyTop, clipOpeningToRoof, cutChimneys, cutRoofWindows, dormerCheeks, dormerFits, soffits, dormerRoof, downpipes, eaveRuns, expandRoofs, gableEnds, heightOn, insetShape, isPitched, kneeWindow, kneeWindowFits, locateOnRoof, lowerRoofLine, roofWindowFromPlan,
    pointOnRoof, polygonArea, ridgeHeight, roofBreaks, roofFaces, roofLines, roofWindowDist, roofWindowFits,
    roofWindowRect, roofWindowSill, shapeTop, undersideAt, visibleRoofPieces, wallTopProfile
} from '../StandaloneApp/wwwroot/roof.js';

const near = (a, b, eps = 0.01) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
const gable = (id, x0, z0, x1, z1, ridge, extra = {}) => ({ id, type: 'GABLE', x0, z0, x1, z1, ridge, pitch: 45, eave: 5, overhang: 0, thickness: 0.3, ...extra });
const hip = (id, x0, z0, x1, z1, ridge, extra = {}) => ({ id, type: 'HIP', x0, z0, x1, z1, ridge, pitch: 45, eave: 5, overhang: 0, thickness: 0.3, ...extra });
const halfHip = (id, x0, z0, x1, z1, ridge, extra = {}) => ({ id, type: 'HALF_HIP', x0, z0, x1, z1, ridge, pitch: 45, eave: 5, overhang: 0, thickness: 0.3, ...extra });
const flat = (id, x0, z0, x1, z1, eave, extra = {}) => ({ id, type: 'FLAT', x0, z0, x1, z1, eave, ridge: 'X', pitch: 0, overhang: 0, thickness: 0.3, ...extra });
const area = pieces => pieces.reduce((s, p) => s + polygonArea(p.polygon), 0);
const inside = (polygon, x, z) => { // promień w prawo
    let hit = false;
    polygon.forEach((p, i) => { const q = polygon[(i + 1) % polygon.length]; if ((p.z > z) !== (q.z > z) && x < p.x + (z - p.z) * (q.x - p.x) / (q.z - p.z)) hit = !hit; });
    return hit;
};

const MAIN = gable('main', 0, 0, 20, 8, 'X');
const WING = gable('wing', 6, -6, 12, 0, 'Z');

test('wysokość kalenicy wynika z szerokości i kąta', () => {
    near(ridgeHeight(MAIN), 9);
    near(ridgeHeight(WING), 8);
    near(ridgeHeight(flat('f', 0, 0, 5, 5, 3.1)), 3.1);
});

test('kalenica skrzydła biegnie prostopadle do dachu, do którego przylega', () => {
    const wide = { x0: 6, z0: -5, x1: 13, z1: 0.3 };
    assert.equal(autoRidge(wide, []), 'X');
    assert.equal(autoRidge(wide, [MAIN]), 'Z');
    assert.equal(autoRidge({ x0: 30, z0: 0, x1: 33, z1: 8 }, [MAIN]), 'Z');
});

test('pojedynczy dach pokrywa obrys z okapem', () => {
    near(area(visibleRoofPieces([gable('a', 0, 0, 10, 8, 'X', { overhang: 0.5 })])), 11 * 9);
});

test('skrzydło łączy się z dachem głównym koszami', () => {
    const pieces = visibleRoofPieces([MAIN, WING]);
    near(area(pieces), 20 * 8 + 6 * 6); // bez dziur i bez nakładania
    const wing = pieces.filter(p => p.roof.id === 'wing');
    near(area(wing), 6 * 6 + 3 * 3); // trójkąt wchodzący w połać, do punktu (9, 3)
    assert.ok(wing.some(p => inside(p.polygon, 9.01, 2.5)));
    assert.ok(!wing.some(p => inside(p.polygon, 7, 2.5)));
});

test('w każdym miejscu widać dokładnie jedną, najwyższą połać', () => {
    const roofs = [MAIN, WING], pieces = visibleRoofPieces(roofs), faces = roofFaces(roofs);
    for (let x = 0.13; x < 20; x += 0.71) for (let z = -5.9; z < 8; z += 0.53) {
        const here = pieces.filter(p => inside(p.polygon, x, z));
        const under = undersideAt(faces, x, z);
        assert.equal(here.length, under ? 1 : 0, `${x} ${z}`);
        if (under) near(heightOn(here[0], x, z), under.top);
    }
});

test('dwa jednakowe dachy nałożone na siebie nie dublują się', () => {
    near(area(visibleRoofPieces([MAIN, { ...MAIN, id: 'kopia' }])), 160);
});

test('okap nie wycina dachu płaskiego, który leży niżej', () => {
    const pieces = visibleRoofPieces([gable('a', 0, 0, 10, 8, 'X', { overhang: 0.8 }), flat('balkon', 0, 8, 10, 11, 3.1)]);
    near(area(pieces.filter(p => p.roof.id === 'balkon')), 30);
});

test('spód dachu: skos, kalenica i brak dachu', () => {
    const faces = roofFaces([MAIN]), vt = 0.3 * Math.SQRT2;
    near(undersideAt(faces, 10, 0).y, 5 - vt);
    near(undersideAt(faces, 10, 4).y, 9 - vt);
    assert.equal(undersideAt(faces, 10, -1), null);
});

test('ściana szczytowa załamuje się w kalenicy', () => {
    const breaks = roofBreaks(roofFaces([MAIN]), { x: 0.2, z: 0 }, { x: 0.2, z: 8 });
    assert.deepEqual(breaks.map(t => Math.round(t * 100) / 100), [0, 0.5, 1]);
});

const GABLE_LINE = [{ u0: 0, y0: 1, u1: 4, y1: 5 }, { u0: 4, y0: 5, u1: 8, y1: 1 }];

test('okno niskie pod wysokim dachem zostaje prostokątne', () => {
    assert.equal(clipOpeningToRoof({ u0: 3, u1: 5, sill: 0.9, height: 1.5 }, GABLE_LINE).length, 4);
});

test('okno przy okapie jest trapezowe', () => {
    const p = clipOpeningToRoof({ u0: 0.5, u1: 3, sill: 0, height: 2.4 }, GABLE_LINE);
    assert.equal(p.length, 5);
    near(p.find(q => q.u === 0.5 && q.y > 0).y, 1.5);
    near(Math.max(...p.map(q => q.y)), 2.4);
});

test('okno na cały szczyt kończy się trójkątem w kalenicy', () => {
    const p = clipOpeningToRoof({ u0: 0.5, u1: 7.5, sill: 0, height: 6 }, GABLE_LINE);
    assert.equal(p.length, 5);
    near(Math.max(...p.map(q => q.y)), 5);
    assert.deepEqual(p.filter(q => q.y === 5).map(q => q.u), [4]);
});

test('okno w całości nad dachem nie powstaje', () => {
    assert.equal(clipOpeningToRoof({ u0: 0, u1: 1, sill: 3, height: 1 }, GABLE_LINE), null);
});

const line = (x0, z0, x1, z1) => [{ x: x0, z: z0 }, { x: x1, z: z1 }];

test('ściana szczytowa na ostatnim piętrze sięga kalenicy', () => {
    const top = wallTopProfile(roofFaces([MAIN]), { front: line(0, 0, 0, 8), back: line(0.4, 0, 0.4, 8), height: 2.7, base: 3, reach: true });
    const vt = 0.3 * Math.SQRT2;
    assert.equal(top.length, 2);
    near(top[0].front[0], 2 - vt);
    near(top[0].front[1], 6 - vt);
    near(top[1].back[1], 2 - vt);
});

test('ściana pod okapem ma wierzch pochylony w poprzek', () => {
    const [s] = wallTopProfile(roofFaces([MAIN]), { front: line(2, 0, 18, 0), back: line(2, 0.4, 18, 0.4), height: 2.7, base: 3, reach: true });
    near(s.back[0] - s.front[0], 0.4);
});

test('ściana niższego piętra nie rośnie do odległego dachu', () => {
    const top = wallTopProfile(roofFaces([MAIN]), { front: line(0, 0, 0, 8), back: line(0.4, 0, 0.4, 8), height: 2.7 });
    assert.ok(top.every(s => s.front[0] === 2.7 && s.back[1] === 2.7 && !s.roofed));
});

test('niski dach docina wysoką ścianę tylko tam, gdzie jest niżej', () => {
    const top = wallTopProfile(roofFaces([MAIN]), { front: line(5, 0, 5, 8), back: line(5, 0, 5, 8), height: 6 });
    near(top[0].front[0], 5 - 0.3 * Math.SQRT2);
    assert.ok(Math.max(...top.flatMap(s => s.front)) <= 6.51);
    assert.ok(top.some(s => s.front[0] === 6 && s.front[1] === 6));
});

test('bez dachu wierzch ściany jest płaski', () => {
    assert.deepEqual(wallTopProfile([], { front: line(0, 0, 4, 0), back: line(0, 1, 4, 1), height: 2.7 }),
        [{ t0: 0, t1: 1, front: [2.7, 2.7], back: [2.7, 2.7], roofed: false }]);
});

test('rama okna: kształt pomniejszony z każdej strony', () => {
    const inner = insetShape([{ u: 0, y: 0 }, { u: 2, y: 0 }, { u: 2, y: 1 }, { u: 0, y: 1 }], 0.1);
    near(Math.min(...inner.map(p => p.u)), 0.1);
    near(Math.max(...inner.map(p => p.y)), 0.9);
    near(shapeTop(inner, 1), 0.9);
});

test('linie dachu: kalenica i krawędzie bez szwów po podziale', () => {
    const length = ls => ls.reduce((s, [a, b]) => s + Math.hypot(b.x - a.x, b.z - a.z), 0);
    near(length(roofLines(visibleRoofPieces([MAIN]))), 2 * (20 + 8) + 2 * 20, 0.05); // kalenica z obu połaci
});

const WINDOW = { id: 'w1', side: 'LOW', along: 3, dist: 1, width: 0.78, height: 1.4 };
const DORMER = { id: 'd1', side: 'HIGH', along: 10, width: 4.7, setback: 0, type: 'FLAT', top: 6.5, pitch: 30 };

test('położenie na połaci w obie strony', () => {
    for (const roof of [MAIN, WING]) for (const side of ['LOW', 'HIGH']) {
        const p = pointOnRoof(roof, side, roof.ridge === 'X' ? 7 : -2, 1.2);
        assert.deepEqual(locateOnRoof(roof, p.x, p.z).side, side);
        near(locateOnRoof(roof, p.x, p.z).dist, 1.2);
    }
});

test('okno dachowe wycina otwór skrócony o spadek', () => {
    const cut = cutRoofWindows(visibleRoofPieces([{ ...MAIN, windows: [WINDOW] }]));
    near(area(cut), 160 - 0.78 * 1.4 * Math.SQRT1_2);
    near(roofWindowDist(MAIN, roofWindowSill(MAIN, WINDOW)), WINDOW.dist);
});

test('okno dachowe nie mieści się na kalenicy, w koszu ani na innym oknie', () => {
    const roofs = [MAIN, WING];
    assert.ok(roofWindowFits(roofs, MAIN, WINDOW));
    assert.ok(!roofWindowFits(roofs, MAIN, { ...WINDOW, dist: 3.2 }));
    assert.ok(!roofWindowFits(roofs, MAIN, { ...WINDOW, along: 9 }));
    const withWindow = [{ ...MAIN, windows: [WINDOW] }, WING];
    assert.ok(!roofWindowFits(withWindow, MAIN, { ...WINDOW, id: 'w2', along: 3.5 }));
    assert.ok(roofWindowFits(withWindow, MAIN, { ...WINDOW, along: 3.5 })); // to samo okno przesunięte
});

test('lukarna płaska sięga do miejsca, gdzie połać dochodzi do jej wierzchu', () => {
    const own = dormerRoof(MAIN, DORMER);
    near(own.z1, 8);
    near(own.z0, 6.5); // 1,5 m w głąb przy 45°
    const pieces = visibleRoofPieces(expandRoofs([{ ...MAIN, dormers: [DORMER] }]));
    near(area(pieces.filter(p => p.roof.id === 'main')), 160 - 4.7 * 1.5);
});

test('ściana pod lukarną podnosi się do jej daszku tylko na jej szerokości', () => {
    const faces = roofFaces(expandRoofs([{ ...MAIN, dormers: [DORMER] }]));
    const top = wallTopProfile(faces, { front: line(0, 8, 20, 8), back: line(0, 7.6, 20, 7.6), height: 2.7, base: 3, reach: true });
    const at = x => top.find(s => s.t0 * 20 <= x && s.t1 * 20 >= x).front[0];
    near(at(10), 6.5 - 0.25 - 3);
    near(at(7.6), 5 - 0.3 * Math.SQRT2 - 3); // pod okapem lukarny, ale już obok niej
});

test('lukarna dwuspadowa: ścianki boczne kończą się na połaci', () => {
    const d = { ...DORMER, type: 'GABLE', width: 2, setback: 1, top: 6.8 };
    const own = dormerRoof(MAIN, d);
    near(ridgeHeight(own), 6.8 + Math.tan(Math.PI / 6));
    const cheeks = dormerCheeks(own);
    assert.equal(cheeks.length, 2);
    for (const [outer, inner] of cheeks) {
        near(outer[2].y, 5 + (8 - outer[2].z) - 0.3 * Math.SQRT2);
        assert.ok(inner[1].y > outer[1].y);
    }
});

test('lukarna wyższa od kalenicy, poza dachem albo w koszu jest odrzucana', () => {
    assert.ok(dormerFits([MAIN, WING], MAIN, DORMER));
    assert.ok(!dormerFits([MAIN, WING], MAIN, { ...DORMER, top: 9 }));
    assert.ok(!dormerFits([MAIN, WING], MAIN, { ...DORMER, along: 1 }));
    assert.ok(!dormerFits([MAIN, WING], MAIN, { ...DORMER, side: 'LOW' }));
    assert.ok(!dormerFits([MAIN, WING], MAIN, { ...DORMER, top: 5.1 }));
});

test('lukarna na ścianie przerywa okap, cofnięta nie', () => {
    const roof = { ...MAIN, overhang: 0.5 };
    const mainArea = d => area(cutRoofWindows(visibleRoofPieces(expandRoofs([{ ...roof, dormers: [d] }]))).filter(p => p.roof.id === 'main'));
    near(mainArea(DORMER), 21 * 9 - 4.7 * 2);
    assert.ok(mainArea({ ...DORMER, setback: 0.5 }) > 21 * 9 - 4.7 * 1.2);
});

test('uskok przy lukarnie wypada naprzeciw siebie na obu licach ściany z ukośnym narożnikiem', () => {
    const faces = roofFaces(expandRoofs([{ ...MAIN, dormers: [DORMER] }]));
    const axis = line(0.2, 7.8, 19.8, 7.8);
    const top = wallTopProfile(faces, { front: line(0, 8, 20, 8), back: line(0.4, 7.6, 19.6, 7.6), axis, height: 2.7, base: 3, reach: true });
    near(top[0].t0, -0.2 / 19.6);
    for (const s of top) {
        const x = 0.2 + 19.6 * (s.t0 + s.t1) / 2, isUnderDormer = x > 7.65 && x < 12.35;
        for (const y of [...s.front, ...s.back]) assert.equal(y > 3, isUnderDormer, `x=${x}`);
    }
});

const KNEE_WALL = { start: { x: 0.2, z: 7.8 }, end: { x: 19.8, z: 7.8 }, thickness: 0.4 };

test('okno kolankowe: część w połaci zaczyna się na okapie nad oknem w ścianie', () => {
    const op = { id: 'k', dist: 4.8, width: 0.78, height: 1.35, sill: 0.4, knee: 1.4 };
    for (const wall of [KNEE_WALL, { ...KNEE_WALL, start: KNEE_WALL.end, end: KNEE_WALL.start }]) {
        const isReversed = wall.start.x > wall.end.x;
        const found = kneeWindow([MAIN, WING], wall, op);
        assert.equal(found.roof, MAIN);
        assert.equal(found.window.side, 'HIGH');
        near(found.window.along, isReversed ? 15 : 5);
        near(found.top, 5);
        near(found.normal.z * found.out, 1); // na zewnątrz
        assert.ok(kneeWindowFits([MAIN, WING], found));
    }
    const { window } = kneeWindow([MAIN], KNEE_WALL, op);
    const cut = cutRoofWindows(visibleRoofPieces([{ ...MAIN, overhang: 0.5, windows: [window] }]));
    near(area(cut), 21 * 9 - 0.78 * (1.4 * Math.SQRT1_2 + 0.5));
});

test('okno kolankowe wymaga ściany pod okapem i wolnej połaci', () => {
    const op = { id: 'k', dist: 4.8, width: 0.78, knee: 1.4 };
    assert.equal(kneeWindow([MAIN], { ...KNEE_WALL, start: { x: 0.2, z: 5 }, end: { x: 19.8, z: 5 } }, op), null); // wewnątrz
    assert.equal(kneeWindow([MAIN], { start: { x: 0.2, z: 0.2 }, end: { x: 0.2, z: 7.8 }, thickness: 0.4 }, op), null); // szczyt
    const busy = { ...MAIN, windows: [{ ...WINDOW, side: 'HIGH', along: 5, dist: 0.5 }] };
    assert.ok(!kneeWindowFits([busy], kneeWindow([busy], KNEE_WALL, op)));
    assert.ok(!kneeWindowFits([MAIN], kneeWindow([MAIN], KNEE_WALL, { ...op, knee: 5.7 })));
});

test('okno dachowe z rzutu trafia na połać, a jego dolna krawędź to bok ramki od okapu', () => {
    const plan = { x0: 4.61, x1: 5.39, z0: 6.2, z1: 7.56, width: 0.78, height: 1.4, along: 'X' };
    const { roof, window } = roofWindowFromPlan([MAIN, WING], plan);
    assert.equal(roof, MAIN);
    assert.deepEqual(window, { side: 'HIGH', along: 5, dist: 0.44, width: 0.78, height: 1.4 });
    const low = roofWindowFromPlan([MAIN], { ...plan, z0: 0.44, z1: 1.8 }).window;
    assert.deepEqual([low.side, low.dist], ['LOW', 0.44]);
    assert.equal(roofWindowFromPlan([MAIN], { ...plan, along: 'Z' }), null); // obrócone względem kalenicy
    assert.equal(roofWindowFromPlan([MAIN], { ...plan, z0: 20, z1: 21 }), null); // poza dachem
    assert.equal(roofWindowFromPlan([{ ...MAIN, type: 'FLAT' }], plan), null);
});

test('okno "(132)240" ma od strony okapu 1,32 m, a wyżej biegnie równolegle do dachu', () => {
    const line = [{ u0: 0, y0: 1.3, u1: 4, y1: 5.3 }];
    const op = { u0: 1, u1: 3.4, sill: 0, height: 2.4, lowHeight: 1.32 };
    const shape = clipOpeningToRoof(op, lowerRoofLine(line, op));
    assert.deepEqual(shape.map(p => [p.u, p.y].map(v => +v.toFixed(2))), [[1, 0], [3.4, 0], [3.4, 2.4], [2.08, 2.4], [1, 1.32]]);
    const tight = [{ u0: 0, y0: 0.2, u1: 4, y1: 4.2 }];
    assert.equal(lowerRoofLine(tight, op), tight); // dach niżej niż w opisie
});

// ---------------------------------------------------------------------------
// Dach kopertowy (HIP), naczółkowy (HALF_HIP), komin i rynny
// ---------------------------------------------------------------------------

test('isPitched rozpoznaje dachy spadziste, a wysokość kalenicy zachowuje wzór', () => {
    const h = hip('h', 0, 0, 10, 8, 'X', { pitch: 30 });
    const hh = halfHip('hh', 0, 0, 10, 8, 'X', { pitch: 30 });
    assert.equal(isPitched(MAIN), true);
    assert.equal(isPitched(h), true);
    assert.equal(isPitched(hh), true);
    assert.equal(isPitched(flat('f', 0, 0, 5, 5, 3)), false);
    near(ridgeHeight(h), 5 + 4 * Math.tan(Math.PI / 6));
    near(ridgeHeight(hh), 5 + 4 * Math.tan(Math.PI / 6));
});

test('HIP 10 x 8 m: 2 trapezy i 2 trójkąty, pole 80 m², kalenica od 4 do 6 i narożniki na poziomie eave', () => {
    const r = hip('h', 0, 0, 10, 8, 'X', { pitch: 30, eave: 4.2, overhang: 0 });
    const faces = roofFaces([r]);
    assert.equal(faces.length, 4);
    const sides = Object.fromEntries(faces.map(f => [f.side, f]));
    assert.equal(sides.LOW.polygon.length, 4);
    assert.equal(sides.HIGH.polygon.length, 4);
    assert.equal(sides.END0.polygon.length, 3);
    assert.equal(sides.END1.polygon.length, 3);
    near(area(faces), 80);

    const ridgePts = sides.LOW.polygon.filter(p => Math.abs(p.z - 4) < 1e-4).map(p => p.x).sort((a, b) => a - b);
    assert.equal(ridgePts.length, 2);
    near(ridgePts[0], 4);
    near(ridgePts[1], 6);

    for (const [x, z, side] of [[0, 0, 'LOW'], [10, 0, 'LOW'], [10, 8, 'HIGH'], [0, 8, 'HIGH'], [0, 0, 'END0'], [10, 8, 'END1']]) {
        near(heightOn(sides[side], x, z), 4.2);
    }
    near(area(visibleRoofPieces([hip('ho', 0, 0, 10, 8, 'Z', { overhang: 0.5 })])), 11 * 9);
});

test('kwadratowy HIP tworzy namiot z czterech trójkątów', () => {
    const r = hip('tent', 0, 0, 8, 8, 'X', { pitch: 35, overhang: 0.4 });
    const faces = roofFaces([r]);
    assert.equal(faces.length, 4);
    assert.ok(faces.every(f => f.polygon.length === 3));
    near(area(faces), 8.8 * 8.8);
    const peak = ridgeHeight(r);
    for (const f of faces) near(heightOn(f, 4, 4), peak);
});

test('HALF_HIP z hipRatio 0,5 skraca kalenicę z obu końców i zostawia pionową część szczytu na dole', () => {
    const r = halfHip('hh', 0, 0, 10, 8, 'X', { hipRatio: 0.5 });
    const faces = roofFaces([r]);
    assert.equal(faces.length, 4);
    near(area(faces), 80);
    const sides = Object.fromEntries(faces.map(f => [f.side, f]));
    assert.equal(sides.END0.polygon.length, 3);
    assert.equal(sides.END1.polygon.length, 3);

    const ridgePts = sides.LOW.polygon.filter(p => Math.abs(p.z - 4) < 1e-4).map(p => p.x).sort((a, b) => a - b);
    near(ridgePts[0], 2); // w GABLE 0..10, tu cofnięta po 2 m z obu końców
    near(ridgePts[1], 8);

    const vt = 0.3 * Math.SQRT2;
    const top = wallTopProfile(faces, { front: line(0, 0, 0, 8), back: line(0.4, 0, 0.4, 8), height: 2.7, base: 3, reach: true });
    const frontHeights = top.flatMap(s => s.front);
    near(Math.min(...frontHeights), 5 - vt - 3); // przy okapie
    near(Math.max(...frontHeights), 7 - vt - 3); // ścięte naczółkiem w połowie wysokości (kalenica byłaby 9 - vt - 3)

    // Domyślne hipRatio = 0,4: cofnięcie kalenicy o 0,4 * 4 = 1,6 m z obu końców
    const defLow = roofFaces([halfHip('hhd', 0, 0, 10, 8, 'X')]).find(f => f.side === 'LOW');
    const defRidge = defLow.polygon.filter(p => Math.abs(p.z - 4) < 1e-4).map(p => p.x).sort((a, b) => a - b);
    near(defRidge[0], 1.6);
    near(defRidge[1], 8.4);
});

test('HIP przy innym dachu nie przedłuża się do jego kalenicy', () => {
    const hipWing = hip('hw', 6, -6, 12, 0, 'Z');
    const pieces = visibleRoofPieces([MAIN, hipWing]);
    const hw = pieces.filter(p => p.roof.id === 'hw');
    assert.ok(hw.every(p => p.polygon.every(v => v.z <= 0.001)));
});

test('undersideAt w środku i przy narożniku HIP', () => {
    const r = hip('h', 0, 0, 10, 8, 'X');
    const faces = roofFaces([r]), vt = 0.3 * Math.SQRT2;
    near(undersideAt(faces, 5, 4).y, 9 - vt);       // środek na kalenicy
    near(undersideAt(faces, 0, 0).y, 5 - vt);       // sam narożnik
    near(undersideAt(faces, 0.2, 1.5).y, 5.2 - vt); // połać szczytowa blisko narożnika
    near(undersideAt(faces, 0, 0.02).y, 5 - vt);    // krawędź szczytowa tuż przy narożniku
    assert.equal(undersideAt(faces, -0.1, 4), null);
});

test('wallTopProfile ściany szczytowej pod HIP ma stałą wysokość okapu i nie sięga kalenicy', () => {
    const faces = roofFaces([hip('h', 0, 0, 10, 8, 'X')]);
    const vt = 0.3 * Math.SQRT2;
    const top = wallTopProfile(faces, { front: line(0, 0, 0, 8), back: line(0.3, 0, 0.3, 8), height: 2.7, base: 3, reach: true });
    assert.ok(top.every(s => s.roofed));
    for (const s of top) {
        near(s.front[0], 2 - vt);
        near(s.front[1], 2 - vt);
        assert.ok(Math.max(...s.back) < 2.35 - vt); // daleko poniżej kalenicy (6 - vt)
    }
});

test('roofLines dla HIP: 4 linie narożne, kalenica i 4 krawędzie okapu', () => {
    const ls = roofLines(visibleRoofPieces([hip('h', 0, 0, 10, 8, 'X')]));
    const key = p => `${p.x.toFixed(2)},${p.z.toFixed(2)}`;
    const unique = new Map();
    for (const [a, b] of ls) {
        const ka = key(a), kb = key(b);
        unique.set(ka < kb ? `${ka}-${kb}` : `${kb}-${ka}`, [a, b]);
    }
    const segs = [...unique.values()];
    const hipEdges = segs.filter(([a, b]) => Math.abs(a.x - b.x) > 0.1 && Math.abs(a.z - b.z) > 0.1);
    const ridgeEdges = segs.filter(([a, b]) => Math.abs(a.z - 4) < 0.05 && Math.abs(b.z - 4) < 0.05);
    const eaveEdges = segs.filter(s => !hipEdges.includes(s) && !ridgeEdges.includes(s));
    assert.equal(segs.length, 9);
    assert.equal(hipEdges.length, 4);
    assert.equal(ridgeEdges.length, 1);
    assert.equal(eaveEdges.length, 4);
});

test('okna dachowe na HIP i HALF_HIP działają tylko na połaciach LOW i HIGH, lukarny i kolankowe tylko na GABLE', () => {
    const h = hip('h', 0, 0, 12, 8, 'X');
    const midWin = { id: 'w1', side: 'LOW', along: 6, dist: 1, width: 0.78, height: 1.4 };
    assert.ok(roofWindowFits([h], h, midWin));
    assert.ok(!roofWindowFits([h], h, { ...midWin, along: 1.5, dist: 1.5 })); // wchodzi na narożnik połaci
    assert.ok(!roofWindowFits([h], h, { ...midWin, side: 'END0' }));
    const cut = cutRoofWindows(visibleRoofPieces([{ ...h, windows: [midWin] }]));
    near(area(cut), 96 - 0.78 * 1.4 * Math.SQRT1_2);

    const hh = halfHip('hh', 0, 0, 12, 8, 'X');
    assert.ok(roofWindowFits([hh], hh, midWin));
    assert.equal(dormerRoof(h, DORMER), null);
    assert.equal(dormerFits([h], h, DORMER), false);
    assert.equal(kneeWindow([h], KNEE_WALL, { id: 'k', dist: 5, width: 0.78, knee: 1.4 }), null);
});

test('komin: wysokość 0,6 m ponad połać i kalenicę (w górę do 0,05 m) oraz wycinanie otworu', () => {
    const faces = roofFaces([MAIN]);
    // Środek połaci LOW: z od 1.6 do 2.4 -> najwyżej z = 2.4 => y = 5 + 2.4 = 7.4; + 0.6 = 8.00
    const midChimney = { id: 'c1', x: 5, z: 2, width: 0.6, depth: 0.8 };
    near(chimneyTop(faces, midChimney), 8.0, 1e-6);

    // Zaokrąglenie w górę do 0,05 m: najwyżej z = 2.41 => y = 7.41; + 0.6 = 8.01 -> 8.05
    near(chimneyTop(faces, { id: 'c2', x: 5, z: 2.01, width: 0.6, depth: 0.8 }), 8.05, 1e-6);

    // Komin okrakiem na kalenicy (z = 4): rogi mają y = 8.6, ale środek leży pod kalenicą y = 9.0; + 0.6 = 9.60
    const ridgeChimney = { id: 'c3', x: 10, z: 4, width: 0.6, depth: 0.8 };
    near(chimneyTop(faces, ridgeChimney), 9.6, 1e-6);

    // Poza dachem
    assert.equal(chimneyTop(faces, { id: 'c4', x: 30, z: 4, width: 0.6, depth: 0.8 }), null);

    const cut = cutChimneys(visibleRoofPieces([MAIN]), [midChimney, ridgeChimney]);
    near(area(cut), 160 - 0.6 * 0.8 * 2);
});

test('rynny i rury spustowe: dwuspadowy ma 2 odcinki, kopertowy 4 w obwód, płaski 0, narożniki łączą rury', () => {
    assert.deepEqual(eaveRuns(visibleRoofPieces([flat('f', 0, 0, 10, 8, 3.2)])), []);

    const gableRuns = eaveRuns(visibleRoofPieces([MAIN]));
    assert.equal(gableRuns.length, 2);
    for (const r of gableRuns) {
        near(r.y, 5);
        near(r.length, 20);
    }
    assert.equal(downpipes(gableRuns).length, 4); // oba odcinki > 10 m -> po 2 rury

    // Łączenie współliniowych odcinków po wycięciu otworu w połaci oraz krótki dach <= 10 m
    const shortGable = gable('sg', 0, 0, 8, 6, 'X');
    const shortRuns = eaveRuns(cutRoofWindows(visibleRoofPieces([{ ...shortGable, windows: [{ ...WINDOW, along: 4 }] }])));
    assert.equal(shortRuns.length, 2);
    assert.equal(downpipes(shortRuns).length, 2); // odcinki 8 m <= 10 m -> po 1 rurze na końcu q

    // Kopertowy 12 x 8 m z okapem 0,5 m -> obwód 13 x 9 m (dwa odcinki > 10 m, dwa <= 10 m)
    const hipRoof = hip('h', 0, 0, 12, 8, 'X', { overhang: 0.5 });
    const hipRuns = eaveRuns(visibleRoofPieces([hipRoof]));
    assert.equal(hipRuns.length, 4);
    near(hipRuns.reduce((s, r) => s + r.length, 0), 2 * (13 + 9));
    for (const r of hipRuns) {
        near(r.y, 4.5);
        // Koniec q każdego odcinka pokrywa się z początkiem p kolejnego w obwodzie
        assert.ok(hipRuns.some(o => o !== r && Math.hypot(o.p.x - r.q.x, o.p.z - r.q.z) < 1e-3));
    }
    // 2 długie rynny (4 końce) + 2 krótkie (2 końce q) = 6 kandydatów -> po połączeniu w narożnikach dokładnie 4 rury
    const pipes = downpipes(hipRuns);
    assert.equal(pipes.length, 4);
    for (const [cx, cz] of [[-0.5, -0.5], [12.5, -0.5], [12.5, 8.5], [-0.5, 8.5]]) {
        assert.ok(pipes.some(p => Math.hypot(p.x - cx, p.z - cz) < 0.01 && Math.abs(p.y - 4.5) < 0.01));
    }

    // Punkty bliższe niż 0,3 m łączą się w jeden
    const closePipes = downpipes([
        { p: { x: 0, z: 0 }, q: { x: 5, z: 0 }, y: 3, length: 5 },
        { p: { x: 5.2, z: 5 }, q: { x: 5.2, z: 0.1 }, y: 3, length: 4.9 }
    ]);
    assert.equal(closePipes.length, 1);
});

test('podbitki: dwuspadowy 2 prostokąty, kopertowy 4 trapezy z ukośnymi narożnikami, bez okapu nic', () => {
    const area = poly => Math.abs(poly.reduce((s, v, i) => { const w = poly[(i + 1) % poly.length]; return s + v.x * w.z - w.x * v.z; }, 0)) / 2;
    assert.deepEqual(soffits(visibleRoofPieces([MAIN])), []);
    const g = soffits(visibleRoofPieces([gable('g', 0, 0, 20, 8, 'X', { overhang: 0.5 })]));
    assert.equal(g.length, 2);
    g.forEach(s => { near(area(s.polygon), 21 * 0.5); assert.ok(s.y < 5 - 0.5, 'spód niżej niż okap'); });
    const h = soffits(visibleRoofPieces([hip('h', 0, 0, 10, 8, 'X', { overhang: 0.5 })]));
    assert.equal(h.length, 4);
    near(h.reduce((s, x) => s + area(x.polygon), 0), 11 * 9 - 10 * 8);
    // Lico ściany: wewnętrzne wierzchołki leżą na obrysie 10 × 8
    h.flatMap(s => s.polygon.slice(2)).forEach(v => assert.ok(near0(v.x, 0) || near0(v.x, 10) || near0(v.z, 0) || near0(v.z, 8)));
});
const near0 = (a, b) => Math.abs(a - b) < 1e-6;

test('rura spustowa nie wisi przy oknie kolankowym, które przerywa okap', () => {
    const run = (x0, x1, z = 7, y = 5) => ({ p: { x: x0, z }, q: { x: x1, z }, y, length: Math.abs(x1 - x0) });
    const xs = runs => downpipes(runs).map(p => p.x).sort((a, b) => a - b);
    assert.deepEqual(xs([run(1.14, 9.55), run(-9.5, 0.36)]), [-9.5, 9.55]);
    assert.deepEqual(xs([run(9.55, 1.14), run(0.36, -9.5)]), [-9.5, 9.55]);
    assert.deepEqual(xs([run(0, 3), run(4, 5), run(6, 9)]), [0, 9]); // środkowy odcinek między oknami bez rury
    assert.deepEqual(xs([run(0, 4), run(12, 16)]), [4, 16]); // dwa osobne dachy w jednej linii
});

test('rama szczytu wysuwa dach tylko na wolnym końcu z ramą o depth + FRAME_LAP', () => {
    const depth = 0.6;
    const withFrame0 = gable('f0', 0, 0, 10, 8, 'X', { overhang: 0.5, frames: [{ end: 0, depth, width: 0.6, band: 0.45 }] });
    const faces0 = roofFaces([withFrame0]);
    const xs0 = faces0.flatMap(f => f.polygon.map(p => p.x));
    near(Math.min(...xs0), -(0.5 + depth + FRAME_LAP), 1e-6);
    near(Math.max(...xs0), 10.5, 1e-6);

    const withFrame1Z = gable('f1', 0, 0, 8, 10, 'Z', { overhang: 0.3, frames: [{ end: 1, depth: 0.4, width: 0.5, band: 0.4 }] });
    const zs1 = roofFaces([withFrame1Z]).flatMap(f => f.polygon.map(p => p.z));
    near(Math.min(...zs1), -0.3, 1e-6);
    near(Math.max(...zs1), 10 + 0.3 + 0.4 + FRAME_LAP, 1e-6);

    // Szczyt skrzydła dociągnięty do głównego dachu (end: 1 przy z = 0) ignoruje ramę, a wolny (end: 0 przy z = -6) się wysuwa
    const wingBoth = { ...WING, overhang: 0.2, frames: [{ end: 0, depth: 0.5 }, { end: 1, depth: 0.8 }] };
    const wingFaces = roofFaces([MAIN, wingBoth]).filter(f => f.roof.id === 'wing');
    const wingZs = wingFaces.flatMap(f => f.polygon.map(p => p.z));
    near(Math.min(...wingZs), -6 - 0.2 - 0.5 - FRAME_LAP, 1e-6);
    near(Math.max(...wingZs), 4, 1e-6); // dociągnięte dokładnie do kalenicy MAIN (z = 4), bez ramy

    // Dachy inne niż GABLE i rama z depth <= 0 są ignorowane
    const hipWithFrame = hip('hf', 0, 0, 10, 8, 'X', { overhang: 0.4, frames: [{ end: 0, depth: 0.7 }] });
    near(Math.min(...roofFaces([hipWithFrame]).flatMap(f => f.polygon.map(p => p.x))), -0.4, 1e-6);
    const zeroDepth = gable('zd', 0, 0, 10, 8, 'X', { overhang: 0.4, frames: [{ end: 0, depth: 0 }] });
    near(Math.min(...roofFaces([zeroDepth]).flatMap(f => f.polygon.map(p => p.x))), -0.4, 1e-6);
});

test('gableEnds: wolne i dociągnięte szczyty oraz dachy bez szczytów', () => {
    const northWing = gable('nw', 6, 8, 12, 14, 'Z');
    const bridge = gable('br', 6, -6, 12, 0, 'Z');
    const southMain = gable('sm', 0, -14, 20, -6, 'X');
    assert.deepEqual(gableEnds(MAIN, [MAIN, WING]), [true, true]);
    assert.deepEqual(gableEnds(WING, [MAIN, WING]), [true, false]);
    assert.deepEqual(gableEnds(northWing, [MAIN, northWing]), [false, true]);
    assert.deepEqual(gableEnds(bridge, [MAIN, southMain, bridge]), [false, false]);
    assert.deepEqual(gableEnds(hip('h', 0, 0, 10, 8, 'X'), []), [false, false]);
    assert.deepEqual(gableEnds(flat('f', 0, 0, 10, 8, 3), []), [false, false]);
});

test('dach w kształcie L: okap przy koszu ma rurę na wolnym końcu, w narożniku kosza nie ma rury od krótkich okapów', () => {
    // Dwa dachy GABLE tworzące L: ramię główne 8 x 6 m (kalenica X) i skrzydło 6 x 5 m (kalenica Z); kosz w (6, 0)
    const armA = gable('a', 0, 0, 8, 6, 'X');
    const armB = gable('b', 0, -5, 6, 0, 'Z');
    const runs = eaveRuns(visibleRoofPieces([armA, armB]));
    assert.ok(runs.every(r => r.length <= 10));
    const pipes = downpipes(runs);

    // W narożniku kosza (6, 0) nie ma żadnej rury
    assert.ok(!pipes.some(p => Math.hypot(p.x - 6, p.z - 0) < 0.3), `rura w koszu: ${JSON.stringify(pipes)}`);
    // Oba okapy wychodzące z kosza mają rury na swoich wolnych końcach: (6, -5) oraz (8, 0)
    assert.ok(pipes.some(p => Math.hypot(p.x - 6, p.z - (-5)) < 0.05));
    assert.ok(pipes.some(p => Math.hypot(p.x - 8, p.z - 0) < 0.05));

    // Okap z oboma końcami w koszu (dach U) zostaje przy końcu q
    const leftWing = gable('lw', 0, -5, 3, 0, 'Z');
    const rightWing = gable('rw', 7, -5, 10, 0, 'Z');
    const mainU = gable('mu', 0, 0, 10, 6, 'X');
    const pipesU = downpipes(eaveRuns(visibleRoofPieces([mainU, leftWing, rightWing])));
    assert.ok(pipesU.some(p => Math.hypot(p.x - 7, p.z - 0) < 0.05));
    assert.ok(!pipesU.some(p => Math.hypot(p.x - 3, p.z - 0) < 0.3));
});
