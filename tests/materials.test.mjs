import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../StandaloneApp/wwwroot/materials.js', import.meta.url), 'utf8');
const { DEFAULT_FINISHES, MATERIALS, PLACE_NAMES, carryFinishes, colorName, finishName, materialReport, patternTile, readFinish, sideSpans, splitFace } =
    await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);

const area = pts => Math.abs(pts.reduce((s, p, i) => { const q = pts[(i + 1) % pts.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test('domyślne wykończenia pasują do swoich miejsc, a każde miejsce ma nazwę', () => {
    for (const [place, finish] of Object.entries(DEFAULT_FINISHES)) {
        assert.deepEqual(readFinish(finish, place), finish);
        assert.ok(PLACE_NAMES[place]);
    }
});

test('nieznany albo niepasujący materiał jest odrzucany, a złe pola są poprawiane', () => {
    assert.equal(readFinish({ id: 'toString' }, 'walls'), null);
    assert.equal(readFinish({ id: 'rooftile' }, 'floors'), null);
    assert.equal(readFinish(null, 'walls'), null);
    assert.deepEqual(readFinish({ id: 'tiles', color: 'czerwony', size: '1x1' }, 'floors'), { id: 'tiles', color: MATERIALS.tiles.color, size: '60x60' });
});

test('wzór ma prawdziwe wymiary: płytka 60×60 to 59,7 cm i 3 mm fugi', () => {
    const tile = patternTile({ id: 'tiles', color: '#ffffff', size: '60x60' });
    near(tile.width, 1.2);
    near(tile.height, 1.2);
    assert.equal(tile.cells.length, 4);
    near(tile.cells[0].w, 0.597);
});

test('każdy wzór wypełnia swój kafel i nie wychodzi poza niego', () => {
    for (const [id, spec] of Object.entries(MATERIALS)) {
        for (const size of spec.sizes || []) {
            for (const turn of [false, true]) {
                const tile = patternTile({ id, color: spec.color, size, turn });
                if (!tile) continue;
                const flat = tile.cells.filter(c => !c.part || c.part === 'wood');
                const covered = flat.reduce((s, c) => s + (Math.min(tile.width, c.x + c.w) - Math.max(0, c.x)) * (Math.min(tile.height, c.y + c.h) - Math.max(0, c.y)), 0);
                assert.ok(covered > 0.75 * tile.width * tile.height && covered <= tile.width * tile.height + 1e-9, `${id} ${size}: ${covered / tile.width / tile.height}`);
                assert.ok(Math.max(tile.width, tile.height) <= 6.1);
            }
        }
    }
});

test('obrót zamienia szerokość wzoru z wysokością', () => {
    const a = patternTile({ id: 'boards', size: '10' }), b = patternTile({ id: 'boards', size: '10', turn: true });
    assert.deepEqual([a.width, a.height], [b.height, b.width]);
});

test('podział lica zachowuje powierzchnię, a późniejszy prostokąt leży na wierzchu', () => {
    const gable = [[0, 0], [4, 0], [4, 1], [2, 3], [0, 1]]; // szczyt: skośna góra
    const low = { u0: 1, u1: 3, y0: 0, y1: 2.5 }, top = { u0: 2, u1: 5, y0: 1, y1: 9 };
    const pieces = splitFace(gable, [low, top]);
    near(pieces.reduce((s, p) => s + area(p.polygon), 0), 8);
    near(pieces.filter(p => p.rect === top).reduce((s, p) => s + area(p.polygon), 0), 2);
    assert.ok(pieces.filter(p => p.rect === low).every(p => p.polygon.every(([u, y]) => (u <= 2 + 1e-9 || y <= 1 + 1e-9) && y <= 2.5 + 1e-9)));
    assert.equal(splitFace(gable, []).length, 1);
    assert.equal(splitFace([[0, 0], [1, 0], [1, 0]], []).length, 0);
});

test('strona ściany dzieli się tam, gdzie zmienia się pokój', () => {
    const spans = sideSpans(10, [4, 4.12, 4.125, 9.99], u => u < 4 ? { key: 'kuchnia' } : u < 4.12 ? null : { key: 'salon' });
    assert.deepEqual(spans.map(s => s.place?.key), ['kuchnia', undefined, 'salon']);
    assert.deepEqual([spans[0].u0, spans[0].u1, spans[2].u1], [-Infinity, 4, Infinity]);
    assert.equal(sideSpans(5, [1, 2, 3], () => ({ key: 'a' })).length, 1);
});

test('ponowny import przenosi materiały na ściany w tym samym miejscu, także odwrócone', () => {
    const finish = { id: 'boards', color: '#b9793f', size: '10' };
    const old = [{
        start: { x: 0, z: 0 }, end: { x: 10, z: 0 }, thickness: 0.4, finishes: [{ side: 1, at: 2, finish }],
        fields: [{ side: -1, u0: 3, u1: 5, y0: 0, y1: 2, finish }], openings: [{ type: 'DOOR', dist: 8, finish }]
    }];
    const fresh = [{ start: { x: 10, z: 0.02 }, end: { x: -1, z: 0.02 }, thickness: 0.4, openings: [{ type: 'WINDOW', dist: 2 }, { type: 'DOOR', dist: 2.05 }] }];
    assert.equal(carryFinishes(old, fresh), 0);
    const [w] = fresh;
    assert.equal(w.finishes[0].side, -1);
    near(w.finishes[0].at, 8);
    assert.equal(w.fields[0].side, 1);
    near(w.fields[0].u0, 5);
    near(w.fields[0].u1, 7);
    assert.deepEqual([w.openings[0].finish, w.openings[1].finish], [undefined, finish]);
    const gable = { type: 'WINDOW', dist: 3, width: 6, height: 1.5, sill: 0, toRoof: true, flip: true }, plan = { type: 'WINDOW', dist: 3.1, width: 6.5, height: 1.2, sill: 0.9, flip: false };
    const wall = openings => [{ start: { x: 0, z: 0 }, end: { x: 10, z: 0 }, thickness: 0.4, openings }];
    assert.equal(carryFinishes(wall([gable]), wall([plan])), 0);
    assert.deepEqual(plan, { type: 'WINDOW', dist: 3.1, width: 6.5, height: 1.5, sill: 0, flip: true, toRoof: true });
    assert.equal(carryFinishes(old, [{ start: { x: 0, z: 5 }, end: { x: 10, z: 5 }, thickness: 0.4 }]), 3);
});

test('zestawienie sumuje jednakowe materiały i zachowuje sumy miejsc', () => {
    const white = { id: 'paint', color: '#f3f2ee' }, tiles = { id: 'tiles', color: '#cfccc6', size: '60x60' };
    const report = materialReport([
        { place: 'floors', finish: tiles, amount: 5, unit: 'm²' }, { place: 'walls', finish: white, amount: 10, unit: 'm²' },
        { place: 'walls', finish: tiles, amount: 12, unit: 'm²' }, { place: 'walls', finish: white, amount: 4, unit: 'm²' }
    ]);
    assert.deepEqual(report.map(r => [r.place, r.total]), [['walls', 26], ['floors', 5]]);
    assert.deepEqual(report[0].rows.map(r => [r.name, r.amount]), [['Farba, biały', 14], ['Płytki 60×60 cm, #cfccc6', 12]]);
});

test('nazwa koloru pochodzi z palety tylko przy niemal tym samym odcieniu', () => {
    assert.equal(colorName('#34383d'), 'antracyt');
    assert.equal(colorName('#ff00aa'), '#ff00aa');
    assert.equal(finishName({ id: 'brick', color: '#a4553a', size: '25x6.5' }), 'Cegła 25×6,5 cm, ceglany');
});
