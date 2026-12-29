import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../StandaloneApp/wwwroot/shopping.js', import.meta.url), 'utf8');
const { SHOP_COLUMNS, SHOP_KINDS, SHOP_STATUS, mergeProposals, proposeItems, readShopItem, shopCells, shopRows, shopSummary } =
    await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);

const freeze = v => { if (v && typeof v === 'object') Object.values(v).forEach(freeze); return Object.freeze(v); };
const PROJECT = freeze({
    materials: [
        { key: 'tiles|a', name: 'Płytki 60×60 cm', room: 'Łazienka', amount: 10.111, unit: 'm²', packs: 8 }, { key: 'tiles|a', name: 'Płytki 60×60 cm', room: 'Łazienka', amount: 2, unit: 'm²', packs: 2 },
        { key: 'tiles|a', name: 'Płytki 60×60 cm', room: 'Kuchnia', amount: 5, unit: 'm²', packs: 4 }, { key: 'paint|b', name: 'Farba, biały', room: 'Salon', amount: 40.126, unit: 'm²' }
    ],
    frames: [{ key: 'f2', name: 'Ramka podwójna', count: 3 }], lamps: [{ key: 'pl', name: 'Plafon', room: 'Salon', count: 2 }],
    furniture: [{ key: 'sofa', name: 'Sofa', room: 'Salon', count: 1 }, { key: 'wc', name: 'Miska WC', room: 'Łazienka', count: 1, kind: 'BATH' }]
});

test('pozycja: brak nazwy odrzuca, a złe pola są poprawiane', () => {
    for (const bad of [null, undefined, 5, {}, { name: '  ' }, { name: {} }]) assert.equal(readShopItem(bad), null);
    assert.deepEqual(readShopItem({ id: 'a', name: ' Lampa ', kind: 'toString', status: 'X', qty: 'abc', room: '', note: null }), { id: 'a', name: 'Lampa', kind: 'OTHER', qty: 1, unit: 'szt.', status: 'TO_BUY' });
    const long = readShopItem({ name: 'n'.repeat(300), note: 'u'.repeat(900), qty: 2.345 });
    assert.deepEqual([long.name.length, long.note.length, long.qty], [120, 500, 2.35]);
    assert.deepEqual([-5, 1e9, 0, '2,5', NaN].map(qty => readShopItem({ name: 'x', qty }).qty), [0, 100000, 0, 2.5, 1]);
    const item = readShopItem({ name: 'x', url: 'https://example.com/a?b=1', source: 'lamp|a|' });
    assert.deepEqual(readShopItem(item), item);
});

test('link tylko http i https', () => {
    for (const url of ['javascript:alert(1)', 'file:///c:/a.txt', 'data:text/html,a', 'sklep', '', 7, null]) assert.equal('url' in readShopItem({ name: 'x', url }), false, String(url));
    assert.equal(readShopItem({ name: 'x', url: ' http://example.com/p ' }).url, 'http://example.com/p');
});

test('propozycje z projektu sumują równe klucze, a paczki mają powierzchnię w notatce', () => {
    const items = proposeItems(PROJECT), by = Object.fromEntries(items.map(i => [i.source, i]));
    assert.equal(items.length, 7);
    const tiles = by['material|tiles|a|Łazienka'];
    assert.deepEqual([tiles.qty, tiles.unit, tiles.note], [10, 'paczki', 'Z projektu: 12,11 m²']);
    assert.equal(by['material|tiles|a|Kuchnia'].qty, 4);
    assert.deepEqual([by['material|paint|b|Salon'].qty, by['material|paint|b|Salon'].unit], [40.13, 'm²']);
    assert.deepEqual([by['frame|f2|'].kind, by['frame|f2|'].qty, 'room' in by['frame|f2|']], ['DEVICE', 3, false]);
    assert.equal(by['furniture|wc|Łazienka'].kind, 'BATH');
    assert.deepEqual(proposeItems(), []);
    assert.deepEqual(proposeItems({ materials: null, lamps: [null, {}, { name: 'a' }, { name: 'b', count: 0 }, { name: 'c', count: NaN }] }), []);
    const mixed = proposeItems({ materials: [{ key: 'a', name: 'A', amount: 3, packs: 2 }, { key: 'a', name: 'A', amount: 4 }] });
    assert.deepEqual([mixed[0].qty, mixed[0].unit, 'note' in mixed[0]], [7, 'm²', false]);
});

test('kolejne scalenia bez zmian w projekcie dają to samo', () => {
    const manual = freeze({ id: 'm1', name: 'Karnisz', kind: 'OTHER', qty: 2, unit: 'szt.', status: 'TO_BUY' }), proposals = freeze(proposeItems(PROJECT));
    const first = freeze(mergeProposals([manual], proposals)), second = freeze(mergeProposals(first.items, proposals)), third = mergeProposals(second.items, proposals);
    assert.equal(first.added.length, 7);
    assert.equal(first.items[0], manual);
    for (const r of [second, third]) assert.deepEqual(r, { items: first.items, added: [], changed: [], orphaned: [] });
});

test('zmiana ilości: tylko pozycja do kupienia, a reszta jest zgłoszona', () => {
    const base = mergeProposals([], proposeItems(PROJECT)).items, more = structuredClone(PROJECT);
    more.materials[2].amount = 9;
    more.materials[2].packs = 7;
    const key = 'material|tiles|a|Kuchnia', proposals = proposeItems(more);
    for (const status of Object.keys(SHOP_STATUS)) {
        const items = freeze(base.map(i => i.source === key ? { ...i, status, name: 'Moje płytki', shop: 'Sklep', url: 'https://example.com/', note: 'moja notatka' } : i));
        const out = mergeProposals(items, proposals), now = out.items.find(i => i.source === key), before = items.find(i => i.source === key);
        assert.deepEqual(now, status === 'TO_BUY' ? { ...before, qty: 7 } : before);
        assert.deepEqual(out.changed, status === 'TO_BUY' ? [] : [{ id: before.id, from: 4, to: 7 }]);
    }
    // Dopisek z powierzchnią, którego użytkownik nie zmienił, idzie za projektem
    assert.equal(mergeProposals(base, proposals).items.find(i => i.source === key).note, 'Z projektu: 9 m²');
});

test('pozycja, która zniknęła z projektu, zostaje na liście i wraca do pary', () => {
    const all = proposeItems(PROJECT), base = mergeProposals([], all).items, without = proposeItems({ ...PROJECT, lamps: [] });
    const gone = mergeProposals(base, without);
    assert.deepEqual(gone.orphaned.map(i => i.source), ['lamp|pl|Salon']);
    assert.deepEqual(gone.items, base);
    assert.deepEqual(mergeProposals(gone.items, all), { items: base, added: [], changed: [], orphaned: [] });
    assert.deepEqual(mergeProposals(null, null), { items: [], added: [], changed: [], orphaned: [] });
    const ids = mergeProposals([{ id: 'lamp|pl|Salon', name: 'Ręczna' }], all).items.map(i => i.id);
    assert.equal(new Set(ids).size, ids.length);
});

test('filtry i kolejność: stan, pokój, rodzaj i nazwa po polsku', () => {
    const make = (name, room, kind, status) => ({ id: name, name, room, kind, status, qty: 1, unit: 'szt.' });
    const items = freeze([
        make('Żyrandol', 'Salon', 'LAMP', 'TO_BUY'), make('Zegar', 'Salon', 'LAMP', 'TO_BUY'), make('Łóżko', 'Sypialnia', 'FURNITURE', 'TO_BUY'), make('Lampka', 'Łazienka', 'LAMP', 'TO_BUY'),
        make('Mata', 'Łazienka', 'MATERIAL', 'TO_BUY'), make('Ławka', 'Hol', 'FURNITURE', 'ORDERED'), make('Lustro', 'Hol', 'FURNITURE', 'ORDERED'), make('Klej', undefined, 'MATERIAL', 'DELIVERED')
    ]);
    assert.deepEqual(shopRows(items).map(i => i.name), ['Mata', 'Lampka', 'Zegar', 'Żyrandol', 'Łóżko', 'Lustro', 'Ławka', 'Klej']);
    assert.deepEqual(shopRows(items, { status: 'ORDERED' }).map(i => i.name), ['Lustro', 'Ławka']);
    assert.deepEqual(shopRows(items, { room: 'Łazienka', kind: 'LAMP' }).map(i => i.name), ['Lampka']);
    assert.deepEqual(shopRows(items, { text: 'ŻYR salon' }).map(i => i.name), ['Żyrandol']);
    assert.deepEqual(shopSummary(items), { TO_BUY: 5, ORDERED: 2, DELIVERED: 1 });
    assert.deepEqual([shopRows(null), shopSummary(undefined), shopCells(null)], [[], { TO_BUY: 0, ORDERED: 0, DELIVERED: 0 }, []]);
});

test('tabela ma tyle komórek, ile kolumn, i same teksty', () => {
    const rows = shopCells(proposeItems(PROJECT));
    assert.ok(rows.every(r => r.length === SHOP_COLUMNS.length && r.every(c => typeof c === 'string' && !/undefined|NaN/.test(c))));
    assert.deepEqual(rows[0].slice(0, 6), ['do kupienia', 'Łazienka', SHOP_KINDS.MATERIAL, 'Płytki 60×60 cm', '10', 'paczki']);
    assert.ok(!SHOP_COLUMNS.some(c => /cen|koszt/i.test(c)));
});
