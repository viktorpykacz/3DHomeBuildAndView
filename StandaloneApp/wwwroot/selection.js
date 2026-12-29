// Zaznaczanie wielu elementów: operacje na liście zaznaczenia, opis po polsku, wybór prostokątem na rzucie oraz przesuwanie i obracanie grupy.
// Czyste funkcje bez DOM i Three.js (testy: tests/selection.test.mjs).
//
// Element: { type, id, wallId? } (wallId występuje tylko dla OPENING).
// Kształt na rzucie: { key, points: [[x, z], ...], closed }, prostokąt: { x0, z0, x1, z1 }.

import { mirrorCabinet } from './cabinet.js';
import { mirrorWardrobe } from './wardrobe.js';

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

/** Forma rzeczownika po liczbie: forms = [jeden, kilka, wiele]. */
export function polishNounForm(count, forms, fallback = forms?.[2]) {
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

// ---------------------------------------------------------------------------
// Przesuwanie, obracanie i odbijanie grupy
// ---------------------------------------------------------------------------

const DIRECTIONS = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] };
const round3 = v => Math.round(v * 1000) / 1000 + 0; // + 0 zamienia -0 na 0
const RECT_TYPES = new Set(['SLAB_OPENING', 'HEATING_FIELD', 'CEILING_FIELD', 'FLOOR_ZONE', 'BALCONY', 'STAIR', 'CHIMNEY']);

/**
 * Przekształcenie płaszczyzny planu: odbicie względem osi przez c (mirror 'X' zmienia znak x, 'Z' znak z),
 * potem obrót o angle stopni wokół c (jak rotation.y w Three.js), na końcu przesunięcie o dx, dz.
 */
export function itemsTransform({ dx = 0, dz = 0, angle = 0, quarter = 0, mirror = null, c = { x: 0, z: 0 } }) {
    const deg = angle + quarter * 90, a = deg * Math.PI / 180, cos = Math.cos(a), sin = Math.sin(a);
    const fx = mirror === 'X' ? -1 : 1, fz = mirror === 'Z' ? -1 : 1;
    const square = Math.abs(deg / 90 - Math.round(deg / 90)) < 1e-9;
    const exact = v => square ? Math.round(v) : v; // obrót o wielokrotność 90° bez błędów zaokrągleń
    const [ec, es] = [exact(cos), exact(sin)];
    const vector = v => { const x = v.x * fx, z = v.z * fz; return { ...v, x: round3(x * ec + z * es), z: round3(-x * es + z * ec) }; };
    const point = p => { const v = vector({ x: p.x - c.x, z: p.z - c.z }); return { ...p, x: round3(c.x + v.x + dx), z: round3(c.z + v.z + dz) }; };
    const rect = r => {
        const p = point({ x: r.x0, z: r.z0 }), q = point({ x: r.x1, z: r.z1 });
        return { ...r, x0: Math.min(p.x, q.x), z0: Math.min(p.z, q.z), x1: Math.max(p.x, q.x), z1: Math.max(p.z, q.z) };
    };
    /** Kąt obrotu obiektu w radianach (front +z obrócony jak rotation.y). */
    const yaw = r => (mirror === 'X' ? -r : mirror === 'Z' ? Math.PI - r : r) + a;
    const direction = d => {
        if (!DIRECTIONS[d]) return d;
        const [x, z] = DIRECTIONS[d], v = vector({ x, z });
        return Object.keys(DIRECTIONS).find(k => DIRECTIONS[k][0] === Math.round(v.x) && DIRECTIONS[k][1] === Math.round(v.z)) || d;
    };
    return { point, vector, rect, yaw, direction, mirrored: !!mirror, square, quarter: ((Math.round(deg / 90) % 4) + 4) % 4 };
}

/** Zgodność wstecz: przesunięcie i obrót o quarter × 90°. */
export const groupTransform = move => itemsTransform(move);

const round6 = v => Math.round(v * 1e6) / 1e6 + 0;

/** Ruch odbijający plan względem prostej przez punkty `a` i `b` (`{ x, z }`), albo `null`, gdy są bliżej niż 1 cm. */
export function mirrorAcross(a, b) {
    const dx = b.x - a.x, dz = b.z - a.z;
    if (Math.hypot(dx, dz) < 0.01) return null;
    let angle = round6(-2 * Math.atan2(dz, dx) * 180 / Math.PI);
    if (angle <= -180) angle = round6(angle + 360);
    else if (angle > 180) angle = round6(angle - 360);
    return { mirror: 'Z', angle, c: { x: a.x, z: a.z } };
}

/** Czy grupę da się obrócić o ten kąt: prostokąty (schody, balkony, otwory w stropie, podłogówka) tylko co 90°. */
export const canTurn = (items, angle) => Math.abs(angle / 90 - Math.round(angle / 90)) < 1e-9 || !items.some(i => RECT_TYPES.has(i.type));

const normalAngle = r => { const t = r % (Math.PI * 2), u = t < 0 ? t + Math.PI * 2 : t; return Math.abs(u - Math.PI * 2) < 1e-9 || Math.abs(u) < 1e-9 ? 0 : u; };

/**
 * Przesuwa, obraca albo odbija zaznaczone elementy piętra w miejscu. areas to projectData.outdoor.areas.
 * Otwory i punkty na ścianach jadą tylko ze swoją ścianą. Dachy, ich okna i przekroje zostają,
 * prostokąty zostają też przy obrocie nie o wielokrotność 90° (sprawdź wcześniej canTurn).
 * Odbita ściana zmienia kierunek, żeby drzwi i wykończenia stron trafiły na odbitą stronę.
 * Zwraca liczbę przekształconych elementów.
 */
export function moveItems(floor, areas, items, move, chimneys = []) {
    const t = itemsTransform(move);
    const wallIds = new Set(items.filter(i => i.type === 'WALL').map(i => i.id));
    const ids = type => new Set(items.filter(i => i.type === type).map(i => i.id));
    let moved = 0;
    const each = (list, type, fn) => { const set = ids(type); (list || []).forEach(x => { if (set.has(x.id)) { fn(x); moved++; } }); };
    const movePoint = m => { m.worldPos = t.point(m.worldPos); if (m.normal) m.normal = t.vector(m.normal); };
    // Obrót urządzenia (angle, stopnie): na ścianie liczony od niej, więc zmienia go tylko lustro; na podłodze i suficie od osi planu
    const turnDevice = (m, onWall) => {
        if (onWall) { if (t.mirrored && m.angle) m.angle = -m.angle; return; }
        if (!['CAMERA', 'BATTERY', 'RACK', 'METER_BOX', 'GAS_BOX'].includes(m.category) || !(t.mirrored || move.angle || move.quarter)) return;
        m.angle = round3(normalAngle(t.yaw((m.angle || 0) * Math.PI / 180)) * 180 / Math.PI) % 360;
    };

    each(floor.walls, 'WALL', w => {
        const start = t.point(w.start), end = t.point(w.end);
        (w.mep || []).forEach(m => { movePoint(m); turnDevice(m, true); });
        if (!t.mirrored) { w.start = start; w.end = end; return; }
        const length = Math.hypot(w.end.x - w.start.x, w.end.z - w.start.z), back = u => round3(length - u);
        w.start = end; w.end = start; // odwrócenie kierunku zachowuje strony po odbiciu
        (w.openings || []).forEach(o => { o.dist = back(o.dist); o.flip = !o.flip; if (o.canopy) o.canopy = { ...o.canopy, left: o.canopy.right, right: o.canopy.left }; });
        [...(w.finishes || []), ...(w.mouldings || [])].forEach(f => { f.at = back(f.at); });
        [...(w.finishes || []), ...(w.fields || [])].forEach(f => { if (f.origin) f.origin = { ...f.origin, u: back(f.origin.u), reversed: !f.origin.reversed }; });
        (w.fields || []).forEach(f => { if (typeof f.u0 === 'number') [f.u0, f.u1] = [back(f.u1), back(f.u0)]; if (f.start) f.start = { ...f.start, u: back(f.start.u) }; });
    });
    each(floor.furnitures, 'FURNITURE', f => {
        f.pos = t.point(f.pos);
        if (t.mirrored || move.angle || move.quarter) f.rotY = normalAngle(t.yaw(f.rotY || 0));
        if (t.mirrored && f.cabinet) f.cabinet = mirrorCabinet(f.cabinet);
        if (t.mirrored && f.wardrobe) f.wardrobe = mirrorWardrobe(f.wardrobe);
        if (f.wallId && !wallIds.has(f.wallId)) f.wallId = null;
    });
    each(floor.columns, 'COLUMN', c => {
        c.pos = t.point(c.pos);
        if (t.mirrored || move.angle || move.quarter) c.rotY = round3(((normalAngle(t.yaw((c.rotY || 0) * Math.PI / 180)) * 180 / Math.PI) % 360));
    });
    const points = new Set([...ids('MEP'), ...ids('CEILING_LIGHT')]);
    [...(floor.ceilingLights || []), ...(floor.mepPoints || [])].forEach(m => { if (points.has(m.id)) { movePoint(m); turnDevice(m, false); moved++; } });
    if (t.square) {
        for (const [list, type] of [[floor.slabOpenings, 'SLAB_OPENING'], [floor.floorHeating, 'HEATING_FIELD'], [floor.ceilings, 'CEILING_FIELD'], [floor.zones, 'FLOOR_ZONE'], [floor.balconies, 'BALCONY']]) {
            each(list, type, r => Object.assign(r, t.rect(r)));
        }
        each(floor.stairs, 'STAIR', s => {
            Object.assign(s, t.rect(s));
            if (s.entry) s.entry = t.direction(s.entry);
            if (t.mirrored && s.turn) s.turn = s.turn === 'LEFT' ? 'RIGHT' : 'LEFT';
        });
    }
    each(floor.notes, 'NOTE', n => {
        const p = t.point(n); n.x = p.x; n.z = p.z;
        if (n.arrow && !move.pinArrows) n.arrow = t.point(n.arrow);
    });
    // Kominy należą do budynku: x, z to środek, przy obrocie o 90° szerokość i głębokość się zamieniają
    each(chimneys, 'CHIMNEY', ch => {
        const p = t.point(ch); ch.x = p.x; ch.z = p.z;
        if (t.quarter % 2) [ch.width, ch.depth] = [ch.depth, ch.width];
    });
    each(floor.dimensions, 'DIMENSION', d => {
        d.a = t.point(d.a); d.b = t.point(d.b);
        if (t.mirrored && typeof d.offset === 'number') d.offset = -d.offset;
    });
    each(areas, 'PAVING', a => {
        if (a.points) a.points = a.points.map(t.point);
        if (t.mirrored) (a.gates || []).forEach(g => { g.flip = !g.flip; });
    });
    return moved;
}

/**
 * Przesunięcia wyrównujące prostokąty { key, x0, z0, x1, z1 }: LEFT, RIGHT, TOP (najmniejsze z), BOTTOM,
 * CENTER_X, CENTER_Z (do środka całości) i SPREAD_X, SPREAD_Z (równe odstępy między skrajnymi).
 * Zwraca Map klucz -> { dx, dz }.
 */
export function alignShifts(boxes, mode) {
    const shifts = new Map(boxes.map(b => [b.key, { dx: 0, dz: 0 }]));
    if (boxes.length < 2) return shifts;
    const minX = Math.min(...boxes.map(b => b.x0)), maxX = Math.max(...boxes.map(b => b.x1));
    const minZ = Math.min(...boxes.map(b => b.z0)), maxZ = Math.max(...boxes.map(b => b.z1));
    const set = (b, dx, dz) => shifts.set(b.key, { dx: round3(dx), dz: round3(dz) });
    const spread = axis => {
        const [lo, hi] = axis === 'X' ? ['x0', 'x1'] : ['z0', 'z1'];
        const sorted = [...boxes].sort((a, b) => (a[lo] + a[hi]) - (b[lo] + b[hi]));
        if (sorted.length < 3) return;
        const first = sorted[0], last = sorted.at(-1), sizes = sorted.reduce((s, b) => s + b[hi] - b[lo], 0);
        const gap = (last[hi] - first[lo] - sizes) / (sorted.length - 1);
        let at = first[lo];
        for (const b of sorted) {
            const d = at - b[lo];
            axis === 'X' ? set(b, d, 0) : set(b, 0, d);
            at += b[hi] - b[lo] + gap;
        }
    };
    for (const b of boxes) {
        if (mode === 'LEFT') set(b, minX - b.x0, 0);
        else if (mode === 'RIGHT') set(b, maxX - b.x1, 0);
        else if (mode === 'TOP') set(b, 0, minZ - b.z0);
        else if (mode === 'BOTTOM') set(b, 0, maxZ - b.z1);
        else if (mode === 'CENTER_X') set(b, (minX + maxX) / 2 - (b.x0 + b.x1) / 2, 0);
        else if (mode === 'CENTER_Z') set(b, 0, (minZ + maxZ) / 2 - (b.z0 + b.z1) / 2);
    }
    if (mode === 'SPREAD_X') spread('X');
    if (mode === 'SPREAD_Z') spread('Z');
    return shifts;
}
