// Widoki ścian pokoju z wymiarami: boki obrysu, rysunek jednej ściany i ułożenie widoków na arkuszu.
// Czyste funkcje bez DOM i Three.js (testy: tests/room-walls.test.mjs). Elementy rysunku opisuje nagłówek drawing.js.
//
// Punkty ściany to u (od lewej, patrząc z pokoju) i y (od podłogi) w metrach, a na rysunku [u, -y].

const INK = '#1b1f27', GREY = '#5c636e', PAPER = '#ffffff';
const JOIN = 0.01;             // m, krótszy odcinek wymiaru nie powstaje
const STANDING = 0.05;         // m, mebel zaczynający się niżej stoi na podłodze
const FRAME_REACH = 0.1;       // m, punkty tak blisko siebie mają wspólny opis (ramka wielokrotna)
const FIRST = 7, SECOND = 14, HEIGHTS = 8, TOTAL = 14; // mm od ściany do rzędów wymiarów
const PAD = { left: 14, right: 18, top: 5, bottom: 26 }, CAPTION_AT = 20, MIN_CELL = 44; // mm wokół widoku
const SCALES = [20, 25, 50];
const EPS = 1e-9;

const list = value => (Array.isArray(value) ? value : []);
const comma = v => v.toFixed(2).replace('.', ',');

// ---- Boki pokoju ----

const letters = i => (i >= 26 ? letters(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + i % 26);

/**
 * Boki obrysu [[x, z], ...] zgodnie ze wskazówkami zegara na planie (z w dół), od położonego najwyżej:
 * [{ mark, a, b, length, normal }]. a jest z lewej strony patrzącego z pokoju, normal [x, z] wskazuje do pokoju.
 */
export function roomSides(outline, { min = 0.1 } = {}) {
    let points = list(outline).filter(p => Array.isArray(p) && p.slice(0, 2).length === 2 && p.slice(0, 2).every(Number.isFinite)).map(([x, z]) => [x, z]);
    points = points.filter((p, i) => { const q = points[(i + 1) % points.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-4; });
    // Punkt pośrodku prostej ściany nie dzieli jej na dwie
    for (let i = 0; i < points.length && points.length > 2;) {
        const a = points[(i + points.length - 1) % points.length], p = points[i], b = points[(i + 1) % points.length], base = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const off = base ? Math.abs((p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0])) / base : 0;
        if (off < 1e-4) { points.splice(i, 1); i = Math.max(0, i - 1); } else i++;
    }
    if (points.length < 3) return [];
    const area = points.reduce((s, [x, z], i) => { const [nx, nz] = points[(i + 1) % points.length]; return s + x * nz - nx * z; }, 0);
    if (area < 0) points.reverse();
    const sides = points.map((a, i) => {
        const b = points[(i + 1) % points.length], length = Math.hypot(b[0] - a[0], b[1] - a[1]);
        return { a, b, length, normal: [(a[1] - b[1]) / length || 0, (b[0] - a[0]) / length || 0] };
    }).filter(s => s.length >= min);
    const level = s => (s.a[1] + s.b[1]) / 2;
    const first = sides.reduce((best, s, i) => (level(s) < level(sides[best]) - 1e-6 || (Math.abs(level(s) - level(sides[best])) <= 1e-6 && s.a[0] < sides[best].a[0]) ? i : best), 0);
    return [...sides.slice(first), ...sides.slice(0, first)].map((s, i) => ({ mark: letters(i), ...s }));
}

// ---- Widok ściany ----

/** Góra ściany jako odcinki { u0, y0, u1, y1 }, obcięta na wysokości sufitu. */
function topSegments({ top, height, drop }, length) {
    const line = (Array.isArray(top) ? top : []).filter(p => Array.isArray(p) && p.slice(0, 2).every(Number.isFinite) && p.length >= 2);
    const flat = [top, height].find(v => Number.isFinite(v) && v > 0) ?? 2.5;
    const points = line.length ? [...line] : [[0, flat], [length, flat]];
    if (points[0][0] > EPS) points.unshift([0, points[0][1]]);
    if (points.at(-1)[0] < length - EPS) points.push([length, points.at(-1)[1]]);
    const segments = [];
    for (let i = 0; i + 1 < points.length; i++) {
        const [[ua, ya], [ub, yb]] = [points[i], points[i + 1]], u0 = Math.max(0, ua), u1 = Math.min(length, ub);
        if (u1 - u0 < EPS) continue;
        const at = u => ya + (yb - ya) * (u - ua) / (ub - ua);
        segments.push({ u0, y0: at(u0), u1, y1: at(u1) });
    }
    const wall = Math.max(0, ...segments.flatMap(s => [s.y0, s.y1])), ceiling = Number.isFinite(drop) && drop > 0 ? Math.max(0, wall - drop) : wall;
    return { segments, wall, ceiling };
}

const topAt = (segments, u) => { const s = segments.find(p => u >= p.u0 && u <= p.u1); return s ? s.y0 + (s.y1 - s.y0) * (u - s.u0) / (s.u1 - s.u0) : 0; };

/** Część prostokąta pod górą ściany: wielokąty [[u, -y], ...]. */
function underTop(segments, { u0, u1, y0, y1 }) {
    const cuts = new Set([u0, u1]);
    for (const s of segments) {
        for (const u of [s.u0, s.u1]) cuts.add(u);
        if (Math.abs(s.y1 - s.y0) > EPS) for (const y of [y0, y1]) cuts.add(s.u0 + (y - s.y0) * (s.u1 - s.u0) / (s.y1 - s.y0));
    }
    const at = [...cuts].filter(u => u >= u0 - EPS && u <= u1 + EPS).sort((a, b) => a - b), runs = [];
    for (let i = 0; i + 1 < at.length; i++) {
        const [a, b] = [at[i], at[i + 1]], s = b - a > 1e-7 && segments.find(p => (a + b) / 2 > p.u0 && (a + b) / 2 < p.u1);
        const y = u => Math.max(y0, Math.min(y1, s.y0 + (s.y1 - s.y0) * (u - s.u0) / (s.u1 - s.u0)));
        if (!s || y((a + b) / 2) - y0 < 1e-7) { if (b - a > 1e-7) runs.push(null); continue; }
        if (!runs.at(-1)) runs.push([]);
        runs.at(-1).push([a, y(a)], [b, y(b)]);
    }
    return runs.filter(Boolean).map(tops => {
        const points = [[tops[0][0], y0], ...tops, [tops.at(-1)[0], y0]].filter((p, i, all) => { const q = all[(i + 1) % all.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > EPS; });
        return points.filter((p, i) => { // bez punktów na prostej
            const a = points[(i + points.length - 1) % points.length], b = points[(i + 1) % points.length];
            return Math.abs((p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0])) > 1e-9;
        }).map(([u, y]) => [u, -y || 0]);
    }).filter(p => p.length >= 3);
}

/** Prostokąt { u0, u1, y0, y1 } przycięty do ściany albo null. */
function onWall(r, length, wall) {
    if (!r || ![r.u0, r.u1, r.y0, r.y1].every(Number.isFinite)) return null;
    const out = { ...r, u0: Math.max(0, Math.min(r.u0, r.u1)), u1: Math.min(length, Math.max(r.u0, r.u1)), y0: Math.max(0, Math.min(r.y0, r.y1)), y1: Math.min(wall, Math.max(r.y0, r.y1)) };
    return out.u1 - out.u0 > 1e-4 && out.y1 - out.y0 > 1e-4 ? out : null;
}

const isInside = (r, u, y) => u > r.u0 && u < r.u1 && y > r.y0 && y < r.y1;

/** Części odcinka [[u, y], [u, y]] w prostokącie i pod górą ściany, bez wnętrza holes; na rysunku [u, -y]. */
function clipLine(line, rect, segments, holes = []) {
    const [a, b] = line, d = [b[0] - a[0], b[1] - a[1]], at = t => [a[0] + d[0] * t, a[1] + d[1] * t], cuts = [0, 1];
    if (![...a, ...b].every(Number.isFinite)) return [];
    for (const r of [rect, ...holes]) {
        if (d[0]) cuts.push((r.u0 - a[0]) / d[0], (r.u1 - a[0]) / d[0]);
        if (d[1]) cuts.push((r.y0 - a[1]) / d[1], (r.y1 - a[1]) / d[1]);
    }
    for (const s of segments) {
        const slope = (s.y1 - s.y0) / (s.u1 - s.u0), k = d[1] - slope * d[0];
        if (k) cuts.push((s.y0 + slope * (a[0] - s.u0) - a[1]) / k);
        if (d[0]) cuts.push((s.u0 - a[0]) / d[0]);
    }
    const ts = cuts.filter(t => t >= 0 && t <= 1).sort((p, q) => p - q), out = [];
    for (let i = 0; i + 1 < ts.length; i++) {
        if (ts[i + 1] - ts[i] < 1e-9) continue;
        const [u, y] = at((ts[i] + ts[i + 1]) / 2);
        if (u < rect.u0 || u > rect.u1 || y < rect.y0 || y > rect.y1 || y > topAt(segments, u) || holes.some(h => isInside(h, u, y))) continue;
        const last = out.at(-1);
        if (last && last[1] === ts[i]) last[1] = ts[i + 1]; else out.push([ts[i], ts[i + 1]]);
    }
    return out.map(ends => ends.map(t => { const [u, y] = at(t); return [u, -y || 0]; }));
}

/** Gotowe linie elementu; łamana to kolejne odcinki. */
const clipLines = (lines, rect, segments, holes) => list(lines).flatMap(line => list(line).slice(1).flatMap((p, i) => clipLine([line[i], p], rect, segments, holes)));

/** Miejsce na podpis prostokąta: najbliżej środka, ale nie pod tym, co go zasłania. */
function labelSpot(r, covers, segments) {
    const spots = [];
    for (let i = 1; i < 12; i++) for (let j = 1; j < 12; j++) {
        const u = r.u0 + (r.u1 - r.u0) * i / 12, y = r.y0 + (r.y1 - r.y0) * j / 12;
        if (y < topAt(segments, u) && !covers.some(c => isInside(c, u, y))) spots.push({ u, y, far: Math.abs(i - 6) / 12 * (r.u1 - r.u0) + Math.abs(j - 6) / 12 * (r.y1 - r.y0) });
    }
    return spots.sort((a, b) => a.far - b.far)[0] || null;
}

/** Miejsca podziału łańcucha od 0 do end; bliższe niż 1 cm zlewają się, więc suma odcinków to zawsze całość. */
function chainCuts(values, end) {
    const out = [0];
    for (const v of [...values].sort((a, b) => a - b)) if (v - out.at(-1) >= JOIN && end - v >= JOIN) out.push(v);
    return [...out, end];
}

/**
 * Widok jednej ściany z pokoju: { mark, length, height, items }. content (każde pole może być puste):
 * top: łamana [[u, y], ...] góry ściany albo height, drop: obniżenie sufitu, openings: [{ u0, u1, y0, y1, kind: 'WINDOW' | 'DOOR' | 'OPEN', mark? }],
 * fields: [{ u0, u1, y0, y1, fill, lines?, label }], pieces: [{ u0, u1, y0, y1, name, depth, lines? }] (mniejsza depth leży pod spodem),
 * points: [{ u, y, name, mark, w, h }], strips: [{ y0, y1, name }]. lines to odcinki [[u, y], [u, y]]. Wszystko jest przycięte do ściany.
 */
export function wallView(side, content = {}) {
    const { mark = '', length = 0 } = side || {}, data = content || {}, items = [];
    if (!(length > 0)) return { mark, length: 0, height: 0, items };
    const { segments, wall, ceiling } = topSegments(data, length);
    const below = segments.flatMap(s => { // góra widocznej części: ściana albo sufit podwieszany
        const cross = (s.y0 - ceiling) * (s.y1 - ceiling) < 0 ? s.u0 + (ceiling - s.y0) * (s.u1 - s.u0) / (s.y1 - s.y0) : null, y = u => Math.min(ceiling, s.y0 + (s.y1 - s.y0) * (u - s.u0) / (s.u1 - s.u0));
        const us = cross === null ? [s.u0, s.u1] : [s.u0, cross, s.u1];
        return us.slice(1).map((u, i) => ({ u0: us[i], y0: y(us[i]), u1: u, y1: y(u) }));
    });
    const whole = { u0: 0, u1: length, y0: 0, y1: wall }, fit = r => onWall(r, length, wall);
    const area = (r, extra) => { const polygons = underTop(below, r); if (polygons.length) items.push({ type: 'area', polygons, ...extra }); };
    const lines = (found, extra) => { if (found.length) items.push({ type: 'lines', lines: found, ...extra }); };
    const openings = list(data.openings).map(fit).filter(Boolean), pieces = list(data.pieces).map(fit).filter(Boolean).sort((a, b) => (a.depth || 0) - (b.depth || 0)), fields = list(data.fields).map(fit).filter(Boolean);

    items.push({ type: 'area', polygons: underTop(segments, whole), fill: ceiling < wall ? '#eceef1' : PAPER });
    if (ceiling < wall) area(whole, { fill: PAPER });
    for (const f of fields) {
        area(f, { fill: f.fill || '#eef0f2', color: GREY, width: 0.13 });
        lines(clipLines(f.lines, f, below, openings), { color: '#9aa1ab', width: 0.08 });
    }
    fields.forEach((f, i) => {
        const spot = f.label && labelSpot(f, [...fields.slice(i + 1), ...openings, ...pieces], below);
        if (spot) items.push({ type: 'text', x: spot.u, y: -spot.y, rows: [String(f.label)], size: 2, color: GREY, maxWidth: f.u1 - f.u0 });
    });
    for (const o of openings) {
        area(o, { fill: o.kind === 'WINDOW' ? '#e6f1f8' : o.kind === 'DOOR' ? '#f4f1ec' : PAPER, color: INK, width: 0.25 });
        const edge = Math.min(0.06, (o.u1 - o.u0) / 5, (o.y1 - o.y0) / 5), inner = { u0: o.u0 + edge, u1: o.u1 - edge, y0: o.kind === 'DOOR' ? o.y0 : o.y0 + edge, y1: o.y1 - edge };
        if (o.kind === 'OPEN') lines(clipLines([[[o.u0, o.y0], [o.u1, o.y1]], [[o.u0, o.y1], [o.u1, o.y0]]], o, below), { color: GREY, width: 0.1, dash: [1.5, 1] });
        else { const frame = underTop(below, inner); if (frame.length) items.push({ type: 'lines', lines: frame, closed: true, color: GREY, width: 0.13 }); }
        const spot = o.mark && labelSpot(o, pieces, below);
        if (spot) items.push({ type: 'text', x: spot.u, y: -spot.y, rows: [String(o.mark)], size: 2.2, bold: true, maxWidth: o.u1 - o.u0 });
    }
    for (const raw of list(data.strips)) {
        const s = fit({ ...raw, u0: 0, u1: length });
        if (!s) continue;
        const gaps = openings.filter(o => o.y0 < s.y1 && o.y1 > s.y0), cuts = [0, length, ...gaps.flatMap(o => [o.u0, o.u1])].sort((a, b) => a - b);
        const runs = cuts.slice(1).map((u, i) => ({ ...s, u0: cuts[i], u1: u })).filter(r => r.u1 - r.u0 > 1e-4 && !gaps.some(o => (r.u0 + r.u1) / 2 > o.u0 && (r.u0 + r.u1) / 2 < o.u1));
        const polygons = runs.flatMap(r => underTop(below, r));
        if (polygons.length) items.push({ type: 'area', polygons, fill: '#f7f7f5', color: GREY, width: 0.13 });
    }
    pieces.forEach((p, i) => { // z tyłu do przodu: bliższy mebel zakrywa dalszy razem z podpisem
        area(p, { fill: '#fbfaf8', color: INK, width: 0.18 });
        lines(clipLines(p.lines, p, below), { color: GREY, width: 0.1 });
        const spot = p.name && labelSpot(p, pieces.slice(i + 1), below);
        if (spot) items.push({ type: 'text', x: spot.u, y: -spot.y, rows: [String(p.name)], size: 2, maxWidth: p.u1 - p.u0 });
    });

    // Punkty: znak w prawdziwej wielkości i opis z wysokością od podłogi oraz odległością od bliższego narożnika (L albo P)
    const points = list(data.points).filter(p => p && Number.isFinite(p.u) && Number.isFinite(p.y) && p.u >= 0 && p.u <= length && p.y >= 0 && p.y <= topAt(segments, p.u) + EPS)
        .map(p => ({ ...p, w: p.w > 0 ? p.w : 0.08, h: p.h > 0 ? p.h : 0.08 })).sort((a, b) => a.u - b.u || a.y - b.y), groups = [];
    for (const p of points) {
        area({ u0: Math.max(0, p.u - p.w / 2), u1: Math.min(length, p.u + p.w / 2), y0: Math.max(0, p.y - p.h / 2), y1: p.y + p.h / 2 }, { fill: '#ffe8cc', color: INK, width: 0.18 });
        const near = groups.find(g => Math.abs(g.at(-1).y - p.y) < JOIN && p.u - g.at(-1).u - (p.w + g.at(-1).w) / 2 < FRAME_REACH);
        if (near) near.push(p); else groups.push([p]);
    }
    for (const g of groups) {
        const isRight = g.at(-1).u > length * 0.6, p = isRight ? g[0] : g.at(-1);
        const rows = g.map(q => `${q.mark || q.name || ''} h ${comma(q.y)} ${q.u <= length / 2 ? `L ${comma(q.u)}` : `P ${comma(length - q.u)}`}`.trim());
        items.push({ type: 'text', x: p.u + (isRight ? -1 : 1) * p.w / 2, y: -p.y, rows, size: 1.7, anchor: isRight ? 'end' : 'start', shift: [isRight ? -1 : 1, 0] });
    }
    items.push({ type: 'lines', lines: underTop(segments, whole), closed: true, color: INK, width: 0.35 });
    if (ceiling < wall) lines(clipLine([[0, ceiling], [length, ceiling]], whole, segments), { color: INK, width: 0.18, dash: [2, 1] });

    const dimension = (a, b, offsetMm) => items.push({ type: 'dimension', a, b, offsetMm, label: comma(Math.hypot(b[0] - a[0], b[1] - a[1])) });
    const across = chainCuts([...openings, ...pieces.filter(p => p.y0 < STANDING)].flatMap(r => [r.u0, r.u1]), length);
    if (across.length > 2) across.slice(1).forEach((u, i) => dimension([across[i], 0], [u, 0], FIRST));
    dimension([0, 0], [length, 0], SECOND);
    const left = topAt(segments, 0), right = topAt(segments, length), isSloped = segments.some(s => Math.abs(s.y0 - wall) > JOIN || Math.abs(s.y1 - wall) > JOIN);
    const up = chainCuts([...openings, ...fields].flatMap(r => [r.y0, r.y1]).concat(ceiling, isSloped ? right : []), wall);
    if (up.length > 2) up.slice(1).forEach((y, i) => dimension([length, -up[i] || 0], [length, -y], HEIGHTS));
    dimension([length, 0], [length, -wall], TOTAL);
    if (isSloped && left >= JOIN) dimension([0, 0], [0, -left], -HEIGHTS);
    return { mark, length, height: wall, items };
}

// ---- Arkusz ----

function moved(item, dx, dy) {
    const p = ([x, y]) => [x + dx, y + dy];
    if (item.type === 'lines') return { ...item, lines: item.lines.map(l => l.map(p)) };
    if (item.type === 'area') return { ...item, polygons: item.polygons.map(l => l.map(p)) };
    if (item.type === 'dimension') return { ...item, a: p(item.a), b: p(item.b) };
    return { ...item, x: item.x + dx, y: item.y + dy, ...(item.arrow && { arrow: p(item.arrow) }) };
}

/** Podział widoków na rzędy i strony w danej skali; fits mówi, czy każdy widok sam mieści się na stronie. */
function layout(views, scale, width, height) {
    const mm = v => v * 1000 / scale, cells = views.map(view => ({ view, w: Math.max(MIN_CELL, PAD.left + mm(view.length) + PAD.right), h: PAD.top + mm(view.height) + PAD.bottom })), pages = [];
    let fits = true;
    for (const cell of cells) {
        if (cell.w > width + 0.01 || cell.h > height + 0.01) fits = false;
        const page = pages.at(-1), row = page?.at(-1), used = page?.slice(0, -1).reduce((s, r) => s + r.h, 0) || 0;
        if (row && row.w + cell.w <= width + 0.01 && used + Math.max(row.h, cell.h) <= height + 0.01) { row.cells.push(cell); row.w += cell.w; row.h = Math.max(row.h, cell.h); }
        else if (row && used + row.h + cell.h <= height + 0.01) page.push({ cells: [cell], w: cell.w, h: cell.h });
        else pages.push([{ cells: [cell], w: cell.w, h: cell.h }]);
    }
    return { pages, fits };
}

/** Elementy jednej strony w metrach; pierwszy widok zaczyna się w (0, y), a pad to miejsce na wymiary i podpisy. */
function pageItems(rows, scale) {
    const m = v => v * scale / 1000, items = [];
    let y = 0, right = 0, bottom = 0;
    for (const row of rows) {
        const tallest = Math.max(...row.cells.map(c => c.view.height)), floor = y + tallest;
        let x = 0;
        for (const { view, w } of row.cells) {
            items.push(...view.items.map(i => moved(i, x, floor)));
            items.push({ type: 'text', x, y: floor, rows: [`Ściana ${view.mark}, ${comma(view.length)} m`], size: 3, bold: true, anchor: 'start', shift: [0, CAPTION_AT] });
            right = Math.max(right, x + view.length);
            x += m(w);
        }
        bottom = floor;
        y += m(row.h);
    }
    const widest = Math.max(0, ...rows.map(r => r.w));
    return { items, rows: rows.map(r => r.cells.map(c => c.view.mark)), pad: { ...PAD, right: Math.max(PAD.right, widest - PAD.left - right * 1000 / scale) }, height: bottom };
}

/**
 * Widoki ścian obok siebie w rzędach we wspólnej skali, w polu width × height mm:
 * { title, scale, fits, items, rows, pad, pages: [{ items, rows, pad }] }. items, rows i pad należą do pierwszej strony, pages to wszystkie.
 * scale null = największa z 1:20, 1:25 i 1:50, w której wszystko mieści się na jednej stronie, a gdy żadna nie wystarcza, 1:50 na kilku.
 */
export function roomSheet(views, { room = '', scale = null, width = 277, height = 160 } = {}) {
    const shown = list(views).filter(v => v && v.length > 0), title = room ? `Ściany: ${room}` : 'Ściany pokoju';
    if (!shown.length) return { title, scale: scale || SCALES.at(-1), fits: true, items: [], rows: [], pad: { ...PAD }, pages: [] };
    const chosen = scale || SCALES.find(s => { const { pages, fits } = layout(shown, s, width, height); return fits && pages.length === 1; }) || SCALES.at(-1);
    const { pages, fits } = layout(shown, chosen, width, height), done = pages.map(p => { const { items, rows, pad } = pageItems(p, chosen); return { items, rows, pad }; });
    return { title, scale: chosen, fits, ...done[0], pages: done };
}
