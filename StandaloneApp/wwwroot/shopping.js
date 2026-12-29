// Lista zakupów: rzeczy do kupienia zapisane w projekcie, propozycje z projektu i ich scalanie. Bez cen.
// Czysty moduł bez DOM i importów (testy: tests/shopping.test.mjs).
// Pozycja: { id, name, kind, room?, shop?, url?, code?, qty, unit, status, note?, source? }; source łączy ją z projektem, pozycje ręczne go nie mają.

export const SHOP_KINDS = { MATERIAL: 'materiał', LAMP: 'oświetlenie', DEVICE: 'osprzęt', FURNITURE: 'meble', BATH: 'łazienka', APPLIANCE: 'AGD', OTHER: 'inne' };
export const SHOP_STATUS = { TO_BUY: 'do kupienia', ORDERED: 'zamówione', DELIVERED: 'jest na miejscu' };

const MAX_QTY = 100000;
const listOf = v => (Array.isArray(v) ? v.filter(x => x && typeof x === 'object') : []);
const textOf = (v, max = 120) => (typeof v === 'string' || Number.isFinite(v) ? [...String(v).trim()].slice(0, max).join('').trimEnd() : '');
const round = v => Math.round(v * 100) / 100;
const quantity = v => { const n = typeof v === 'string' && v.trim() ? Number(v.replace(',', '.')) : v; return Number.isFinite(n) ? round(Math.min(MAX_QTY, Math.max(0, n))) : null; };
const number = v => String(round(v)).replace('.', ',');

function link(value) {
    try {
        const url = new URL(textOf(value, 2000));
        return ['http:', 'https:'].includes(url.protocol) ? url.href : null;
    } catch { return null; }
}

/** Poprawna pozycja albo null, gdy nie ma nazwy. */
export function readShopItem(item) {
    const name = textOf(item?.name);
    if (!name) return null;
    const optional = { room: textOf(item.room), shop: textOf(item.shop), url: link(item.url), code: textOf(item.code), note: textOf(item.note, 500), source: textOf(item.source, 300) };
    return {
        id: textOf(item.id) || optional.source || `shop-${name}`, name, kind: Object.hasOwn(SHOP_KINDS, item.kind) ? item.kind : 'OTHER',
        qty: quantity(item.qty) ?? 1, unit: textOf(item.unit, 20) || 'szt.', status: Object.hasOwn(SHOP_STATUS, item.status) ? item.status : 'TO_BUY',
        ...Object.fromEntries(Object.entries(optional).filter(([, v]) => v))
    };
}

const areaNote = (amount, unit) => `Z projektu: ${number(amount)} ${unit}`;
const isAreaNote = note => /^Z projektu: [\d,]+ \S+$/.test(note || '');

/**
 * Pozycje wynikające z projektu. materials: [{ key, name, room, amount, unit, packs? }], frames: [{ key, name, count }],
 * lamps i furniture: [{ key, name, room, count, kind? }]. Równe klucze w jednym pokoju są sumowane.
 */
export function proposeItems({ materials = [], frames = [], lamps = [], furniture = [] } = {}) {
    const sums = new Map();
    const add = (group, kind, entry, amount, unit, packs) => {
        const name = textOf(entry.name), room = textOf(entry.room);
        if (!name || !(amount > 0) || !Number.isFinite(amount)) return;
        const source = `${group}|${textOf(entry.key) || name}|${room}`, known = sums.get(source);
        if (!known) { sums.set(source, { source, name, room, kind: Object.hasOwn(SHOP_KINDS, entry.kind) ? entry.kind : kind, amount, unit, packs }); return; }
        known.amount += amount;
        known.packs = known.packs && packs ? known.packs + packs : null; // bez paczek w jednej części suma zostaje w m²
    };
    for (const m of listOf(materials)) add('material', 'MATERIAL', m, m.amount, textOf(m.unit, 20) || 'm²', m.packs > 0 && Number.isFinite(m.packs) ? m.packs : null);
    for (const f of listOf(frames)) add('frame', 'DEVICE', f, f.count, 'szt.');
    for (const l of listOf(lamps)) add('lamp', 'LAMP', l, l.count, 'szt.');
    for (const f of listOf(furniture)) add('furniture', 'FURNITURE', f, f.count, 'szt.');
    return [...sums.values()].map(({ source, name, room, kind, amount, unit, packs }) => readShopItem({
        id: source, name, kind, room, source, status: 'TO_BUY',
        ...(packs ? { qty: Math.ceil(packs - 1e-9), unit: 'paczki', note: areaNote(amount, unit) } : { qty: amount, unit })
    }));
}

/**
 * Łączy listę z propozycjami z projektu: { items, added, changed, orphaned }. Nowe pozycje dochodzą na końcu. Istniejącej, która czeka na zakup,
 * zmienia się tylko ilość (i dopisek z powierzchnią, jeśli to nadal ten z projektu); przy zamówionej i dostarczonej różnica trafia do changed: [{ id, from, to }].
 * orphaned to pozycje, których nie ma już w projekcie; zostają na liście.
 */
export function mergeProposals(items, proposals) {
    const wanted = new Map(listOf(proposals).filter(p => p.source).map(p => [p.source, p])), known = new Set(), changed = [], orphaned = [];
    const merged = listOf(items).map(item => {
        if (!item.source) return item;
        const now = wanted.get(item.source);
        if (!now) { orphaned.push(item); return item; }
        if (known.has(item.source)) return item;
        known.add(item.source);
        const isSame = item.qty === now.qty && item.unit === now.unit;
        if ((item.status ?? 'TO_BUY') !== 'TO_BUY') {
            if (!isSame) changed.push({ id: item.id, from: item.qty, to: now.qty });
            return item;
        }
        const note = isAreaNote(item.note) && now.note ? now.note : item.note;
        return isSame && note === item.note ? item : { ...item, qty: now.qty, unit: now.unit, ...(note && { note }) };
    });
    const ids = new Set(merged.map(i => i.id));
    const added = [...wanted.values()].filter(p => !known.has(p.source)).map(p => {
        let id = p.id || p.source;
        for (let n = 2; ids.has(id); n++) id = `${p.id || p.source}#${n}`;
        ids.add(id);
        return { ...p, id };
    });
    return { items: [...merged, ...added], added, changed, orphaned };
}

const order = (names, key) => { const i = Object.keys(names).indexOf(key); return i < 0 ? Infinity : i; };
const compare = (a, b) => (a === b ? 0 : a < b ? -1 : 1);

/** Pozycje pasujące do filtrów (puste = wszystkie), ułożone: stan, pokój, rodzaj, nazwa. */
export function shopRows(items, { status, room, kind, text } = {}) {
    const words = textOf(text).toLocaleLowerCase('pl').split(/\s+/).filter(Boolean);
    return listOf(items).filter(i => {
        if ((status && i.status !== status) || (room && i.room !== room) || (kind && i.kind !== kind)) return false;
        const all = [i.name, i.room, i.shop, i.code, i.note].filter(Boolean).join(' ').toLocaleLowerCase('pl');
        return words.every(w => all.includes(w));
    }).sort((a, b) => compare(order(SHOP_STATUS, a.status), order(SHOP_STATUS, b.status)) || (a.room || '').localeCompare(b.room || '', 'pl')
        || compare(order(SHOP_KINDS, a.kind), order(SHOP_KINDS, b.kind)) || (a.name || '').localeCompare(b.name || '', 'pl'));
}

/** Liczba pozycji w każdym stanie: { TO_BUY, ORDERED, DELIVERED }. */
export function shopSummary(items) {
    const out = Object.fromEntries(Object.keys(SHOP_STATUS).map(k => [k, 0]));
    for (const i of listOf(items)) if (Object.hasOwn(out, i.status)) out[i.status]++;
    return out;
}

export const SHOP_COLUMNS = ['Stan', 'Pomieszczenie', 'Rodzaj', 'Nazwa', 'Ilość', 'Jednostka', 'Sklep', 'Symbol', 'Link', 'Uwagi'];
/** Wiersze tabeli i CSV w kolejności podanych pozycji. */
export const shopCells = items => listOf(items).map(readShopItem).filter(Boolean).map(i => [
    SHOP_STATUS[i.status], i.room || '', SHOP_KINDS[i.kind], i.name, number(i.qty), i.unit, i.shop || '', i.code || '', i.url || '', i.note || ''
]);
