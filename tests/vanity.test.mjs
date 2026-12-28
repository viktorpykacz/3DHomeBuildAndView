// Szafka pod umywalkę i słupek łazienkowy: node --test "tests/vanity.test.mjs"
import test from 'node:test';
import assert from 'node:assert/strict';
import { basinsOf, readBath, refitColumns, rimHeight, vanityNotes, vanityPoints } from '../StandaloneApp/wwwroot/vanity.js';
import { cabinetModel, cabinetZones, closedParts, fittingsFor, frontsFor, mirrorCabinet, packCabinet, presetsFor, CABINET_PRESETS } from '../StandaloneApp/wwwroot/cabinet.js';
import { FURNITURE, frontHandles } from '../StandaloneApp/wwwroot/furniture.js';

const near = (a, b, msg = '') => assert.ok(Math.abs(a - b) < 1e-6, `${msg}: ${a} != ${b}`);
const SIZE = { x: 0.8, y: 0.85, z: 0.48 }, bath = (b, columns) => ({ bath: b, ...(columns && { columns }) });
const hits = (p, q) => Math.abs(p.x - q.x) < (p.w + q.w) / 2 - 1e-4 && Math.abs(p.z - q.z) < (p.d + q.d) / 2 - 1e-4 && p.y < q.y + q.h - 1e-4 && q.y < p.y + p.h - 1e-4;

test('szafka wisi pod blatem, a na cokole stoi na podłodze', () => {
    const low = config => Math.min(...closedParts('bath_vanity', SIZE, config).map(p => p.y));
    near(low(bath({ body: 0.5, thickness: 0.03 })), 0.32);
    near(low(bath({ mount: 'PLINTH' })), 0);
    const zones = cabinetZones('bath_vanity', SIZE, bath({ body: 0.5, thickness: 0.03 }));
    near(zones[0].y0, 0.32); near(zones.at(-1).y1, 0.82);
    near(Math.min(...closedParts('bath_tall', { x: 0.35, y: 1.8, z: 0.35 }, null).map(p => p.y)), 0.4);
});

test('szuflada pod umywalką ma wycięcie na syfon w jego miejscu i nie dotyka misy', () => {
    for (const basin of ['INSET', 'BOWL', 'CERAMIC']) for (const at of ['LEFT', 'CENTER', 'RIGHT']) for (const [x, count] of [[0.6, 1], [0.8, 1], [1.1, 1], [1.5, 1], [2.2, 1], [1.4, 2]]) for (const mount of ['HUNG', 'PLINTH']) {
        const size = { ...SIZE, x }, config = bath({ basin, at, count, mount }), b = readBath(config.bath, size, true), basins = basinsOf(size, b), m = cabinetModel('bath_vanity', size, config), name = `${basin} ${at} ${x} ${count} ${mount}`;
        assert.equal(basins.length, count);
        const bowls = m.shell.filter(p => p.mat === 'ceramic' && p.y < size.y - b.thickness - 0.01), drawers = m.moving.flatMap(p => p.inside);
        for (const s of basins) {
            assert.ok(s.x0 >= -x / 2 && s.x1 <= x / 2 && s.z0 > 0 && s.z1 < size.z, name);
            const trap = { x: s.x, y: size.y - b.thickness - 0.19, z: 0.1, w: 0.1, h: 0.15, d: 0.1 };
            assert.ok(!drawers.some(p => hits(p, trap)), `${name}: syfon`);
        }
        assert.ok(!drawers.some(p => bowls.some(q => hits(p, q))), `${name}: misa`);
    }
});

test('pod umywalką w szafce z drzwiami jest syfon, a półka leży pod nim', () => {
    const m = cabinetModel('bath_vanity', SIZE, bath({}, [{ zones: [{ front: 'PAIR', shelves: 1 }] }])), pipes = m.shell.filter(p => p.shape === 'tube' && p.y > 0.4 && p.y < 0.8), shelf = m.shell.filter(p => p.mat === 'white' && p.h < 0.02 && p.y > 0.4 && p.y < 0.75);
    assert.ok(pipes.length && shelf.length === 1);
    assert.ok(!pipes.some(p => hits(p, shelf[0])));
});

test('dwie umywalki to dwie kolumny, a umywalka z boku ma własną', () => {
    const columns = (x, b) => new Set(cabinetZones('bath_vanity', { ...SIZE, x }, bath(b)).map(z => z.column)).size;
    assert.equal(columns(1.4, { count: 2 }), 2);
    assert.equal(columns(0.8, {}), 1);
    assert.ok(columns(1.6, { at: 'LEFT' }) >= 2);
});

test('zapis pomija wartości domyślne, zachowuje umywalkę i odbija się w lustrze', () => {
    assert.equal(packCabinet({ bath: {} }, 'bath_vanity', SIZE), undefined);
    const packed = packCabinet(bath({ basin: 'BOWL', at: 'LEFT', count: 1, tap: 'TOP' }), 'bath_vanity', SIZE);
    assert.deepEqual(packed, { bath: { basin: 'BOWL', at: 'LEFT' } });
    assert.equal(mirrorCabinet(packed).bath.at, 'RIGHT');
    const own = packCabinet(bath({ basin: 'BOWL' }, [{ zones: [{ front: 'PAIR', shelves: 1 }] }]), 'bath_vanity', SIZE);
    assert.deepEqual(own.columns, [{ zones: [{ front: 'PAIR', shelves: 1 }] }]);
    assert.equal(readBath({ basin: 'XX', count: 9, body: 99 }, SIZE, true).basin, 'INSET');
});

test('gotowe wnętrza łazienki mieszczą się w meblu i mają uchwyty', () => {
    for (const id of ['bath_vanity', 'bath_tall']) {
        assert.ok(presetsFor(id).length >= 3 && FURNITURE[id].group === 'BATH');
        for (const p of presetsFor(id)) for (const x of [0.3, 0.6, 1.2]) {
            const size = { ...FURNITURE[id].size, x }, config = CABINET_PRESETS[p.id].make(size), m = cabinetModel(id, size, config);
            for (const q of [...m.shell, ...m.moving.flatMap(k => [...k.front, ...k.inside])]) assert.ok(q.w > 0 && q.h > 0 && q.d > 0 && Math.abs(q.x) + q.w / 2 <= x / 2 + 0.001 && q.y >= -1e-6, `${id} ${p.id} ${x}: ${JSON.stringify(q)}`);
            assert.equal(frontHandles(id, size, 'BAR', config).length, m.moving.filter(k => k.front.length).length);
        }
        assert.ok(!frontsFor(id).includes('OVEN') && !fittingsFor(id, 'LEFT').includes('WASHER'));
    }
});

test('punkty wody i odpływu: ciepła z lewej, zimna z prawej, za szafką albo nad blatem przy baterii ściennej', () => {
    const points = vanityPoints(SIZE, { count: 2 });
    assert.equal(points.length, 6);
    const [hot, cold, drain] = ['WATER_HOT', 'WATER_COLD', 'SEWAGE_50'].map(c => points.find(p => p.category === c));
    assert.ok(hot.x < cold.x && drain.y < cold.y && drain.y > 0.32 && cold.y < 0.82);
    assert.ok(vanityPoints(SIZE, { tap: 'WALL' }).find(p => p.category === 'WATER_COLD').y > 0.95);
});

test('uwagi: wysokość krawędzi, za wąsko na dwie umywalki; propozycja jest bez uwag', () => {
    assert.deepEqual(vanityNotes(SIZE, null), []);
    near(rimHeight(SIZE, { basin: 'BOWL' }), 0.98);
    assert.match(vanityNotes(SIZE, { basin: 'BOWL' }).join(), /98 cm/);
    assert.match(vanityNotes(SIZE, { count: 2 }).join(), /dwie umywalki/);
});

test('własne wnętrza idą za układem: po zwężeniu zostaje kolumna umywalki, po poszerzeniu dochodzą sąsiednie', () => {
    const wide = { ...SIZE, x: 1.21 }, narrow = { ...SIZE, x: 0.86 }, b = readBath(null, SIZE, true), col = (name, width) => ({ ...(width && { width }), zones: [name] });
    const own = [col('a'), col('umywalka', 0.61), col('c')];
    assert.deepEqual(refitColumns(own, wide, b, narrow, b), [col('umywalka')]);
    const back = refitColumns([col('umywalka')], narrow, b, wide, b);
    assert.deepEqual(back.map(c => [c.width || null, c.zones[0]]), [[null, 'umywalka'], [0.61, 'umywalka'], [null, 'umywalka']]);
    assert.equal(refitColumns(own, wide, b, { ...SIZE, x: 1.3 }, b)[1].width, 0.7, 'szerokość kolumny umywalki rośnie z szafką');
    const left = readBath({ at: 'LEFT' }, SIZE, true);
    assert.equal(refitColumns(own, wide, b, wide, left)[0].zones[0], 'umywalka');
    const byHand = [col('a'), col('b'), col('c'), col('d')];
    assert.equal(refitColumns(byHand, wide, b, narrow, b), byHand, 'liczba kolumn wybrana ręcznie zostaje');
});

test('uwaga, gdy ścianka między kolumnami wypada na umywalce', () => {
    const two = bath({}, [{ zones: [{ front: 'LEFT' }] }, { zones: [{ front: 'RIGHT' }] }]);
    assert.match(vanityNotes(SIZE, two.bath, cabinetZones('bath_vanity', SIZE, two)).join(), /ścianka/i);
    for (const x of [0.4, 0.6, 1, 1.2, 1.21, 1.5, 2, 3, 4]) for (const at of ['LEFT', 'CENTER', 'RIGHT']) for (const count of [1, 2]) for (const basin of ['INSET', 'BOWL', 'CERAMIC']) {
        const size = { ...SIZE, x }, config = bath({ at, count, basin });
        assert.doesNotMatch(vanityNotes(size, config.bath, cabinetZones('bath_vanity', size, config)).join(), /ścianka/i, `${x} ${at} ${count} ${basin}`);
    }
});
