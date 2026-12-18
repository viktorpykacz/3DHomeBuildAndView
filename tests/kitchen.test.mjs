import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MODULES, planKitchen } from '../StandaloneApp/wwwroot/kitchen.js';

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

