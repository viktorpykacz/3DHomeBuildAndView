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
