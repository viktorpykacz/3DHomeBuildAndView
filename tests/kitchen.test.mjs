import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MODULES, planKitchen, planKitchenL, planKitchenU, planIsland, islandSpot, fitKitchen, snapPoint, wallReach } from '../StandaloneApp/wwwroot/kitchen.js';

const near = (a, b, tol = 1e-3, msg = '') => assert.ok(Math.abs(a - b) <= tol, `${msg ? `${msg}: ` : ''}${a} != ${b}`);
const inModules = w => MODULES.some(m => Math.abs(m - w) < 1e-6);

function assertAscendingAndDisjoint(spans, from, to) {
    let cursor = from;
    for (const s of spans) {
        assert.ok(s.width > 0, `niepoprawna szerokość ${s.width}`);
        near(s.u0, cursor, 1e-3, 'ciągłość bez dziur i nakładania');
        cursor = Math.round((s.u0 + s.width) * 1000) / 1000;
    }
    near(cursor, to, 1e-3, 'pokrycie całej długości');
}

function checkLayoutInvariants(length, options, res) {
    const fridge = options?.fridge ?? 'NONE';
    const minLen = (fridge === 'NONE' ? 0 : 0.6) + 2.7;
    if (length + 1e-6 < minLen) {
        assert.ok(typeof res.error === 'string' && res.error.length > 0);
        assert.deepEqual(res.base, []);
        assert.deepEqual(res.tall, []);
        assert.deepEqual(res.wall, []);
        assert.deepEqual(res.fillers, []);
        assert.equal(res.worktop, null);
        return;
    }

    assert.equal(res.error, undefined);
    assert.ok(res.worktop !== null);

    // Kolejność rosnąca po u0 w każdej liście
    for (const list of [res.base, res.tall, res.wall, res.fillers]) {
        for (let i = 1; i < list.length; i++) assert.ok(list[i].u0 >= list[i - 1].u0 - 1e-9);
    }

    // Dolne moduły, blendy dolne i słupek pokrywają całą długość bez dziur i nakładania
    const baseFillers = res.fillers.filter(f => f.row === 'BASE');
    const lowerAll = [...res.base, ...baseFillers, ...res.tall].sort((a, b) => a.u0 - b.u0);
    assertAscendingAndDisjoint(lowerAll, 0, length);

    const totalWidth = lowerAll.reduce((s, x) => s + x.width, 0);
    near(totalWidth, length, 1e-3, 'suma szerokości');

    // Blat dokładnie nad strefą dolną (bez słupka)
    const lowerZone = [...res.base, ...baseFillers].sort((a, b) => a.u0 - b.u0);
    assertAscendingAndDisjoint(lowerZone, res.worktop.u0, res.worktop.u1);

    // Szerokości szafek tylko z MODULES, blendy <= 0,15 m
    for (const b of res.base) assert.ok(inModules(b.width), `moduł dolny spoza MODULES: ${b.width}`);
    for (const w of res.wall) assert.ok(inModules(w.width), `moduł wiszący spoza MODULES: ${w.width}`);
    for (const f of res.fillers) assert.ok(f.width > 0 && f.width <= 0.15 + 1e-6, `blenda > 0,15 m: ${f.width}`);
}

test('długości 2,40–5,00 m co 0,05 m i wszystkie ustawienia lodówki: pełne pokrycie, moduły i blendy', () => {
    for (const fridge of ['NONE', 'START', 'END']) {
        for (let cm = 240; cm <= 500; cm += 5) {
            const length = cm / 100;
            checkLayoutInvariants(length, { fridge }, planKitchen(length, { fridge }));

            // Bez zmywarki albo płyty zabudowa mieści się już od 2,40 m także ze słupkiem (bez płyty min 2,00 m)
            const noHob = planKitchen(length, { fridge, hob: false });
            assert.equal(noHob.error, undefined);
            const baseFillers = noHob.fillers.filter(f => f.row === 'BASE');
            const lowerAll = [...noHob.base, ...baseFillers, ...noHob.tall].sort((a, b) => a.u0 - b.u0);
            assertAscendingAndDisjoint(lowerAll, 0, length);
            for (const b of noHob.base) assert.ok(inModules(b.width));
            for (const f of noHob.fillers) assert.ok(f.width <= 0.15 + 1e-6);
        }
    }
});

test('długości niepodzielne przez 5 cm: blendy na skrajach <= 0,15 m i dokładność do 1 mm', () => {
    for (const fridge of ['NONE', 'START', 'END']) {
        for (let mm = 2713; mm <= 4500; mm += 37) {
            const length = mm / 1000;
            checkLayoutInvariants(length, { fridge }, planKitchen(length, { fridge }));
        }
    }
    // Krótki ciąg tylko ze zlewem i dużą resztą (0,24 m -> dwie blendy po 0,12 m <= 0,15 m)
    const shortSink = planKitchen(1.04, { dishwasher: false, hob: false });
    assert.equal(shortSink.error, undefined);
    const baseFillers = shortSink.fillers.filter(f => f.row === 'BASE');
    assert.equal(baseFillers.length, 2);
    for (const f of baseFillers) near(f.width, 0.12, 1e-6);
    assertAscendingAndDisjoint([...shortSink.base, ...baseFillers].sort((a, b) => a.u0 - b.u0), 0, 1.04);
});

test('ergonomia strefy dolnej: zmywarka przy zlewie, >= 0,40 m do płyty i >= 0,30 m do końca strefy', () => {
    for (const fridge of ['NONE', 'START', 'END']) {
        for (let cm = 270; cm <= 500; cm += 15) {
            const length = cm / 100;
            const res = planKitchen(length, { fridge });
            if (res.error) continue;

            const sink = res.base.find(b => b.kind === 'SINK');
            const dw = res.base.find(b => b.kind === 'DISHWASHER');
            const hob = res.base.find(b => b.kind === 'HOB');
            assert.ok(sink && dw && hob);

            // Zmywarka przylega bezpośrednio do zlewu
            const adjacent = Math.abs(sink.u0 + sink.width - dw.u0) < 1e-6 || Math.abs(dw.u0 + dw.width - sink.u0) < 1e-6;
            assert.ok(adjacent, 'zmywarka musi przylegać do zlewu');

            // Między zmywarką a płytą co najmniej 0,40 m
            const between = fridge === 'END' ? dw.u0 - (hob.u0 + hob.width) : hob.u0 - (dw.u0 + dw.width);
            assert.ok(between >= 0.4 - 1e-6, `za mało między zmywarką a płytą: ${between}`);

            // Od płyty do końca strefy dolnej co najmniej 0,30 m
            const toZoneEnd = fridge === 'END' ? hob.u0 - res.worktop.u0 : res.worktop.u1 - (hob.u0 + hob.width);
            assert.ok(toZoneEnd >= 0.3 - 1e-6, `za mało od płyty do końca strefy: ${toZoneEnd}`);
        }
    }
});

test('rząd wiszący: okap nad płytą, brak szafek nad słupkiem i nad otworami (gaps), opcje wallCabinets i hood', () => {
    const gaps = [{ u0: 0.75, u1: 1.55 }];
    const res = planKitchen(4.0, { fridge: 'START', gaps });
    assert.equal(res.error, undefined);

    const hob = res.base.find(b => b.kind === 'HOB');
    const hood = res.wall.find(w => w.kind === 'HOOD');
    assert.ok(hob && hood);
    assert.equal(hood.u0, hob.u0);
    assert.equal(hood.width, hob.width);

    const [fridge] = res.tall;
    for (const w of [...res.wall, ...res.fillers.filter(f => f.row === 'WALL')]) {
        // Brak elementów wiszących nad słupkiem
        assert.ok(w.u0 + w.width <= fridge.u0 + 1e-6 || w.u0 >= fridge.u0 + fridge.width - 1e-6);
        // Brak elementów wiszących zachodzących na gaps
        for (const g of gaps) assert.ok(w.u0 + w.width <= g.u0 + 1e-6 || w.u0 >= g.u1 - 1e-6);
    }

    // Styk z krawędzią okna (bez zachodzenia) nie usuwa sąsiedniej szafki
    const exact = planKitchen(3.3, { fridge: 'START', gaps: [{ u0: 0.6, u1: 1.4 }] });
    assert.ok(!exact.wall.some(w => w.u0 < 1.4 - 1e-6 && w.u0 + w.width > 0.6 + 1e-6));
    assert.ok(exact.wall.some(w => Math.abs(w.u0 - 1.4) < 1e-6));

    // wallCabinets: false zostawia tylko okap
    const onlyHood = planKitchen(3.64, { wallCabinets: false });
    assert.deepEqual(onlyHood.wall.map(w => w.kind), ['HOOD']);
    assert.ok(!onlyHood.fillers.some(f => f.row === 'WALL'));

    // hood: false wstawia nad płytą zwykłą szafkę wiszącą
    const noHood = planKitchen(3.4, { hood: false });
    assert.ok(noHood.wall.every(w => w.kind === 'CABINET'));
    assert.equal(noHood.wall.length, noHood.base.length);
});

test('fridge START daje dokładny lustrzany porządek względem END', () => {
    for (const length of [3.3, 3.64, 4.05, 4.73]) {
        const start = planKitchen(length, { fridge: 'START' });
        const end = planKitchen(length, { fridge: 'END' });
        assert.equal(start.error, undefined);
        assert.equal(end.error, undefined);

        const round3 = v => Math.round(v * 1000) / 1000 || 0;
        const mirrorList = list => [...list].reverse().map(item => ({
            ...item,
            u0: round3(length - item.u0 - item.width)
        }));

        assert.deepEqual(end.base, mirrorList(start.base));
        assert.deepEqual(end.tall, mirrorList(start.tall));
        assert.deepEqual(end.wall, mirrorList(start.wall));
        assert.deepEqual(
            end.fillers.filter(f => f.row === 'BASE'),
            mirrorList(start.fillers.filter(f => f.row === 'BASE'))
        );
        assert.deepEqual(
            end.fillers.filter(f => f.row === 'WALL'),
            mirrorList(start.fillers.filter(f => f.row === 'WALL'))
        );
        assert.deepEqual(end.worktop, {
            u0: round3(length - start.worktop.u1),
            u1: round3(length - start.worktop.u0)
        });
    }
});

test('za krótka ściana zwraca error z minimalną długością i puste listy', () => {
    const cases = [
        [2.65, {}, '2,70'],
        [3.25, { fridge: 'START' }, '3,30'],
        [3.29, { fridge: 'END' }, '3,30'],
        [2.05, { dishwasher: false }, '2,10'],
        [0.25, { sink: false, dishwasher: false, hob: false }, '0,30'],
        [0, {}, '2,70']
    ];
    for (const [len, opts, expectedMin] of cases) {
        const res = planKitchen(len, opts);
        assert.ok(res.error?.includes(expectedMin), `oczekiwano ${expectedMin} w komunikacie: ${res.error}`);
        assert.deepEqual(res.base, []);
        assert.deepEqual(res.tall, []);
        assert.deepEqual(res.wall, []);
        assert.deepEqual(res.fillers, []);
        assert.equal(res.worktop, null);
    }
});

test('mniejsza liczba szafek przy równej reszcie, wybór DRAWERS przy płycie i wyłączanie urządzeń', () => {
    // 1,60 m samych szafek: 2 × 0,80 m zamiast 4 × 0,40 m czy 3 szafek
    const plain = planKitchen(1.6, { sink: false, dishwasher: false, hob: false });
    assert.deepEqual(plain.base.map(b => [b.kind, b.width]), [['CABINET', 0.8], ['CABINET', 0.8]]);

    // 3,60 m pełnej kuchni: 2,00 m urządzeń + 1,60 m wolnego -> tylko 2 szafki po 0,80 m (razem 5 pozycji w base)
    const full360 = planKitchen(3.6);
    assert.equal(full360.base.length, 5);

    // Wąski moduł 0,30–0,45 m przy płycie staje się DRAWERS
    const compact = planKitchen(2.7);
    assert.equal(compact.base.at(-1).kind, 'DRAWERS');
    assert.equal(compact.base.at(-1).width, 0.3);

    // Wyłączenie zmywarki i zlewu zostawia płytę z wymaganym odstępem >= 0,30 m za nią
    const hobOnly = planKitchen(0.9, { sink: false, dishwasher: false });
    assert.equal(hobOnly.error, undefined);
    assert.deepEqual(hobOnly.base.map(b => [b.kind, b.width]), [['HOB', 0.6], ['DRAWERS', 0.3]]);
});

function assertEmptyRun(run) {
    assert.deepEqual(run.base, []);
    assert.deepEqual(run.tall, []);
    assert.deepEqual(run.wall, []);
    assert.deepEqual(run.fillers, []);
    assert.equal(run.worktop, null);
}

function checkLInvariants(lengthA, lengthB, options, res) {
    const opts = options || {};
    const fridge = opts.fridge ?? 'NONE';
    const hasSink = opts.sink ?? true;
    const hasDishwasher = opts.dishwasher ?? true;
    const hasHob = opts.hob ?? true;

    const wetAMm = (hasDishwasher ? 0.6 : 0) + (hasSink ? 0.8 : 0);
    const minA = (fridge === 'A' ? 0.6 : 0) + wetAMm + 0.3 + 0.9;
    const minB = 0.6 + (fridge === 'B' ? 0.6 : 0) + (hasHob ? 0.6 + 0.4 + 0.3 : 0.3);

    if (lengthA + 1e-6 < minA || lengthB + 1e-6 < minB) {
        assert.ok(typeof res.error === 'string' && res.error.length > 0);
        assertEmptyRun(res.a);
        assertEmptyRun(res.b);
        return;
    }

    assert.equal(res.error, undefined);
    assert.ok(res.a.worktop !== null && res.b.worktop !== null);

    for (const run of [res.a, res.b]) {
        for (const list of [run.base, run.tall, run.wall, run.fillers]) {
            for (let i = 1; i < list.length; i++) assert.ok(list[i].u0 >= list[i - 1].u0 - 1e-9);
        }
    }

    // Ramię A: słupek (opcjonalnie na 0), moduły, blenda i CORNER (0,9 m przy narożniku)
    const baseFillersA = res.a.fillers.filter(f => f.row === 'BASE');
    const lowerA = [...res.a.tall, ...baseFillersA, ...res.a.base].sort((x, y) => x.u0 - y.u0);
    assertAscendingAndDisjoint(lowerA, 0, lengthA);
    assertAscendingAndDisjoint([...baseFillersA, ...res.a.base].sort((x, y) => x.u0 - y.u0), res.a.worktop.u0, res.a.worktop.u1);
    near(res.a.worktop.u1, lengthA, 1e-6, 'blat A sięga narożnika');

    const corner = res.a.base.at(-1);
    assert.equal(corner.kind, 'CORNER');
    near(corner.width, 0.9, 1e-6);
    near(corner.u0, lengthA - 0.9, 1e-6);

    for (const b of res.a.base) {
        if (b.kind === 'CORNER') near(b.width, 0.9, 1e-6);
        else assert.ok(inModules(b.width), `moduł dolny A spoza MODULES: ${b.width}`);
    }
    for (const w of res.a.wall) assert.ok(inModules(w.width), `moduł wiszący A spoza MODULES: ${w.width}`);
    for (const f of res.a.fillers) {
        assert.ok(f.width > 0 && f.width <= 0.15 + 1e-6, `blenda A > 0,15 m: ${f.width}`);
        // Blenda na A tylko przy szafce narożnej: na wolnym końcu jest punkt wskazany przez użytkownika
        near(f.u0 + f.width, lengthA - 0.9, 1e-6, 'blenda A przy szafce narożnej');
    }

    if (fridge === 'A') {
        assert.equal(res.a.tall.length, 1);
        near(res.a.tall[0].u0, 0, 1e-6);
        near(res.a.tall[0].width, 0.6, 1e-6);
    } else {
        assert.equal(res.a.tall.length, 0);
    }

    // Ramię B: strefa narożna [0, 0,6], moduły dolne, blenda na wolnym końcu i słupek (opcjonalnie na końcu)
    const baseFillersB = res.b.fillers.filter(f => f.row === 'BASE');
    const cornerZoneB = { u0: 0, width: 0.6 };
    const lowerB = [cornerZoneB, ...res.b.base, ...baseFillersB, ...res.b.tall].sort((x, y) => x.u0 - y.u0);
    assertAscendingAndDisjoint(lowerB, 0, lengthB);
    assertAscendingAndDisjoint([...res.b.base, ...baseFillersB].sort((x, y) => x.u0 - y.u0), res.b.worktop.u0, res.b.worktop.u1);
    near(res.b.worktop.u0, 0.6, 1e-6, 'blat B zaczyna się za strefą narożną 0,6 m');

    for (const b of res.b.base) {
        assert.ok(b.u0 >= 0.6 - 1e-6, 'szafka dolna B w strefie narożnej');
        assert.ok(inModules(b.width), `moduł dolny B spoza MODULES: ${b.width}`);
    }
    for (const w of res.b.wall) {
        assert.ok(w.u0 >= 0.35 - 1e-6, 'szafka wisząca B poniżej u = 0,35');
        assert.ok(inModules(w.width), `moduł wiszący B spoza MODULES: ${w.width}`);
    }
    for (const f of res.b.fillers) {
        assert.ok(f.width > 0 && f.width <= 0.15 + 1e-6, `blenda B > 0,15 m: ${f.width}`);
        // Blenda na B tylko przy wolnym końcu strefy dolnej (nigdy przy narożniku u = 0,6)
        near(f.u0 + f.width, res.b.worktop.u1, 1e-6, 'blenda B przy wolnym końcu');
    }

    if (fridge === 'B') {
        assert.equal(res.b.tall.length, 1);
        near(res.b.tall[0].u0, lengthB - 0.6, 1e-6);
        near(res.b.tall[0].width, 0.6, 1e-6);
    } else {
        assert.equal(res.b.tall.length, 0);
    }
}

test('planKitchenL: lengthA i lengthB od 1,8 do 4,0 m co 0,1 m i każde fridge — pokrycie, moduły i CORNER', () => {
    for (const fridge of ['NONE', 'A', 'B']) {
        for (let dmA = 18; dmA <= 40; dmA++) {
            for (let dmB = 18; dmB <= 40; dmB++) {
                const lengthA = dmA / 10, lengthB = dmB / 10;
                checkLInvariants(lengthA, lengthB, { fridge }, planKitchenL(lengthA, lengthB, { fridge }));
            }
        }
    }

    // Długości niepodzielne przez 5 cm: blendy <= 0,15 m tylko przy wolnych końcach
    for (const fridge of ['NONE', 'A', 'B']) {
        for (let mmA = 3213; mmA <= 3950; mmA += 73) {
            for (let mmB = 2517; mmB <= 3450; mmB += 89) {
                checkLInvariants(mmA / 1000, mmB / 1000, { fridge }, planKitchenL(mmA / 1000, mmB / 1000, { fridge }));
            }
        }
    }
});

test('planKitchenL: odstępy przy urządzeniach, DRAWERS przy płycie i wyłączanie urządzeń', () => {
    for (const fridge of ['NONE', 'A', 'B']) {
        for (let dmA = 26; dmA <= 40; dmA += 2) {
            for (let dmB = 19; dmB <= 40; dmB += 2) {
                const res = planKitchenL(dmA / 10, dmB / 10, { fridge });
                if (res.error) continue;

                const dw = res.a.base.find(b => b.kind === 'DISHWASHER');
                const sink = res.a.base.find(b => b.kind === 'SINK');
                const corner = res.a.base.find(b => b.kind === 'CORNER');
                const hob = res.b.base.find(b => b.kind === 'HOB');
                assert.ok(dw && sink && corner && hob);

                // Na A zmywarka stoi przy zlewie po stronie wolnego końca, a od zlewu do CORNER >= 0,30 m szafek
                near(dw.u0 + dw.width, sink.u0, 1e-6, 'zmywarka po stronie wolnego końca przy zlewie');
                assert.ok(corner.u0 - (sink.u0 + sink.width) >= 0.3 - 1e-6, 'od zlewu do CORNER >= 0,30 m');

                // Na B od strefy narożnej (0,6) do płyty >= 0,40 m szafek i od płyty do końca strefy dolnej >= 0,30 m
                const cabsBeforeHob = res.b.base.filter(b => b.u0 + b.width <= hob.u0 + 1e-6).reduce((s, b) => s + b.width, 0);
                const cabsAfterHob = res.b.base.filter(b => b.u0 >= hob.u0 + hob.width - 1e-6).reduce((s, b) => s + b.width, 0);
                assert.ok(hob.u0 - 0.6 >= 0.4 - 1e-6 && cabsBeforeHob >= 0.4 - 1e-6, 'od 0,6 do płyty >= 0,40 m szafek');
                assert.ok(res.b.worktop.u1 - (hob.u0 + hob.width) >= 0.3 - 1e-6 && cabsAfterHob >= 0.3 - 1e-6, 'za płytą >= 0,30 m szafek');
            }
        }
    }

    // Wąska szafka przy płycie na B staje się DRAWERS
    const compact = planKitchenL(2.6, 1.9);
    assert.equal(compact.error, undefined);
    assert.deepEqual(compact.b.base.map(b => [b.kind, b.width]), [['CABINET', 0.4], ['HOB', 0.6], ['DRAWERS', 0.3]]);

    // Wyłączenie urządzeń usuwa je razem z ich odstępami (już od 1,8 m mieszczą się ze słupkiem)
    const minimal = planKitchenL(1.8, 1.8, { sink: false, dishwasher: false, hob: false, fridge: 'A' });
    checkLInvariants(1.8, 1.8, { sink: false, dishwasher: false, hob: false, fridge: 'A' }, minimal);
});

test('planKitchenL: szafki wiszące przy narożniku, okap nad płytą i przerwy gapsA / gapsB', () => {
    const gapsA = [{ u0: 0.5, u1: 1.3 }];
    const gapsB = [{ u0: 1.8, u1: 2.3 }];
    const res = planKitchenL(3.5, 3.0, { fridge: 'B', gapsA, gapsB });
    assert.equal(res.error, undefined);

    // Na A nad CORNER (2,6..3,5) wisi CABINET 0,60 m przy narożniku (u0 = 2,9), a nad 2,6..2,9 nic nie wisi
    const cornerWall = res.a.wall.at(-1);
    assert.deepEqual(cornerWall, { kind: 'CABINET', u0: 2.9, width: 0.6 });
    assert.ok(!res.a.wall.some(w => w.u0 + w.width > 2.6 + 1e-6 && w.u0 < 2.9 - 1e-6), 'puste 0,30 m nad CORNER');

    // Na B brak szafek wiszących poniżej u = 0,35 (ani w strefie 0,35..0,6), okap dokładnie nad płytą
    for (const w of [...res.b.wall, ...res.b.fillers.filter(f => f.row === 'WALL')]) {
        assert.ok(w.u0 >= 0.35 - 1e-6);
        assert.ok(w.u0 >= 0.6 - 1e-6);
    }
    const hob = res.b.base.find(b => b.kind === 'HOB');
    const hood = res.b.wall.find(w => w.kind === 'HOOD');
    assert.ok(hob && hood);
    assert.equal(hood.u0, hob.u0);
    assert.equal(hood.width, hob.width);

    // Brak elementów wiszących zachodzących na gapsA, gapsB oraz nad słupkiem lodówki
    for (const w of [...res.a.wall, ...res.a.fillers.filter(f => f.row === 'WALL')]) {
        for (const g of gapsA) assert.ok(w.u0 + w.width <= g.u0 + 1e-6 || w.u0 >= g.u1 - 1e-6);
    }
    const [fridgeB] = res.b.tall;
    for (const w of [...res.b.wall, ...res.b.fillers.filter(f => f.row === 'WALL')]) {
        for (const g of gapsB) assert.ok(w.u0 + w.width <= g.u0 + 1e-6 || w.u0 >= g.u1 - 1e-6);
        assert.ok(w.u0 + w.width <= fridgeB.u0 + 1e-6 || w.u0 >= fridgeB.u0 + fridgeB.width - 1e-6);
    }

    // Przerwa na końcu A usuwa również szafkę wiszącą znad narożnika
    const cornerGap = planKitchenL(2.8, 2.0, { gapsA: [{ u0: 2.3, u1: 2.7 }] });
    assert.ok(!cornerGap.a.wall.some(w => Math.abs(w.u0 - 2.2) < 1e-6));

    // wallCabinets: false zostawia tylko okap na B i puste wall na A
    const onlyHood = planKitchenL(2.8, 2.1, { wallCabinets: false });
    assert.deepEqual(onlyHood.a.wall, []);
    assert.deepEqual(onlyHood.b.wall.map(w => w.kind), ['HOOD']);
});

test('planKitchenL: za krótkie ramię A lub B zwraca czytelny error i puste oba ramiona', () => {
    const cases = [
        [2.55, 2.2, {}, 'ściana A', '2,60'],
        [3.15, 2.2, { fridge: 'A' }, 'ściana A', '3,20'],
        [1.95, 2.2, { dishwasher: false }, 'ściana A', '2,00'],
        [2.8, 1.85, {}, 'ściana B', '1,90'],
        [2.8, 2.45, { fridge: 'B' }, 'ściana B', '2,50'],
        [2.8, 0.85, { hob: false }, 'ściana B', '0,90'],
        [0, 2.2, {}, 'ściana A', '2,60']
    ];
    for (const [lenA, lenB, opts, expectedWall, expectedMin] of cases) {
        const res = planKitchenL(lenA, lenB, opts);
        assert.ok(res.error?.includes(expectedWall), `oczekiwano '${expectedWall}' w: ${res.error}`);
        assert.ok(res.error?.includes(expectedMin), `oczekiwano '${expectedMin}' w: ${res.error}`);
        assertEmptyRun(res.a);
        assertEmptyRun(res.b);
    }
});

/** Dolny rząd ramienia od `from` do `to` bez dziur i nakładania, moduły z MODULES (urządzenia i narożniki osobno). */
function checkLower(run, from, to) {
    const lower = [...run.base, ...run.fillers.filter(f => f.row === 'BASE'), ...run.tall].sort((x, y) => x.u0 - y.u0);
    assertAscendingAndDisjoint(lower, from, to);
    for (const b of run.base) if (b.kind === 'CABINET' || b.kind === 'DRAWERS') assert.ok(inModules(b.width), `moduł spoza MODULES: ${b.width}`);
    for (const f of run.fillers) assert.ok(f.width > 0 && f.width <= 0.15 + 1e-6, `blenda > 0,15 m: ${f.width}`);
}

test('planKitchenU: trzy ramiona bez dziur, narożniki na końcach A i B, płyta na B, lodówka na A albo C', () => {
    for (const fridge of ['NONE', 'A', 'C']) {
        for (let dmA = 26; dmA <= 40; dmA += 3) {
            for (let mmB = 2700; mmB <= 4200; mmB += 137) {
                for (let dmC = 15; dmC <= 35; dmC += 4) {
                    const lA = dmA / 10, lB = mmB / 1000, lC = dmC / 10;
                    const res = planKitchenU(lA, lB, lC, { fridge });
                    if (res.error) { assert.ok(res.error.startsWith('Za krótka')); continue; }
                    checkLower(res.a, 0, lA);
                    checkLower(res.b, 0.6, lB);
                    checkLower(res.c, 0.6, lC);
                    assert.equal(res.a.base.at(-1).kind, 'CORNER');
                    assert.equal(res.b.base.at(-1).kind, 'CORNER');
                    near(res.b.base.at(-1).u0 + 0.9, lB, 1e-6, 'szafka narożna B przy drugim narożniku');
                    assert.ok(res.b.base.some(m => m.kind === 'HOB'));
                    assert.ok(res.a.base.some(m => m.kind === 'SINK'));
                    assert.equal(res.a.tall.length, fridge === 'A' ? 1 : 0);
                    assert.equal(res.c.tall.length, fridge === 'C' ? 1 : 0);
                    if (fridge === 'C') near(res.c.tall[0].u0 + 0.6, lC, 1e-6);
                    for (const f of res.b.fillers.filter(x => x.row === 'BASE')) near(f.u0, 0.6, 1e-6, 'blenda B przy strefie narożnej');
                }
            }
        }
    }
    assert.match(planKitchenU(3, 2, 2).error, /ściana B/);
    assert.match(planKitchenU(3, 3.2, 0.7).error, /ściana C/);
});

test('planIsland: szafki na całej długości, płyta w środku i za krótka wyspa', () => {
    for (let mm = 600; mm <= 3000; mm += 37) {
        const res = planIsland(mm / 1000);
        if (mm < 300) continue;
        assert.equal(res.error, undefined);
        checkLower(res, 0, mm / 1000);
        assert.deepEqual(res.wall, []);
    }
    const hob = planIsland(2.0, { hob: true });
    const h = hob.base.find(m => m.kind === 'HOB');
    assert.ok(h && h.u0 >= 0.3 - 1e-6 && 2.0 - (h.u0 + h.width) >= 0.3 - 1e-6);
    checkLower(hob, 0, 2.0);
    assert.match(planIsland(1.0, { hob: true }).error, /Za krótka wyspa/);
});

test('planIsland: zlew w wyspie ma szafki po obu stronach', () => {
    for (let mm = 1400; mm <= 3000; mm += 37) {
        const res = planIsland(mm / 1000, { sink: true }), sink = res.base.find(m => m.kind === 'SINK');
        near(sink.width, 0.8, 1e-6);
        assert.ok(sink.u0 >= 0.3 - 1e-6 && mm / 1000 - sink.u0 - sink.width >= 0.3 - 1e-6);
        checkLower(res, 0, mm / 1000);
    }
    assert.match(planIsland(1.3, { sink: true }).error, /Za krótka wyspa: potrzeba co najmniej 1,40 m/);
});

test('islandSpot: strona kuchni, przejście i przeszkody', () => {
    const wall = { u0: -5, u1: 5, v0: 3, v1: 3.2, name: 'ściana' }, kitchen = { u0: 0, u1: 4, v0: 0, v1: 0.62, isKitchen: true, name: 'szafki' }, at = { u0: 1, u1: 3, depth: 0.97 };
    // kuchnia wygrywa z bliższą ścianą, a przejście zaokrągla się do kroku
    const near1 = islandSpot([wall, kitchen], { ...at, v: 1.83, step: 0.05 });
    assert.equal(near1.dir, 1);
    near(near1.gap, 1.2, 1e-6);
    near(near1.v, 1.82, 1e-6);
    assert.equal(near1.name, 'szafki');
    assert.deepEqual(near1.hits, []);
    // bez kuchni liczy się najbliższa przeszkoda, a wyspa odsuwa się od niej
    const alone = islandSpot([wall], { ...at, v: 2.1, step: 0.05 });
    assert.equal(alone.dir, -1);
    near(alone.gap, 0.9, 1e-6);
    // ustalona strona, także gdy po drugiej stoi kuchnia
    assert.equal(islandSpot([wall, kitchen], { ...at, v: 2.1, dir: -1 }).name, 'ściana');
    // odwrócony odcinek i wejście w ścianę
    const hit = islandSpot([wall, kitchen], { u0: 3, u1: 1, v: 2.5, depth: 0.97 });
    assert.deepEqual(hit.hits.map(b => b.name), ['ściana']);
    // to, co stoi obok wyspy, nie liczy się do przejścia
    assert.equal(islandSpot([{ ...kitchen, u0: 3, u1: 5 }], { ...at, v: 1.5 }).gap, null);
    // ściana w poprzek linii i kliknięcie w szafki: linia zostaje na miejscu, a przeszkoda jest w obrysie
    const across = { u0: 2.5, u1: 2.7, v0: -1, v1: 3, name: 'poprzeczna' };
    for (const [boxes, v, name] of [[[kitchen, across], 1.82, 'poprzeczna'], [[kitchen], 0.4, 'szafki']]) {
        const spot = islandSpot(boxes, { ...at, v, dir: 1, step: 0.05 });
        near(spot.v, v, 1e-6);
        assert.equal(spot.gap, 0);
        assert.deepEqual(spot.hits.map(b => b.name), [name]);
    }
});

test('słupki z listy: spiżarka, lodówka i piekarnik obok siebie, piekarnik najbliżej blatu', () => {
    const tall = ['PANTRY', 'FRIDGE', 'OVEN'], kinds = r => r.tall.map(t => `${t.kind}@${Math.round(t.u0 * 100)}`).join(' ');
    const left = planKitchen(5.4, { fridge: 'START', tall });
    assert.equal(kinds(left), 'PANTRY@0 FRIDGE@60 OVEN@120');
    assert.equal(left.worktop.u0, 1.8);
    assert.equal(kinds(planKitchen(5.4, { fridge: 'END', tall })), 'OVEN@360 FRIDGE@420 PANTRY@480');
    const l = planKitchenL(5, 4, { fridge: 'B', tall: ['FRIDGE', 'OVEN'] });
    assert.equal(kinds(l.b), 'OVEN@280 FRIDGE@340');
    assert.equal(l.a.tall.length, 0);
    assert.equal(kinds(planKitchenL(5, 4, { fridge: 'A', tall: ['OVEN'] }).a), 'OVEN@0');
    assert.equal(kinds(planKitchenU(5, 3, 3, { fridge: 'C', tall: ['FRIDGE', 'OVEN'] }).c), 'OVEN@180 FRIDGE@240');
    assert.match(planKitchen(3, { fridge: 'START', tall }).error, /Za krótka/);
});

test('zmywarka 45 cm', () => {
    assert.equal(planKitchen(4, { dishwasher: 0.45 }).base.find(b => b.kind === 'DISHWASHER').width, 0.45);
    assert.equal(planKitchenL(4, 3, { dishwasher: 0.45 }).a.base.find(b => b.kind === 'DISHWASHER').width, 0.45);
});

test('narożna szafka wisząca 90 cm i półki, które domykają róg na drugiej ścianie', () => {
    const { a, b } = planKitchenL(3.5, 3, { wallCorner: true }), corner = a.wall.at(-1);
    assert.deepEqual([corner.kind, corner.width, Math.round((corner.u0 + corner.width) * 100)], ['CORNER', 0.9, 350]);
    assert.deepEqual(b.wall[0], { kind: 'SHELF', u0: 0.35, width: 0.25 });
    const rowA = a.wall.map(w => [w.u0, w.width]);
    rowA.slice(1).forEach(([u0], i) => assert.ok(Math.abs(u0 - rowA[i][0] - rowA[i][1]) < 1e-6, 'bez przerwy przy narożniku'));
    assert.equal(planKitchenL(3.5, 3, { wallCorner: true, gapsB: [{ u0: 0.4, u1: 1.5 }] }).b.wall.some(w => w.kind === 'SHELF'), false);
    assert.equal(planKitchenL(3.5, 3, { wallCorner: true, gapsA: [{ u0: 1.5, u1: 2.7 }] }).a.wall.at(-1).width, 0.6);
    assert.equal(planKitchenU(3.5, 3, 3, { wallCorner: true }).c.wall[0].kind, 'SHELF');
});

test('rząd pod sufit stoi dokładnie nad wiszącymi i nad słupkami', () => {
    const run = planKitchen(5, { fridge: 'START', tall: ['FRIDGE', 'OVEN'], topRow: true }), key = i => `${i.u0}:${i.width}`;
    assert.deepEqual(new Set(run.top.map(key)), new Set([...run.tall, ...run.wall, ...run.fillers.filter(f => f.row === 'WALL')].map(key)));
    assert.equal(run.top.filter(t => t.isDeep).length, 2);
    assert.equal('top' in planKitchen(5, {}), false);
    const l = planKitchenL(3.5, 3, { wallCorner: true, topRow: true });
    assert.equal(l.a.top.at(-1).kind, 'CORNER');
    assert.equal(l.b.top[0].kind, 'SHELF');
});

test('blenda po stronie końca: szafki zaczynają się dokładnie na początku ciągu, także ze słupkiem', () => {
    for (const length of [3.47, 3.333, 4.12]) for (const fridge of ['NONE', 'START', 'END']) for (const topRow of [false, true]) {
        for (const fillerAt of ['START', 'END']) {
            const res = planKitchen(length, { fridge, fillerAt, topRow }), units = [...res.base, ...res.tall].sort((a, b) => a.u0 - b.u0), fillers = res.fillers.filter(f => f.row === 'BASE');
            assert.equal(res.error, undefined);
            assert.ok(fillers.length <= 1);
            if (fillerAt === 'END') near(units[0].u0, 0, 1e-9); else near(units.at(-1).u0 + units.at(-1).width, length, 1e-9);
            near(units.reduce((s, x) => s + x.width, 0) + fillers.reduce((s, x) => s + x.width, 0), length, 1e-9);
        }
    }
    const both = planKitchen(3.07).fillers.filter(f => f.row === 'BASE');
    assert.equal(both.length, 2); // bez wskazanego początku jak dotąd
});

test('L i U: pierwsza szafka stoi na wskazanym początku, a blenda wisząca nie zostaje sama w powietrzu', () => {
    for (const wallCorner of [false, true]) {
        const l = planKitchenL(3.27, 2.63, { wallCorner }), u = planKitchenU(3.27, 3.6, 2, { wallCorner });
        for (const a of [l.a, u.a]) {
            near(a.base[0].u0, 0, 1e-9);
            for (const f of a.fillers.filter(f => f.row === 'WALL')) {
                assert.ok(a.wall.some(w => Math.abs(w.u0 - f.u0 - f.width) < 1e-6) && a.wall.some(w => Math.abs(w.u0 + w.width - f.u0) < 1e-6));
            }
        }
    }
});

test('punkt na ścianie: najbliższa krawędź w zasięgu, poza nimi co 1 cm', () => {
    const marks = [{ u: 1.2345, name: 'krawędź okna' }, { u: 1.3, name: 'bok szafki' }];
    assert.deepEqual(snapPoint(1.25, marks, 0.1), { u: 1.2345, name: 'krawędź okna' });
    assert.deepEqual(snapPoint(1.29, marks, 0.1), { u: 1.3, name: 'bok szafki' });
    assert.deepEqual(snapPoint(1.4567, marks, 0.1), { u: 1.46, name: '' });
    assert.deepEqual(snapPoint(1.2351, [], 0.1), { u: 1.24, name: '' });
    assert.equal(snapPoint(1.2345, marks, 0).u, 1.23); // wyłączone przyciąganie
});

test('zasięg ściany: kawałki stykające się łączą się, ściana w poprzek go kończy', () => {
    const spans = [[0, 2], [2.01, 5], [6, 8]];
    assert.deepEqual(wallReach(1, spans, []), { from: 0, to: 5, fromCorner: false, toCorner: false });
    assert.deepEqual(wallReach(1, spans, [[-0.1, 0.12], [3.9, 4.1]]), { from: 0.12, to: 3.9, fromCorner: true, toCorner: true });
    assert.deepEqual(wallReach(4.5, spans, [[3.9, 4.1]]), { from: 4.1, to: 5, fromCorner: true, toCorner: false });
    assert.equal(wallReach(5.5, spans, []), null);
});

test('blenda drugiego ramienia po stronie narożnika: wolny koniec stoi co do milimetra', () => {
    const options = { fillerAt: 'CORNER', wallCabinets: false };
    const { b } = planKitchenL(3.4, 2.437, options), last = b.base.at(-1), filler = b.fillers[0];
    near(last.u0 + last.width, 2.437, 1e-6);
    near(filler.u0, 0.6, 1e-6);
    near(b.worktop.u1, 2.437, 1e-6);
    const { c } = planKitchenU(3.4, 3.2, 2.437, options), end = c.base.at(-1);
    near(end.u0 + end.width, 2.437, 1e-6);
    near(c.fillers[0].u0, 0.6, 1e-6);
});

test('fitKitchen: układ, który się mieści, zostaje bez zmian', () => {
    const fit = fitKitchen([3.6], { dishwasher: 0.6, fridge: 'NONE' });
    assert.deepEqual(fit.changes, []);
    assert.equal(fit.error, undefined);
    assert.deepEqual(fit.legs, [planKitchen(3.6, { dishwasher: 0.6, fridge: 'NONE' })]);
    const l = fitKitchen([3.4, 2.4], { gaps: [[{ u0: 0.5, u1: 1.5 }], []] });
    assert.deepEqual(l.legs[0], planKitchenL(3.4, 2.4, { gapsA: [{ u0: 0.5, u1: 1.5 }] }).a);
    assert.equal(fitKitchen([3.4, 3.2, 2.4], {}).legs.length, 3);
});

test('fitKitchen: za krótka ściana daje najbliższy układ i mówi, czego brakuje', () => {
    const tight = fitKitchen([2.75], { dishwasher: 0.6 }); // z pełną zmywarką potrzeba 2,70 m, więc wejdzie
    assert.deepEqual(tight.changes, []);
    const narrow = fitKitchen([2.6], { dishwasher: 0.6 });
    assert.deepEqual(narrow.changes, ['zmywarka 45 cm']);
    assert.equal(narrow.options.dishwasher, 0.45);
    assert.match(narrow.reason, /Ściana 1 jest za krótka: potrzeba co najmniej 2,70 m/);
    const fridge = fitKitchen([3.4], { dishwasher: 0.6, fridge: 'START', tall: ['PANTRY', 'FRIDGE', 'OVEN_MICRO'] });
    assert.deepEqual(fridge.changes, ['jeden słupek']);
    assert.deepEqual(fridge.options.tall, ['FRIDGE']);
    const small = fitKitchen([1.2], { dishwasher: 0.6 });
    assert.ok(small.legs[0].base.length > 0);
    assert.ok(small.changes.includes('bez płyty') !== small.changes.includes('bez zlewu'), small.changes.join());
});

test('fitKitchen: nazywa właściwą ścianę, a gdy nic się nie mieści, zwraca błąd', () => {
    const swapped = fitKitchen([3.4, 0.7], { names: ['Ściana 2', 'Ściana 1'] });
    assert.match(swapped.error, /^Ściana 1 jest za krótka: potrzeba co najmniej 0,90 m/);
    assert.equal(swapped.legs, undefined);
    const both = fitKitchen([2.085, 1.56], { dishwasher: 0.6 }); // brakuje na obu ścianach
    assert.deepEqual(both.changes, ['bez zmywarki', 'bez płyty']);
    assert.match(both.reason, /^Ściana 1 jest za krótka: .*2,60 m\. Ściana 2 jest za krótka: .*1,90 m\.$/);
    assert.match(fitKitchen([0.2], {}).error, /0,30 m/);
});
