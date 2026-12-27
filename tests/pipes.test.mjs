import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    PIPE_KINDS, routeStar, routeTree, applySlope, trenchRun, penetrations, fittings, pipeSchedule
} from '../StandaloneApp/wwwroot/pipes.js';

const wall = (id, x0, z0, x1, z1, openings = []) => ({
    id, start: { x: x0, z: z0 }, end: { x: x1, z: z1 }, thickness: 0.2, openings
});
const pt = (id, x, y, z, wallId) => ({ id, x, y, z, ...(wallId && { wallId }) });

const hasNegZero = v => {
    if (typeof v === 'number') return Object.is(v, -0);
    if (Array.isArray(v)) return v.some(hasNegZero);
    if (v && typeof v === 'object') return Object.values(v).some(hasNegZero);
    return false;
};

test('PIPE_KINDS zawiera wszystkie wymagane rodzaje przewodów, systemy i średnice', () => {
    const expected = [
        ['POWER_BURIED', 'POWER', 'kabel YKY 5×10', 20],
        ['GAS_BURIED', 'GAS', 'PE', 32],
        ['GAS', 'GAS', 'stal', 22],
        ['WATER_COLD', 'WATER', 'PEX', 16],
        ['WATER_HOT', 'WATER', 'PEX', 16],
        ['WATER_CIRC', 'WATER', 'PEX', 16],
        ['HEATING_SUPPLY', 'HEATING', 'PEX', 20],
        ['HEATING_RETURN', 'HEATING', 'PEX', 20],
        ['SEWAGE_50', 'SEWAGE', 'PVC', 50],
        ['SEWAGE_110', 'SEWAGE', 'PVC', 110],
        ['SEWAGE_UNDER', 'SEWAGE', 'PVC', 160],
        ['SEWAGE_BURIED', 'SEWAGE', 'PVC-U', 160],
        ['WATER_BURIED', 'WATER', 'PE', 32],
        ['CONDENSATE', 'SEWAGE', 'PVC', 32],
        ['DUCT_SUPPLY', 'VENT', 'PE karbowany', 90],
        ['DUCT_EXHAUST', 'VENT', 'PE karbowany', 90],
        ['DUCT_MAIN_SUPPLY', 'VENT', 'spiro izolowany', 160],
        ['DUCT_MAIN_EXHAUST', 'VENT', 'spiro izolowany', 160],
        ['DUCT_INTAKE', 'VENT', 'spiro izolowany', 160],
        ['DUCT_OUTLET', 'VENT', 'spiro izolowany', 160],
        ['AC_CABLE', 'AIRCON', 'kabel 4×1,5', 8],
        ['SPEAKER_15', 'AUDIO', 'OFC 2×1,5', 6],
        ['SPEAKER_25', 'AUDIO', 'OFC 2×2,5', 7],
        ['SPEAKER_40', 'AUDIO', 'OFC 2×4', 9],
        ['SUB_CABLE', 'AUDIO', 'koncentryczny RG-6', 7],
        ['HDMI', 'AUDIO', 'HDMI + peszel 40', 40],
        ['AUDIO_LAN', 'AUDIO', 'U/UTP kat. 6', 6],
        ['REFRIGERANT_LIQUID', 'AIRCON', 'miedź', 6.35],
        ['REFRIGERANT_GAS', 'AIRCON', 'miedź', 9.52]
    ];
    assert.deepEqual(Object.keys(PIPE_KINDS), expected.map(e => e[0]));
    for (const [key, system, material, diameter] of expected) {
        const kind = PIPE_KINDS[key];
        assert.equal(kind.system, system);
        assert.equal(kind.material, material);
        assert.equal(kind.diameter, diameter);
        assert.equal(typeof kind.name, 'string');
        assert.ok(kind.name.length > 0);
        assert.equal(typeof kind.color, 'number');
        assert.ok(Array.isArray(kind.dash));
    }
});

test('routeStar: prowadzenie w posadzce i w stropie z punktem pośrednim oraz w ścianach', () => {
    const walls = [wall('w1', 0, 0, 6, 0, [{ dist: 3, width: 1, height: 2.7, sill: 0 }]), wall('w2', 10, 10, 12, 10)];
    const source = pt('rozdz', 1, 0.4, 0, 'w1');
    const targets = [pt('u1', 4, 0.55, 3), pt('u2', 5, 0.55, 0, 'w1')];
    const waypoints = { u1: [{ x: 2, z: 2 }] };

    // FLOOR: ściana i pełny otwór nie są przeszkodą; u1 idzie przez (2, 2): 0,4 + 1 + 2 + 2 + 1 + 0,55 = 6,95
    const floor = routeStar({ walls, height: 2.7, source, targets, via: 'FLOOR', waypoints });
    assert.deepEqual(floor.unreached, []);
    assert.deepEqual(floor.runs, [
        {
            from: 'rozdz', to: 'u1',
            path: [[1, 0.4, 0], [1, 0, 0], [2, 0, 0], [2, 0, 2], [4, 0, 2], [4, 0, 3], [4, 0.55, 3]],
            length: 6.95
        },
        {
            from: 'rozdz', to: 'u2',
            path: [[1, 0.4, 0], [1, 0, 0], [5, 0, 0], [5, 0.55, 0]],
            length: 4.95
        }
    ]);

    // CEILING dla u2: 2,3 w górę + 4 w poziomie + 2,15 w dół = 8,45
    const ceiling = routeStar({ walls, height: 2.7, source, targets: [targets[1]], via: 'CEILING' });
    assert.deepEqual(ceiling.runs, [{
        from: 'rozdz', to: 'u2',
        path: [[1, 0.4, 0], [1, 2.7, 0], [5, 2.7, 0], [5, 0.55, 0]],
        length: 8.45
    }]);

    // WALL: deleguje do routeCircuit (star: true), otwór do stropu odcina u2 na w1, a punkt na w2 też jest nieosiągalny
    const inWall = routeStar({
        walls, height: 2.7,
        source: pt('s', 1, 0.3, 0.105, 'w1'),
        targets: [pt('blisko', 2, 0.3, 0.105, 'w1'), pt('zaDrzwiami', 5, 0.3, 0.105, 'w1')],
        via: 'WALL',
        waypoints: { blisko: [{ x: 0, z: 5 }] }
    });
    assert.equal(inWall.runs.length, 1);
    assert.equal(inWall.runs[0].to, 'blisko');
    assert.equal(inWall.runs[0].length, 1.21);
    assert.deepEqual(inWall.unreached, ['zaDrzwiami']);
});

test('routeTree: drzewo kanalizacji z trójnikami w środku odcinków i punktem pośrednim', () => {
    const outlet = { id: 'pion', x: 0, z: 0 };
    const targets = [
        { id: 'pr', x: 5, y: 0.6, z: 4 },
        { id: 'um', x: 2, y: 0.42, z: 5 },
        { id: 'wc', x: 3, y: 0.2, z: 2 }
    ];
    const tree = routeTree({ outlet, targets, level: -0.2 });

    assert.deepEqual(tree.runs, [
        { from: 'wc', to: 'pion', path: [[3, 0.2, 2], [3, -0.2, 2], [0, -0.2, 2], [0, -0.2, 0]], length: 5.4 },
        { from: 'um', to: 'wc', path: [[2, 0.42, 5], [2, -0.2, 5], [2, -0.2, 2]], length: 3.62 },
        { from: 'pr', to: 'um', path: [[5, 0.6, 4], [5, -0.2, 4], [2, -0.2, 4]], length: 3.8 }
    ]);
    assert.deepEqual(tree.tees, [[2, -0.2, 2], [2, -0.2, 4]]);

    // Punkt pośredni na gałęzi w routeTree: najpierw X, potem Z przez waypoint do odpływu
    const withWp = routeTree({
        outlet,
        targets: [{ id: 'k', x: 3, y: 0.5, z: 3 }],
        level: 0,
        waypoints: { k: [{ x: 1, z: 2 }] }
    });
    assert.deepEqual(withWp.runs, [{
        from: 'k', to: 'pion',
        path: [[3, 0.5, 3], [3, 0, 3], [1, 0, 3], [1, 0, 2], [0, 0, 2], [0, 0, 0]],
        length: 6.5
    }]);
    assert.deepEqual(withWp.tees, []);
});

test('applySlope: wznios od odpływu, zgodne rzędne w trójnikach, skrócone piony i przeliczone długości', () => {
    const outlet = { id: 'pion', x: 0, z: 0 };
    const targets = [
        { id: 'wc', x: 3, y: 0.2, z: 2 },
        { id: 'um', x: 2, y: 0.42, z: 5 },
        { id: 'pr', x: 5, y: 0.6, z: 4 }
    ];
    const { runs } = routeTree({ outlet, targets, level: -0.2 });
    const sloped = applySlope(runs, { slope: 0.02, outletY: -0.2 });

    // wc: (0,0) -0,2 -> (0,2) -0,16 -> (3,2) -0,1; pion 0,3 + hypot(3, 0,06) + hypot(2, 0,04) = 5,301
    // um: trójnik (2,2) d=4 -> -0,12; pod um (2,5) d=7 -> -0,06; pion 0,48 + hypot(3, 0,06) = 3,481
    // pr: trójnik (2,4) d=6 -> -0,08; pod pr (5,4) d=9 -> -0,02; pion 0,62 + hypot(3, 0,06) = 3,621
    assert.deepEqual(sloped, [
        { from: 'wc', to: 'pion', path: [[3, 0.2, 2], [3, -0.1, 2], [0, -0.16, 2], [0, -0.2, 0]], length: 5.301 },
        { from: 'um', to: 'wc', path: [[2, 0.42, 5], [2, -0.06, 5], [2, -0.12, 2]], length: 3.481 },
        { from: 'pr', to: 'um', path: [[5, 0.6, 4], [5, -0.02, 4], [2, -0.08, 4]], length: 3.621 }
    ]);

    // Rzędna wc w trójniku (2, 2) (2/3 odcinka od (0, 2) na -0,16 do (3, 2) na -0,1) równa końcowi gałęzi um
    const wcAtFirstTee = sloped[0].path[2][1] + (2 / 3) * (sloped[0].path[1][1] - sloped[0].path[2][1]);
    assert.equal(Math.round(wcAtFirstTee * 1000) / 1000, sloped[1].path.at(-1)[1]);

    // Rzędna um w trójniku (2, 4) (2/3 odcinka od (2, 2) na -0,12 do (2, 5) na -0,06) równa końcowi gałęzi pr
    const umAtSecondTee = sloped[1].path[2][1] + (2 / 3) * (sloped[1].path[1][1] - sloped[1].path[2][1]);
    assert.equal(Math.round(umAtSecondTee * 1000) / 1000, sloped[2].path.at(-1)[1]);
});

test('trenchRun: wykop na pochyłym terenie z zachowaniem narożników i taśmą 0,3 m wyżej', () => {
    // Spadek 0,75 w X i 0,75 w Z: trójkąty 3-4-5 dają dokładne długości odcinków 1,25 m oraz 1,0 m
    const groundAt = (x, z) => 0.75 * x + 0.75 * z;
    const res = trenchRun({
        points: [{ x: 0, z: 0 }, { x: 2, z: 0 }, { x: 2, z: 1.6 }],
        depth: 0.8,
        groundAt,
        step: 1
    });

    assert.deepEqual(res.path, [
        [0, -0.8, 0],
        [1, -0.05, 0],
        [2, 0.7, 0],
        [2, 1.3, 0.8],
        [2, 1.9, 1.6]
    ]);
    assert.deepEqual(res.tape, [
        [0, -0.5, 0],
        [1, 0.25, 0],
        [2, 1, 0],
        [2, 1.6, 0.8],
        [2, 2.2, 1.6]
    ]);
    assert.equal(res.length, 4.5);
});

test('penetrations: przejścia przez dwie ściany, strop i podłogę bez fałszywych trafień na styku', () => {
    const walls = [wall('w1', 2, 0, 2, 4), wall('w2', 5, 0, 5, 4)];
    const path = [
        [0, -0.4, 2],
        [0, 0.5, 2], // przebija podłogę y = 0 w (0, 0, 2)
        [6, 0.5, 2], // przebija ścianę w1 w (2, 0.5, 2) i w2 w (5, 0.5, 2)
        [6, 3.1, 2], // przebija strop y = 2.7 w (6, 2.7, 2)
        [0, 3.1, 2]  // nad stropem kondygnacji: nie przebija ścian parteru
    ];
    assert.deepEqual(penetrations(path, walls, 2.7), [
        { kind: 'FLOOR', at: [0, 0, 2] },
        { kind: 'WALL', wallId: 'w1', at: [2, 0.5, 2] },
        { kind: 'WALL', wallId: 'w2', at: [5, 0.5, 2] },
        { kind: 'CEILING', at: [6, 2.7, 2] }
    ]);

    // Dojście do poziomu 0 / 2.7, bieg wzdłuż ściany oraz zakończenie na osi ściany nie są przejściami
    const touching = [
        [0, 0.5, 1],
        [0, 0, 1],   // tylko dochodzi do podłogi
        [2, 0, 1],   // kończy się na osi w1
        [2, 0, 3],   // biegnie wzdłuż osi w1
        [2, 2.7, 3]  // tylko dochodzi do stropu
    ];
    assert.deepEqual(penetrations(touching, walls, 2.7), []);
});

test('fittings i pipeSchedule: liczenie kolan (> 1°), trójników, zapasu i kolejności zestawienia', () => {
    const r1 = { path: [[0, 0.5, 0], [0, 0, 0], [3, 0, 0], [3, 0, 2]], length: 5.5 }; // 2 kolana 90°
    const r2 = { path: [[0, 0, 0], [2, 0, 0], [4, 0.02, 0]], length: 4 }; // załamanie ~0,57° <= 1° -> 0 kolan
    assert.deepEqual(fittings([r1, r2], [[1, 0, 0], [2, 0, 0]]), { elbows: 2, tees: 2 });

    const schedule = pipeSchedule([
        { kind: 'SEWAGE_50', runs: [{ path: [[0, 0, 0], [2, 0, 0]], length: 2 }], tees: [[1, 0, 0]] },
        { kind: 'WATER_COLD', diameter: 20, runs: [{ path: [[0, 0, 0], [3, 0, 0], [3, 0, 1]], length: 4 }] },
        { kind: 'WATER_COLD', runs: [{ path: [[0, 0, 0], [1, 0, 0], [1, 1, 0]], length: 2 }] },
        { kind: 'WATER_COLD', diameter: 16, runs: [{ path: [[0, 0, 0], [3, 0, 0]], length: 3 }] }
    ], { reserve: 0.1 });

    assert.deepEqual(schedule, [
        { kind: 'WATER_COLD', name: PIPE_KINDS.WATER_COLD.name, material: 'PEX', diameter: 16, length: 5.5, elbows: 1, tees: 0 },
        { kind: 'WATER_COLD', name: PIPE_KINDS.WATER_COLD.name, material: 'PEX', diameter: 20, length: 4.4, elbows: 1, tees: 0 },
        { kind: 'SEWAGE_50', name: PIPE_KINDS.SEWAGE_50.name, material: 'PVC', diameter: 50, length: 2.2, elbows: 0, tees: 1 }
    ]);
});

test('niezależność od kolejności wejścia, rozstrzyganie remisów przez id, brak -0 i brak mutacji argumentów', () => {
    const walls = [wall('w2', 5, -2, 5, 4), wall('w1', 2, -2, 2, 4)];
    const source = pt('s', 0, 0.3, 0);
    const starTargets = [pt('b', 6, 0.4, -0), pt('a', 3, 0.4, 1)];
    const starWaypoints = { a: [{ x: 1, z: 1 }] };

    // W routeTree cele t1 i t2 mają identyczną odległość miejską (2 m) do odpływu (0, 0) -> remis rozstrzyga id ('t1' przed 't2')
    const outlet = { id: 'out', x: 0, z: -0 };
    const treeTargets = [
        { id: 't3', x: 1, y: 0.4, z: 1 },
        { id: 't2', x: 0, y: 0.4, z: 2 },
        { id: 't1', x: 2, y: 0.4, z: 0 }
    ];
    const trenchPts = [{ x: -0, z: 0 }, { x: 2, z: 0 }];
    const items = [
        { kind: 'GAS', runs: [{ path: [[0, 0, 0], [2, 0, 0]], length: 2 }] },
        { kind: 'POWER_BURIED', runs: [{ path: [[0, -0.8, 0], [3, -0.8, 0]], length: 3 }] }
    ];

    const snapshot = JSON.stringify({ walls, source, starTargets, starWaypoints, outlet, treeTargets, trenchPts, items });

    const starA = routeStar({ walls, height: 2.7, source, targets: starTargets, via: 'FLOOR', waypoints: starWaypoints });
    const starB = routeStar({ walls: [...walls].reverse(), height: 2.7, source, targets: [...starTargets].reverse(), via: 'FLOOR', waypoints: starWaypoints });
    assert.deepEqual(starA, starB);

    const treeA = routeTree({ outlet, targets: treeTargets, level: 0 });
    const treeB = routeTree({ outlet, targets: [...treeTargets].reverse(), level: 0 });
    assert.deepEqual(treeA, treeB);
    assert.equal(treeA.runs[0].from, 't1'); // remis odległości 2 m wygrywa 't1'

    const slopedA = applySlope(treeA.runs, { slope: 0.02, outletY: 0 });
    const slopedReversed = applySlope([...treeA.runs].reverse(), { slope: 0.02, outletY: 0 }).reverse();
    assert.deepEqual(slopedA, slopedReversed);

    const penA = penetrations(starA.runs[1].path, walls, 2.7);
    const penB = penetrations(starA.runs[1].path, [...walls].reverse(), 2.7);
    assert.deepEqual(penA, penB);

    const schedA = pipeSchedule(items);
    const schedB = pipeSchedule([...items].reverse());
    assert.deepEqual(schedA, schedB);

    const trench = trenchRun({ points: trenchPts, depth: 0, groundAt: () => -0 });
    assert.equal(hasNegZero({ starA, treeA, slopedA, penA, schedA, trench }), false);
    assert.equal(JSON.stringify({ walls, source, starTargets, starWaypoints, outlet, treeTargets, trenchPts, items }), snapshot);
});
