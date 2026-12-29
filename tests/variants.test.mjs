import test from 'node:test';
import assert from 'node:assert/strict';
import { addVariant, removeVariant, renameVariant, switchVariant, variantList, variantProjects } from '../StandaloneApp/wwwroot/variants.js';

const base = () => ({ name: 'Dom', north: 10, floors: [{ id: 'f0', walls: [{ id: 'w1' }], blueprint: { dataUrl: 'data:image/png;base64,AAA' } }], roofs: [], outdoor: { map: { dataUrl: 'data:x' }, areas: [] } });

test('nowy wariant, zmiana i powrót', () => {
    let p = addVariant(base(), 'Kuchnia otwarta');
    assert.deepEqual(variantList(p).map(v => v.name), ['Wariant 1', 'Kuchnia otwarta']);
    assert.equal(p.activeVariant, 'v2');
    assert.ok(!JSON.stringify(p.variants).includes('base64'), 'kopie bez obrazów');
    p.floors[0].walls.push({ id: 'w2' }); // zmiana w wariancie 2
    p = switchVariant(p, 'v1');
    assert.equal(p.floors[0].walls.length, 1);
    assert.equal(p.floors[0].blueprint.dataUrl, 'data:image/png;base64,AAA', 'podkład wrócił');
    assert.equal(p.outdoor.map.dataUrl, 'data:x');
    assert.equal(p.north, 10);
    p = switchVariant(p, 'v2');
    assert.equal(p.floors[0].walls.length, 2);
    assert.equal(variantProjects(p).find(v => v.id === 'v1').project.floors[0].walls.length, 1);
    assert.ok(!p.variants.find(v => v.id === 'v2').data, 'aktywny bez kopii');
});

test('zmiana nazwy i usuwanie', () => {
    let p = addVariant(addVariant(base(), 'B'), 'C');
    p = renameVariant(p, 'v1', 'A');
    assert.deepEqual(variantList(p).map(v => v.name), ['A', 'B', 'C']);
    assert.equal(removeVariant(p, 'v3'), p, 'aktywnego nie usuwa');
    p = removeVariant(p, 'v2');
    assert.deepEqual(variantList(p).map(v => v.id), ['v1', 'v3']);
    p = removeVariant(p, 'v1');
    assert.equal(p.variants, undefined);
    assert.equal(p.activeVariant, undefined);
});

test('lista zakupów jest wspólna dla wariantów', () => {
    let p = addVariant({ ...base(), shopping: [{ id: 'a', name: 'Lampa' }] }, 'B');
    assert.ok(!JSON.stringify(p.variants).includes('Lampa'));
    p.shopping = [...p.shopping, { id: 'b', name: 'Stół' }];
    assert.equal(switchVariant(p, 'v1').shopping.length, 2);
});
