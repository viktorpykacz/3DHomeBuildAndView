// Ścięte formatki i okucia szaf pod skosem: node --test tests/joiner-slope.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { roofFaces, slopeOver, fallOver, undersideAt } from '../StandaloneApp/wwwroot/roof.js';
import {
    WARDROBE_PRESETS, WARDROBE_ZONES, alignToSlope, fullWardrobe, lineOver,
    newWardrobe, slidingRun, steepness, topThickness, trimFall, wardrobeModel
} from '../StandaloneApp/wwwroot/wardrobe.js';
import {
    boardList, cardsSvg, edgeTotals, fittedNotes, sizeText, wardrobeBoards, wardrobeHardware
} from '../StandaloneApp/wwwroot/joiner.js';

const near = (a, b, msg = '', by = 1e-6) => assert.ok(Math.abs(a - b) < by, `${msg}: ${a} != ${b}`);
const total = (list, name) => list.filter(b => b.name === name).reduce((s, b) => s + b.count, 0);

// Skos w bok jak w tests/wardrobe-slope.test.mjs
const SLOPE_SIZE = { x: 2.8, y: 2.3, z: 0.6, slope: [[-1.4, 2.3, 0.9, 2.3], [0.9, 2.3, 1.4, 1.8]] };
// Skos do tyłu jak w tests/wardrobe-fall.test.mjs
const FACES = roofFaces([{ id: 'r', type: 'GABLE', x0: -5, x1: 5, z0: -4, z1: 4, pitch: 45, eave: 5, overhang: 0, thickness: 0.2, ridge: 'X' }]);
const BASE = 3.2, SPOT = { x: 0, z: -3.9, rotY: 0 }, RAW = { x: 1.6, y: 2.3, z: 0.6 };
const fallSized = (doors, raw = RAW) => ({ ...raw, ...trimFall(raw, fallOver(FACES, SPOT, raw, BASE, 0.02), doors) });
const roofAt = d => undersideAt(FACES, SPOT.x, SPOT.z + d).y - BASE - 0.02;

test('1. skos 45° w bok: ręcznie policzone wymiary i kąty wieńców, boków, przegrody i pleców', () => {
    const size = { x: 1.8, y: 2.3, z: 0.6, slope: [[-0.9, 1.8, -0.4, 2.3], [-0.4, 2.3, 0.9, 2.3]] };
    const config = { doors: 'NONE', top: 'SLOPE', columns: [{ width: 0.5, zones: [{ kind: 'OPEN' }] }, { zones: [{ kind: 'OPEN' }] }] };
    const boards = wardrobeBoards(size, config), of = name => boards.filter(b => b.name === name);
    const depth = 0.6 - 0.003, topT = 0.018 * Math.SQRT2;

    // Wieniec dolny i dwa odcinki wieńca górnego
    const [bottom] = of('Wieniec dolny');
    near(bottom.a, 1.8, 'wieniec dolny a'); near(bottom.b, depth, 'wieniec dolny b');
    assert.equal(bottom.bevel, undefined);

    const tops = of('Wieniec górny');
    assert.equal(tops.length, 2, 'dwa odcinki wieńca górnego');
    const slopedTop = tops.find(b => b.bevel), flatTop = tops.find(b => !b.bevel);
    near(slopedTop.a, Math.hypot(0.5, 0.5) + 0.018, 'wieniec skośny długość');
    near(slopedTop.b, depth, 'wieniec skośny głębokość');
    assert.deepEqual(slopedTop.bevel, { on: 'a', angle: 45 });
    assert.deepEqual(slopedTop.edges, [slopedTop.a]);
    near(flatTop.a, 1.3, 'wieniec poziomy długość');
    near(flatTop.b, depth, 'wieniec poziomy głębokość');
    assert.deepEqual(flatTop.edges, [1.3]);

    // Boki: lewy na [-0.9, -0.882] pod skosem, prawy na [0.882, 0.9] prosty
    const sides = of('Bok');
    assert.equal(sides.length, 2, 'dwa różne boki');
    const leftSide = sides.find(b => b.bevel), rightSide = sides.find(b => !b.bevel);
    near(leftSide.a, 1.818 - topT - 0.098, 'lewy bok wysokość');
    near(leftSide.b, depth);
    assert.deepEqual(leftSide.bevel, { on: 'a', angle: 45 });
    near(rightSide.a, 2.3 - 0.018 - 0.098, 'prawy bok wysokość');
    near(rightSide.b, depth);

    // Odsłonięty pojedynczy bok L i R
    const leftSeen = wardrobeBoards(size, config, { sides: 'L' }).find(b => b.name === 'Bok widoczny');
    assert.equal(leftSeen.material, 'FRONT');
    near(leftSeen.a, leftSide.a);
    assert.deepEqual(leftSeen.bevel, { on: 'a', angle: 45 });
    const rightSeen = wardrobeBoards(size, config, { sides: 'R' }).find(b => b.name === 'Bok widoczny');
    near(rightSeen.a, rightSide.a);
    assert.equal(rightSeen.bevel, undefined);

    // Przegroda na -0,4 ([-0.409, -0.391])
    const [div] = of('Przegroda pionowa');
    near(div.a, 2.3 - topT - 0.098, 'przegroda wysokość');
    near(div.b, depth);
    assert.deepEqual(div.bevel, { on: 'a', angle: 45 });

    // Plecy: lewa kolumna ścięta, prawa prostokątna
    const backs = of('Plecy');
    assert.equal(backs.length, 2);
    const slopedBack = backs.find(b => b.shape), flatBack = backs.find(b => !b.shape);
    near(slopedBack.a, 2.3 - 0.08, 'plecy skośne a');
    near(slopedBack.b, 0.5, 'plecy skośne b');
    assert.deepEqual(sizeText(slopedBack), ['2220 / 1720, 45°', '500']);
    near(flatBack.a, 2.3 - 0.08, 'plecy proste a');
    near(flatBack.b, 1.3, 'plecy proste b');
    assert.deepEqual(sizeText(flatBack), ['2220', '1300']);
});

test('2. skos do tyłu: boki ze ściętym tylnym rogiem, wysokość z tyłu, pleców i wieńców policzone ręcznie', () => {
    // Wariant A: skos 45° + płaska góra z przodu -> pięciokątny bok (3 kąty proste i ścięty tylny róg)
    const size5 = { x: 1.6, y: 2.1, z: 0.6, fall: [[0, 1.7, 0.4, 2.1], [0.4, 2.1, 0.6, 2.1]] };
    const cfg = { doors: 'NONE', top: 'SLOPE', columns: [{ zones: [{ kind: 'OPEN' }] }, { zones: [{ kind: 'OPEN' }] }] };
    const boards5 = wardrobeBoards(size5, cfg), of5 = name => boards5.filter(b => b.name === name);
    const topT = 0.018 * Math.SQRT2, depth = 0.597;

    const [side5] = of5('Bok'), [div5] = of5('Przegroda pionowa'), [back5] = of5('Plecy');
    assert.equal(side5.count, 2);
    assert.equal(div5.count, 1);
    assert.equal(side5.shape.length, 5, 'pięć wierzchołków: cztery proste rogi minus jeden ścięty');
    near(side5.a, 2.1 - topT - 0.098, 'bok wysokość z przodu');
    near(side5.b, depth, 'bok głębokość');
    assert.deepEqual(side5.edges, [side5.a]);
    const backEdge5 = Math.max(...side5.shape.filter(([, q]) => q < 1e-4).map(([p]) => p));
    near(backEdge5, 1.703 - topT - 0.098, 'wysokość boku z tyłu na z = HDF');
    assert.deepEqual(div5.shape, side5.shape);
    near(back5.a, 1.7 - 0.08, 'wysokość pleców');
    assert.equal(back5.shape, undefined, 'plecy pod fall są prostokątem');

    const tops5 = of5('Wieniec górny');
    assert.equal(tops5.length, 2, 'dwa odcinki wieńca górnego');
    const slopedTop5 = tops5.find(b => b.bevel), flatTop5 = tops5.find(b => !b.bevel);
    near(slopedTop5.a, 1.6);
    near(slopedTop5.b, Math.hypot(0.397, 0.397) + 0.018, 'skośny odcinek wieńca od HDF do 0,4');
    assert.deepEqual(slopedTop5.bevel, { on: 'b', angle: 45 });
    assert.deepEqual(slopedTop5.edges, [], 'tylny odcinek wieńca nieoklejany');
    near(flatTop5.a, 1.6); near(flatTop5.b, 0.2);
    assert.deepEqual(flatTop5.edges, [1.6], 'przedni odcinek wieńca oklejany');

    // Wariant B: zarys prosto z dachu (trimFall daje < 5 mm płaskiej góry przy froncie -> łączy się w jeden wieniec, bok ma 4 rogi)
    const size4 = fallSized('HINGED'), inner4 = 0.578, depth4 = inner4 - 0.003;
    const boards4 = wardrobeBoards(size4, { ...cfg, doors: 'HINGED' }), of4 = name => boards4.filter(b => b.name === name);
    const [top4] = of4('Wieniec górny'), [side4] = of4('Bok'), [back4] = of4('Plecy');
    assert.equal(of4('Wieniec górny').length, 1, 'odcinek < 5 mm przy froncie doliczony do sąsiedniego');
    assert.deepEqual(top4.bevel, { on: 'b', angle: 45 });
    assert.deepEqual(top4.edges, [1.6]);
    assert.equal(side4.shape.length, 4, 'cztery rogi boku: prosty dół i przód, ścięta góra');
    near(side4.a, size4.y - topT - 0.098, 'wysokość z przodu');
    near(side4.b, depth4, 'głębokość boku');
    const backEdge4 = Math.max(...side4.shape.filter(([, q]) => q < 1e-4).map(([p]) => p));
    near(backEdge4, roofAt(0.003) - topT - 0.098, 'wysokość boku z tyłu', 1e-4);
    near(back4.a, size4.fall[0][1] - 0.08, 'plecy z dachu');
});

function checkPolygon(b, label) {
    assert.ok(Number.isFinite(b.a) && Number.isFinite(b.b) && b.a > 0 && b.b > 0 && b.t > 0 && b.count > 0, `${label} wymiary`);
    for (const e of b.edges) assert.ok(Number.isFinite(e) && e > 0, `${label} obrzeże`);
    if (b.bevel) assert.ok(['a', 'b'].includes(b.bevel.on) && Number.isFinite(b.bevel.angle) && b.bevel.angle > 0, `${label} bevel`);
    if (!b.shape) return;
    const pts = b.shape, n = pts.length;
    assert.ok(n >= 3, `${label} co najmniej 3 punkty`);
    for (let i = 0; i < n; i++) {
        const [p, q] = pts[i], [np, nq] = pts[(i + 1) % n], prev = pts[(i - 1 + n) % n];
        assert.ok(Number.isFinite(p) && Number.isFinite(q), `${label} NaN w shape`);
        assert.ok(p >= -1e-9 && p <= b.a + 1e-9 && q >= -1e-9 && q <= b.b + 1e-9, `${label} poza a×b: ${p},${q} vs ${b.a},${b.b}`);
        assert.ok(Math.hypot(np - p, nq - q) >= 0.001 - 1e-6, `${label} punkty bliższe niż 1 mm`);
        const vx = np - prev[0], vy = nq - prev[1], len = Math.hypot(vx, vy);
        const dist = len > 1e-6 ? Math.abs((p - prev[0]) * vy - (q - prev[1]) * vx) / len : 0;
        const dot = (p - prev[0]) * (np - p) + (q - prev[1]) * (nq - q);
        assert.ok(!(dot > 0 && dist < 0.0004), `${label} punkt na prostej`);
    }
    near(Math.min(...pts.map(p => p[0])), 0, `${label} min p`);
    near(Math.min(...pts.map(p => p[1])), 0, `${label} min q`);
    near(Math.max(...pts.map(p => p[0])), b.a, `${label} max p`);
    near(Math.max(...pts.map(p => p[1])), b.b, `${label} max q`);
}

function checkMatchesModel(size, config, label) {
    const m = wardrobeModel(size, config), boards = wardrobeBoards(size, config), hw = wardrobeHardware(size, config, { handle: 'BAR' });
    for (const b of boards) checkPolygon(b, `${label} ${b.name}`);
    for (const h of hw) assert.ok(h.count > 0 && !/NaN|undefined/.test(h.name), `${label} ${h.name}`);
    const list = boardList([{ no: 1, boards }]);
    for (const row of list) assert.ok(row.cells.every(c => !/NaN|undefined/.test(c)), `${label} boardList`);

    // Suma szerokości pleców = szerokość szafy
    const backWidth = boards.filter(b => b.name === 'Plecy').reduce((s, b) => s + b.count * b.b, 0);
    near(backWidth, size.x, `${label} szerokość pleców`);

    // Liczba półek i szuflad zgadza się z bryłami modelu
    const modelShelves = m.shell.filter(p => p.shape === 'box' && p.mat === 'white' && Math.abs(p.h - 0.018) < 1e-6 && Math.abs(p.w - 0.018) > 1e-4 && p.y > 0.081 && p.y < size.y - 0.019).length;
    const boardShelves = total(boards, 'Półka') + total(boards, 'Półka na buty') + total(boards, 'Półka stała');
    assert.equal(boardShelves, modelShelves, `${label} półki`);

    const modelCrates = m.frame.pulls.filter(p => p.crate).length;
    assert.equal(total(boards, 'Dno szuflady'), modelCrates, `${label} skrzynki szuflad`);
    assert.equal(total(boards, 'Front szuflady'), modelCrates, `${label} fronty szuflad`);

    // Wszystkie fronty stałe w shell (Panel stały, Panel z wieszakami, Front siedziska, Front stały + zablokowane pulls)
    const blockedFronts = m.frame.pulls.filter(p => m.blocked.includes(p.column) && p.front.length).length;
    const shellFronts = m.shell.filter(p => p.mat === 'front').length;
    const boardShellFronts = total(boards, 'Panel stały') + total(boards, 'Panel z wieszakami') + total(boards, 'Front siedziska') + total(boards, 'Front stały') + blockedFronts;
    assert.equal(boardShellFronts, shellFronts, `${label} fronty stałe w modelu`);
}

test('3. wszystkie presety, strefy, drzwi i oba skosy: poprawne kształty, półki, szuflady, plecy i lustra', () => {
    for (const doors of ['NONE', 'HINGED', 'SLIDING']) {
        const fall = fallSized(doors);
        for (const id of Object.keys(WARDROBE_PRESETS)) {
            const base = alignToSlope(SLOPE_SIZE, { ...newWardrobe(2.3, 2.3, doors), top: 'SLOPE', ...(doors !== 'NONE' && { mirror: 'ALL' }) });
            base.columns[base.columns.length - 1].zones = WARDROBE_PRESETS[id].make();
            checkMatchesModel(SLOPE_SIZE, base, `slope ${doors} ${id}`);

            const fallCfg = { doors, top: 'SLOPE', ...(doors !== 'NONE' && { mirror: 'ALL' }), columns: [{ zones: WARDROBE_PRESETS[id].make() }, { zones: WARDROBE_PRESETS[id].make() }] };
            checkMatchesModel(fall, fallCfg, `fall ${doors} ${id}`);
        }
        for (const kind of Object.keys(WARDROBE_ZONES)) {
            const slopeCfg = alignToSlope(SLOPE_SIZE, { doors, top: 'SLOPE', columns: [{ zones: [{ kind }] }, { zones: [{ kind }] }] });
            slopeCfg.columns.at(-1).zones = [{ kind }];
            checkMatchesModel(SLOPE_SIZE, slopeCfg, `slope zone ${doors} ${kind}`);

            // Także wysoko pod skosem do tyłu, gdzie płytkie strefy odpadają albo dostają Front stały
            for (const low of [0.3, 1.35]) {
                const fallCfg = { doors, top: 'SLOPE', columns: [{ zones: [{ kind: 'OPEN', height: low }, { kind }] }] };
                checkMatchesModel(fall, fallCfg, `fall zone ${doors} ${kind} ${low}`);
            }
        }
    }

    // Drzwi pod skosem z lustrem: obrzeże dookoła wielokąta i lustro z tym samym shape
    const mirrored = wardrobeBoards(SLOPE_SIZE, alignToSlope(SLOPE_SIZE, { ...newWardrobe(2.3, 2.3, 'HINGED'), mirror: 'ALL', top: 'SLOPE' }));
    const slopedDoor = mirrored.find(b => b.name === 'Drzwi' && b.shape), slopedMirror = mirrored.find(b => b.name === 'Lustro' && b.shape);
    assert.ok(slopedDoor && slopedMirror);
    assert.deepEqual(slopedMirror.shape, slopedDoor.shape);
    assert.equal(slopedDoor.edges.length, slopedDoor.shape.length);

    // Front stały w strefie DRAWERS, gdy u góry pod skosem szuflada się nie mieści, ale sam front tak
    const fallNone = fallSized('NONE');
    const drawerCfg = { doors: 'NONE', top: 'SLOPE', columns: [{ zones: [{ kind: 'OPEN', height: 1.5 }, { kind: 'DRAWERS', height: 0.45, count: 2 }] }] };
    const drawerBoards = wardrobeBoards(fallNone, drawerCfg);
    assert.ok(total(drawerBoards, 'Front stały') > 0, 'powstaje Front stały bez skrzynki');
    checkMatchesModel(fallNone, drawerCfg, 'fall Front stały');

    // Pionowy uskok skosu zostaje w shape pleców i drzwi
    const stepSize = { x: 2.8, y: 2.3, z: 0.6, slope: [[-1.4, 2.3, 0.4, 2.3], [0.4, 2.3, 1.2, 1.5], [1.2, 1.38, 1.36, 1.38], [1.36, 1.38, 1.4, 1.34]] };
    const stepBoards = wardrobeBoards(stepSize, { doors: 'HINGED', top: 'SLOPE', columns: [{ width: 1.8, zones: [{ kind: 'OPEN' }] }, { zones: [{ kind: 'OPEN' }] }] });
    const stepBack = stepBoards.find(b => b.name === 'Plecy' && b.shape);
    assert.ok(stepBack.shape.some(([p, q], i, all) => { const [np, nq] = all[(i + 1) % all.length]; return Math.abs(nq - q) < 1e-4 && Math.abs(np - p) > 0.1; }), 'pionowy uskok zachowany');
});

test('4. każda pionowa płyta postawiona na swoim miejscu mieści się pod skosem pomniejszonym o górną płytę', () => {
    const T = 0.018, PLINTH = 0.08, HDF = 0.003;
    // Wzdłuż szerokości (slope): spód górnej płyty w punkcie u
    const underSlopeAt = (size, u) => {
        const segs = size.slope.filter(s => u >= s[0] - 1e-6 && u <= s[2] + 1e-6);
        return Math.min(...segs.map(s => s[1] + (s[3] - s[1]) * (u - s[0]) / (s[2] - s[0]) - T * steepness(s)));
    };
    for (const doors of ['NONE', 'HINGED', 'SLIDING']) {
        const config = fullWardrobe(alignToSlope(SLOPE_SIZE, { ...newWardrobe(2.3, 2.3, doors), top: 'SLOPE' }), SLOPE_SIZE);
        const m = wardrobeModel(SLOPE_SIZE, config), boards = wardrobeBoards(SLOPE_SIZE, config, { sides: 'L' });
        const spans = [[-SLOPE_SIZE.x / 2, -SLOPE_SIZE.x / 2 + T, 'Bok widoczny'], ...m.frame.cells.slice(0, -1).map(c => [c.x1, c.x1 + T, 'Przegroda pionowa']), [SLOPE_SIZE.x / 2 - T, SLOPE_SIZE.x / 2, 'Bok']];
        const pool = boards.flatMap(b => Array.from({ length: b.count }, () => b));
        for (const [u0, u1, name] of spans) {
            const line = lineOver(SLOPE_SIZE, u0, u1), high = Math.max(...line.map(p => p[1])), expectedA = high - topThickness(SLOPE_SIZE, u0, u1) - (PLINTH + T);
            const idx = pool.findIndex(b => b.name === name && Math.abs(b.a - expectedA) < 1e-5);
            assert.ok(idx >= 0, `${doors} znaleziono ${name} na [${u0}, ${u1}]`);
            const [board] = pool.splice(idx, 1);
            const drop = board.bevel ? T * Math.tan(board.bevel.angle * Math.PI / 180) : 0;
            const leftFalls = line[0][1] < line.at(-1)[1] - 1e-6, rightFalls = line.at(-1)[1] < line[0][1] - 1e-6;
            const topLeft = PLINTH + T + board.a - (leftFalls ? drop : 0), topRight = PLINTH + T + board.a - (rightFalls ? drop : 0);
            assert.ok(topLeft <= underSlopeAt(SLOPE_SIZE, u0) + 1e-3, `${doors} ${name} lewy brzeg ${topLeft} > ${underSlopeAt(SLOPE_SIZE, u0)}`);
            assert.ok(topRight <= underSlopeAt(SLOPE_SIZE, u1) + 1e-3, `${doors} ${name} prawy brzeg ${topRight} > ${underSlopeAt(SLOPE_SIZE, u1)}`);
        }

        // W głąb (fall): każdy wierzchołek boku i przegrody mieści się pod spodem górnej płyty
        const fall = fallSized(doors), fallBoards = wardrobeBoards(fall, { doors, top: 'SLOPE', columns: [{ zones: [{ kind: 'SHELVES' }] }, { zones: [{ kind: 'RAIL' }] }] });
        const underFallAt = z => {
            const segs = fall.fall.filter(s => z >= s[0] - 1e-6 && z <= s[2] + 1e-6);
            return Math.min(...segs.map(s => s[1] + (s[3] - s[1]) * (z - s[0]) / (s[2] - s[0]) - T * steepness(s)));
        };
        for (const b of fallBoards.filter(x => x.name === 'Bok' || x.name === 'Przegroda pionowa')) {
            assert.ok(b.shape);
            for (const [p, q] of b.shape) assert.ok(PLINTH + T + p <= underFallAt(HDF + q) + 1e-3, `fall ${doors} ${b.name} z=${HDF + q}`);
        }
    }
});

test('5. kolumna ze stałym panelem nie ma półek, drążka ani okuć; tor ma długość odcinka pełnej wysokości', () => {
    const size = { x: 2.8, y: 2.3, z: 0.6, slope: [[-1.4, 2.3, 0.2, 2.3], [0.2, 2.3, 1.4, 0.32]] };
    const config = {
        doors: 'SLIDING', mirror: 'ALL', top: 'SLOPE',
        columns: [
            { width: 0.8, zones: [{ kind: 'OPEN' }] },
            { width: 0.8, zones: [{ kind: 'OPEN' }] },
            { width: 0.6, zones: [{ kind: 'SHELVES', count: 3 }] },
            { zones: [{ kind: 'RAIL' }, { kind: 'SHELVES', count: 4 }, { kind: 'DRAWERS', count: 2 }] }
        ]
    };
    const m = wardrobeModel(size, config), boards = wardrobeBoards(size, config), hw = wardrobeHardware(size, config, { handle: 'BAR' });
    assert.equal(m.frame.cells[3].isTight, true);
    assert.equal(m.frame.still.length, 1);

    // Stały panel i lustro na nim powstały, a wnętrze 4. kolumny nie powstało
    const panel = boards.find(b => b.name === 'Panel stały');
    assert.ok(panel && panel.material === 'FRONT' && panel.shape);
    assert.ok(boards.some(b => b.name === 'Lustro' && b.shape && JSON.stringify(b.shape) === JSON.stringify(panel.shape)));
    assert.equal(total(boards, 'Półka'), 3, 'tylko półki z 3. kolumny');
    assert.equal(total(boards, 'Półka stała'), 0, 'brak półek stałych z kolumny isTight');
    assert.equal(total(boards, 'Front szuflady'), 0, 'brak szuflad z kolumny isTight');
    assert.ok(!hw.some(h => /Drążek|Prowadnice/.test(h.name)), 'brak drążka i prowadnic z kolumny isTight');
    assert.equal(hw.find(h => h.name === 'Podpórka półki').count, 3 * 4, 'podpórki tylko dla 3. kolumny');
    assert.equal(hw.find(h => h.name === 'Zawias').count, 5, 'zawiasy tylko dla drzwi 3. kolumny, stały panel bez zawiasów');

    // Tor ma długość odcinka pełnej wysokości (1600 mm), nie całej szafy (2800 mm)
    const run = slidingRun(size, fullWardrobe(config, size).columns);
    near(run.x1 - run.x0, 1.6);
    assert.ok(hw.some(h => h.name.includes('tor 1600 mm')));
    assert.ok(!hw.some(h => h.name.includes('2800')));
});

test('6. sizeText we wszystkich wariantach, rozróżnianie shape i bevel, uwaga i zgodność bez skosu', () => {
    // Bez nowych pól
    assert.deepEqual(sizeText({ a: 2.222, b: 0.497 }), ['2222', '497']);
    // Trapez ze skosem 45°
    assert.deepEqual(sizeText({ a: 2.212, b: 0.46, shape: [[0, 0], [1.752, 0], [2.212, 0.46], [0, 0.46]] }), ['2212 / 1752, 45°', '460']);
    // Trójkąt (krótszy bok to sam róg -> 0)
    assert.deepEqual(sizeText({ a: 0.4, b: 0.4, shape: [[0, 0], [0.4, 0.4], [0, 0.4]] }), ['400 / 0, 45°', '400']);
    // Różne kąty skosu -> wg karty
    assert.deepEqual(sizeText({ a: 2.212, b: 0.6, shape: [[0, 0], [1.752, 0], [2.1, 0.2], [2.212, 0.6], [0, 0.6]] }), ['2212 / 1752, wg karty', '600']);
    // Bevel na a i na b
    assert.deepEqual(sizeText({ a: 1.234, b: 0.597, bevel: { on: 'a', angle: 45 } }), ['1234, skos 45°', '597']);
    assert.deepEqual(sizeText({ a: 1.6, b: 0.65, bevel: { on: 'b', angle: 33.6 } }), ['1600', '650, skos 34°']);

    // Dwie płyty o tym samym prostokącie i innym shape albo bevel nie sumują się, a pole liczy się z prostokąta
    const b1 = { name: 'Drzwi', a: 2.0, b: 0.5, t: 0.018, count: 1, material: 'FRONT', edges: [2, 0.5, 1.5, Math.hypot(0.5, 0.5)], shape: [[0, 0], [1.5, 0], [2, 0.5], [0, 0.5]] };
    const b2 = { name: 'Drzwi', a: 2.0, b: 0.5, t: 0.018, count: 1, material: 'FRONT', edges: [2, 0.5, 1.6, Math.hypot(0.4, 0.5)], shape: [[0, 0], [1.6, 0], [2, 0.5], [0, 0.5]] };
    const rows = boardList([{ no: 1, boards: [b1, b2] }]);
    assert.equal(rows.length, 2, 'inny shape to osobny wiersz');
    assert.equal(rows[0].cells[1], '2000 / 1500, 45°');
    near(edgeTotals(rows)[0].area, 2 * 2.0 * 0.5, 'pole z prostokąta a × b');

    // Uwaga w fittedNotes dla slope i fall
    assert.match(fittedNotes('wardrobe_built', SLOPE_SIZE, newWardrobe(2.8, 2.3)).join(' '), /Wymiary pod skosem zmierz na budowie/);
    assert.match(fittedNotes('wardrobe_built', fallSized('NONE'), newWardrobe(1.6, 2.3, 'NONE')).join(' '), /Drugi wymiar i kąt przy długości to krótszy bok i nachylenie skosu\./);

    // Bez slope i fall nic się nie zmienia (także gdy top: 'SLOPE' bez zarysu)
    const flat = { x: 1.8, y: 2.4, z: 0.6 }, plainCfg = newWardrobe(1.8, 2.4, 'HINGED'), topCfg = { ...plainCfg, top: 'SLOPE' };
    assert.deepEqual(wardrobeBoards(flat, topCfg), wardrobeBoards(flat, plainCfg));
    assert.deepEqual(wardrobeHardware(flat, topCfg, { handle: 'BAR' }), wardrobeHardware(flat, plainCfg, { handle: 'BAR' }));
    assert.doesNotMatch(fittedNotes('wardrobe_built', flat, topCfg).join(' '), /zmierz na budowie/);
    assert.doesNotMatch(cardsSvg({ x: 0, y: 0, w: 270, h: 170 }, [{ numbers: [1], title: 'Szafa', assetId: 'wardrobe_built', size: flat, config: plainCfg, boards: wardrobeBoards(flat, plainCfg), hardware: wardrobeHardware(flat, plainCfg), notes: [] }]), /NaN|undefined/);
});

test('7. załamanie ułamek milimetra od granicy kolumny nie robi z prostej płyty ściętej', () => {
    const bend = -0.7128730162779188, size = { x: 2.209, y: 2.73, z: 0.5, slope: [[-1.1045, 2.338373016277919, bend, 2.73], [bend, 2.73, 1.1045, 2.73]] };
    for (const width of [0.3905, 0.391, 0.3914, 0.3916, 0.392]) {
        const backs = wardrobeBoards(size, { doors: 'NONE', top: 'SLOPE', columns: [{ width, zones: [{ kind: 'OPEN' }] }, { zones: [{ kind: 'OPEN' }] }] }).filter(b => b.name === 'Plecy');
        assert.equal(backs.filter(b => b.shape).length, 1, `${width}: ${backs.map(b => sizeText(b)[0]).join('; ')}`);
        assert.match(sizeText(backs.find(b => b.shape))[0], /, 45°$/);
    }
});
