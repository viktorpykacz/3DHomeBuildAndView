// Przekrój pionowy: układ linii cięcia, przecięcie brył płaszczyzną, wysokości pomieszczeń i poziomy.
// Czyste funkcje bez DOM i Three.js (testy: tests/section.test.mjs).
//
// Przekrój: { id, name, a: { x, z }, b: { x, z }, dimensions[] }. Patrzy się tak, że a jest po lewej, a b po prawej.
// W układzie przekroju u biegnie od a w prawo, y w górę, a depth to odległość za płaszczyzną cięcia (ujemna przed nią).

import { ridgeHeight } from './roof.js';

const EPS = 1e-6;
export const HEADROOM = 1.9; // m, wysokość, od której powierzchnia pod skosem liczy się w całości
const round3 = v => Math.round(v * 1000) / 1000;

export function sectionFrame({ a, b }) {
    const length = Math.hypot(b.x - a.x, b.z - a.z), right = { x: (b.x - a.x) / length, z: (b.z - a.z) / length };
    return { origin: { x: a.x, z: a.z }, right, look: { x: right.z, z: -right.x }, length };
}

export function toSection({ origin, right, look }, { x, y = 0, z }) {
    const dx = x - origin.x, dz = z - origin.z;
    return { u: dx * right.x + dz * right.z, y, depth: dx * look.x + dz * look.z };
}

export const fromSection = ({ origin, right, look }, { u, y = 0, depth = 0 }) => ({
    x: origin.x + right.x * u + look.x * depth, y, z: origin.z + right.z * u + look.z * depth
});

/** Koniec linii na planie: bliski poziomu albo pionu jest na nim ustawiany, chyba że kierunek ma być dowolny. */
export function straightEnd(a, p, isFree = false) {
    const dx = Math.abs(p.x - a.x), dz = Math.abs(p.z - a.z);
    if (isFree) return { x: p.x, z: p.z };
    if (dz < dx * 0.3) return { x: p.x, z: a.z };
    if (dx < dz * 0.3) return { x: a.x, z: p.z };
    return { x: p.x, z: p.z };
}

/** Zakres u punktów rzutu razem z marginesem: przekrój zawsze obejmuje cały dom, także gdy linia jest krótsza. */
export function sectionSpan(section, points, margin = 0) {
    const us = points.map(p => toSection(sectionFrame(section), p).u);
    return us.length ? [Math.min(...us) - margin, Math.max(...us) + margin] : [0, sectionFrame(section).length];
}

/** Przesunięcie linii w głąb widoku. Wymiary są w układzie przekroju, więc zostają na swoich miejscach. */
export function moveSection(section, distance) {
    const { look } = sectionFrame(section), shift = p => ({ x: round3(p.x + look.x * distance), z: round3(p.z + look.z * distance) });
    return { ...section, a: shift(section.a), b: shift(section.b) };
}

/** Ten sam przekrój oglądany z drugiej strony. */
export function flipSection(section) {
    const { length } = sectionFrame(section), mirror = p => ({ u: round3(length - p.u), y: p.y });
    // Zamiana punktów zachowuje kierunek linii wymiarowej, a lustro odwraca stronę odsunięcia
    const dimensions = (section.dimensions || []).map(d => ({ ...d, a: mirror(d.b), b: mirror(d.a) }));
    return { ...section, a: section.b, b: section.a, dimensions };
}

export function nextSectionName(sections) {
    const used = new Set(sections.map(s => s.name));
    for (let i = 0; i < 26; i++) if (!used.has(String.fromCharCode(65 + i))) return String.fromCharCode(65 + i);
    return String(sections.length + 1);
}

/**
 * Odcinki [{ u, y }, { u, y }], w których płaszczyzna depth = 0 przecina trójkąty.
 * `points` to kolejne trójki u, y, depth; `index` może go nie być.
 */
export function cutTriangles(points, index = null) {
    const count = index ? index.length : points.length / 3, segments = [];
    const vertex = i => {
        const k = (index ? index[i] : i) * 3, depth = points[k + 2];
        return { u: points[k], y: points[k + 1], depth: Math.abs(depth) < EPS ? 0 : depth };
    };
    for (let i = 0; i + 2 < count; i += 3) {
        const t = [vertex(i), vertex(i + 1), vertex(i + 2)], isBehind = t.map(p => p.depth >= 0);
        if (isBehind[0] === isBehind[1] && isBehind[1] === isBehind[2]) continue;
        const cut = [];
        for (let k = 0; k < 3; k++) {
            const p = t[k], q = t[(k + 1) % 3];
            if (isBehind[k] === isBehind[(k + 1) % 3]) continue;
            const s = p.depth / (p.depth - q.depth);
            cut[isBehind[k] ? 0 : 1] = { u: p.u + (q.u - p.u) * s, y: p.y + (q.y - p.y) * s };
        }
        if (Math.hypot(cut[0].u - cut[1].u, cut[0].y - cut[1].y) > 1e-5) segments.push(cut);
    }
    return segments;
}

/**
 * Obrys przekroju: odcinki wspólne dwóch stykających się brył znikają.
 * Bryła z dwustronnych trójkątów ma każdy odcinek podwójnie, więc wtedy zostaje po jednym.
 */
export function outlineOf(segments) {
    const key = p => `${Math.round(p.u * 1e4)} ${Math.round(p.y * 1e4)}`, groups = new Map();
    for (const s of segments) {
        const a = key(s[0]), b = key(s[1]), id = a < b ? `${a}|${b}` : `${b}|${a}`;
        if (a === b) continue;
        if (!groups.has(id)) groups.set(id, []);
        groups.get(id).push(s);
    }
    const all = [...groups.values()], odd = all.filter(g => g.length % 2).map(g => g[0]);
    return odd.length ? odd : all.map(g => g[0]);
}

/** Wypełnienie obrysu: trapezy { u0, u1, b0, b1, t0, t1 } (dół i góra na obu końcach). */
export function fillOutline(outline) {
    const us = outline.flatMap(([p, q]) => [p.u, q.u]).sort((a, b) => a - b).filter((u, i, all) => i === 0 || u - all[i - 1] > 1e-5);
    const fills = [];
    for (let i = 0; i + 1 < us.length; i++) {
        const u0 = us[i], u1 = us[i + 1], mid = (u0 + u1) / 2;
        const at = ([p, q], u) => p.y + (q.y - p.y) * (u - p.u) / (q.u - p.u);
        const lines = outline.filter(([p, q]) => Math.min(p.u, q.u) < mid && Math.max(p.u, q.u) > mid).sort((s, t) => at(s, mid) - at(t, mid));
        for (let k = 0; k + 1 < lines.length; k += 2) {
            fills.push({ u0, u1, b0: at(lines[k], u0), b1: at(lines[k], u1), t0: at(lines[k + 1], u0), t1: at(lines[k + 1], u1) });
        }
    }
    return fills;
}

const solidsAt = (fills, u) => fills.filter(f => u >= f.u0 && u <= f.u1).map(f => {
    const s = (u - f.u0) / (f.u1 - f.u0);
    return [f.b0 + (f.b1 - f.b0) * s, f.t0 + (f.t1 - f.t0) * s];
});

/** Odległość od punktu w górę do najbliższej przeciętej bryły: 0 wewnątrz bryły, Infinity bez niczego nad głową. */
export function clearAbove(fills, u, y) {
    let height = Infinity;
    for (const [bottom, top] of solidsAt(fills, u)) {
        if (top <= y + 0.02) continue;
        if (bottom <= y + 0.02) return 0;
        height = Math.min(height, bottom - y);
    }
    return height;
}

/** Odcinki linii cięcia leżące w wielokącie [[x, z], ...]. */
export function outlineSpans(frame, outline) {
    const points = outline.map(([x, z]) => toSection(frame, { x, z })), us = [];
    points.forEach((p, i) => {
        const q = points[(i + 1) % points.length];
        if ((p.depth >= 0) !== (q.depth >= 0)) us.push(p.u + (q.u - p.u) * p.depth / (p.depth - q.depth));
    });
    us.sort((a, b) => a - b);
    const spans = [];
    for (let i = 0; i + 1 < us.length; i += 2) if (us[i + 1] - us[i] > 0.05) spans.push([us[i], us[i + 1]]);
    return spans;
}

/**
 * Wysokość w świetle wzdłuż odcinka podłogi, podzielona w miejscach skoku (np. na krawędzi pustki):
 * [{ u0, u1, parts: [{ u0, u1, h0, h1 }], low: { u, h }, high: { u, h }, isSloped, usable: [[u0, u1], ...] }].
 * `floorFills` to strop tego piętra: tam, gdzie go nie ma, nie ma też podłogi.
 */
export function roomHeights(fills, [from, to], floorY, floorFills = null) {
    const us = [from, to, ...fills.concat(floorFills || []).flatMap(f => [f.u0, f.u1])]
        .filter(u => u >= from && u <= to).sort((a, b) => a - b).filter((u, i, all) => i === 0 || u - all[i - 1] > 1e-4);
    const hasFloor = u => !floorFills || solidsAt(floorFills, u).some(([, top]) => Math.abs(top - floorY) < 0.02);
    const groups = [];
    let last = null;
    for (let i = 0; i + 1 < us.length; i++) {
        const u0 = us[i], u1 = us[i + 1], inset = Math.min(1e-4, (u1 - u0) / 4);
        // Wysokość na samych końcach należy do sąsiada, więc liczy się tuż obok i przedłuża
        const a = clearAbove(fills, u0 + inset, floorY), b = clearAbove(fills, u1 - inset, floorY);
        if (!hasFloor((u0 + u1) / 2) || !Number.isFinite(a) || !Number.isFinite(b) || a <= 0 || b <= 0) { last = null; continue; }
        const part = { u0, u1, h0: a, h1: b };
        if (last && Math.abs(last.parts.at(-1).h1 - a) < 0.01) last.parts.push(part);
        else groups.push(last = { parts: [part] });
    }
    return groups.map(({ parts }) => {
        const ends = parts.flatMap(p => [{ u: p.u0, h: p.h0 }, { u: p.u1, h: p.h1 }]);
        const low = ends.reduce((m, e) => e.h < m.h - 1e-3 ? e : m), high = ends.reduce((m, e) => e.h > m.h + 1e-3 ? e : m);
        return { u0: parts[0].u0, u1: parts.at(-1).u1, parts, low, high, isSloped: high.h - low.h > 0.02, usable: higherThan(parts, HEADROOM) };
    });
}

function higherThan(parts, limit) {
    const spans = [];
    for (const { u0, u1, h0, h1 } of parts) {
        if (h0 < limit - 1e-3 && h1 < limit - 1e-3) continue;
        const cross = () => u0 + (u1 - u0) * (limit - h0) / (h1 - h0);
        const span = [h0 < limit - 1e-3 ? cross() : u0, h1 < limit - 1e-3 ? cross() : u1];
        const last = spans.at(-1);
        if (last && span[0] - last[1] < 1e-3) last[1] = span[1]; else spans.push(span);
    }
    return spans;
}

/** Poziomy od najniższego: teren, podłogi, okapy i kalenice dachów, które widać w przekroju. Równe poziomy mają wspólny opis. */
export function sectionLevels(section, floors, roofs, ground = null, rooms = []) {
    const frame = sectionFrame(section), levels = floors.map(f => ({ y: f.elevationY, names: [f.name] }));
    const add = (y, name) => {
        const same = levels.find(l => Math.abs(l.y - y) < 0.005);
        if (!same) levels.push({ y, names: [name] });
        else if (!same.names.includes(name)) same.names.push(name);
    };
    if (ground !== null) add(ground, 'Teren');
    for (const { y, name } of rooms) add(y, name); // pokoje z niższą podłogą
    for (const roof of roofs) {
        const corners = [[roof.x0, roof.z0], [roof.x1, roof.z0], [roof.x1, roof.z1], [roof.x0, roof.z1]];
        if (corners.every(([x, z]) => toSection(frame, { x, z }).depth < 0.01)) continue;
        if (roof.type === 'GABLE') { add(roof.eave, 'Okap'); add(ridgeHeight(roof), 'Kalenica'); } else add(roof.eave, 'Dach płaski');
    }
    return levels.sort((a, b) => a.y - b.y).map(({ y, names }) => ({ y, name: names.join(', ') }));
}

export const formatLevel = y => Math.abs(y) < 0.005 ? '±0,00' : `${y > 0 ? '+' : '−'}${Math.abs(y).toFixed(2).replace('.', ',')}`;

/** Położenia opisów co najmniej `gap` od siebie, jak najbliżej swoich poziomów. `ys` rosną. */
export function spreadLabels(ys, gap) {
    const blocks = [];
    ys.forEach(y => {
        let block = { sum: y, count: 1, y };
        while (blocks.length && blocks.at(-1).y + (blocks.at(-1).count - 1) * gap / 2 + gap > block.y - (block.count - 1) * gap / 2 + 1e-9) {
            const before = blocks.pop(), count = before.count + block.count, sum = before.sum + block.sum;
            block = { sum, count, y: sum / count };
        }
        blocks.push(block);
    });
    return blocks.flatMap(b => Array.from({ length: b.count }, (_, i) => b.y + (i - (b.count - 1) / 2) * gap));
}
