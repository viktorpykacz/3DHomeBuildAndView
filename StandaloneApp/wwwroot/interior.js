// Wnętrze pokoju: listwy przypodłogowe i sufitowe wzdłuż obrysu z przerwami na drzwi, obrys sufitu podwieszanego,
// boazeria (pełna albo z ramkami sztukaterii) i belki sufitowe.
// Czyste funkcje bez DOM i Three.js (testy: tests/interior.test.mjs). Obrys pokoju to [[x, z], ...] po licach ścian, w metrach.

/** Domyślne ustawienia wnętrza: wysokości listew i obniżenie sufitu w metrach (0 = brak). */
export const INTERIOR_DEFAULTS = { base: 0.08, crown: 0, drop: 0, led: false, color: '#f2f2f2', baseColor: '#f2f2f2', crownColor: '#f2f2f2', dropColor: '#f2f2f2', frame: 0, light: 3000, wainscot: 0, panel: 'BOARD', panelColor: '#d9cdb8', beams: 0, beamColor: '#8a5a35' };
export const PANEL_STYLES = { BOARD: 'pełna, z listwą', FRAMES: 'ramki sztukaterii z listwą' };
const HEX = /^#[0-9a-f]{6}$/i;

/** Ustawienia pokoju: domyślne, nadpisane ustawieniami domu, potem pokoju; wartości przycięte do rozsądnych granic. */
export function readInterior(...layers) {
    const out = { ...INTERIOR_DEFAULTS };
    for (const layer of layers) if (layer) {
        if (layer.color) { delete out.baseColor; delete out.crownColor; delete out.dropColor; } // wspólny kolor bliższej warstwy zastępuje kolory listew z dalszej
        if ('drop' in layer && !('frame' in layer)) delete out.frame; // obniżenie sprzed pasów to cały sufit albo wnęka LED
        Object.assign(out, layer);
    }
    const clamp = (v, max) => Math.max(0, Math.min(max, Number(v) || 0));
    const color = HEX.test(out.color) ? out.color.toLowerCase() : INTERIOR_DEFAULTS.color, own = c => HEX.test(c) ? c.toLowerCase() : color;
    const drop = clamp(out.drop, 0.6), led = !!out.led && drop > 0;
    return {
        base: clamp(out.base, 0.3), crown: clamp(out.crown, 0.3), drop, led,
        frame: drop > 0 ? clamp(out.frame, 3) || (led ? 0.4 : 0) : 0, light: [2700, 3000, 4000, 5000].includes(Number(out.light)) ? Number(out.light) : 3000,
        color, dropColor: own(out.dropColor), baseColor: own(out.baseColor), crownColor: own(out.crownColor),
        wainscot: clamp(out.wainscot, 1.8), panel: PANEL_STYLES[out.panel] ? out.panel : 'BOARD',
        panelColor: HEX.test(out.panelColor) ? out.panelColor.toLowerCase() : INTERIOR_DEFAULTS.panelColor,
        beams: out.beams > 0 ? Math.max(0.4, Math.min(3, Number(out.beams))) : 0,
        beamColor: HEX.test(out.beamColor) ? out.beamColor.toLowerCase() : INTERIOR_DEFAULTS.beamColor
    };
}

const signedArea = outline => outline.reduce((s, [x, z], i) => { const [x2, z2] = outline[(i + 1) % outline.length]; return s + x * z2 - x2 * z; }, 0) / 2;

/**
 * Odcinki listwy wzdłuż boków obrysu bez przerw na drzwi: [{ a: [x, z], b: [x, z], nx, nz, length }], n skierowane do wnętrza pokoju.
 * gaps: przejścia { x, z, width } (środek otworu na osi ściany); przejście należy do boku, którego prosta leży bliżej niż reach.
 */
export function baseboardRuns(outline, gaps = [], reach = 0.4) {
    if (!outline || outline.length < 3) return [];
    const orient = Math.sign(signedArea(outline)) || 1, runs = [];
    outline.forEach((a, i) => {
        const b = outline[(i + 1) % outline.length], dx = b[0] - a[0], dz = b[1] - a[1], length = Math.hypot(dx, dz);
        if (length < 0.02) return;
        const ux = dx / length, uz = dz / length;
        // Normalna do środka: dla obrysu przeciwnie do wskazówek (dodatnie pole w układzie x, z) wnętrze jest po lewej
        const nx = -uz * orient, nz = ux * orient;
        let spans = [[0, length]];
        for (const g of gaps) {
            const rx = g.x - a[0], rz = g.z - a[1], across = Math.abs(rx * nx + rz * nz), t = rx * ux + rz * uz;
            if (across > reach || t < -0.05 || t > length + 0.05) continue; // środek drzwi leży na tym boku, nie na sąsiednim
            const g0 = t - g.width / 2, g1 = t + g.width / 2;
            spans = spans.flatMap(([s, e]) => g1 <= s || g0 >= e ? [[s, e]] : [...(g0 > s ? [[s, g0]] : []), ...(g1 < e ? [[g1, e]] : [])]);
        }
        for (const [s, e] of spans) {
            if (e - s < 0.05) continue;
            runs.push({ a: [a[0] + ux * s, a[1] + uz * s], b: [a[0] + ux * e, a[1] + uz * e], nx, nz, length: e - s });
        }
    });
    return runs;
}

/** Długość listew w metrach (do zestawienia). */
export const runsLength = runs => runs.reduce((s, r) => s + r.length, 0);

/** Obrys przesunięty do środka o d (boki równoległe, narożniki przecięte); null, gdy obrys znika. */
export function insetOutline(outline, d) {
    if (!outline || outline.length < 3) return null;
    const orient = Math.sign(signedArea(outline)) || 1, n = outline.length;
    const lines = outline.map((a, i) => {
        const b = outline[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz) || 1;
        const nx = -dz / len * orient, nz = dx / len * orient;
        return { p: [a[0] + nx * d, a[1] + nz * d], u: [dx / len, dz / len] };
    });
    const out = [];
    for (let i = 0; i < n; i++) {
        const l1 = lines[(i + n - 1) % n], l2 = lines[i];
        const cross = l1.u[0] * l2.u[1] - l1.u[1] * l2.u[0];
        if (Math.abs(cross) < 1e-9) { out.push(l2.p); continue; } // boki w jednej linii
        const t = ((l2.p[0] - l1.p[0]) * l2.u[1] - (l2.p[1] - l1.p[1]) * l2.u[0]) / cross;
        out.push([l1.p[0] + l1.u[0] * t, l1.p[1] + l1.u[1] * t]);
    }
    // Obrys odwrócony albo zbyt mały: nie ma miejsca na wnękę
    const area = signedArea(out);
    if (Math.sign(area) !== orient || Math.abs(area) < 0.05) return null;
    return out;
}

export const subRun = (r, s, e) => ({ a: [r.a[0] + (r.b[0] - r.a[0]) * s / r.length, r.a[1] + (r.b[1] - r.a[1]) * s / r.length], b: [r.a[0] + (r.b[0] - r.a[0]) * e / r.length, r.a[1] + (r.b[1] - r.a[1]) * e / r.length], nx: r.nx, nz: r.nz, length: e - s });

// ---- Listwy na wybranych ścianach: wyjątki leżą przy ścianie, wall.mouldings [{ side, at, part, height, color, panel? }] ----
/** Rodzaje listew i boazeria: pola ustawień pokoju i domu, nazwa, największa wysokość. */
export const MOULDINGS = {
    BASE: { height: 'base', color: 'baseColor', name: 'Listwa podłogowa', max: 0.3 },
    CROWN: { height: 'crown', color: 'crownColor', name: 'Listwa sufitowa', max: 0.3 },
    WAINSCOT: { height: 'wainscot', color: 'panelColor', style: 'panel', name: 'Boazeria', max: 1.8 }
};
/** Listwa albo boazeria { height, color, panel? } jako pola ustawień pokoju i domu. */
export const mouldingFields = (part, value) => {
    const { height, color, style } = MOULDINGS[part];
    return { [height]: value.height, [color]: value.color, ...(style && { [style]: value.panel }) };
};

/**
 * Odcinki listew podzielone między lica ścian: te same odcinki z polem face (lico z listy albo null, gdy przy boku pokoju nie ma ściany).
 * faces: [{ a: [x, z], b: [x, z], n: [x, z] }], n do wnętrza pokoju; obrys z planu może leżeć do reach od lica. Narożniki należą do najbliższego lica.
 */
export function assignFaces(runs, faces, reach = 0.2) {
    return runs.flatMap(r => {
        const ux = (r.b[0] - r.a[0]) / r.length, uz = (r.b[1] - r.a[1]) / r.length;
        const own = faces.filter(f => f.n[0] * r.nx + f.n[1] * r.nz > 0.99 && Math.abs((f.a[0] - r.a[0]) * r.nx + (f.a[1] - r.a[1]) * r.nz) < reach).map(face => {
            const [from, to] = [face.a, face.b].map(p => (p[0] - r.a[0]) * ux + (p[1] - r.a[1]) * uz).sort((x, y) => x - y);
            return { face, from, to };
        }).filter(f => f.to > 0.001 && f.from < r.length - 0.001).sort((x, y) => x.from - y.from);
        if (!own.length) return [{ ...r, face: null }];
        const out = [], CORNER = 0.6, add = (s, e, face) => { if (e - s > 0.001) out.push({ ...subRun(r, s, e), face }); };
        let at = 0;
        own.forEach((f, i) => {
            const next = own[i + 1], gap = next ? next.from - f.to : r.length - f.to;
            const start = Math.max(at, f.from - at < CORNER ? at : f.from), end = Math.min(r.length, next ? (gap < CORNER ? f.to + gap / 2 : f.to) : gap < CORNER ? r.length : f.to);
            add(at, start, null);
            add(start, end, f.face);
            at = Math.max(at, end);
        });
        add(at, r.length, null);
        return out;
    });
}

/**
 * Odcinki, za którymi stoi ściana. Granica pokoi na otwartej podłodze nie ma listwy; koniec ścianki bez własnego lica
 * dostaje lico stykającej się z nim listwy. isWall(x, z): czy punkt leży w ścianie.
 */
export function onWalls(parts, isWall) {
    const touches = (p, q) => [p.a, p.b].some(s => [q.a, q.b].some(t => Math.hypot(s[0] - t[0], s[1] - t[1]) < 0.02));
    return parts.flatMap(p => {
        if (p.face) return [p];
        if (!isWall((p.a[0] + p.b[0]) / 2 - p.nx * 0.05, (p.a[1] + p.b[1]) / 2 - p.nz * 0.05)) return [];
        return [{ ...p, face: parts.find(q => q.face && touches(p, q))?.face || null }];
    });
}

/** Stykające się odcinki [{ r, group, height, color, ... }] jednego boku pokoju o tych samych ustawieniach połączone w jeden. */
export function joinRuns(parts) {
    const out = [], same = (p, q) => Object.keys(p).every(k => k === 'r' || p[k] === q[k]);
    for (const p of parts) {
        const last = out.at(-1), { r } = p;
        if (last && same(p, last) && Math.hypot(last.r.b[0] - r.a[0], last.r.b[1] - r.a[1]) < 0.005 && last.r.nx * r.nx + last.r.nz * r.nz > 0.999) last.r = { ...last.r, b: r.b, length: last.r.length + r.length };
        else out.push({ ...p });
    }
    return out;
}

const inSpan = (m, { side, u0, u1 }, part) => m.side === side && m.part === part && m.at >= u0 - 1e-6 && m.at <= u1 + 1e-6;

/** Wyjątek danego rodzaju zapisany na odcinku lica (listwa, pas sufitu, taśma LED). */
export const spanItem = (list, span, part) => (list || []).findLast(m => inSpan(m, span, part));

/** Listwa na odcinku lica { side, u0, u1 }: { height, color }, z wyjątku ściany albo z ustawień pokoju; height 0 = bez listwy. */
export function mouldingAt(list, span, part, set) {
    const own = spanItem(list, span, part), { height, color, style, max } = MOULDINGS[part], base = { height: set[height], color: set[color], ...(style && { panel: set[style] }) };
    if (!own) return base;
    return { ...base, height: Math.max(0, Math.min(max, Number(own.height) || 0)), ...(HEX.test(own.color) && { color: own.color.toLowerCase() }), ...(style && PANEL_STYLES[own.panel] && { panel: own.panel }) };
}

/** Lista wyjątków z nową listwą na odcinku; value null usuwa wyjątek (wraca ustawienie pokoju). Pusta lista to undefined. */
export function putMoulding(list, span, part, value) {
    const next = (list || []).filter(m => !inSpan(m, span, part));
    if (value) next.push({ side: span.side, at: Math.round((span.u0 + span.u1) * 500) / 1000, part, ...value });
    return next.length ? next : undefined;
}

/** Listwa w całym domu: ustawienie domu zastępuje wyjątki pokoi i ścian tego rodzaju; inne rodzaje i sufity zostają. */
export function putHouseMoulding(project, part, value) {
    putHouseSettings(project, mouldingFields(part, value));
    for (const floor of project.floors) {
        for (const wall of floor.walls) {
            const rest = (wall.mouldings || []).filter(m => m.part !== part);
            if (rest.length) wall.mouldings = rest;
            else delete wall.mouldings;
        }
    }
}

/** Obniżenie sufitu w całym domu zamiast ustawień pokoi; pasy przy ścianach i prostokąty zostają. */
export const putHouseCeiling = (project, { drop, width, led, light, color }) => putHouseSettings(project, { drop, frame: width, led, light, dropColor: color });

/** Belki sufitowe w całym domu zamiast ustawień pokoi. */
export const putHouseBeams = (project, { spacing, color }) => putHouseSettings(project, { beams: spacing, beamColor: color });

function putHouseSettings(project, values) {
    project.interior = { ...project.interior, ...values };
    for (const floor of project.floors) {
        const rooms = floor.finishes?.rooms;
        if (!rooms) continue;
        for (const r of rooms) if (r.interior) {
            const rest = Object.fromEntries(Object.entries(r.interior).filter(([k]) => !(k in values)));
            if (rest.color) for (const k in values) if (k.endsWith('Color')) rest[k] = values[k]; // wspólny kolor pokoju nie może przykryć koloru domu
            if (Object.keys(rest).length) r.interior = rest;
            else delete r.interior;
        }
        floor.finishes.rooms = rooms.filter(r => r.floors || r.walls || r.interior || r.devices);
    }
}

/**
 * Boazeria wzdłuż odcinków listew: [{ r, y0, y1, depth }] jak listwy (r to odcinek, n do wnętrza).
 * windows: okna { x, z, width, sill }, pod którymi boazeria kończy się na parapecie; reach jak w baseboardRuns.
 * BOARD: pełna płyta i listwa na górze; FRAMES: listwa na górze i prostokątne ramki co około 0,7 m nad listwą przypodłogową.
 */
export function wainscotItems(runs, { height, style = 'BOARD', base = 0, windows = [], reach = 0.4 }) {
    if (!(height > 0)) return [];
    const items = [];
    for (const r of runs) {
        const ux = (r.b[0] - r.a[0]) / r.length, uz = (r.b[1] - r.a[1]) / r.length;
        // Odcinki wzdłuż boku z wysokością: pod oknem do parapetu
        let parts = [[0, r.length, height]];
        for (const w of windows) {
            const rx = w.x - r.a[0], rz = w.z - r.a[1];
            if (Math.abs(rx * r.nx + rz * r.nz) > reach || w.sill >= height) continue;
            const t = rx * ux + rz * uz, g0 = t - w.width / 2, g1 = t + w.width / 2;
            parts = parts.flatMap(([s, e, h]) => g1 <= s || g0 >= e ? [[s, e, h]] : [
                ...(g0 > s ? [[s, g0, h]] : []), [Math.max(s, g0), Math.min(e, g1), Math.min(h, w.sill)], ...(g1 < e ? [[g1, e, h]] : [])]);
        }
        for (const [s, e, h] of parts) {
            if (e - s < 0.03 || h < 0.03) continue;
            const run = subRun(r, s, e), rail = Math.min(0.04, h / 3);
            items.push({ r: run, y0: h - rail, y1: h, depth: 0.025 }); // listwa na górze
            if (style === 'BOARD') { items.push({ r: run, y0: 0, y1: h - rail, depth: 0.012 }); continue; }
            const y0 = base + 0.08, y1 = h - rail - 0.08;
            if (y1 - y0 < 0.15) continue;
            const count = Math.max(1, Math.round((e - s) / 0.7)), step = (e - s) / count, m = 0.02;
            for (let i = 0; i < count; i++) {
                const f0 = s + i * step + 0.08, f1 = s + (i + 1) * step - 0.08;
                if (f1 - f0 < 0.15) continue;
                const frame = subRun(r, f0, f1);
                items.push({ r: frame, y0: y1 - m, y1, depth: 0.015 }, { r: frame, y0, y1: y0 + m, depth: 0.015 },
                    { r: subRun(r, f0, f0 + m), y0, y1, depth: 0.015 }, { r: subRun(r, f1 - m, f1), y0, y1, depth: 0.015 });
            }
        }
    }
    return items;
}

/** Przecięcia prostej p + t·u z obrysem: odcinki [t0, t1] wewnątrz. */
function chordsAcross(outline, p, u) {
    const ts = [];
    outline.forEach((a, i) => {
        const b = outline[(i + 1) % outline.length], ex = b[0] - a[0], ez = b[1] - a[1], den = u[0] * ez - u[1] * ex;
        if (Math.abs(den) < 1e-12) return;
        const t = ((a[0] - p[0]) * ez - (a[1] - p[1]) * ex) / den, k = ((a[0] - p[0]) * u[1] - (a[1] - p[1]) * u[0]) / den;
        if (k >= 0 && k < 1) ts.push(t);
    });
    ts.sort((x, y) => x - y);
    const out = [];
    for (let i = 0; i + 1 < ts.length; i += 2) if (ts[i + 1] - ts[i] > 0.05) out.push([ts[i], ts[i + 1]]);
    return out;
}

/**
 * Belki dekoracyjne pod sufitem: biegną w poprzek dłuższego boku prostokąta otaczającego pokój, co spacing, równo od środka.
 * Zwraca [{ a: [x, z], b: [x, z], length }] przycięte do obrysu.
 */
export function ceilingBeams(outline, spacing) {
    if (!outline || outline.length < 3 || !(spacing > 0)) return [];
    const xs = outline.map(p => p[0]), zs = outline.map(p => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    const alongX = x1 - x0 >= z1 - z0; // belki ułożone wzdłuż dłuższego boku, każda biegnie w poprzek
    const [lo, hi] = alongX ? [x0, x1] : [z0, z1], count = Math.floor((hi - lo) / spacing - 1e-9);
    const first = (lo + hi) / 2 - (count - 1) * spacing / 2, beams = [];
    for (let i = 0; i < count; i++) {
        const c = first + i * spacing, p = alongX ? [c, 0] : [0, c], u = alongX ? [0, 1] : [1, 0];
        for (const [t0, t1] of chordsAcross(outline, p, u)) {
            beams.push({ a: [p[0] + u[0] * t0, p[1] + u[1] * t0], b: [p[0] + u[0] * t1, p[1] + u[1] * t1], length: t1 - t0 });
        }
    }
    return beams;
}
