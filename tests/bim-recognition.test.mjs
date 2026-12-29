// Uruchomienie z katalogu głównego: node --test "tests/*.test.mjs"
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { recognizePlan } from '../StandaloneApp/wwwroot/bim-recognition.js';

// --- Budowanie prostych rysunków (w metrach, skala 1) -----------------------
const line = (x1, y1, x2, y2) => ({ x1, y1, x2, y2 });
const rect = (x1, y1, x2, y2) => [line(x1, y1, x2, y1), line(x2, y1, x2, y2), line(x2, y2, x1, y2), line(x1, y2, x1, y1)];
const arc = (cx, cy, r, from, to, n = 10) => Array.from({ length: n }, (_, i) => {
    const p = t => [cx + r * Math.cos(t), cy + r * Math.sin(t)];
    const step = (to - from) / n;
    return line(...p(from + i * step), ...p(from + (i + 1) * step));
});

/** Dom 10 x 8 m z zewnętrznych ścian 0,4 m; dolna ściana składa się z podanych fragmentów [x1, x2]. */
const house = bottom => [
    ...bottom.flatMap(([a, b]) => rect(a, 0, b, 0.4)),
    ...rect(0, 7.6, 10, 8), ...rect(0, 0.4, 0.4, 7.6), ...rect(9.6, 0.4, 10, 7.6)
];

function run({ walls, windows = [], doors = [], rooms, texts = [], ...rest }) {
    const wallLayer = { name: 'A-WALL', segments: walls };
    const windowLayer = { name: 'A-GLAZ', segments: windows };
    const doorLayer = { name: 'A-DOOR', segments: doors, textItems: texts };
    const layers = [wallLayer, windowLayer, doorLayer];
    if (rooms) layers.push({ name: 'A-AREA', segments: rooms });
    const result = recognizePlan({ layers, wallLayer, windowLayer, doorLayer, scale: 1, cx: 0, cy: 0, ...rest });
    return { ...result, openings: result.walls.flatMap(w => w.openings.map(o => ({ ...o, wall: w }))) };
}

const centre = o => {
    const w = o.wall, n = Math.hypot(w.x2 - w.x1, w.z2 - w.z1);
    return [w.x1 + (w.x2 - w.x1) * o.dist / n, -(w.z1 + (w.z2 - w.z1) * o.dist / n)];
};
const near = (actual, expected, tol, msg) => assert.ok(Math.abs(actual - expected) <= tol, `${msg ?? ''} ${actual} ≠ ${expected}`);
const nearPoint = (o, x, y) => { const c = centre(o); near(c[0], x, 0.1, 'x'); near(c[1], y, 0.1, 'y'); };

// --- Testy -------------------------------------------------------------------
test('zamknięty obrys daje cztery ściany bez zmyślonych okien i słupów', () => {
    const r = run({ walls: house([[0, 10]]) });
    assert.equal(r.walls.length, 4);
    assert.equal(r.openings.length, 0);
    assert.equal(r.columns.length, 0);
});

test('szerokie okno pozostaje oknem, a nie bramą', () => {
    const r = run({
        walls: house([[0, 3], [7, 10]]),
        windows: [...rect(3, 0.15, 7, 0.25), line(3, 0.2, 7, 0.2)],
        texts: [{ text: '400', x: 5, y: -0.3 }, { text: '230', x: 5, y: -0.6 }]
    });
    assert.equal(r.walls.length, 4);
    assert.equal(r.openings.length, 1);
    const [o] = r.openings;
    assert.equal(o.type, 'WINDOW');
    near(o.width, 4, 0.02);
    assert.equal(o.height, 2.3);
    assert.equal(o.sill, 0);
    nearPoint(o, 5, 0.2);
});

test('liczba niezgodna z szerokością okna nie jest jego opisem', () => {
    const r = run({
        walls: house([[0, 3], [5, 10]]), windows: rect(3, 0.15, 5, 0.25),
        texts: [{ text: '350', x: 4, y: -0.3 }, { text: '90', x: 4, y: -0.6 }]
    });
    assert.equal(r.openings[0].label, '');
    assert.equal(r.openings[0].height, 1.5);
});

test('drzwi z łukiem trafiają w przerwę w ścianie', () => {
    const r = run({
        walls: house([[0, 4], [4.9, 10]]),
        doors: [line(4, 0.4, 4, 1.3), ...arc(4, 0.4, 0.9, 0, Math.PI / 2)]
    });
    assert.equal(r.walls.length, 4);
    assert.equal(r.openings.length, 1);
    assert.equal(r.openings[0].type, 'DOOR');
    near(r.openings[0].width, 0.9, 0.02);
    nearPoint(r.openings[0], 4.45, 0.2);
});

test('brama to symbol skrzydła przed ścianą, bez łuku', () => {
    const r = run({
        walls: house([[0, 3], [6, 10]]),
        doors: [...rect(3, 0.4, 6, 2.6), line(3, 0.4, 4.5, 2.6), line(6, 0.4, 4.5, 2.6)],
        windows: [line(3, 0, 6, 0), line(3, 0.4, 6, 0.4)]
    });
    assert.deepEqual(r.openings.map(o => o.type), ['GARAGE_DOOR']);
    near(r.openings[0].width, 3, 0.02);
});

test('skrzydła drzwi z sąsiednich pomieszczeń nie udają razem bramy w poprzek korytarza', () => {
    const r = run({
        walls: house([[0, 3], [6, 10]]),
        doors: [line(3, 0.5, 4.6, 0.5), line(3, 0.55, 4.6, 0.55), line(4.4, 1.3, 6, 1.3), line(4.4, 1.35, 6, 1.35), line(3, 1, 4, 1)]
    });
    assert.equal(r.openings.length, 0);
    assert.equal(r.walls.length, 5);
});

test('drzwi między krótkimi występami ściany: występy z łukiem i skrzydłem to ościeża', () => {
    const jambs = [...rect(2, 3, 2.12, 3.24), ...rect(3, 3, 3.12, 3.24)];
    const doors = [line(2.12, 3, 2.12, 2.12), ...arc(2.12, 3, 0.88, -Math.PI / 2, 0)];
    const r = run({ walls: [...house([[0, 10]]), ...jambs], doors });
    assert.deepEqual(r.openings.map(o => o.type), ['DOOR']);
    near(r.openings[0].width, 0.88, 0.03);
    nearPoint(r.openings[0], 2.56, 3.12);
    assert.equal(r.walls.length, 5);
    assert.equal(run({ walls: [...house([[0, 10]]), ...jambs] }).openings.length, 0);
});

test('ścianka przy narożniku sięga ściany, którą dopiero łączenie narożników wydłużyło', () => {
    const walls = [...house([[0, 10]]), ...rect(1.88, 1, 2.12, 2.98), ...rect(2.12, 2.98, 4, 3.22)];
    const rooms = [line(0.4, 3.1, 1.88, 3.1), line(0.4, 3.22, 1.88, 3.22)]; // ścianka z obrysu pomieszczeń
    const partition = run({ walls, rooms }).walls.find(w => Math.abs(w.z1 + 3.16) < 0.01 && Math.abs(w.z2 + 3.16) < 0.01);
    near(Math.max(partition.x1, partition.x2), 2, 0.01);
});

test('przerwa bez symbolu nie jest zgadywana: ściana pozostaje przerwana', () => {
    const r = run({ walls: house([[0, 4], [6, 10]]) });
    assert.equal(r.openings.length, 0);
    assert.equal(r.walls.length, 5);
});

test('otwór z nieznanym symbolem jest oznaczony do sprawdzenia', () => {
    const r = run({ walls: house([[0, 4], [6, 10]]), doors: [line(5, 0.05, 5, 0.35)] });
    assert.equal(r.openings.length, 1);
    assert.equal(r.openings[0].uncertain, true);
});

test('słupem jest element wolnostojący, a nie kawałek ściany przy drzwiach', () => {
    const r = run({
        walls: [...house([[0, 4], [4.9, 5.3], [6.2, 10]]), ...rect(12, 3, 12.4, 3.4)],
        doors: [4, 5.3].flatMap(x => [line(x, 0.4, x, 1.3), ...arc(x, 0.4, 0.9, 0, Math.PI / 2)])
    });
    assert.equal(r.columns.length, 1);
    near(r.columns[0].pos.x, 12.2, 0.01);
    assert.equal(r.openings.filter(o => o.type === 'DOOR').length, 2);
});

test('ścianki działowe wynikają z odstępu między obrysami pomieszczeń', () => {
    const r = run({
        walls: house([[0, 10]]),
        rooms: [...rect(0.4, 0.4, 5, 7.6), ...rect(5.12, 0.4, 9.6, 7.6)]
    });
    assert.equal(r.walls.length, 5);
    const p = r.walls.find(w => Math.abs(w.x1 - 5.06) < 0.02);
    near(p.thickness, 0.12, 0.01);
    assert.equal(r.warnings.length, 0);
});

test('mur i ocieplenie rysowane osobno to jedna ściana', () => {
    const r = run({ walls: [...rect(0, 0, 8, 0.25), ...rect(0, 0.25, 8, 0.45)] });
    assert.equal(r.walls.length, 1);
    near(r.walls[0].thickness, 0.45, 0.01);
});

test('pusta warstwa ścian nie powoduje błędu', () => {
    assert.deepEqual(run({ walls: [] }).walls, []);
});

test('dwoje sąsiednich drzwi ze wspólną ościeżnicą to nie drzwi dwuskrzydłowe', () => {
    const rooms = [...rect(0.4, 0.4, 9.6, 4), ...rect(0.4, 4.12, 9.6, 7.6)];
    const leaf = (x, dir, up) => [line(x, up ? 4.12 : 4, x, up ? 4.92 : 3.2), ...arc(x, up ? 4.12 : 4, 0.8, dir > 0 ? 0 : Math.PI, up ? Math.PI / 2 : dir > 0 ? -Math.PI / 2 : 1.5 * Math.PI)];
    const jamb = x => rect(x, 4, x + 0.06, 4.12);
    const pair = run({ walls: house([[0, 10]]), rooms, doors: [...leaf(3, 1, true), ...leaf(4.62, -1, false), ...jamb(2.94), ...jamb(3.8), ...jamb(3.76), ...jamb(4.62)] });
    assert.deepEqual(pair.openings.map(o => o.type), ['DOOR', 'DOOR']);
    pair.openings.forEach(o => near(o.width, 0.87, 0.04));
    const double = run({ walls: house([[0, 10]]), rooms, doors: [...leaf(3, 1, true), ...leaf(4.62, -1, true), ...jamb(2.94), ...jamb(4.62)] });
    assert.equal(double.openings.length, 1);
    near(double.openings[0].width, 1.74, 0.03);
});

const GLASS = (a, b) => [...rect(a, 0.15, b, 0.25), line(a, 0.2, b, 0.2)];
test('opis "(132)240" to okno ścięte skosem, a "78x135" to szerokość i wysokość', () => {
    const sloped = run({ walls: house([[0, 3], [5.7, 10]]), windows: GLASS(3, 5.7), texts: [{ text: '270', x: 4.3, y: -0.3 }, { text: '(132)240', x: 4.3, y: -0.6 }] });
    const [o] = sloped.openings;
    assert.deepEqual([o.width, o.height, o.lowHeight, o.sill, o.label], [2.7, 2.4, 1.32, 0, '270/(132)240']);
    const [p] = run({ walls: house([[0, 3], [3.8, 10]]), windows: GLASS(3, 3.8), texts: [{ text: 'VELUX 78x135', x: 3.4, y: -0.5 }] }).openings;
    assert.deepEqual([p.width, p.height, p.label, p.knee], [0.78, 1.35, '78x135', undefined]);
});

const dashed = (x1, y1, x2, y2) => rect(x1, y1, x2, y2).flatMap(s => {
    const n = Math.round(Math.hypot(s.x2 - s.x1, s.y2 - s.y1) / 0.19);
    return Array.from({ length: n }, (_, i) => line(s.x1 + (s.x2 - s.x1) * i / n, s.y1 + (s.y2 - s.y1) * i / n,
        s.x1 + (s.x2 - s.x1) * (i + 0.67) / n, s.y1 + (s.y2 - s.y1) * (i + 0.67) / n));
});
test('okno dachowe to ramka z opisem wymiarów w środku', () => {
    const r = run({ walls: house([[0, 10]]), windows: dashed(6, 0.4, 6.78, 1.75), texts: [{ text: '78x140', x: 6.4, y: 1.5 }] });
    assert.equal(r.roofWindows.length, 1);
    const [w] = r.roofWindows;
    near(w.x0, 6, 0.02); near(w.x1, 6.78, 0.02); near(w.z1, -0.4, 0.02);
    assert.deepEqual([w.width, w.height, w.along], [0.78, 1.4, 'X']);
    assert.equal(run({ walls: house([[0, 10]]), windows: dashed(6, 0.4, 7.2, 1.75), texts: [{ text: '78x140', x: 6.4, y: 1.5 }] }).roofWindows.length, 0);
    assert.equal(run({ walls: house([[0, 10]]), texts: [{ text: '78x140', x: 6.4, y: 1.5 }] }).roofWindows.length, 0);
});

test('okno w ścianie i okno dachowe nad nim tworzą okno kolankowe', () => {
    const r = run({
        walls: house([[0, 3], [3.78, 10]]), windows: [...GLASS(3, 3.78), ...dashed(3, 0.2, 3.78, 1.55)],
        texts: [{ text: '78x140', x: 3.4, y: 1.2 }, { text: '78x135', x: 3.4, y: -0.9 }]
    });
    assert.equal(r.roofWindows.length, 0);
    assert.equal(r.openings.length, 1);
    assert.deepEqual([r.openings[0].height, r.openings[0].knee], [1.35, 1.4]);
});

// --- Prawdziwe rzuty: dane z ostatnich importów w aplikacji ------------------
const recognizeReal = plan => {
    const layer = tag => plan.Layers.find(l => l.Tag === tag);
    const r = recognizePlan({
        layers: plan.Layers, wallLayer: layer(plan.RecommendedWallLayer), windowLayer: layer(plan.RecommendedWindowLayer),
        doorLayer: layer(plan.RecommendedDoorLayer), scale: plan.ScaleFactor, cx: plan.BuildingCenterX, cy: plan.BuildingCenterY
    });
    return { r, openings: r.walls.flatMap(w => w.openings.map(o => ({ ...o, wall: w }))) };
};
const checkOpenings = (openings, expected) => {
    assert.equal(openings.length, expected.length);
    for (const [type, x, y, label] of expected) {
        const hit = openings.find(o => { const c = centre(o); return o.type === type && Math.hypot(c[0] - x, c[1] - y) < 0.12; });
        assert.ok(hit, `brak: ${type} ${label} w (${x}, ${y})`);
        assert.equal(hit.label, label);
    }
};
function realPlan(fileName, envName) {
    const dir = path.join(process.env.LOCALAPPDATA || '', '3DHomeBuildAndView', 'cache');
    const files = process.env[envName] ? [process.env[envName]]
        : fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => f.endsWith('.json')).map(f => path.join(dir, f)) : [];
    for (const f of files) {
        const data = JSON.parse(fs.readFileSync(f, 'utf8')).pdfData;
        // Dane sprzed przebudowy parsera mają symbole zebrane w początku układu
        if (data?.FileName === fileName && data.BoundsMinX > 0) return data;
    }
    return null;
}

const plan = realPlan('RZUT PARTERU.pdf', 'BIM_PLAN_JSON');
test('RZUT PARTERU: 8 drzwi, 1 brama, 5 okien, 1 słup', { skip: !plan && 'najpierw zaimportuj rzut w aplikacji' }, () => {
    const { r, openings } = recognizeReal(plan);
    const expected = [ // typ, środek x, środek y, opis z rysunku
        ['WINDOW', -9.30, -5.18, '240/150'], ['WINDOW', -9.30, -1.10, '240/150'], ['WINDOW', 0.75, -6.81, '300/150'],
        ['WINDOW', 7.10, -3.14, '650/240'], ['WINDOW', -0.57, 6.81, '120/240'], ['GARAGE_DOOR', -2.76, 4.04, '450/240'],
        ['DOOR', -3.74, 0.07, '130/200'], ['DOOR', -1.97, 0.43, '80/200'], ['DOOR', -3.61, -2.50, '150/200'],
        ['DOOR', -6.15, -2.56, '80/200'], ['DOOR', -6.15, -3.88, '80/200'], ['DOOR', -6.85, -3.22, '80/200'],
        ['DOOR', 3.58, 2.05, '80/200'], ['DOOR', 3.67, 4.77, '90/200']
    ];
    checkOpenings(openings, expected);
    assert.equal(r.roofWindows.length, 0);
    assert.equal(r.columns.length, 1);
    assert.equal(openings.filter(o => o.uncertain).length, 0);
    for (const w of r.walls) assert.ok(Math.hypot(w.x2 - w.x1, w.z2 - w.z1) > 0.1, `zerowa ściana ${w.id}`);
});

const attic = realPlan('RZUT PODDASZA.pdf', 'BIM_ATTIC_JSON');
test('RZUT PODDASZA: 11 drzwi, 7 okien z wysokościami, okno kolankowe i 4 okna dachowe', { skip: !attic && 'najpierw zaimportuj rzut w aplikacji' }, () => {
    const { r, openings } = recognizeReal(attic);
    checkOpenings(openings, [
        ['WINDOW', 0.75, -6.81, '78x135'], ['WINDOW', -9.30, -5.18, '240/(132)240'], ['WINDOW', -9.30, -1.25, '270/(132)240'],
        ['WINDOW', 7.10, -3.14, ''], ['WINDOW', -0.57, 6.81, '120/240'], ['WINDOW', 3.67, 3.01, '180/240'], ['WINDOW', 3.67, 5.16, '90/240'],
        ['DOOR', -5.96, -3.82, '80/200'], ['DOOR', -5.96, -2.46, '80/200'], ['DOOR', -4.08, -2.46, '80/200'],
        ['DOOR', -1.10, 0.43, '80/200'], ['DOOR', 0.12, 0.43, '80/200'], ['DOOR', -2.09, -3.82, '80/200'], ['DOOR', -1.22, -3.82, '80/200'],
        ['DOOR', 0.18, 4.22, '80/200'], ['DOOR', 2.86, 4.22, '80/200'], ['DOOR', -0.55, -3.14, '80/200'], ['DOOR', 0.72, -0.90, '80/200']
    ]);
    assert.equal(openings.filter(o => o.knee === 1.4).length, 1);
    assert.equal(r.roofWindows.length, 4);
    assert.ok(r.roofWindows.every(w => w.width === 0.78 && w.height === 1.4));
});
