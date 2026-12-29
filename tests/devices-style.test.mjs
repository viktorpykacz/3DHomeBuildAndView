import test from 'node:test';
import assert from 'node:assert/strict';
import {
    DEVICE_COLORS,
    DEVICE_MODULES,
    DEVICE_SERIES,
    GANG,
    MAX_GANGS,
    deviceFrames,
    deviceRows,
    frameParts,
    isDefaultStyle,
    pointParts,
    readDeviceStyle,
    snapGang
} from '../StandaloneApp/wwwroot/devices-style.js';

const ALL_INSERTS = ['SOCKET', 'USB', 'KEY', 'KEY2', 'KEY_CROSS', 'DIMMER', 'BLIND', 'MOTION', 'LAN', 'TV', 'THERMOSTAT'];
const ALLOWED_SHAPES = new Set(['box', 'tube']);
const ALLOWED_MATS = new Set(['frame', 'insert', 'detail', 'dark']);

const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `${a} zamiast ${b}`);

function assertClean(value, path = 'root') {
    assert.notEqual(value, undefined, `${path}: undefined`);
    if (typeof value === 'number') {
        assert.ok(Number.isFinite(value), `${path}: niepoprawna liczba ${value}`);
        return;
    }
    if (Array.isArray(value)) {
        value.forEach((item, i) => assertClean(item, `${path}[${i}]`));
        return;
    }
    if (value && typeof value === 'object') {
        for (const [k, v] of Object.entries(value)) assertClean(v, `${path}.${k}`);
    }
}

const pt = (id, category, u, y = 0.3, extra = {}) => ({
    id,
    category,
    wallId: 'w1',
    side: 1,
    u,
    y,
    ...extra
});

test('katalog serii, kolorów i modułów ma wymagane wpisy i poprawne zakresy', () => {
    assert.deepEqual(Object.keys(DEVICE_SERIES), ['CLASSIC', 'SQUARE', 'SLIM', 'GLASS']);
    assert.equal(DEVICE_SERIES.CLASSIC.name, 'Zaokrąglona');
    assert.equal(DEVICE_SERIES.SQUARE.name, 'Prosta');
    assert.equal(DEVICE_SERIES.SLIM.name, 'Cienka');
    assert.equal(DEVICE_SERIES.GLASS.name, 'Szklana ramka');
    for (const [id, s] of Object.entries(DEVICE_SERIES)) {
        assert.ok(s.rim >= 0.008 && s.rim <= 0.014, `${id}: rim ${s.rim}`);
        assert.ok(s.depth >= 0.006 && s.depth <= 0.012, `${id}: depth ${s.depth}`);
    }

    assert.deepEqual(Object.keys(DEVICE_COLORS), ['white', 'cream', 'black', 'anthracite', 'champagne', 'steel', 'brass']);
    for (const [id, c] of Object.entries(DEVICE_COLORS)) {
        assert.ok(typeof c.name === 'string' && c.name.length > 0, `${id}: brak nazwy`);
        assert.match(c.color, /^#[0-9a-f]{6}$/);
        assert.ok(c.roughness >= 0 && c.roughness <= 1, `${id}: roughness`);
        assert.ok(c.metalness >= 0 && c.metalness <= 1, `${id}: metalness`);
    }

    assert.equal(GANG, 0.071);
    assert.equal(MAX_GANGS, 5);

    const expectedCategories = [
        'SOCKET_230', 'SOCKET_230_DOUBLE', 'SWITCH_SINGLE', 'SWITCH_DOUBLE', 'SWITCH_STAIR', 'LAN', 'TV',
        'SOCKET_USB', 'SWITCH_CROSS', 'DIMMER', 'BLIND_SWITCH', 'MOTION_SENSOR', 'THERMOSTAT'
    ];
    assert.deepEqual(Object.keys(DEVICE_MODULES).sort(), [...expectedCategories].sort());
    assert.equal(DEVICE_MODULES.SOCKET_230_DOUBLE.gangs, 2);
    for (const [cat, mod] of Object.entries(DEVICE_MODULES)) {
        assert.ok(ALL_INSERTS.includes(mod.insert), `${cat}: nieznany insert ${mod.insert}`);
        assert.equal(mod.gangs, cat === 'SOCKET_230_DOUBLE' ? 2 : 1);
    }
    assert.equal(Object.hasOwn(DEVICE_MODULES, 'SOCKET_400'), false);
    assert.equal(Object.hasOwn(DEVICE_MODULES, 'SOCKET_OUTDOOR'), false);
    assert.equal(Object.hasOwn(DEVICE_MODULES, 'SOCKET_FLOOR'), false);
});

test('readDeviceStyle i isDefaultStyle: dziedziczenie przez trzy warstwy, kolor ramki i wartości nieznane', () => {
    assert.deepEqual(readDeviceStyle(), { series: 'CLASSIC', color: 'white', frame: 'white' });
    assert.equal(isDefaultStyle(), true);
    assert.equal(isDefaultStyle(null), true);
    assert.equal(isDefaultStyle({}), true);
    assert.equal(isDefaultStyle({ series: 'CLASSIC', color: 'white' }), true);
    assert.equal(isDefaultStyle({ series: 'CLASSIC', color: 'white', frame: 'white' }), true);
    assert.equal(isDefaultStyle({ series: 'SLIM', color: 'white', frame: 'white' }), false);
    assert.equal(isDefaultStyle({ series: 'CLASSIC', color: 'black' }), false);
    assert.equal(isDefaultStyle({ series: 'CLASSIC', color: 'white', frame: 'brass' }), false);

    // Kolor bez frame w tej samej warstwie ustawia też ramkę (przykrywając ramkę z dalszej warstwy)
    const house = { series: 'SQUARE', color: 'cream', frame: 'brass' };
    const room = { color: 'black' };
    const point = {};
    const snapshot = structuredClone({ point, room, house });
    const resolved = readDeviceStyle(point, room, house);
    assert.deepEqual(resolved, { series: 'SQUARE', color: 'black', frame: 'black' });
    assert.deepEqual({ point, room, house }, snapshot);
    assertClean(resolved);

    // Bliższa warstwa z własną ramką zachowuje ją, gdy dalsza warstwa podaje tylko kolor
    assert.deepEqual(
        readDeviceStyle({ frame: 'steel' }, { color: 'anthracite' }, { series: 'GLASS', color: 'white', frame: 'brass' }),
        { series: 'GLASS', color: 'anthracite', frame: 'steel' }
    );

    // Punkt nadpisujący wszystko oraz wartości nieznane spadające do kolejnych warstw
    assert.deepEqual(
        readDeviceStyle(
            { series: 'NIEZNANA', color: 'rozowy', frame: 'zielony' },
            { series: 'SLIM', color: 'nieznany' },
            { series: 'SQUARE', color: 'champagne', frame: 'brass' }
        ),
        { series: 'SLIM', color: 'champagne', frame: 'brass' }
    );
    assert.deepEqual(
        readDeviceStyle({ series: 'BAD', color: 'BAD', frame: 'BAD' }, null, undefined),
        { series: 'CLASSIC', color: 'white', frame: 'white' }
    );
});

test('deviceFrames: ramki 1, 2 i 5 pól oraz podział 6 punktów', () => {
    const f1 = deviceFrames([pt('a', 'SOCKET_230', 1)]);
    assert.equal(f1.length, 1);
    assert.equal(f1[0].gangs, 1);
    assert.deepEqual(f1[0].ids, ['a']);
    near(f1[0].u, 1);
    near(f1[0].y, 0.3);

    // 2 pola z odchyłką w granicach tolerancji (±4 mm w u, ±5 mm w y)
    const f2 = deviceFrames([pt('a', 'SOCKET_230', 1, 0.3), pt('b', 'LAN', 1 + GANG + 0.003, 0.304)]);
    assert.equal(f2.length, 1);
    assert.equal(f2[0].gangs, 2);
    assert.deepEqual(f2[0].ids, ['a', 'b']);
    assert.deepEqual(f2[0].modules.map(m => m.insert), ['SOCKET', 'LAN']);

    // 5 pól w jednej ramce
    const five = Array.from({ length: 5 }, (_, i) => pt(`p${i}`, 'SOCKET_230', 1 + i * GANG));
    const f5 = deviceFrames(five);
    assert.equal(f5.length, 1);
    assert.equal(f5[0].gangs, 5);
    near(f5[0].u, 1 + 2 * GANG);

    // 6 punktów: ramka 5-polowa + osobna 1-polowa
    const six = Array.from({ length: 6 }, (_, i) => pt(`p${i}`, 'SWITCH_SINGLE', 2 + i * GANG, 1.1));
    const snapshot = structuredClone(six);
    const f6 = deviceFrames(six);
    assert.deepEqual(six, snapshot);
    assertClean(f6);
    assert.equal(f6.length, 2);
    assert.equal(f6[0].gangs, 5);
    assert.equal(f6[1].gangs, 1);
    assert.deepEqual(f6[0].ids, ['p0', 'p1', 'p2', 'p3', 'p4']);
    assert.deepEqual(f6[1].ids, ['p5']);
    assert.deepEqual(deviceFrames([...six].reverse()), f6);
});

test('deviceFrames: gniazdo podwójne obok łącznika zajmuje dwa pola od u ± GANG/2', () => {
    const doubleU = 1.5;
    const switchU = doubleU + 1.5 * GANG; // prawe pole gniazda podwójnego to doubleU + 0.5 * GANG, łącznik o GANG dalej
    const frames = deviceFrames([
        pt('d1', 'SOCKET_230_DOUBLE', doubleU, 0.3),
        pt('s1', 'SWITCH_SINGLE', switchU, 0.3)
    ]);
    assertClean(frames);
    assert.equal(frames.length, 1);
    assert.equal(frames[0].gangs, 3);
    assert.deepEqual(frames[0].ids, ['d1', 's1']);
    assert.equal(frames[0].modules.length, 3);
    assert.deepEqual(frames[0].modules.map(m => m.id), ['d1', 'd1', 's1']);
    assert.deepEqual(frames[0].modules.map(m => m.insert), ['SOCKET', 'SOCKET', 'KEY']);
    near(frames[0].modules[0].u, doubleU - GANG / 2);
    near(frames[0].modules[1].u, doubleU + GANG / 2);
    near(frames[0].modules[2].u, switchU);
    near(frames[0].u, doubleU + GANG / 2);
});

test('deviceFrames: rozdziela strony ściany, wysokości, style, inne rodzaje MEP i nie zależy od kolejności wejścia', () => {
    const mixed = [
        pt('s1', 'SOCKET_230', 1, 0.3, { side: 1 }),
        pt('s2', 'SOCKET_230', 1 + GANG, 0.3, { side: 1 }),
        pt('back', 'SOCKET_230', 1 + GANG, 0.3, { side: -1 }), // druga strona tej samej ściany
        pt('high', 'SOCKET_230', 1 + 2 * GANG, 0.308, { side: 1 }), // 8 mm wyżej (> 5 mm)
        pt('dark', 'SOCKET_230', 1 - GANG, 0.3, { side: 1, style: { color: 'black' } }), // inny styl
        pt('far', 'SOCKET_230', 1 + 2 * GANG + 0.006, 0.3, { side: 1 }), // za daleko (> GANG + 4 mm od s2)
        pt('force', 'SOCKET_400', 1 + GANG, 0.3, { side: 1 }), // nie wchodzi do ramek
        pt('w2a', 'DIMMER', 0.5, 1.1, { wallId: 'w2' }),
        pt('w2b', 'BLIND_SWITCH', 0.5 + GANG, 1.1, { wallId: 'w2' })
    ];
    const snapshot = structuredClone(mixed);
    const forward = deviceFrames(mixed, p => p.style);
    const reversed = deviceFrames([...mixed].reverse(), p => p.style);
    assert.deepEqual(mixed, snapshot);
    assertClean(forward);
    assert.deepEqual(forward, reversed);

    // s1+s2 razem, w2a+w2b razem, back, high, dark i far osobno, force pominięte -> 6 ramek
    assert.equal(forward.length, 6);
    assert.equal(forward.some(f => f.ids.includes('force')), false);
    const pairW1 = forward.find(f => f.ids.includes('s1'));
    assert.deepEqual(pairW1.ids, ['s1', 's2']);
    const pairW2 = forward.find(f => f.wallId === 'w2');
    assert.deepEqual(pairW2.ids, ['w2a', 'w2b']);
});

test('snapGang: przyciąga z lewej i z prawej, obsługuje gniazdo podwójne, odrzuca zajęte i szóste pole', () => {
    const base = [pt('a', 'SWITCH_SINGLE', 1, 1.1), pt('b', 'SWITCH_STAIR', 1 + GANG, 1.1)];
    const snapshot = structuredClone(base);

    // Z lewej (< 3 cm)
    const left = snapGang(pt('new', 'DIMMER', 1 - GANG + 0.015, 1.11), base);
    assert.ok(left);
    near(left.u, 1 - GANG);
    near(left.y, 1.1);

    // Z prawej (< 3 cm)
    const right = snapGang(pt('new', 'BLIND_SWITCH', 1 + 2 * GANG - 0.012, 1.09), base);
    assert.ok(right);
    near(right.u, 1 + 2 * GANG);
    near(right.y, 1.1);

    // Za daleko (> 3 cm) lub inna strona ściany
    assert.equal(snapGang(pt('new', 'DIMMER', 1 + 2 * GANG + 0.035, 1.1), base), null);
    assert.equal(snapGang(pt('new', 'DIMMER', 1 + 2 * GANG, 1.1, { side: -1 }), base), null);

    // Kliknięty tak blisko, że zaszedłby na ramkę: też się dosuwa, ale nie ze środka sąsiada
    near(snapGang(pt('new', 'DIMMER', 1 + 2 * GANG - 0.034, 1.1), base).u, 1 + 2 * GANG);
    near(snapGang(pt('dbl', 'SOCKET_230_DOUBLE', 1 - 1.5 * GANG + 0.06, 1.1), base).u, 1 - 1.5 * GANG);
    assert.equal(snapGang(pt('new', 'DIMMER', 1 + GANG, 1.1), base), null);

    // Miejsce zajęte przez punkt innego stylu (także dla wstawianego punktu bez id i bez style)
    const occupied = [...base, pt('c', 'SWITCH_SINGLE', 1 + 2 * GANG, 1.1, { style: { color: 'black' } })];
    assert.equal(snapGang(pt('new', 'SWITCH_SINGLE', 1 + 2 * GANG + 0.005, 1.1, { style: { color: 'white' } }), occupied), null);
    assert.equal(snapGang({ category: 'SWITCH_SINGLE', wallId: 'w1', side: 1, u: 1 + 2 * GANG + 0.005, y: 1.1 }, occupied), null);
    const withoutId = snapGang({ category: 'SWITCH_SINGLE', wallId: 'w1', side: 1, u: 1 - GANG + 0.01, y: 1.1 }, base);
    assert.ok(withoutId);
    near(withoutId.u, 1 - GANG);

    // Pełna ramka 5-polowa nie proponuje 6. pola
    const full = Array.from({ length: 5 }, (_, i) => pt(`p${i}`, 'SOCKET_230', 1 + i * GANG, 0.3));
    assert.equal(snapGang(pt('new', 'SOCKET_230', 1 - GANG + 0.005, 0.3), full), null);
    assert.equal(snapGang(pt('new', 'SOCKET_230', 1 + 5 * GANG - 0.005, 0.3), full), null);

    // Gniazdo podwójne: potrzebuje dwóch wolnych pól, zwraca środek pary
    const dblRight = snapGang(pt('dbl', 'SOCKET_230_DOUBLE', 1 + 2.5 * GANG + 0.01, 1.105), base);
    assert.ok(dblRight);
    near(dblRight.u, 1 + 2.5 * GANG);
    near(dblRight.y, 1.1);
    const dblLeft = snapGang(pt('dbl', 'SOCKET_230_DOUBLE', 1 - 1.5 * GANG - 0.01, 1.095), base);
    assert.ok(dblLeft);
    near(dblLeft.u, 1 - 1.5 * GANG);
    near(dblLeft.y, 1.1);

    // Przy ramce 4-polowej gniazdo podwójne się nie mieści (4 + 2 > 5)
    const four = Array.from({ length: 4 }, (_, i) => pt(`p${i}`, 'SOCKET_230', 1 + i * GANG, 0.3));
    assert.equal(snapGang(pt('dbl', 'SOCKET_230_DOUBLE', 1 + 4.5 * GANG, 0.3), four), null);

    // Gdy drugie z dwóch wymaganych pól jest zajęte, nie proponuje miejsca
    const blockedSecond = [pt('a', 'SOCKET_230', 1, 0.3), pt('block', 'SOCKET_230', 1 + 2 * GANG, 0.3, { style: { color: 'black' } })];
    assert.equal(snapGang(pt('dbl', 'SOCKET_230_DOUBLE', 1 + 1.5 * GANG, 0.3, { style: { color: 'white' } }), blockedSecond), null);

    assert.deepEqual(base, snapshot);
    assertClean([left, right, dblRight, dblLeft]);
});

test('frameParts: bryły mieszczą się w obrysie ramki dla każdej serii i każdego wkładu, a wkłady nie nachodzą na siebie', () => {
    const categories = Object.keys(DEVICE_MODULES).filter(c => DEVICE_MODULES[c].gangs === 1);
    for (const series of Object.keys(DEVICE_SERIES)) {
        // Sprawdzamy każdy wkład osobno oraz w ramkach wielokrotnych (po 5 modułów)
        for (const insert of ALL_INSERTS) {
            const frame = {
                gangs: 1,
                style: { series, color: 'white', frame: 'black' },
                modules: [{ id: 'm1', category: 'SOCKET_230', insert, u: 0 }]
            };
            const snap = structuredClone(frame);
            const parts = frameParts(frame);
            assert.deepEqual(frame, snap);
            assertClean(parts);

            const frameW = 0.082, frameH = 0.082;
            assert.ok(parts.some(p => p.mat === 'frame'), `${series}/${insert}: brak ramki`);
            assert.ok(parts.some(p => p.mat === 'insert'), `${series}/${insert}: brak wkładu`);
            assert.ok(parts.some(p => p.mat === 'detail' || p.mat === 'dark'), `${series}/${insert}: brak szczegółu`);

            for (const p of parts) {
                assert.ok(ALLOWED_SHAPES.has(p.shape), `${series}/${insert}: kształt ${p.shape}`);
                assert.ok(ALLOWED_MATS.has(p.mat), `${series}/${insert}: mat ${p.mat}`);
                assert.ok(p.w > 0 && p.h > 0 && p.d > 0, `${series}/${insert}: wymiar <= 0`);
                if (p.shape === 'tube') near(p.w, p.h);
                assert.ok(p.x - p.w / 2 >= -frameW / 2 - 1e-9 && p.x + p.w / 2 <= frameW / 2 + 1e-9, `${series}/${insert}: poza X`);
                assert.ok(p.y - p.h / 2 >= -frameH / 2 - 1e-9 && p.y + p.h / 2 <= frameH / 2 + 1e-9, `${series}/${insert}: poza Y`);
                assert.ok(p.z - p.d / 2 >= -1e-9 && p.z + p.d / 2 <= 0.02 + 1e-9, `${series}/${insert}: poza Z`);
            }
        }

        // Ramka 5-polowa: obrys zewnętrzny GANG * 4 + 0.082 × 0.082 i rozłączne wkłady
        const pts5 = categories.slice(0, 5).map((cat, i) => pt(`id${i}`, cat, i * GANG, 1.1, { style: { series, color: 'anthracite' } }));
        const [multi] = deviceFrames(pts5);
        const parts5 = frameParts(multi);
        assertClean(parts5);
        const expectedW = GANG * 4 + 0.082, expectedH = 0.082;
        const frameBoxes = parts5.filter(p => p.mat === 'frame');
        near(Math.max(...frameBoxes.map(p => p.x + p.w / 2)) - Math.min(...frameBoxes.map(p => p.x - p.w / 2)), expectedW);
        near(Math.max(...frameBoxes.map(p => p.y + p.h / 2)) - Math.min(...frameBoxes.map(p => p.y - p.h / 2)), expectedH);

        for (const p of parts5) {
            assert.ok(p.x - p.w / 2 >= -expectedW / 2 - 1e-9 && p.x + p.w / 2 <= expectedW / 2 + 1e-9, `${series}/5: poza X`);
            assert.ok(p.y - p.h / 2 >= -expectedH / 2 - 1e-9 && p.y + p.h / 2 <= expectedH / 2 + 1e-9, `${series}/5: poza Y`);
            assert.ok(p.z - p.d / 2 >= -1e-9, `${series}/5: wchodzi w ścianę`);
        }

        const inserts5 = parts5.filter(p => p.mat === 'insert');
        for (let i = 0; i < inserts5.length; i++) {
            for (let j = i + 1; j < inserts5.length; j++) {
                const a = inserts5[i], b = inserts5[j];
                const overlapX = Math.min(a.x + a.w / 2, b.x + b.w / 2) - Math.max(a.x - a.w / 2, b.x - b.w / 2);
                const overlapY = Math.min(a.y + a.h / 2, b.y + b.h / 2) - Math.max(a.y - a.h / 2, b.y - b.h / 2);
                assert.ok(overlapX <= 1e-9 || overlapY <= 1e-9, `${series}: wkłady ${i} i ${j} nachodzą na siebie`);
            }
        }
    }

    // Każdy wkład i każda seria mają odrębny układ brył
    const byInsert = new Set(ALL_INSERTS.map(insert => JSON.stringify(frameParts({ gangs: 1, modules: [{ insert }] }))));
    assert.equal(byInsert.size, ALL_INSERTS.length);
    const bySeries = new Set(Object.keys(DEVICE_SERIES).map(series => JSON.stringify(frameParts({ gangs: 1, style: { series }, modules: [{ insert: 'SOCKET' }] }))));
    assert.equal(bySeries.size, Object.keys(DEVICE_SERIES).length);
});

test('pointParts: części punktów składają się na całą ramkę i nie zachodzą na siebie', () => {
    const points = [pt('s', 'SWITCH_DOUBLE', 1), pt('d', 'SOCKET_230_DOUBLE', 1 + 1.5 * GANG + 0.002, 0.302), pt('l', 'LAN', 1 + 3 * GANG)];
    const [frame] = deviceFrames(points), all = frameParts(frame);
    assert.equal(frame.gangs, 4);
    const placed = points.map(p => pointParts(frame, p).map(q => ({ ...q, x: q.x + p.u - frame.u, y: q.y + p.y - frame.y })));
    assertClean(placed);
    const sum = (list, mat) => list.filter(p => p.mat === mat).reduce((s, p) => s + p.w * p.h, 0);
    near(sum(placed.flat(), 'frame'), sum(all, 'frame'), 1e-6);
    assert.equal(placed.flat().filter(p => p.mat !== 'frame').length, all.filter(p => p.mat !== 'frame').length);
    const range = list => list.filter(p => p.mat === 'frame').map(p => [p.x - p.w / 2, p.x + p.w / 2]);
    assert.ok(Math.max(...range(placed[0]).map(r => r[1])) <= Math.min(...range(placed[1]).map(r => r[0])) + 1e-5);
    assert.ok(placed.flat().every(p => Math.abs(p.y) < 0.041), 'jedna wysokość ramki');
    assert.deepEqual([...new Set(placed[0].flatMap(p => p.key ?? []))], [0, 1], 'dwa klawisze');
    assert.deepEqual(pointParts(frame, pt('x', 'LAN', 1)), []);
    assert.deepEqual(pointParts(null, null), []);
    const single = pt('a', 'SOCKET_230', 2), [own] = deviceFrames([single]);
    assert.deepEqual(pointParts(own, single), frameParts(own));
});

test('deviceRows: włącznik schodowy i pojedynczy to osobne pozycje', () => {
    const rows = deviceRows(deviceFrames([pt('a', 'SWITCH_SINGLE', 1), pt('b', 'SWITCH_STAIR', 2), pt('c', 'SWITCH_STAIR', 3)]));
    assert.deepEqual(rows.inserts.map(r => [r.name, r.count]), [['Włącznik pojedynczy', 1], ['Włącznik schodowy', 2]]);
});

test('deviceRows: stała kolejność i zgodna suma sztuk ramek oraz wkładów', () => {
    const points = [
        pt('a1', 'SOCKET_230_DOUBLE', 1, 0.3, { style: { series: 'SLIM', color: 'black', frame: 'brass' } }),
        pt('a2', 'LAN', 1 + 1.5 * GANG, 0.3, { style: { series: 'SLIM', color: 'black', frame: 'brass' } }),
        pt('b1', 'SWITCH_SINGLE', 3, 1.1, { style: { series: 'CLASSIC', color: 'white' } }),
        pt('b2', 'SWITCH_STAIR', 4, 1.1, { style: { series: 'CLASSIC', color: 'white' } }),
        pt('c1', 'THERMOSTAT', 5, 1.4, { style: { series: 'SLIM', color: 'black', frame: 'brass' } })
    ];
    const frames = deviceFrames(points);
    const snap = structuredClone(frames);
    const rows = deviceRows(frames);
    const rowsReversed = deviceRows([...frames].reverse());

    assert.deepEqual(frames, snap);
    assertClean(rows);
    assert.deepEqual(rows, rowsReversed);

    // CLASSIC przed SLIM; w SLIM ramka brass 1-polowa przed 3-polową
    assert.deepEqual(rows.frames, [
        { series: 'CLASSIC', color: 'white', gangs: 1, count: 2 },
        { series: 'SLIM', color: 'brass', gangs: 1, count: 1 },
        { series: 'SLIM', color: 'brass', gangs: 3, count: 1 }
    ]);

    const totalFrames = rows.frames.reduce((s, r) => s + r.count, 0);
    const totalGangs = rows.frames.reduce((s, r) => s + r.count * r.gangs, 0);
    const totalInserts = rows.inserts.reduce((s, r) => s + r.count, 0);
    assert.equal(totalFrames, frames.length);
    assert.equal(totalGangs, 6);
    assert.equal(totalInserts, totalGangs);

    const slimSockets = rows.inserts.find(r => r.series === 'SLIM' && r.insert === 'SOCKET');
    assert.equal(slimSockets.color, 'black');
    assert.equal(slimSockets.count, 2);
    assert.ok(rows.inserts.every(r => typeof r.name === 'string' && r.name.length > 0));
});

test('puste i niekompletne dane nie powodują błędów i nie zwracają NaN ani undefined', () => {
    assertClean(readDeviceStyle());
    assertClean(deviceFrames());
    assertClean(deviceFrames([]));
    assertClean(deviceFrames([null, {}, { category: 'SOCKET_230', wallId: 'w1', side: 1, u: NaN, y: 0.3 }]));
    assert.deepEqual(deviceFrames([]), []);
    assert.equal(snapGang(null, []), null);
    assert.equal(snapGang({}, []), null);
    assert.equal(snapGang(pt('x', 'SOCKET_230', 1, 0.3), []), null);
    assert.deepEqual(frameParts(), []);
    assert.deepEqual(frameParts(null), []);
    assert.deepEqual(frameParts({}), []);
    assert.deepEqual(deviceRows(), { frames: [], inserts: [] });
    assert.deepEqual(deviceRows([]), { frames: [], inserts: [] });
});
