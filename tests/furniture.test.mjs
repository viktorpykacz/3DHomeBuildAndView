// Uruchomienie z katalogu głównego: node --test "tests/*.test.mjs"
import test from 'node:test';
import assert from 'node:assert/strict';
import { FURNITURE, FURNITURE_GROUPS, furnitureParts, SHOWERS, showerSupply, SUPPLIES } from '../StandaloneApp/wwwroot/furniture.js';

const bounds = parts => ({
    x: [Math.min(...parts.map(p => p.x - p.w / 2)), Math.max(...parts.map(p => p.x + p.w / 2))],
    y: [Math.min(...parts.map(p => p.y)), Math.max(...parts.map(p => p.y + p.h))],
    z: [Math.min(...parts.map(p => p.z - p.d / 2)), Math.max(...parts.map(p => p.z + p.d / 2))]
});
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} != ${b}`);

for (const [id, item] of Object.entries(FURNITURE)) {
    test(`${item.name}: model wypełnia podany wymiar, także zmieniony`, () => {
        assert.ok(FURNITURE_GROUPS[item.group]);
        for (const k of [1, 0.8, 1.3]) {
            const size = { x: item.size.x * k, y: item.size.y * k, z: item.size.z * k }, parts = furnitureParts(id, size);
            assert.ok(parts.length >= (['kitchen_countertop', 'kitchen_filler', 'kitchen_upstand'].includes(id) ? 1 : 2));
            for (const p of parts) assert.ok([p.w, p.h, p.d].every(v => v > 0) && [p.x, p.y, p.z].every(Number.isFinite));
            const b = bounds(parts);
            near(b.x[0], -size.x / 2, 0.03, 'lewy bok'); near(b.x[1], size.x / 2, 0.03, 'prawy bok');
            near(b.y[0], 0, id.startsWith('bath_') ? 0.95 : 0.3, 'spód'); // szafki łazienkowe wiszą
            near(b.y[1], size.y, id === 'tv_unit' ? 0.5 : id === 'bath_vanity' ? 0.16 : 0.01, 'wierzch'); // bateria nad blatem
            near(b.z[0], 0, 0.05, 'tył'); near(b.z[1], size.z, 0.04, 'przód');
        }
    });
}

test('mebel bez własnego modelu nie ma brył', () => {
    assert.equal(furnitureParts('cabinet_base_60', { x: 0.6, y: 0.85, z: 0.6 }), null);
});

test('nowe wyposażenie łazienki: właściwości katalogowe, materiały i detale konstrukcyjne', () => {
    assert.equal(FURNITURE.shower_tray.group, 'BATH');
    assert.deepEqual(FURNITURE.shower_tray.size, { x: 0.90, y: 0.05, z: 0.90 });
    assert.ok(furnitureParts('shower_tray', FURNITURE.shower_tray.size).every(p => p.mat === 'ceramic'));

    assert.equal(FURNITURE.shower_walkin.snapWall, false);
    assert.deepEqual(FURNITURE.shower_walkin.size, { x: 1.20, y: 2.00, z: 0.05 });
    const walkinMats = new Set(furnitureParts('shower_walkin', FURNITURE.shower_walkin.size).map(p => p.mat));
    assert.deepEqual(walkinMats, new Set(['glass', 'metal']));

    assert.deepEqual(FURNITURE.shower_sliding.size, { x: 1.20, y: 2.00, z: 0.90 });
    const sliding = furnitureParts('shower_sliding', FURNITURE.shower_sliding.size);
    assert.deepEqual(new Set(sliding.map(p => p.mat)), new Set(['ceramic', 'glass', 'metal', 'inox']));
    const frontPanes = sliding.filter(p => p.mat === 'glass' && p.w > p.d);
    assert.equal(frontPanes.length, 2);
    near(Math.abs(frontPanes[0].z - frontPanes[1].z), 0.02, 1e-6, 'przesunięcie tafli o 2 cm');

    assert.equal(FURNITURE.linear_drain.snapWall, true);
    assert.deepEqual(FURNITURE.linear_drain.size, { x: 0.80, y: 0.01, z: 0.06 });
    assert.ok(furnitureParts('linear_drain', FURNITURE.linear_drain.size).every(p => p.mat === 'inox'));

    assert.deepEqual(FURNITURE.wc_frame.size, { x: 0.60, y: 1.20, z: 0.20 });
    const wcParts = furnitureParts('wc_frame', FURNITURE.wc_frame.size);
    const button = wcParts.find(p => p.mat === 'metal');
    assert.ok(button);
    near(button.y + button.h / 2, 1.0, 0.1, 'przycisk spłukiwania na wysokości ok. 1 m');

    assert.equal(FURNITURE.wall_niche.mountY, 1.10);
    assert.deepEqual(FURNITURE.wall_niche.size, { x: 0.60, y: 0.40, z: 0.12 });
    const niche = furnitureParts('wall_niche', FURNITURE.wall_niche.size);
    assert.equal(niche.filter(p => p.mat === 'white').length, 4);
    assert.equal(niche.filter(p => p.mat === 'dark').length, 1);
});

test('zasłony, rolety i żaluzje dopasowane do okna', async () => {
    const { fitToWindow, FURNITURE } = await import('../StandaloneApp/wwwroot/furniture.js');
    const window = { width: 1.2, height: 1.5, sill: 0.9 };
    const curtain = fitToWindow('CURTAIN', window, 2.7);
    assert.ok(Math.abs(curtain.width - 1.8) < 1e-9 && Math.abs(curtain.height - 2.68) < 1e-9 && curtain.mountY === 0); // do sufitu bez 2 cm
    const low = fitToWindow('CURTAIN', { width: 1, height: 1, sill: 0.9 }, 2.7);
    assert.ok(Math.abs(low.height - 2.2) < 1e-9);
    const roller = fitToWindow('ROLLER', window, 2.7);
    assert.ok(Math.abs(roller.width - 1.28) < 1e-9 && Math.abs(roller.mountY - 0.87) < 1e-9 && Math.abs(roller.height - 1.65) < 1e-9);
    assert.ok(Math.abs(fitToWindow('VENETIAN', window, 2.7).width - 1.22) < 1e-9);
    for (const id of ['curtains', 'roller_blind', 'venetian_blind']) assert.ok(FURNITURE[id].fitWindow && FURNITURE[id].snapWall, id);
});

test('szafa wnękowa: segmenty, drzwi i domyślne ustawienia', async () => {
    const { readWardrobe, wardrobeSectionCount } = await import('../StandaloneApp/wwwroot/wardrobe.js'), parts = furnitureParts;
    assert.equal(wardrobeSectionCount(2.0), 3);
    assert.deepEqual(readWardrobe(null, 1.6), { inside: ['RAIL', 'SHELVES'], doors: 'SLIDING' });
    assert.deepEqual(readWardrobe({ inside: ['DRAWERS', 'X', 'LONG'], doors: 'BAD' }, 3), { inside: ['DRAWERS', 'LONG'], doors: 'SLIDING' });
    const size = { x: 2, y: 2.6, z: 0.65 };
    const open = parts('wardrobe_built', size, { inside: ['DRAWERS', 'SHELVES'], doors: 'NONE' });
    const sliding = parts('wardrobe_built', size, { inside: ['DRAWERS', 'SHELVES'], doors: 'SLIDING' });
    assert.equal(open.filter(p => p.mat === 'front').length, 4, 'cztery szuflady');
    assert.equal(sliding.filter(p => p.mat === 'front').length, 4 + 2, 'szuflady i dwa skrzydła');
    assert.ok(parts('wardrobe_built', size, { doors: 'MIRROR' }).some(p => p.mat === 'inox' && p.h > 2), 'lustro');
    const hinged = parts('wardrobe_built', size, { inside: ['RAIL', 'RAIL', 'SHELVES'], doors: 'HINGED' }).filter(p => p.mat === 'front' && p.h > 2);
    assert.equal(hinged.length, 3);
});

test('uchwyty frontów: po jednym na front, w jego obrysie i przed licem', async () => {
    const { HANDLES, frontHandles, hasHandles } = await import('../StandaloneApp/wwwroot/furniture.js');
    for (const [id, item] of Object.entries(FURNITURE).filter(([id]) => hasHandles(id))) {
        const fronts = furnitureParts(id, item.size).filter(p => p.mat === 'front');
        for (const type of Object.keys(HANDLES).filter(t => t !== 'NONE')) {
            const handles = frontHandles(id, item.size, type);
            assert.equal(handles.length, fronts.length, `${id} ${type}`);
            handles.forEach((parts, i) => parts.forEach(p => {
                const f = fronts[i], e = 1e-9;
                assert.ok(p.x - p.w / 2 >= f.x - f.w / 2 - e && p.x + p.w / 2 <= f.x + f.w / 2 + e && p.y >= f.y - e && p.y + p.h <= f.y + f.h + e, `${id} ${type} poza frontem`);
                assert.ok(p.z - p.d / 2 >= f.z + f.d / 2 - e, `${id} ${type} w froncie`);
            }));
        }
    }
    assert.deepEqual(frontHandles('kitchen_base', FURNITURE.kitchen_base.size, undefined), []);
    assert.deepEqual(frontHandles('kitchen_filler', FURNITURE.kitchen_filler.size, 'BAR'), []);
    const low = frontHandles('kitchen_wall', FURNITURE.kitchen_wall.size, 'BAR');
    assert.ok(low[0][0].y < 0.1 && low[0][0].x < 0 && low[1][0].x > 0 && low[1][0].x < 0.1, 'para skrzydeł otwiera się od środka');
});

test('zlew podwieszany: misa pod powierzchnią blatu, bez kołnierza', () => {
    const size = FURNITURE.kitchen_sink.size, parts = furnitureParts('kitchen_sink', size, { under: true, depth: 0.04 });
    assert.ok(parts.some(p => p.mat === 'inox' && p.y < -0.03 && p.w > 0.3), 'dno misy');
    assert.ok(!parts.some(p => p.w > size.x - 0.01), 'bez blachy na całym blacie');
    assert.ok(furnitureParts('kitchen_sink', size).some(p => p.w === size.x), 'zwykły zlew bez zmian');
});

test('prysznic i kabina przesuwna mają baterię przy tylnej ścianie, a woda ciepła jest z lewej', () => {
    for (const id of SHOWERS) {
        const parts = furnitureParts(id, FURNITURE[id].size);
        assert.ok(parts.some(p => p.mat === 'inox' && Math.abs(p.y - 1.07) < 0.01), id);
    }
    const [hot, cold] = showerSupply();
    assert.equal(hot.category, 'WATER_HOT');
    assert.ok(hot.x < cold.x);
});

test('sprzęty z wodą mają komplet przyłączy', () => {
    const categories = id => SUPPLIES[id].points.map(p => p.category).sort();
    for (const id of ['washbasin', 'vanity', 'kitchen_sink', 'bathtub']) assert.deepEqual(categories(id), ['SEWAGE_50', 'WATER_COLD', 'WATER_HOT'], id);
    for (const id of ['washer', 'kitchen_dishwasher']) assert.deepEqual(categories(id), ['SEWAGE_50', 'WATER_COLD'], id);
    assert.deepEqual(categories('toilet'), ['SEWAGE_110', 'WATER_COLD']);
    assert.ok(SUPPLIES.shower.floorDrain && SUPPLIES.kitchen_dishwasher.reach > 0.5);
});

// ---- Nowe meble i części z własnym kolorem ----
const ADDED = ['sofa_straight', 'armchair', 'pouf', 'dining_table_round', 'dining_bench', 'side_table', 'console_table', 'bed_upholstered', 'nightstand', 'dressing_table',
    'wall_shelf', 'shoe_cabinet', 'table_lamp', 'vase', 'mirror_round', 'picture_set'];

test('dodanie mebli nie zmieniło brył dotychczasowych modeli', async () => {
    const { createHash } = await import('node:crypto'), hash = createHash('sha256'), ids = Object.keys(FURNITURE).filter(id => !ADDED.includes(id));
    assert.equal(ids.length, 57);
    for (const id of ids) for (const k of [1, 0.8, 1.3]) {
        const s = FURNITURE[id].size;
        hash.update(`${id} ${k} ${JSON.stringify(furnitureParts(id, { x: s.x * k, y: s.y * k, z: s.z * k }))}\n`);
    }
    assert.equal(hash.digest('hex'), 'ac6f7a9c8281ba77570e643f80b47c32906a93cb49835405165ca8546634f38c');
});

test('nowe meble: opis katalogowy i szczegóły modeli', () => {
    for (const id of ADDED) assert.ok(FURNITURE[id], id);
    const isFree = ['pouf', 'dining_table_round', 'dining_bench', 'side_table', 'table_lamp', 'vase'];
    for (const id of ADDED) assert.equal(FURNITURE[id].snapWall, !isFree.includes(id), id);
    assert.deepEqual(['wall_shelf', 'mirror_round', 'picture_set'].map(id => FURNITURE[id].mountY), [1.4, 1, 1.2]);
    const parts = id => furnitureParts(id, FURNITURE[id].size);
    const shade = parts('table_lamp').find(p => p.mat === 'linen');
    near(shade.h, 0.2, 1e-9, 'klosz'); near(shade.y + shade.h, 0.5, 1e-9, 'klosz u góry');
    assert.ok(parts('mirror_round').length <= 24 && parts('mirror_round').every(p => p.shape === 'box'));
    assert.equal(parts('picture_set').filter(p => p.mat === 'dark').length, 3);
    assert.ok(parts('sofa_straight').length > parts('armchair').length, 'sofa ma więcej poduszek niż fotel');
});

test('części mebla: tylko te, które są w bryłach, z dopasowanymi nazwami', async () => {
    const { furnitureSlots } = await import('../StandaloneApp/wwwroot/furniture.js');
    for (const id of Object.keys(FURNITURE)) {
        const slots = furnitureSlots(id), mats = new Set(furnitureParts(id, FURNITURE[id].size).map(p => p.mat));
        for (const s of slots) assert.ok(mats.has(s.mat) && s.name, `${id} ${s.mat}`);
        assert.equal(new Set(slots.map(s => s.name)).size, slots.length, `${id}: powtórzona nazwa`);
    }
    for (const id of ADDED) assert.ok(furnitureSlots(id).length, id);
    for (const id of ['kitchen_base', 'kitchen_hob', 'kitchen_upstand', 'bath_vanity', 'bath_tall', 'wardrobe_built', 'wc_hung', 'washer', 'tv_wall', 'nie_ma', 'toString']) assert.deepEqual(furnitureSlots(id), [], id);
    assert.deepEqual(furnitureSlots('curtains'), [{ mat: 'linen', name: 'Zasłona' }, { mat: 'metal', name: 'Karnisz' }]);
    assert.deepEqual(furnitureSlots('picture'), [{ mat: 'fabric', name: 'Obraz' }, { mat: 'dark', name: 'Rama' }]);
    assert.deepEqual(furnitureSlots('sofa_straight').map(s => s.mat), ['fabric', 'metal']);
});

test('kolory części: obce części i błędne wartości odpadają', async () => {
    const { cleanColors } = await import('../StandaloneApp/wwwroot/furniture.js');
    const colors = { fabric: '#AABBCC', metal: 'u_len-1', wood: '#ffffff', front: 7 }, copy = structuredClone(colors);
    assert.deepEqual(cleanColors('sofa_straight', colors), { fabric: '#aabbcc', metal: 'u_len-1' });
    assert.deepEqual(colors, copy);
    for (const bad of [{ fabric: '#fff' }, { fabric: 'Czerwony' }, { fabric: '' }, { fabric: null }, {}, null, undefined, 'x']) assert.equal(cleanColors('sofa_straight', bad), null);
    assert.equal(cleanColors('kitchen_base', { front: '#ffffff' }), null);
    assert.equal(cleanColors('nie_ma', { front: '#ffffff' }), null);
});

test('wartość części mebla: kolor, materiał z rysunkiem, własny materiał', async () => {
    const { readSurface, surfaceValue, slotTextures, TEXTURES, FURNITURE: all, furnitureSlots, cleanColors } = await import('../StandaloneApp/wwwroot/furniture.js');
    assert.deepEqual(readSurface('#AABBCC'), { color: '#aabbcc' });
    assert.deepEqual(readSurface('velvet-2f4a3c'), { color: '#2f4a3c', texture: 'velvet' });
    assert.deepEqual(readSurface('u_len-1'), { custom: 'u_len-1' });
    for (const bad of [null, undefined, 7, '', 'velvet', 'velvet-xyz', 'nieznany-2f4a3c', 'constructor-2f4a3c', '#fff']) assert.equal(readSurface(bad), null);
    for (const texture of Object.keys(TEXTURES)) assert.deepEqual(readSurface(surfaceValue(texture, '#2F4A3C')), { color: '#2f4a3c', texture });
    assert.equal(surfaceValue(null, '#2F4A3C'), '#2f4a3c');
    for (const id of Object.keys(all)) for (const { mat } of furnitureSlots(id)) for (const t of slotTextures(mat)) {
        assert.ok(TEXTURES[t]);
        assert.deepEqual(cleanColors(id, { [mat]: surfaceValue(t, '#102030') }), { [mat]: `${t}-102030` });
    }
});

test('własny obraz: przycięty bez zniekształceń, zestaw ram dzieli jeden obraz', async () => {
    const { photoRects, PHOTO_PARTS, isFlatPhoto } = await import('../StandaloneApp/wwwroot/furniture.js');
    for (const [id, mat] of Object.entries(PHOTO_PARTS)) {
        const parts = furnitureParts(id, FURNITURE[id].size).filter(p => p.mat === mat), isFlat = isFlatPhoto(id);
        assert.ok(parts.length);
        for (const aspect of [0.5, 1, 2.4]) {
            const rects = photoRects(parts, aspect, isFlat);
            rects.forEach((r, i) => {
                assert.ok(r.u0 >= -1e-9 && r.v0 >= -1e-9 && r.u1 <= 1 + 1e-9 && r.v1 <= 1 + 1e-9 && r.u1 > r.u0 && r.v1 > r.v0);
                const p = parts[i], shape = p.w / (isFlat ? p.d : p.h);
                near((r.u1 - r.u0) * aspect / (r.v1 - r.v0), shape, 1e-6, `${id}: proporcje`);
            });
            if (parts.length > 1) assert.ok(rects[0].u1 <= rects[1].u0 && rects[1].u1 <= rects[2].u0);
            const us = [Math.min(...rects.map(r => r.u0)), Math.max(...rects.map(r => r.u1))], vs = [Math.min(...rects.map(r => r.v0)), Math.max(...rects.map(r => r.v1))];
            assert.ok(Math.abs(us[1] - us[0] - 1) < 1e-9 || Math.abs(vs[1] - vs[0] - 1) < 1e-9); // jeden wymiar w całości
        }
    }
});
