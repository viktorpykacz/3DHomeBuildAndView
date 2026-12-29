import test from 'node:test';
import assert from 'node:assert/strict';
import {
    FACADE_LIGHTS,
    FACADE_FINISHES,
    FACADE_FINISH_LOOK,
    facadeLightParts,
    facadeLightSize,
    lineWash,
    readFacadeLight,
    wallWash,
    washesOf
} from '../StandaloneApp/wwwroot/facade-lights.js';

const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `oczekiwano ${b}, otrzymano ${a}`);

function assertCleanValue(value, path = 'root') {
    assert.notEqual(value, undefined, `${path} jest undefined`);
    if (typeof value === 'number') {
        assert.ok(Number.isFinite(value), `${path} nie jest liczbą skończoną: ${value}`);
        return;
    }
    if (Array.isArray(value)) {
        value.forEach((item, idx) => assertCleanValue(item, `${path}[${idx}]`));
        return;
    }
    if (value && typeof value === 'object') {
        for (const [k, v] of Object.entries(value)) {
            assertCleanValue(v, `${path}.${k}`);
        }
    }
}

test('FACADE_LIGHTS zawiera wszystkie 10 opraw z domyślną barwą 3000 K i kątem 15–60°', () => {
    const expected = [
        ['WALL_DOWN', 'Kinkiet w dół', 'WALL', false],
        ['WALL_UP_DOWN', 'Kinkiet góra-dół', 'WALL', false],
        ['GROUND_WASH', 'Reflektor na elewację', 'GROUND', false],
        ['TREE_SPOT', 'Reflektor na drzewo', 'GROUND', false],
        ['BOLLARD', 'Słupek', 'GROUND', false],
        ['SOFFIT_SPOT', 'Oczko w podbitce', 'SOFFIT', false],
        ['EAVE_LINE', 'Linia LED pod okapem', 'SOFFIT', true],
        ['PLINTH_LINE', 'Linia LED przy cokole', 'WALL', true],
        ['STEP_LINE', 'LED pod stopniem', 'WALL', true],
        ['HOUSE_NUMBER', 'Podświetlony numer domu', 'WALL', false]
    ];
    assert.deepEqual(Object.keys(FACADE_LIGHTS), expected.map(([id]) => id));
    assertCleanValue(FACADE_LIGHTS, 'FACADE_LIGHTS');

    for (const [id, name, mount, linear] of expected) {
        const spec = FACADE_LIGHTS[id];
        assert.equal(spec.name, name, id);
        assert.equal(spec.mount, mount, id);
        assert.equal(spec.kelvin, 3000, id);
        assert.ok(spec.beam >= 15 && spec.beam <= 60, `${id} beam=${spec.beam}`);
        assert.ok(spec.lumen > 0, `${id} lumen=${spec.lumen}`);
        assert.equal(Boolean(spec.linear), linear, id);
        if (!linear) assert.equal('linear' in spec, false, id);
    }
});

test('readFacadeLight poprawia ustawienia poza zakresem i dobiera pola opcjonalne', () => {
    const def = readFacadeLight();
    assert.equal(def.fixture, 'WALL_DOWN');
    assert.equal(def.kelvin, 3000);
    assert.equal(def.finish, 'black');
    assert.equal('length' in def, false);
    assert.equal('text' in def, false);
    assertCleanValue(def);

    for (const k of [2700, 3000, 4000]) {
        assert.equal(readFacadeLight({ kelvin: k }).kelvin, k);
    }
    assert.equal(readFacadeLight({ kelvin: 1800 }).kelvin, 3000);
    assert.equal(readFacadeLight({ kelvin: 5000 }).kelvin, 3000);
    assert.equal(readFacadeLight({ kelvin: 'abc' }).kelvin, 3000);

    for (const finish of ['black', 'anthracite', 'white', 'steel', 'corten']) {
        assert.equal(readFacadeLight({ finish }).finish, finish);
    }
    assert.equal(readFacadeLight({ finish: 'gold' }).finish, 'black');

    assert.equal(readFacadeLight({ beam: 5 }).beam, 15);
    assert.equal(readFacadeLight({ beam: -30 }).beam, 15);
    assert.equal(readFacadeLight({ beam: 120 }).beam, 60);

    const lowLumen = readFacadeLight({ lumen: -20 });
    const highLumen = readFacadeLight({ lumen: 99999 });
    assert.ok(lowLumen.lumen >= 50 && lowLumen.lumen <= 5000);
    assert.ok(highLumen.lumen >= 50 && highLumen.lumen <= 5000);
    assert.ok(lowLumen.lumen < highLumen.lumen);

    const nonLinear = readFacadeLight({ fixture: 'BOLLARD', length: 4, text: '15' });
    assert.equal('length' in nonLinear, false);
    assert.equal('text' in nonLinear, false);

    assert.equal(readFacadeLight({ fixture: 'EAVE_LINE', length: 0.02 }).length, 0.2);
    assert.equal(readFacadeLight({ fixture: 'PLINTH_LINE', length: 45 }).length, 12);
    assert.equal(readFacadeLight({ fixture: 'STEP_LINE', length: 2.5 }).length, 2.5);

    const numLong = readFacadeLight({ fixture: 'HOUSE_NUMBER', text: '12345678', length: 3 });
    assert.equal(numLong.text, '12345');
    assert.ok(numLong.text.length <= 5);
    assert.equal('length' in numLong, false);

    const numEmpty = readFacadeLight({ fixture: 'HOUSE_NUMBER', text: '   ' });
    assert.ok(typeof numEmpty.text === 'string' && numEmpty.text.length >= 1 && numEmpty.text.length <= 5);
});

test('facadeLightParts zwraca poprawne bryły z glow i właściwym położeniem dla każdej oprawy', () => {
    const allowedShapes = new Set(['box', 'tube']);
    const allowedMats = new Set(['body', 'glow', 'metal']);

    for (const [id, spec] of Object.entries(FACADE_LIGHTS)) {
        const light = readFacadeLight({ fixture: id });
        const parts = facadeLightParts(light);
        assert.ok(Array.isArray(parts) && parts.length >= 2, id);
        assertCleanValue(parts, id);
        assert.ok(parts.some(p => p.mat === 'glow'), `${id} musi mieć glow`);

        for (const p of parts) {
            assert.ok(allowedShapes.has(p.shape), `${id}: nieznany kształt ${p.shape}`);
            assert.ok(allowedMats.has(p.mat), `${id}: niedozwolony materiał ${p.mat}`);
            assert.ok(p.w > 0 && p.h > 0 && p.d > 0, `${id}: wymiary muszą być dodatnie`);
        }

        const minY = Math.min(...parts.map(p => p.y));
        const maxY = Math.max(...parts.map(p => p.y + p.h));
        if (spec.mount === 'WALL') {
            near((minY + maxY) / 2, 0, 1e-9);
            const minZ = Math.min(...parts.map(p => p.z - p.d / 2));
            assert.ok(minZ >= -1e-9, `${id}: wchodzi w ścianę (minZ=${minZ})`);
        } else if (spec.mount === 'GROUND') {
            near(minY, 0, 1e-9);
            assert.ok(maxY > 0, id);
        } else if (spec.mount === 'SOFFIT') {
            near(maxY, 0, 1e-9);
            assert.ok(minY < 0, id);
        }

        if (spec.linear) {
            const shortW = Math.max(...facadeLightParts({ fixture: id, length: 0.5 }).map(p => p.w));
            const longW = Math.max(...facadeLightParts({ fixture: id, length: 3.2 }).map(p => p.w));
            near(shortW, 0.5, 1e-9);
            near(longW, 3.2, 1e-9);
        }
    }
});

test('wallWash: jasność w trzech punktach zgadza się z obliczeniem ręcznym oraz z ograniczeniem |r| >= 0,15 m', () => {
    const beam = 60;
    const m = Math.log(0.5) / Math.log(Math.cos((beam / 2) * Math.PI / 180));
    const wash = wallWash({
        source: { u: 1, y: 1, d: 1 },
        aim: { u: 0, y: 0, d: -2 }, // niejednostkowy wektor kierunku prostopadle do ściany
        beam,
        wall: { u0: 0, u1: 2, y0: 0, y1: 2 },
        cell: 0.5
    });
    assertCleanValue(wash);

    // Punkt 1: (1, 1) na osi -> |r| = 1, cos θ = 1, I = 1, E = 1 * 1 / 1^3 = 1 (maksimum siatki)
    near(wash.peak, 1, 1e-12);

    const targetCell = wash.cells.find(c => Math.abs(c.u0 - 1) < 1e-9 && Math.abs(c.y0 - 1) < 1e-9);
    assert.ok(targetCell, 'brak komórki [1, 1.5] x [1, 1.5]');

    // Punkt 2: (1.5, 1) -> r = (0.5, 0, -1), |r| = sqrt(1.25), cos θ = 1 / sqrt(1.25)
    const r2 = Math.hypot(0.5, 0, 1);
    const e2 = Math.pow(1 / r2, m) * 1 / (r2 ** 3);

    // Punkt 3: (1.5, 1.5) -> r = (0.5, 0.5, -1), |r| = sqrt(1.5), cos θ = 1 / sqrt(1.5)
    const r3 = Math.hypot(0.5, 0.5, 1);
    const e3 = Math.pow(1 / r3, m) * 1 / (r3 ** 3);

    near(targetCell.a[0], 1, 1e-12);
    near(targetCell.a[1], e2, 1e-12);
    near(targetCell.a[2], e3, 1e-12);
    near(targetCell.a[3], e2, 1e-12);

    // Sprawdzenie dolnego ograniczenia |r| >= 0,15 m
    const closeWash = wallWash({
        source: { u: 0.5, y: 0.5, d: 0.05 },
        aim: { u: 0, y: 0, d: -1 },
        beam: 60,
        wall: { u0: 0, u1: 1, y0: 0, y1: 1 },
        cell: 0.25
    });
    near(closeWash.peak, 0.05 / (0.15 ** 3), 1e-9);
});

test('wallWash: smuga pionowa jest symetryczna względem osi pionowej źródła', () => {
    const wash = wallWash({
        source: { u: 2, y: 2.4, d: 0.12 },
        aim: { u: 0, y: -1, d: 0 },
        beam: 40,
        wall: { u0: 0, u1: 4, y0: 0, y1: 3 },
        cell: 0.1
    });
    assert.ok(wash.cells.length > 20);

    const byKey = new Map(wash.cells.map(c => [`${c.u0.toFixed(6)}_${c.u1.toFixed(6)}_${c.y0.toFixed(6)}_${c.y1.toFixed(6)}`, c]));
    for (const c of wash.cells) {
        const key = `${(4 - c.u1).toFixed(6)}_${(4 - c.u0).toFixed(6)}_${c.y0.toFixed(6)}_${c.y1.toFixed(6)}`;
        const mirror = byKey.get(key);
        assert.ok(mirror, `brak lustrzanej komórki dla [${c.u0}, ${c.u1}] x [${c.y0}, ${c.y1}]`);
        near(c.a[0], mirror.a[1], 1e-12);
        near(c.a[1], mirror.a[0], 1e-12);
        near(c.a[2], mirror.a[3], 1e-12);
        near(c.a[3], mirror.a[2], 1e-12);
    }
});

test('wallWash: węższy kąt świecenia daje węższą smugę na ścianie', () => {
    const spanU = cells => Math.max(...cells.map(c => c.u1)) - Math.min(...cells.map(c => c.u0));
    const areaOf = cells => cells.reduce((s, c) => s + (c.u1 - c.u0) * (c.y1 - c.y0), 0);

    // Kinkiet skierowany w dół lekko ku ścianie (washesOf WALL_DOWN)
    const wall = { u0: 0, u1: 6, y0: 0, y1: 3 };
    const [narrowSconce] = washesOf({ fixture: 'WALL_DOWN', beam: 18 }, { u: 3, y: 2.5, d: 0.08 }, wall);
    const [wideSconce] = washesOf({ fixture: 'WALL_DOWN', beam: 56 }, { u: 3, y: 2.5, d: 0.08 }, wall);
    assert.ok(narrowSconce.cells.length > 0 && wideSconce.cells.length > narrowSconce.cells.length);
    assert.ok(spanU(narrowSconce.cells) < spanU(wideSconce.cells));

    // Reflektor skierowany pod kątem w ścianę: węższy kąt daje węższą i mniejszą powierzchniowo plamę
    const angled = {
        source: { u: 3, y: 0.2, d: 0.6 },
        aim: { u: 0, y: 2, d: -1 },
        wall,
        cell: 0.1
    };
    const narrowAngled = wallWash({ ...angled, beam: 20 });
    const wideAngled = wallWash({ ...angled, beam: 55 });
    assert.ok(narrowAngled.cells.length > 0 && wideAngled.cells.length > narrowAngled.cells.length);
    assert.ok(spanU(narrowAngled.cells) < spanU(wideAngled.cells));
    assert.ok(areaOf(narrowAngled.cells) < areaOf(wideAngled.cells));

    // Wiązka równoległa do ściany: na tej samej wysokości pod oprawą przekrój poziomy ma węższe półmaksimum dla mniejszego kąta
    const parallel = { source: { u: 3, y: 2.5, d: 0.1 }, aim: { u: 0, y: -1, d: 0 }, wall: { u0: 2, u1: 4, y0: 1.8, y1: 2.5 }, cell: 0.02 };
    const halfWidthAtRow = (cells, rowY) => {
        const row = cells.filter(c => Math.abs(c.y0 - rowY) < 1e-6);
        const rowPeak = Math.max(...row.map(c => Math.max(c.a[0], c.a[1])));
        const bright = row.filter(c => Math.max(c.a[0], c.a[1]) >= rowPeak * 0.5);
        return Math.max(...bright.map(c => c.u1)) - Math.min(...bright.map(c => c.u0));
    };
    const narrowPar = wallWash({ ...parallel, beam: 20 });
    const widePar = wallWash({ ...parallel, beam: 55 });
    assert.ok(halfWidthAtRow(narrowPar.cells, 2.2) < halfWidthAtRow(widePar.cells, 2.2));
});

test('wallWash: komórki nie zachodzą na otwory ani na siebie, a bez odcięcia progiem pokrywają ścianę', () => {
    const wall = { u0: 0, u1: 4, y0: 0, y1: 3 };
    const holes = [
        { u0: 0.55, u1: 1.65, y0: 0.85, y1: 2.15 },
        { u0: 2.45, u1: 3.35, y0: 0, y1: 2.1 }
    ];
    // Dalekie szerokie źródło oświetla całą ścianę z jasnością a >= 0.02 w każdym narożniku
    const full = wallWash({
        source: { u: 2, y: 1.5, d: 5 },
        aim: { u: 0, y: 0, d: -1 },
        beam: 60,
        wall,
        holes,
        cell: 0.25
    });

    for (const c of full.cells) {
        assert.ok(c.u1 > c.u0 && c.u1 - c.u0 <= 0.25 + 1e-9);
        assert.ok(c.y1 > c.y0 && c.y1 - c.y0 <= 0.25 + 1e-9);
        assert.ok(c.a.some(v => v >= 0.02));
        for (const h of holes) {
            const overlaps = c.u0 < h.u1 - 1e-9 && c.u1 > h.u0 + 1e-9 && c.y0 < h.y1 - 1e-9 && c.y1 > h.y0 + 1e-9;
            assert.equal(overlaps, false, `komórka zachodzi na otwór: ${JSON.stringify(c)}`);
        }
    }

    for (let i = 0; i < full.cells.length; i++) {
        const a = full.cells[i];
        for (let j = i + 1; j < full.cells.length; j++) {
            const b = full.cells[j];
            const overlaps = a.u0 < b.u1 - 1e-9 && a.u1 > b.u0 + 1e-9 && a.y0 < b.y1 - 1e-9 && a.y1 > b.y0 + 1e-9;
            assert.equal(overlaps, false, 'dwie komórki zachodzą na siebie');
        }
    }

    const wallArea = (wall.u1 - wall.u0) * (wall.y1 - wall.y0);
    const holesArea = holes.reduce((s, h) => s + (h.u1 - h.u0) * (h.y1 - h.y0), 0);
    const cellsArea = full.cells.reduce((s, c) => s + (c.u1 - c.u0) * (c.y1 - c.y0), 0);
    near(cellsArea, wallArea - holesArea, 1e-9);
});

test('wallWash: góra ściany w trójkąt odrzuca komórki ze środkiem nad łamaną top', () => {
    const top = [[0, 1], [3, 4], [6, 1]];
    const topY = u => (u <= 3 ? 1 + u : 1 + (6 - u));
    const wash = wallWash({
        source: { u: 3, y: 2, d: 6 },
        aim: { u: 0, y: 0, d: -1 },
        beam: 60,
        wall: { u0: 0, u1: 6, y0: 0, y1: 4, top },
        cell: 0.2
    });

    assert.ok(wash.cells.length > 0);
    for (const c of wash.cells) {
        const um = (c.u0 + c.u1) / 2;
        const ym = (c.y0 + c.y1) / 2;
        assert.ok(ym <= topY(um) + 1e-9, `środek (${um}, ${ym}) leży nad dachem ${topY(um)}`);
    }
    const maxRidgeY = Math.max(...wash.cells.filter(c => c.u0 >= 2.8 && c.u1 <= 3.2).map(c => c.y1));
    const maxEaveY = Math.max(...wash.cells.filter(c => c.u1 <= 0.2).map(c => c.y1));
    assert.ok(maxRidgeY > 3.8);
    assert.ok(maxEaveY <= 1.2 + 1e-9);
});

test('wallWash: ściana 14 × 9 m nie przekracza limitu 1500 komórek dzięki zwiększeniu cell', () => {
    const wash = wallWash({
        source: { u: 7, y: 0.5, d: 3 },
        aim: { u: 0, y: 4, d: -3 },
        beam: 60,
        wall: { u0: 0, u1: 14, y0: 0, y1: 9 },
        cell: 0.1
    });
    assertCleanValue(wash);
    assert.ok(wash.cells.length > 0 && wash.cells.length <= 1500, `liczba komórek: ${wash.cells.length}`);
    assert.ok(wash.cells.some(c => c.u1 - c.u0 > 0.15), 'rozmiar komórki powinien zostać zwiększony powyżej 0,1 m');
});

test('lineWash i washesOf: liniowy zanik jasności oraz składanie smug wszystkich rodzajów opraw', () => {
    const wall = { u0: 0, u1: 4, y0: 0, y1: 3 };
    const holes = [{ u0: 1.5, u1: 2.0, y0: 2.2, y1: 2.7 }];
    const down = lineWash({ u0: 0.5, u1: 2.5, y: 3, dir: 'DOWN', reach: 1.2, wall, holes });
    assertCleanValue(down);
    assert.ok(down.cells.length > 0);
    near(down.peak, 1, 1e-9);

    const topCell = down.cells.find(c => Math.abs(c.y1 - 3) < 1e-9);
    assert.ok(topCell);
    near(topCell.a[2], 1, 1e-9);
    near(topCell.a[3], 1, 1e-9);

    for (const c of down.cells) {
        near(c.a[0], Math.max(0, 1 - (3 - c.y0) / 1.2), 1e-9);
        near(c.a[3], Math.max(0, 1 - (3 - c.y1) / 1.2), 1e-9);
        const inHole = c.u0 < 2.0 - 1e-9 && c.u1 > 1.5 + 1e-9 && c.y0 < 2.7 - 1e-9 && c.y1 > 2.2 + 1e-9;
        assert.equal(inHole, false);
    }

    const upDown = washesOf({ fixture: 'WALL_UP_DOWN', beam: 35 }, { u: 2, y: 1.5, d: 0.08 }, wall, []);
    assert.equal(upDown.length, 2);
    assert.ok(upDown.every(w => w.cells.length > 0));

    const singleDown = washesOf({ fixture: 'WALL_DOWN', beam: 35 }, { u: 2, y: 2.0, d: 0.08 }, wall, []);
    assert.equal(singleDown.length, 1);
    assert.ok(singleDown[0].cells.length > 0);

    // Wąska smuga kinkietu potrzebuje gęstszej siatki, inaczej widać schodki
    assert.ok([...singleDown, ...upDown].every(w => w.cells.every(c => c.u1 - c.u0 <= 0.04 + 1e-9 && c.y1 - c.y0 <= 0.04 + 1e-9)));

    const soffit = washesOf({ fixture: 'SOFFIT_SPOT', beam: 40 }, { u: 2, y: 3.0, d: 0.25 }, wall, []);
    assert.equal(soffit.length, 1);
    assert.ok(soffit[0].cells.length > 0);

    const ground = washesOf({ fixture: 'GROUND_WASH', beam: 45 }, { u: 2, y: 0, d: 0.5 }, wall, []);
    assert.equal(ground.length, 1);
    assert.ok(ground[0].cells.length > 0);

    const eave = washesOf({ fixture: 'EAVE_LINE', length: 2 }, { u: 2, y: 3, d: 0.1 }, wall, []);
    const plinth = washesOf({ fixture: 'PLINTH_LINE', length: 2 }, { u: 2, y: 0.1, d: 0.02 }, wall, []);
    const step = washesOf({ fixture: 'STEP_LINE', length: 1.2 }, { u: 2, y: 0.6, d: 0.02 }, wall, []);
    assert.equal(eave.length, 1);
    assert.equal(plinth.length, 1);
    assert.equal(step.length, 1);
    assert.ok(eave[0].cells.length > 0 && plinth[0].cells.length > 0 && step[0].cells.length > 0);

    for (const noWash of ['TREE_SPOT', 'BOLLARD', 'HOUSE_NUMBER']) {
        assert.deepEqual(washesOf({ fixture: noWash }, { u: 2, y: 1, d: 0.3 }, wall, []), []);
    }
});

test('wspólne sprawdzenia: brak mutacji argumentów, brak NaN/undefined i odporność na puste dane', () => {
    const point = { fixture: 'EAVE_LINE', kelvin: 2700, lumen: 900, beam: 45, finish: 'steel', length: 2.4 };
    const place = { u: 2, y: 2.8, d: 0.2 };
    const wall = { u0: 0, u1: 4, y0: 0, y1: 3, top: [[0, 2.5], [2, 3], [4, 2.5]] };
    const holes = [{ u0: 1, u1: 1.5, y0: 0.5, y1: 1.5 }];
    const source = { u: 2, y: 2, d: 0.2 };
    const aim = { u: 0, y: -1, d: 0 };

    const snap = JSON.stringify({ point, place, wall, holes, source, aim });

    assertCleanValue(readFacadeLight(point));
    assertCleanValue(facadeLightParts(point));
    assertCleanValue(wallWash({ source, aim, beam: 35, wall, holes, cell: 0.2 }));
    assertCleanValue(lineWash({ u0: 1, u1: 3, y: 2.5, dir: 'DOWN', wall, holes }));
    assertCleanValue(washesOf(point, place, wall, holes));

    assert.equal(JSON.stringify({ point, place, wall, holes, source, aim }), snap);

    // Puste i zdegenerowane wejścia
    assertCleanValue(readFacadeLight(null));
    assertCleanValue(facadeLightParts(null));
    assert.deepEqual(wallWash(), { cells: [], peak: 0 });
    assert.deepEqual(wallWash(null), { cells: [], peak: 0 });
    assert.deepEqual(wallWash({ source, aim: { u: 0, y: 0, d: 0 }, beam: 30, wall }), { cells: [], peak: 0 });
    assert.deepEqual(lineWash(), { cells: [], peak: 0 });
    assert.deepEqual(lineWash(null), { cells: [], peak: 0 });
    assert.deepEqual(washesOf(), []);
    assert.deepEqual(washesOf(null, null, null, null), []);
});

test('facadeLightSize: dodatnie wymiary wszystkich opraw, a każdy kolor obudowy ma wygląd', () => {
    for (const [fixture, { mount }] of Object.entries(FACADE_LIGHTS)) {
        const size = facadeLightSize({ fixture }, mount);
        assertCleanValue(size, fixture);
        assert.ok(size.w > 0 && size.h > 0 && size.d > 0, fixture);
    }
    for (const id of FACADE_FINISHES) assert.ok(FACADE_FINISH_LOOK[id]?.name, id);
});

test('washesOf: smuga kinkietu sięga dalej niż metr, a bliższy odcinek ściany ma większy szczyt', () => {
    const place = { u: 1, y: 2, d: 0.08 }, [near1] = washesOf({ fixture: 'WALL_DOWN' }, place, { u0: 0, u1: 2, y0: 0, y1: 3 });
    assert.ok(Math.min(...near1.cells.map(c => c.y0)) < 1);
    const [far] = washesOf({ fixture: 'WALL_DOWN' }, place, { u0: 0, u1: 2, y0: 0, y1: 1.5 });
    assert.ok(far.peak < near1.peak);
});
