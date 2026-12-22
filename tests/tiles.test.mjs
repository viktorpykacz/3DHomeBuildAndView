import test from 'node:test';
import assert from 'node:assert/strict';
import { MATERIALS } from '../StandaloneApp/wwwroot/materials.js';
import { TILE_PACKS, packFor, tileBand, tileEstimate } from '../StandaloneApp/wwwroot/tiles.js';

test('TILE_PACKS i packFor obejmują wszystkie rozmiary katalogowe płytek, a spoza tabeli zwracają null', () => {
    for (const size of MATERIALS.tiles.sizes) {
        const area = packFor(size);
        assert.equal(area, TILE_PACKS[size]);
        assert.ok(typeof area === 'number' && area > 0);
    }
    assert.equal(TILE_PACKS['60x60'], 1.44);
    assert.equal(TILE_PACKS['80x80'], 1.28);
    assert.equal(TILE_PACKS['60x30'], 1.08);
    assert.equal(TILE_PACKS['30x10'], 0.54);
    assert.equal(packFor('45x45'), null);
    assert.equal(packFor('toString'), null);
    assert.equal(packFor(null), null);
});

test('przypadki liczone ręcznie: GRID bez fugi i BRICK z domyślną fugą 2 mm', () => {
    // 10 m², obwód 14 m, płytka 60×60 cm bez fugi, GRID (10%), paczka 1,44 m²
    assert.deepEqual(
        tileEstimate({ area: 10, perimeter: 14, width: 0.6, height: 0.6, joint: 0, layout: 'GRID', packArea: 1.44 }),
        { tiles: 31, cutTiles: 12, wastePercent: 10, packs: 8, jointLength: 33.3 }
    );

    // Dokładna wielokrotność bez błędu zaokrąglenia w górę (3,6 m² = 10 płytek × 1,10 = 11 płytek; 3,96 / 1,98 = 2 paczki)
    assert.deepEqual(
        tileEstimate({ area: 3.6, perimeter: 7.2, width: 0.6, height: 0.6, joint: 0, layout: 'GRID', packArea: 1.98 }),
        { tiles: 11, cutTiles: 6, wastePercent: 10, packs: 2, jointLength: 12 }
    );

    // 6 m², obwód 10 m, płytka 60×30 cm, domyślna fuga 2 mm, BRICK (12%), paczka 1,08 m²
    assert.deepEqual(
        tileEstimate({ area: 6, perimeter: 10, width: 0.6, height: 0.3, layout: 'BRICK', packArea: 1.08 }),
        { tiles: 37, cutTiles: 12, wastePercent: 12, packs: 7, jointLength: 29.8 }
    );
});

test('jodełka (HERRINGBONE): zapas 15% i 1,5× więcej docinek przy obwodzie', () => {
    const grid = tileEstimate({ area: 4.5, perimeter: 9, width: 0.3, height: 0.1, joint: 2, layout: 'GRID', packArea: 0.54 });
    const hb = tileEstimate({ area: 4.5, perimeter: 9, width: 0.3, height: 0.1, joint: 2, layout: 'HERRINGBONE', packArea: 0.54 });

    assert.equal(grid.wastePercent, 10);
    assert.equal(hb.wastePercent, 15);
    // 9 / (0,3 + 0,1) = 22,5 -> GRID: 23, HERRINGBONE: ceil(22,5 × 1,5) = ceil(33,75) = 34
    assert.equal(grid.cutTiles, 23);
    assert.equal(hb.cutTiles, 34);
    assert.equal(hb.tiles, 168);
    assert.equal(hb.packs, 10);
    assert.equal(hb.jointLength, 59);
});

test('wielki format (bok >= 0,9 m) dodaje 5 punktów procentowych zapasu dla każdego układu', () => {
    assert.equal(tileEstimate({ area: 12, perimeter: 14, width: 0.8, height: 0.8, layout: 'GRID' }).wastePercent, 10);
    assert.equal(tileEstimate({ area: 12, perimeter: 14, width: 0.9, height: 0.45, layout: 'GRID' }).wastePercent, 15);
    assert.equal(tileEstimate({ area: 12, perimeter: 14, width: 0.6, height: 1.2, layout: 'BRICK' }).wastePercent, 17);
    assert.equal(tileEstimate({ area: 12, perimeter: 14, width: 1.2, height: 0.6, layout: 'THIRD' }).wastePercent, 17);
    assert.equal(tileEstimate({ area: 12, perimeter: 14, width: 1.2, height: 1.2, layout: 'HERRINGBONE' }).wastePercent, 20);
});

test('brak paczki zwraca packs: null, a cutTiles nie przekracza ceil(base)', () => {
    const noPack = tileEstimate({ area: 8, perimeter: 12, width: 0.6, height: 0.6 });
    assert.equal(noPack.packs, null);
    assert.ok(noPack.tiles > 0);

    // Wąski pasek 0,10 × 5,0 m z dużych płytek 60×60: obwód duży, ale base < 2
    const strip = tileEstimate({ area: 0.5, perimeter: 10.2, width: 0.6, height: 0.6, joint: 2, layout: 'HERRINGBONE' });
    assert.equal(strip.cutTiles, 2);
});

test('zakresy i błędne dane wejściowe zwracają bezpieczne zera', () => {
    const zero = { tiles: 0, cutTiles: 0, wastePercent: 0, packs: null, jointLength: 0 };
    assert.deepEqual(tileEstimate({ area: 0, perimeter: 10, width: 0.6, height: 0.6, packArea: 1.44 }), zero);
    assert.deepEqual(tileEstimate({ area: -5, perimeter: 10, width: 0.6, height: 0.6, packArea: 1.44 }), zero);
    assert.deepEqual(tileEstimate({ area: 10, perimeter: 12, width: 0, height: 0.6, packArea: 1.44 }), zero);
    assert.deepEqual(tileEstimate({ area: 10, perimeter: 12, width: 0.6, height: -0.3, packArea: 1.44 }), zero);
    assert.deepEqual(tileEstimate({ area: NaN, perimeter: 12, width: 0.6, height: 0.6 }), zero);
    assert.deepEqual(tileEstimate(), zero);

    for (const layout of ['GRID', 'BRICK', 'THIRD', 'HERRINGBONE']) {
        const res = tileEstimate({ area: 15.5, perimeter: 18.4, width: 0.6, height: 0.3, joint: 3, layout, packArea: 1.08 });
        assert.ok(Number.isInteger(res.tiles) && res.tiles > 0);
        assert.ok(Number.isInteger(res.cutTiles) && res.cutTiles >= 0 && res.cutTiles <= res.tiles);
        assert.ok(Number.isInteger(res.wastePercent) && res.wastePercent >= 10 && res.wastePercent <= 20);
        assert.ok(Number.isInteger(res.packs) && res.packs > 0);
        assert.ok(res.jointLength > 0);
    }
});

test('pas dekoracyjny mieści się w płytkach albo mówi, dlaczego nie', () => {
    assert.deepEqual(tileBand({ y0: 1.2, height: 0.1 }, 2.1), { y0: 1.2, y1: 1.3 });
    assert.deepEqual(tileBand({ y0: 2, height: 0.1 }, 2.1), { y0: 2, y1: 2.1 });
    assert.match(tileBand({ y0: 2.05, height: 0.1 }, 2.1).error, /2,15 m.*2,10 m/);
    assert.ok(tileBand({ y0: NaN, height: 0.1 }, 2.1).error);
    assert.ok(tileBand({ y0: 1, height: 0 }, 2.1).error);
});
