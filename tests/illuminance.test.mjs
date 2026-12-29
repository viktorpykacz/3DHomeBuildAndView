import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../StandaloneApp/wwwroot/illuminance.js', import.meta.url), 'utf8');
const { LUX_COLUMNS, LUX_NOTE, LUX_RULES, luxCells, luxIssues, roomLux, roomReflectance, roomTarget, utilisation } =
    await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);

const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
const freeze = v => { if (v && typeof v === 'object') Object.values(v).forEach(freeze); return Object.freeze(v); };
const SALON = { name: 'Salon', area: 20, perimeter: 18, height: 2.6 };
const lamps = (n, lumen = 1000, more = {}) => Array.from({ length: n }, () => ({ lumen, direct: true, isOn: true, ...more }));
/** Lumeny, które w tym pokoju dają dokładnie `ratio` wartości zwykłej. */
const lumenFor = (room, ratio) => ratio * roomTarget(room.name).lux * room.area / LUX_RULES.maintenance / utilisation({ ...room, direct: true });

test('pokój 4 × 5 × 2,6 m policzony ręcznie', () => {
    // k = 2·20 / (18·1,85) = 1,2012; baza 0,25 + 0,45·0,54570 = 0,49556; ściany 0,6 → × 1,0
    near(utilisation({ ...SALON, direct: true }), 0.49556, 1e-4);
    near(utilisation({ ...SALON, direct: false }), 0.34689, 1e-4);
    // 1000 lm · 0,49556 · 0,8 / 20 = 19,8 lx; trzy lampy 59,5 lx; do 150 lx potrzeba 7567 lm
    assert.deepEqual(roomLux({ ...SALON, lamps: lamps(1) }), { lux: 20, target: 150, ratio: 0.13, state: 'LOW', missing: 6600 });
    assert.deepEqual(roomLux({ ...SALON, lamps: lamps(3) }), { lux: 60, target: 150, ratio: 0.4, state: 'LOW', missing: 4600 });
    assert.deepEqual(roomLux({ ...SALON, lamps: [] }), { lux: 0, target: 150, ratio: 0, state: 'NONE', missing: 7600 });
});

test('więcej lamp, jaśniejsze ściany i światło w dół dają więcej', () => {
    const lux = (n, more = {}, room = {}) => roomLux({ ...SALON, ...room, lamps: lamps(n, 2000, more) }).lux;
    for (let n = 1; n < 12; n++) assert.ok(lux(n + 1) > lux(n));
    assert.ok(lux(4, {}, { reflectance: 0.9 }) > lux(4) && lux(4) > lux(4, {}, { reflectance: 0.2 }));
    assert.ok(lux(4) > lux(4, { direct: false }));
    assert.equal(lux(4, { isOn: false }), 0);
    assert.equal(roomLux({ ...SALON, lamps: lamps(2, 1000, { isOn: false }) }).state, 'LOW');
    for (const area of [0.1, 5, 500]) for (const height of [0, 2.6, 9]) for (const reflectance of [0, 1, 5, NaN]) {
        const u = utilisation({ area, perimeter: 4 * Math.sqrt(area), height, reflectance });
        assert.ok(u >= 0.1 && u <= 0.9);
    }
});

test('granice stanów', () => {
    const state = ratio => roomLux({ ...SALON, lamps: lamps(1, lumenFor(SALON, ratio)) }).state;
    assert.deepEqual([0.69, 0.7, 1, 2.5, 2.52].map(state), ['LOW', 'OK', 'OK', 'OK', 'HIGH']);
    assert.equal(roomLux({ ...SALON, lamps: lamps(1, lumenFor(SALON, 1)) }).missing, 0);
});

test('dopisanie brakujących lumenów osiąga cel', () => {
    for (const name of ['Salon', 'Kuchnia', 'Gabinet', 'Hol']) for (const area of [3, 12, 41]) for (const direct of [true, false]) {
        const room = { ...SALON, name, area, perimeter: 4.2 * Math.sqrt(area) }, now = lamps(1, 100, { direct }), { missing } = roomLux({ ...room, lamps: now });
        assert.ok(missing > 0 && missing % 100 === 0);
        assert.ok(roomLux({ ...room, lamps: [...now, { lumen: missing, direct }] }).ratio >= 1);
        assert.ok(roomLux({ ...room, lamps: [...now, { lumen: missing - 101, direct }] }).ratio <= 1);
        assert.ok(roomLux({ ...room, lamps: lamps(1, roomLux({ ...room, lamps: [] }).missing) }).ratio >= 1);
    }
});

test('zwykłe natężenie po nazwie pokoju, także bez polskich liter', () => {
    const expected = {
        'Kuchnia': 200, 'Salon z aneksem': 200, 'ŁAZIENKA': 200, 'lazienka dzieci': 200, 'WC': 200, 'Salon': 150, 'Pokój dzienny': 150, 'Jadalnia': 200, 'Sypialnia 1': 100,
        'Pokój dziecka': 200, 'pokoj dzieciecy': 200, 'Pokój': 150, 'Gabinet': 300, 'Biuro': 300, 'Przedpokój': 100, 'przedpokoj': 100, 'Hol': 100, 'Schody': 100, 'Wiatrołap': 100,
        'Garderoba': 150, 'Pralnia': 200, 'Kotłownia': 200, 'kotlownia': 200, 'Garaż': 100, 'garaz': 100, 'Spiżarnia': 150, '': 150
    };
    for (const [name, lux] of Object.entries(expected)) assert.equal(roomTarget(name).lux, lux, name);
    assert.deepEqual(roomTarget('Kuchnia'), { name: 'kuchnia', lux: 200, task: { name: 'blat', lux: 500 } });
    assert.deepEqual([roomTarget('Łazienka').task.lux, roomTarget('Gabinet').task.lux, roomTarget('Salon').task], [300, 500, null]);
    assert.equal(roomTarget(undefined).lux, 150);
});

test('uwagi tylko do pokoi bez lamp i zbyt ciemnych', () => {
    const rooms = freeze([
        { ...SALON, lamps: lamps(3, 1500) }, { ...SALON, name: 'Garderoba', area: 6, perimeter: 10, lamps: [] }, { ...SALON, name: 'Sypialnia', lamps: lamps(1, 5500) },
        { ...SALON, name: 'Szacht', area: 0.6, perimeter: 3, lamps: [] }
    ]);
    const issues = luxIssues(rooms);
    assert.deepEqual(issues.map(i => [i.room, i.kind]), [['Salon', 'LOW'], ['Garderoba', 'NONE']]);
    assert.equal(issues[0].text, 'Salon: ok. 90 lx, zwykle 150 lx. Brakuje ok. 3100 lm.');
    assert.match(issues[1].text, /^Garderoba: brak lamp, zwykle 150 lx\. Potrzeba ok\. \d+00 lm\.$/);
    assert.deepEqual([luxIssues(), luxIssues([null, {}])], [[], []]);
});

test('zerowe i błędne wymiary nie psują wyniku, a tabela ma komplet kolumn', () => {
    const rooms = [{ ...SALON, area: 0, lamps: lamps(1) }, { ...SALON, height: 0, lamps: lamps(1) }, { ...SALON, perimeter: 0, lamps: lamps(1) }, { ...SALON, area: NaN }, {}, { ...SALON, lamps: [null, {}, { lumen: 'x' }, { lumen: -5 }] }];
    for (const r of [...rooms.map(roomLux), roomLux()]) assert.ok([r.lux, r.ratio, r.missing, r.target].every(Number.isFinite), JSON.stringify(r));
    const cells = luxCells([...rooms, { ...SALON, name: 'Kuchnia', lamps: lamps(2) }]);
    assert.ok(cells.every(r => r.length === LUX_COLUMNS.length && r.every(c => typeof c === 'string' && !/NaN|undefined/.test(c))));
    assert.deepEqual(cells.at(-1), ['Kuchnia', '20,0', '2', '2000', '40', '200 (blat 500)', 'za mało', '8100']);
    assert.match(LUX_NOTE, /nie zastępuje projektu/);
});

test('roomReflectance: jasne ściany odbijają więcej, liczy się ich powierzchnia', () => {
    const white = roomReflectance([{ color: '#ffffff', area: 30 }]), dark = roomReflectance([{ color: '#202020', area: 30 }]);
    assert.ok(Math.abs(white - 0.79) < 1e-9);
    assert.ok(dark < 0.32);
    const mostlyWhite = roomReflectance([{ color: '#ffffff', area: 27 }, { color: '#202020', area: 3 }]);
    assert.ok(mostlyWhite < white && mostlyWhite > (white + dark) / 2);
    for (const odd of [undefined, [], [{ color: 'x', area: 0 }], [{ area: 5 }]]) assert.ok(roomReflectance(odd) > 0.5 && roomReflectance(odd) < 0.6);
});
