import test from 'node:test';
import assert from 'node:assert/strict';
import {
    autoRidge, clipOpeningToRoof, cutRoofWindows, dormerCheeks, dormerFits, dormerRoof, expandRoofs, heightOn, insetShape, kneeWindow, kneeWindowFits, locateOnRoof, lowerRoofLine, roofWindowFromPlan,
    pointOnRoof, polygonArea, ridgeHeight, roofBreaks, roofFaces, roofLines, roofWindowDist, roofWindowFits,
    roofWindowRect, roofWindowSill, shapeTop, undersideAt, visibleRoofPieces, wallTopProfile
} from '../StandaloneApp/wwwroot/roof.js';

const near = (a, b, eps = 0.01) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
const gable = (id, x0, z0, x1, z1, ridge, extra = {}) => ({ id, type: 'GABLE', x0, z0, x1, z1, ridge, pitch: 45, eave: 5, overhang: 0, thickness: 0.3, ...extra });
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
