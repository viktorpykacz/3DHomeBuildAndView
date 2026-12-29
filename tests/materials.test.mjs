import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../StandaloneApp/wwwroot/materials.js', import.meta.url), 'utf8');
const { DEFAULT_FINISHES, LAYING_NAMES, LAYOUT_NAMES, MATERIALS, PLACE_NAMES, ROOM_SCHEMES, carryFinishes, clipToRect, colorName, finishKey, finishName, materialReport, patternTile, readFinish, registerCustomMaterial, sideSpans, splitFace, tileSize, usedCustomMaterials } =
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

test('wzór ma prawdziwe wymiary: płytka 60×60 to domyślnie 59,8 cm i 2 mm fugi, a przy 3 mm — 59,7 cm', () => {
    const def = patternTile({ id: 'tiles', color: '#ffffff', size: '60x60' });
    near(def.width, 1.2);
    near(def.height, 1.2);
    assert.equal(def.cells.length, 4);
    near(def.cells[0].w, 0.598);
    assert.equal(def.jointColor, '#d9d9d9');
    assert.equal(def.joint, 0.72);

    const tile3 = patternTile({ id: 'tiles', color: '#ffffff', size: '60x60', joint: 3, jointColor: '#223344' });
    near(tile3.cells[0].w, 0.597);
    assert.equal(tile3.jointColor, '#223344');
});

test('układy i parametry fugi płytek: readFinish, finishKey i finishName', () => {
    assert.deepEqual(MATERIALS.tiles.layouts, ['GRID', 'BRICK', 'THIRD', 'HERRINGBONE']);
    assert.deepEqual(LAYOUT_NAMES, { GRID: 'Prosto', BRICK: 'Cegiełka 1/2', THIRD: 'Przesunięcie 1/3', HERRINGBONE: 'Jodełka' });

    // Domyślne i niepoprawne wartości dla tiles nie trafiają do wyniku
    assert.deepEqual(
        readFinish({ id: 'tiles', color: '#f3f2ee', size: '60x30', layout: 'GRID', joint: 2, jointColor: '#D9D9D9' }, 'walls'),
        { id: 'tiles', color: '#f3f2ee', size: '60x30' }
    );
    assert.deepEqual(
        readFinish({ id: 'tiles', color: '#f3f2ee', size: '60x30', layout: 'NIEZNANY', joint: 'abc', jointColor: 'biały' }, 'walls'),
        { id: 'tiles', color: '#f3f2ee', size: '60x30' }
    );

    // Poprawne nie-domyślne wartości i przycinanie joint do 0–10
    assert.deepEqual(
        readFinish({ id: 'tiles', color: '#F3F2EE', size: '60x30', layout: 'BRICK', joint: 3, jointColor: '#1B1C1E' }, 'floors'),
        { id: 'tiles', color: '#f3f2ee', size: '60x30', layout: 'BRICK', joint: 3, jointColor: '#1b1c1e' }
    );
    assert.equal(readFinish({ id: 'tiles', color: '#f3f2ee', joint: -4 }, 'floors').joint, 0);
    assert.equal(readFinish({ id: 'tiles', color: '#f3f2ee', joint: 0 }, 'floors').joint, 0);
    assert.equal(readFinish({ id: 'tiles', color: '#f3f2ee', joint: 25 }, 'floors').joint, 10);

    // Materiały bez layouts nie zachowują layout, joint ani jointColor
    assert.deepEqual(
        readFinish({ id: 'brick', color: '#a4553a', size: '25x6.5', layout: 'THIRD', joint: 5, jointColor: '#000000' }, 'walls'),
        { id: 'brick', color: '#a4553a', size: '25x6.5' }
    );

    // finishKey rozróżnia układ, szerokość i kolor fugi, a wartości domyślne traktuje jednakowo
    const base = { id: 'tiles', color: '#f3f2ee', size: '60x30' };
    assert.equal(finishKey(base), finishKey({ ...base, layout: 'GRID', joint: 2, jointColor: '#D9D9D9' }));
    const keys = new Set([
        finishKey(base),
        finishKey({ ...base, layout: 'BRICK' }),
        finishKey({ ...base, layout: 'THIRD' }),
        finishKey({ ...base, layout: 'HERRINGBONE' }),
        finishKey({ ...base, joint: 0 }),
        finishKey({ ...base, joint: 3 }),
        finishKey({ ...base, jointColor: '#1b1c1e' })
    ]);
    assert.equal(keys.size, 7);

    // finishName dopisuje układ (gdy nie GRID) i fugę (gdy różna od domyślnej)
    assert.equal(
        finishName({ id: 'tiles', color: '#f3f2ee', size: '60x30', layout: 'BRICK', joint: 3 }),
        'Płytki 60×30 cm, biały, cegiełka 1/2, fuga 3 mm'
    );
    assert.equal(finishName({ id: 'tiles', color: '#f3f2ee', size: '60x30', layout: 'HERRINGBONE' }), 'Płytki 60×30 cm, biały, jodełka');
    assert.equal(finishName({ id: 'tiles', color: '#f3f2ee', size: '60x30', joint: 0 }), 'Płytki 60×30 cm, biały, fuga 0 mm');
    assert.equal(finishName({ id: 'tiles', color: '#f3f2ee', size: '60x30' }), 'Płytki 60×30 cm, biały');
});

test('każdy układ płytek ma właściwe przesunięcia i powtarza się bez szwu', () => {
    const clipCells = tile => tile.cells
        .map(c => ({
            x0: Math.max(0, c.x), y0: Math.max(0, c.y),
            x1: Math.min(tile.width, c.x + c.w), y1: Math.min(tile.height, c.y + c.h),
            shade: c.shade
        }))
        .filter(c => c.x1 - c.x0 > 1e-9 && c.y1 - c.y0 > 1e-9);

    const mergeSeam = (rects, axis, seam) => {
        const k0 = axis === 'x' ? 'x0' : 'y0', k1 = axis === 'x' ? 'x1' : 'y1';
        const o0 = axis === 'x' ? 'y0' : 'x0', o1 = axis === 'x' ? 'y1' : 'x1';
        const left = rects.filter(r => Math.abs(r[k1] - seam) < 1e-7);
        const right = rects.filter(r => Math.abs(r[k0] - seam) < 1e-7);
        const rest = rects.filter(r => Math.abs(r[k1] - seam) >= 1e-7 && Math.abs(r[k0] - seam) >= 1e-7);
        const usedRight = new Set();
        for (const l of left) {
            const idx = right.findIndex((r, i) => !usedRight.has(i) && Math.abs(r[o0] - l[o0]) < 1e-7 && Math.abs(r[o1] - l[o1]) < 1e-7 && Math.abs(r.shade - l.shade) < 1e-9);
            if (idx >= 0) {
                usedRight.add(idx);
                rest.push({ ...l, [k1]: right[idx][k1] });
            } else {
                rest.push(l);
            }
        }
        right.forEach((r, i) => { if (!usedRight.has(i)) rest.push(r); });
        return rest;
    };

    for (const layout of MATERIALS.tiles.layouts) {
        for (const size of MATERIALS.tiles.sizes) {
            const [sw, sh] = size.split('x').map(v => parseFloat(v) / 100);
            for (const joint of [0, 2, 6]) {
                for (const turn of [false, true]) {
                    const tile = patternTile({ id: 'tiles', color: '#ffffff', size, layout, joint, jointColor: '#8899aa', turn });
                    assert.equal(tile.jointColor, '#8899aa');
                    assert.ok(Math.max(tile.width, tile.height) <= 6.1);

                    const gap = joint / 1000, ew = sw - gap, eh = sh - gap;
                    const clipped = clipCells(tile);

                    // Dokładne pokrycie powierzchni jednym kaflem i brak nakładania komórek
                    const covered = clipped.reduce((s, c) => s + (c.x1 - c.x0) * (c.y1 - c.y0), 0);
                    near(covered, tile.width * tile.height * (ew * eh) / (sw * sh), 1e-6);
                    for (let i = 0; i < clipped.length; i++) {
                        for (let j = i + 1; j < clipped.length; j++) {
                            const a = clipped[i], b = clipped[j];
                            const ox = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
                            const oy = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
                            assert.ok(ox <= 1e-8 || oy <= 1e-8, `nakładanie w ${layout} ${size}`);
                        }
                    }

                    // Układ 2×2 kafli: po sklejeniu na szwach x = width i y = height każda wewnętrzna płytka ma pełny wymiar
                    let grid2x2 = [];
                    for (const dx of [0, tile.width]) {
                        for (const dy of [0, tile.height]) {
                            for (const c of clipped) grid2x2.push({ x0: c.x0 + dx, y0: c.y0 + dy, x1: c.x1 + dx, y1: c.y1 + dy, shade: c.shade });
                        }
                    }
                    if (joint > 0) {
                        grid2x2 = mergeSeam(mergeSeam(grid2x2, 'x', tile.width), 'y', tile.height);
                        const inner = grid2x2.filter(r => r.x0 > 1e-7 && r.y0 > 1e-7 && r.x1 < 2 * tile.width - 1e-7 && r.y1 < 2 * tile.height - 1e-7);
                        assert.ok(inner.length > 0);
                        for (const r of inner) {
                            const rw = r.x1 - r.x0, rh = r.y1 - r.y0;
                            const ok = (Math.abs(rw - ew) < 1e-6 && Math.abs(rh - eh) < 1e-6) || (Math.abs(rw - eh) < 1e-6 && Math.abs(rh - ew) < 1e-6);
                            assert.ok(ok, `szew w ${layout} ${size} turn=${turn}: ${rw}×${rh}`);
                        }
                    }
                }
            }
        }
    }

    // Sprawdzenie przesunięcia rzędów (także na styku ostatniego rzędu z pierwszym rzędem kolejnego kafla)
    for (const [layout, step] of [['GRID', 0], ['BRICK', 1 / 2], ['THIRD', 1 / 3]]) {
        const tile = patternTile({ id: 'tiles', color: '#ffffff', size: '60x30', layout, joint: 2 });
        const w = 0.6, h = 0.3, rowsCount = Math.round(tile.height / h);
        const rowStarts = Array.from({ length: rowsCount }, (_, r) => {
            const yMid = r * h + h / 2;
            const inRow = tile.cells.filter(c => c.y < yMid && c.y + c.h > yMid && c.x >= 0);
            return Math.min(...inRow.map(c => c.x));
        });
        for (let r = 0; r < rowsCount; r++) {
            const next = rowStarts[(r + 1) % rowsCount];
            const diff = ((next - rowStarts[r]) % w + w) % w;
            near(diff, step * w, 1e-6);
        }
    }

    // Jodełka dla płytki podłużnej ma zarówno elementy poziome, jak i pionowe
    const hb = patternTile({ id: 'tiles', color: '#ffffff', size: '60x30', layout: 'HERRINGBONE', joint: 2 });
    assert.ok(hb.cells.some(c => Math.abs(c.w - 0.598) < 1e-6 && Math.abs(c.h - 0.298) < 1e-6));
    assert.ok(hb.cells.some(c => Math.abs(c.w - 0.298) < 1e-6 && Math.abs(c.h - 0.598) < 1e-6));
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
        start: { x: 0, z: 0 }, end: { x: 10, z: 0 }, thickness: 0.4, finishes: [{ side: 1, at: 2, finish }], mouldings: [{ side: 1, at: 2, part: 'BASE', height: 0 }],
        fields: [{ side: -1, u0: 3, u1: 5, y0: 0, y1: 2, finish }], openings: [{ type: 'DOOR', dist: 8, finish }]
    }];
    const fresh = [{ start: { x: 10, z: 0.02 }, end: { x: -1, z: 0.02 }, thickness: 0.4, openings: [{ type: 'WINDOW', dist: 2 }, { type: 'DOOR', dist: 2.05 }] }];
    assert.equal(carryFinishes(old, fresh), 0);
    const [w] = fresh;
    assert.equal(w.finishes[0].side, -1);
    near(w.finishes[0].at, 8);
    assert.deepEqual([w.mouldings[0].side, Math.round(w.mouldings[0].at * 1000), w.mouldings[0].part], [-1, 8000, 'BASE']);
    assert.equal(w.fields[0].side, 1);
    near(w.fields[0].u0, 5);
    near(w.fields[0].u1, 7);
    assert.deepEqual([w.openings[0].finish, w.openings[1].finish], [undefined, finish]);
    const gable = { type: 'WINDOW', dist: 3, width: 6, height: 1.5, sill: 0, toRoof: true, flip: true }, plan = { type: 'WINDOW', dist: 3.1, width: 6.5, height: 1.2, sill: 0.9, flip: false };
    const wall = openings => [{ start: { x: 0, z: 0 }, end: { x: 10, z: 0 }, thickness: 0.4, openings }];
    assert.equal(carryFinishes(wall([gable]), wall([plan])), 0);
    assert.deepEqual(plan, { type: 'WINDOW', dist: 3.1, width: 6.5, height: 1.5, sill: 0, flip: true, toRoof: true });
    assert.equal(carryFinishes(old, [{ start: { x: 0, z: 5 }, end: { x: 10, z: 5 }, thickness: 0.4 }]), 4);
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

test('zestawy kolorów elewacji: każde wykończenie pasuje do swojego miejsca', async () => {
    const { FACADE_SCHEMES, readFinish } = await import('../StandaloneApp/wwwroot/materials.js');
    assert.ok(FACADE_SCHEMES.length >= 6);
    assert.equal(new Set(FACADE_SCHEMES.map(s => s.id)).size, FACADE_SCHEMES.length);
    for (const scheme of FACADE_SCHEMES) {
        for (const place of ['facade', 'plinth', 'roof', 'trim', 'frames', 'doors', 'gates']) {
            const read = readFinish(scheme.finishes[place], place);
            assert.ok(read, `${scheme.name}: ${place}`);
            assert.equal(read.color, scheme.finishes[place].color);
        }
    }
});

test('własny materiał po edycji: jeden wiersz zestawienia, nowy kolor, a do projektu nie idzie zdjęcie do edycji', () => {
    const first = { id: 'u_test1', name: 'Gres', code: '123', width: 0.6, height: 0.6, where: ['walls'], color: '#111111', dataUrl: 'data:a' };
    registerCustomMaterial(first);
    const old = readFinish({ id: 'u_test1' }, 'walls');
    registerCustomMaterial({ ...first, name: 'Gres 2', color: '#222222' });
    const now = readFinish(old, 'walls');
    assert.equal(now.color, '#222222');
    assert.equal(finishKey(old), finishKey(now));
    const [group] = materialReport([old, now].map(finish => ({ place: 'walls', finish, amount: 2, unit: 'm²' })));
    assert.deepEqual(group.rows.map(r => [r.name, r.amount]), [['Gres 2 (123)', 4]]);
    const [saved] = usedCustomMaterials('{"id":"u_test1"}', new Map([['u_test1', { ...first, source: 'data:b' }]]));
    assert.equal('source' in saved, false);
    delete MATERIALS.u_test1;
});

test('wymiar płytki i punkt startu po ponownym imporcie', () => {
    assert.deepEqual(tileSize({ id: 'tiles', size: '60x30' }), { width: 0.6, height: 0.3 });
    assert.equal(tileSize({ id: 'paint' }), null);
    const wall = (x0, x1, fields) => ({ start: { x: x0, z: 0 }, end: { x: x1, z: 0 }, thickness: 0.2, openings: [], ...(fields && { fields }) });
    const moved = wall(-1, 4);
    carryFinishes([wall(0, 4, [{ side: 1, u0: 0.5, u1: 2, y0: 0, y1: 2, start: { u: 1, y: 0.1 }, finish: { id: 'tiles' } }])], [moved]);
    near(moved.fields[0].start.u, 2);
    near(moved.fields[0].start.y, 0.1);
});

test('reimport zachowuje typ i kształt stolarki, których rzut nie podaje', () => {
    const wall = openings => [{ id: 'w', start: { x: 0, z: 0 }, end: { x: 6, z: 0 }, thickness: 0.24, openings }];
    const old = { type: 'DOOR', dist: 3, width: 1, height: 2.1, sill: 0, style: 'GLASS', shape: 'ARCH' };
    const plan = { type: 'DOOR', dist: 3, width: 1, height: 2.1, sill: 0 };
    carryFinishes(wall([old]), wall([plan]));
    assert.equal(plan.style, 'GLASS');
    assert.equal(plan.shape, 'ARCH');
});

// Rozmiary sprzed układów desek i nowych materiałów
const FROZEN = { plaster: 0, paint: 0, boards: 4, planks: 4, tiles: 8, concrete: 4, brick: 2, slats: 4, seam: 3, panels: 3, rustic: 3, stripes: 4, motif: 4, carpet: 0, rooftile: 2, metal: 2, lacquer: 0, veneer: 0, paver: 4, herringbone: 2, pavingslab: 7, flagstone: 0, gravel: 0, deck: 4, lawn: 0, bark: 0 };
const LAYINGS = ['HERRINGBONE', 'CHEVRON'];
const pointsOf = c => c.points || [[c.x, c.y], [c.x + c.w, c.y], [c.x + c.w, c.y + c.h], [c.x, c.y + c.h]];
const covers = (c, x, y) => {
    let isIn = false;
    const pts = pointsOf(c);
    pts.forEach(([x0, y0], i) => { const [x1, y1] = pts[(i + 1) % pts.length]; if (y0 > y !== y1 > y && x < x0 + (y - y0) / (y1 - y0) * (x1 - x0)) isIn = !isIn; });
    return isIn;
};
const shadeAt = (tile, x, y) => tile.cells.findLast(c => covers(c, x, y))?.shade;

test('wykończenia bez nowych pól dają dokładnie to samo co przed układami desek', () => {
    const hash = createHash('sha256');
    for (const [id, count] of Object.entries(FROZEN)) {
        for (const size of count ? MATERIALS[id].sizes.slice(0, count) : [undefined]) {
            for (const turn of [false, true]) {
                const f = readFinish({ id, size, turn });
                hash.update(JSON.stringify([f, finishKey(f), finishName(f), patternTile(f)]));
            }
        }
    }
    assert.equal(hash.digest('hex'), '29f0be0bc1c2e4bddf00366ab0c09b5d8150813293521294f1b8c8be6e83fb54');
});

test('układ desek: domyślny się nie zapisuje, a jodełki zmieniają klucz i nazwę', () => {
    const base = { id: 'planks', color: '#b98b56', size: '9x54' };
    assert.deepEqual(MATERIALS.planks.laying, Object.keys(LAYING_NAMES));
    for (const laying of ['DECK', 'INNY', null]) assert.deepEqual(readFinish({ ...base, laying }, 'floors'), base);
    assert.deepEqual(readFinish({ ...base, laying: 'CHEVRON' }, 'floors'), { ...base, laying: 'CHEVRON' });
    assert.equal(finishKey({ ...base, laying: 'DECK' }), finishKey(base));
    assert.equal(new Set([undefined, ...LAYINGS].map(laying => finishKey({ ...base, laying }))).size, 3);
    assert.ok(finishName({ ...base, laying: 'HERRINGBONE' }).endsWith(', jodełka klasyczna'));
    assert.equal('laying' in readFinish({ id: 'tiles', laying: 'CHEVRON' }, 'floors'), false);
    assert.equal(tileSize({ ...base, laying: 'CHEVRON' }), null); // deski nie są liczone jak płytki
});

test('jodełki z desek pokrywają kafel bez nakładania i powtarzają się bez szwu', () => {
    for (const laying of LAYINGS) for (const size of MATERIALS.planks.sizes) for (const turn of [false, true]) {
        const finish = Object.freeze({ id: 'planks', color: '#b98b56', size, laying, turn }), tile = patternTile(finish), label = `${laying} ${size} ${turn}`;
        const [w, l] = size.split('x').map(v => parseFloat(v) / 100), gap = 0.002;
        const long = laying === 'CHEVRON' ? l : Math.round(l / w) * w;
        // Udział desek w polu: fugi 2 mm wokół każdej deski
        const share = laying === 'CHEVRON' ? (1 - gap / (l * Math.SQRT1_2)) * (1 - gap / w) : (long - gap) * (w - gap) / (long * w);
        const box = { u0: 0, u1: tile.width, y0: 0, y1: tile.height };
        const covered = tile.cells.reduce((s, c) => { const part = clipToRect(pointsOf(c), box); return s + (part ? area(part) : 0); }, 0);
        assert.ok(Math.abs(covered / (tile.width * tile.height * share) - 1) < 0.03, `${label}: ${covered / tile.width / tile.height} zamiast ${share}`);
        assert.ok(Math.max(tile.width, tile.height) <= 6.1, label);
        assert.ok(tile.cells.every(c => c.part === 'wood'));
        for (let i = 0; i < 60; i++) {
            const x = (i + 0.37) / 60 * tile.width, y = (i + 0.37) / 60 * tile.height, e = 1e-6;
            assert.equal(shadeAt(tile, x, e), shadeAt(tile, x, tile.height - e), `${label}: szew poziomy`);
            assert.equal(shadeAt(tile, e, y), shadeAt(tile, tile.width - e, y), `${label}: szew pionowy`);
            const px = i * 0.6180339 % 1 * tile.width;
            assert.ok(tile.cells.filter(c => covers(c, px, y)).length <= 1, `${label}: nakładanie`);
        }
    }
});

test('deski jodełki francuskiej mają równe pola i prostokąt obejmujący', () => {
    for (const turn of [false, true]) {
        const { cells } = patternTile({ id: 'planks', color: '#b98b56', size: '9x54', laying: 'CHEVRON', turn });
        for (const c of cells) {
            assert.equal(c.points.length, 4);
            near(area(c.points), area(cells[0].points));
            const xs = c.points.map(p => p[0]), ys = c.points.map(p => p[1]);
            near(c.x, Math.min(...xs)); near(c.y, Math.min(...ys)); near(c.x + c.w, Math.max(...xs)); near(c.y + c.h, Math.max(...ys));
        }
    }
});

test('marmur ma 3–5 żyłek na płycie, a lastryko okruchy właściwej wielkości', () => {
    for (const size of MATERIALS.marble.sizes) for (const color of ['#e9e7e2', '#1b1c1e']) {
        const tile = patternTile({ id: 'marble', color, size }), slabs = tile.cells.filter(c => !c.part), veins = tile.cells.filter(c => c.part === 'vein');
        assert.equal(slabs.length + veins.length, tile.cells.length);
        const inside = (v, s) => v.points.every(([x, y]) => x >= s.x - 1e-9 && x <= s.x + s.w + 1e-9 && y >= s.y - 1e-9 && y <= s.y + s.h + 1e-9);
        assert.ok(veins.every(v => slabs.some(s => inside(v, s))), 'żyłka nie przechodzi przez fugę');
        for (const s of slabs) {
            const starts = veins.filter(v => inside(v, s) && Math.abs(v.x - s.x) < 1e-9).length;
            assert.ok(starts >= 3 && starts <= 5, `${size}: ${starts}`);
        }
        assert.ok(veins.every(v => color === '#1b1c1e' ? v.shade > 1 : v.shade < 1));
    }
    const { width, height, cells } = patternTile({ id: 'terrazzo', color: '#d8d4cb' });
    assert.deepEqual([width, height], [1.2, 1.2]);
    const whole = cells.filter(c => c.x >= 0 && c.y >= 0);
    assert.ok(whole.length >= 500 && whole.length <= 900);
    assert.ok(cells.every(c => c.part === 'grain' && Math.min(c.w, c.h) >= 0.004 && Math.max(c.w, c.h) <= 0.025 && c.shade >= 0.65 && c.shade <= 1.2));
    assert.equal(patternTile({ id: 'microcement', color: '#b5b1aa' }), null);
    for (const id of ['marble', 'terrazzo', 'microcement']) for (const place of ['floors', 'walls']) assert.ok(readFinish({ id }, place));
});

test('nowe wzory mają same skończone liczby', () => {
    for (const finish of [...LAYINGS.map(laying => ({ id: 'planks', color: '#b98b56', size: '7x50', laying })), { id: 'marble', color: '#e9e7e2', size: '120x260' }, { id: 'terrazzo', color: '#d8d4cb' }]) {
        for (const turn of [false, true]) for (const c of patternTile({ ...finish, turn }).cells) assert.ok([c.x, c.y, c.w, c.h, c.shade, ...(c.points || []).flat()].every(Number.isFinite));
    }
});

test('zestawy kolorów pokoju: wykończenia pasują do ścian i podłogi', () => {
    assert.equal(ROOM_SCHEMES.length, 8);
    for (const key of ['id', 'name']) assert.equal(new Set(ROOM_SCHEMES.map(s => s[key])).size, 8);
    for (const s of ROOM_SCHEMES) {
        assert.deepEqual(Object.keys(s.finishes), ['walls', 'floors']);
        for (const [place, finish] of Object.entries(s.finishes)) assert.deepEqual(readFinish(finish, place), finish);
        assert.match(s.accent, /^#[0-9a-f]{6}$/);
        assert.match(s.textile, /^#[0-9a-f]{6}$/);
        assert.ok(['black', 'brass', 'steel', 'white'].includes(s.metal));
    }
});
