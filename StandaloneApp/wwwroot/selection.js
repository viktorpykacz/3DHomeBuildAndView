// Zaznaczanie wielu elementów: operacje na liście zaznaczenia, opis po polsku, wybór prostokątem na rzucie i kopiowanie z nowymi id.
// Czyste funkcje bez DOM i Three.js (testy: tests/selection.test.mjs).
//
// Element: { type, id, wallId? } (wallId występuje tylko dla OPENING).
// Kształt na rzucie: { key, points: [[x, z], ...], closed }, prostokąt: { x0, z0, x1, z1 }.

const EPS = 1e-12;

/** Zwraca jednoznaczny klucz elementu w postaci `${type}:${id}`. */
export const itemKey = item => `${item.type}:${item.id}`;

/** Sprawdza, czy element znajduje się na liście zaznaczenia (porównując po `itemKey`). */
export function hasItem(list, item) {
    const key = itemKey(item);
    return list.some(entry => itemKey(entry) === key);
}

/** Zwraca nową listę z dodanym na końcu albo usuniętym elementem, bez zmiany tablicy wejściowej. */
export function toggleItem(list, item) {
    const key = itemKey(item);
    return hasItem(list, item) ? list.filter(entry => itemKey(entry) !== key) : [...list, item];
}

/** Pomija otwory, których ściana (`wallId`) jest już zaznaczona na tej samej liście, zachowując kolejność reszty. */
export function withoutCovered(list) {
    const wallIds = new Set(list.filter(item => item.type === 'WALL').map(item => item.id));
    return list.filter(item => !(item.type === 'OPENING' && item.wallId !== undefined && wallIds.has(item.wallId)));
}

/** Zlicza elementy każdego rodzaju w kolejności jego pierwszego wystąpienia na liście. */
export function countByType(list) {
    const counts = new Map();
    for (const { type } of list) counts.set(type, (counts.get(type) || 0) + 1);
    return [...counts.entries()].map(([type, count]) => ({ type, count }));
}

function polishNounForm(count, forms, fallback) {
    if (!forms) return fallback;
    if (count === 1) return forms[0];
    const mod10 = count % 10, mod100 = count % 100;
    return mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14) ? forms[1] : forms[2];
}

/** Buduje polski opis zaznaczenia na podstawie liczebności rodzajów i słownika odmian `[jeden, kilka, wiele]`. */
export function selectionSummary(list, names = {}) {
    const parts = countByType(list).map(({ type, count }) => `${count} ${polishNounForm(count, names?.[type], type)}`);
    return `Zaznaczono ${list.length}: ${parts.join(', ')}`;
}

/** Zwraca tryb wyboru prostokątem: `'WINDOW'` przy ruchu w prawo lub w miejscu, `'CROSSING'` przy ruchu w lewo. */
export const dragMode = (startX, endX) => endX >= startX ? 'WINDOW' : 'CROSSING';

function segmentHitsRect([x0, z0], [x1, z1], minX, maxX, minZ, maxZ) {
    let t0 = 0, t1 = 1;
    const clip = (p, q) => {
        if (p === 0) return q >= 0;
        const r = q / p;
        if (p < 0) { if (r > t1 + EPS) return false; if (r > t0) t0 = r; }
        else { if (r < t0 - EPS) return false; if (r < t1) t1 = r; }
        return true;
    };
    const dx = x1 - x0, dz = z1 - z0;
    return clip(-dx, x0 - minX) && clip(dx, maxX - x0) && clip(-dz, z0 - minZ) && clip(dz, maxZ - z0);
}

function shapeCrossesRect(points, closed, minX, maxX, minZ, maxZ) {
    const count = closed && points.length > 2 ? points.length : points.length - 1;
    for (let i = 0; i < count; i++) {
        if (segmentHitsRect(points[i], points[(i + 1) % points.length], minX, maxX, minZ, maxZ)) return true;
    }
    return false;
}

function polygonContains(points, x, z) {
    let inside = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const [xi, zi] = points[i], [xj, zj] = points[j];
        if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) inside = !inside;
    }
    return inside;
}

/** Zwraca klucze kształtów wybranych prostokątem w trybie zawarcia (`'WINDOW'`) albo przecięcia (`'CROSSING'`). */
export function rectSelect(shapes, rect, mode) {
    const minX = Math.min(rect.x0, rect.x1), maxX = Math.max(rect.x0, rect.x1);
    const minZ = Math.min(rect.z0, rect.z1), maxZ = Math.max(rect.z0, rect.z1);
    const inRect = ([x, z]) => x >= minX && x <= maxX && z >= minZ && z <= maxZ;
    const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
    return shapes.filter(({ points, closed }) => {
        if (!points.length) return false;
        if (mode === 'WINDOW') return points.every(inRect);
        if (mode !== 'CROSSING') return false;
        return points.some(inRect)
            || shapeCrossesRect(points, closed, minX, maxX, minZ, maxZ)
            || (Boolean(closed) && points.length >= 3 && polygonContains(points, cx, cz));
    }).map(shape => shape.key);
}

/** Tworzy głęboką kopię obiektów i tablic, zastępując każde pole `id` wynikiem `newId()` bez zmiany oryginału. */
export function cloneWithNewIds(value, newId) {
    if (value === null || typeof value !== 'object') return value;
    if (Array.isArray(value)) return value.map(item => cloneWithNewIds(item, newId));
    const copy = {};
    for (const [key, entry] of Object.entries(value)) {
        copy[key] = key === 'id' ? newId() : cloneWithNewIds(entry, newId);
    }
    return copy;
}

// ---------------------------------------------------------------------------
// Przesuwanie i obracanie grupy
// ---------------------------------------------------------------------------

const STAIR_TURN = { N: 'W', W: 'S', S: 'E', E: 'N' }; // kierunek po obrocie o 90° (jak rotation.y w Three.js)
const round3 = v => Math.round(v * 1000) / 1000;

/** Funkcja przekształcająca punkt {x, z}: obrót o quarter × 90° wokół c (jak rotation.y), potem przesunięcie o dx, dz. */
export function groupTransform({ dx = 0, dz = 0, quarter = 0, c = { x: 0, z: 0 } }) {
    const q = ((quarter % 4) + 4) % 4, cos = [1, 0, -1, 0][q], sin = [0, 1, 0, -1][q];
    const point = p => {
        const x = p.x - c.x, z = p.z - c.z;
        return { ...p, x: round3(c.x + x * cos + z * sin + dx), z: round3(c.z - x * sin + z * cos + dz) };
    };
    const vector = v => ({ ...v, x: round3(v.x * cos + v.z * sin), z: round3(-v.x * sin + v.z * cos) });
    const rect = r => {
        const a = point({ x: r.x0, z: r.z0 }), b = point({ x: r.x1, z: r.z1 });
        return { ...r, x0: Math.min(a.x, b.x), z0: Math.min(a.z, b.z), x1: Math.max(a.x, b.x), z1: Math.max(a.z, b.z) };
    };
    return { point, vector, rect, quarter: q };
}

/**
 * Przesuwa (i obraca) zaznaczone elementy piętra w miejscu. areas to projectData.outdoor.areas.
 * Otwory i punkty na ścianach jadą tylko ze swoją ścianą. Dachy, ich okna i przekroje zostają.
 * Zwraca liczbę przesuniętych elementów.
 */
export function moveItems(floor, areas, items, move) {
    const t = groupTransform(move), turn = t.quarter * Math.PI / 2;
    const wallIds = new Set(items.filter(i => i.type === 'WALL').map(i => i.id));
    const ids = type => new Set(items.filter(i => i.type === type).map(i => i.id));
    let moved = 0;
    const each = (list, type, fn) => { const set = ids(type); (list || []).forEach(x => { if (set.has(x.id)) { fn(x); moved++; } }); };
    const movePoint = m => { m.worldPos = t.point(m.worldPos); if (m.normal) m.normal = t.vector(m.normal); };

    each(floor.walls, 'WALL', w => {
        w.start = t.point(w.start);
        w.end = t.point(w.end);
        (w.mep || []).forEach(movePoint);
    });
    each(floor.furnitures, 'FURNITURE', f => {
        f.pos = t.point(f.pos);
        if (turn) f.rotY = ((f.rotY || 0) + turn) % (Math.PI * 2);
        if (f.wallId && !wallIds.has(f.wallId)) f.wallId = null;
    });
    each(floor.columns, 'COLUMN', c => {
        c.pos = t.point(c.pos);
        if (t.quarter) c.rotY = ((c.rotY || 0) + t.quarter * 90) % 360;
    });
    const points = new Set([...ids('MEP'), ...ids('CEILING_LIGHT')]);
    [...(floor.ceilingLights || []), ...(floor.mepPoints || [])].forEach(m => { if (points.has(m.id)) { movePoint(m); moved++; } });
    for (const [list, type] of [[floor.slabOpenings, 'SLAB_OPENING'], [floor.floorHeating, 'HEATING_FIELD'], [floor.balconies, 'BALCONY']]) {
        each(list, type, r => Object.assign(r, t.rect(r)));
    }
    each(floor.stairs, 'STAIR', s => {
        Object.assign(s, t.rect(s));
        if (s.entry) for (let i = 0; i < t.quarter; i++) s.entry = STAIR_TURN[s.entry] || s.entry;
    });
    each(floor.dimensions, 'DIMENSION', d => { d.a = t.point(d.a); d.b = t.point(d.b); });
    each(areas, 'PAVING', a => { a.points = a.points.map(t.point); });
    return moved;
}
