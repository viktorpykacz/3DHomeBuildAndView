// Rysunek do wydruku: elementy w metrach zamieniane na arkusz SVG w skali.
// Czyste funkcje bez DOM i Three.js (testy: tests/drawing.test.mjs).
//
// Punkty rysunku to [x, y] w metrach, y w dół arkusza (rzut: x i z budynku, przekrój: u i -wysokość).
// Grubości linii, wielkości liter i odsunięcia wymiarów są w milimetrach na papierze, niezależnie od skali.
//
// Elementy:
//   { type: 'lines', lines: [[[x, y], ...], ...], width, color, dash, closed }
//   { type: 'area', polygons: [[[x, y], ...], ...], fill, color, width, opacity }
//   { type: 'walls', groups: [{ fill, polygons }], width }   wspólny obrys stykających się ścian
//   { type: 'text', x, y, rows, size, color, angle, anchor, bold, maxWidth, shift: [mm, mm], arrow: [x, y] }
//   { type: 'dimension', a, b, offset, offsetMm, label }     odsunięcie w metrach albo w milimetrach
//   { type: 'image', x, y, width, height, href, opacity }

import { facePoint } from './roof.js';
import { noteLeader } from './notes.js';
import { polygonContains } from './rooms.js';

export const FORMATS = { A4: [297, 210], A3: [420, 297] };
export const SCALES = [50, 100, 200];
export const NOTE = 'Rysunek pomocniczy, nie zastępuje projektu budowlanego';
const MARGIN = 10, STRIP = 17; // mm: ramka od krawędzi kartki i tabelka na dole
const LEGEND_WIDTH = 52;
const INK = '#1b1f27';

const num = v => String(Math.round(v * 1000) / 1000 || 0);
const escapeXml = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const comma = (v, digits = 2) => v.toFixed(digits).replace('.', ',');
const textWidth = (text, size) => text.length * size * 0.54;

// ---- Arkusz ----

/** Wymiary kartki i pola rysunku w mm. */
export function sheetSize(format, isPortrait = false, hasLegend = false) {
    const [long, short] = FORMATS[format], [width, height] = isPortrait ? [short, long] : [long, short];
    return { width, height, area: { x: MARGIN, y: MARGIN, w: width - 2 * MARGIN - (hasLegend ? LEGEND_WIDTH : 0), h: height - 2 * MARGIN - STRIP } };
}

/** Prostokąt zajęty przez elementy w metrach, bez elementów z framing: false (są rysowane, ale nie wyznaczają kadru), bez napisów (poza wskazywanym punktem arrow) i wymiarów odsuniętych w milimetrach, bo ich miejsce podaje pad. */
export function itemBounds(items) {
    const box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
    const add = ([x, y]) => {
        box.x0 = Math.min(box.x0, x);
        box.y0 = Math.min(box.y0, y);
        box.x1 = Math.max(box.x1, x);
        box.y1 = Math.max(box.y1, y);
    };
    for (const item of items) {
        if (item.framing === false) continue;
        if (item.type === 'lines') item.lines.flat().forEach(add);
        else if (item.type === 'area') item.polygons.flat().forEach(add);
        else if (item.type === 'walls') item.groups.flatMap(g => g.polygons).flat().forEach(add);
        else if (item.type === 'image') { add([item.x, item.y]); add([item.x + item.width, item.y + item.height]); }
        else if (item.type === 'text' && item.arrow) add(item.arrow);
        else if (item.type === 'dimension' && item.offsetMm === undefined) {
            const { a, b, offset = 0 } = item, length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = [-(b[1] - a[1]) / length * offset, (b[0] - a[0]) / length * offset];
            [a, b].forEach(p => { add(p); add([p[0] + n[0], p[1] + n[1]]); });
        }
    }
    return Number.isFinite(box.x0) ? box : { x0: 0, y0: 0, x1: 0, y1: 0 };
}

/** Miejsce potrzebne na papierze w mm; pad: { left, right, top, bottom } w mm. */
const neededSize = (bounds, pad, scale) => ({
    w: (bounds.x1 - bounds.x0) * 1000 / scale + pad.left + pad.right, h: (bounds.y1 - bounds.y0) * 1000 / scale + pad.top + pad.bottom
});

export function fitsSheet({ bounds, pad, hasLegend = false }, { scale, format, isPortrait = false }) {
    const { w, h } = neededSize(bounds, pad, scale), { area } = sheetSize(format, isPortrait, hasLegend);
    return w <= area.w + 0.01 && h <= area.h + 0.01;
}

/** Ustawienia, w których rysunki się mieszczą: najpierw ta sama skala, potem ten sam arkusz. */
export function suggestSheets(drawings, { scale, format, isPortrait = false }) {
    const fits = settings => drawings.every(d => fitsSheet(d, settings));
    const options = [
        ...[format, ...Object.keys(FORMATS)].flatMap(f => [isPortrait, !isPortrait].map(p => ({ scale, format: f, isPortrait: p }))),
        ...SCALES.filter(s => s > scale).flatMap(s => [isPortrait, !isPortrait].map(p => ({ scale: s, format, isPortrait: p }))),
        ...SCALES.filter(s => s > scale).flatMap(s => Object.keys(FORMATS).flatMap(f => [isPortrait, !isPortrait].map(p => ({ scale: s, format: f, isPortrait: p }))))
    ].filter(fits);
    const sameScale = options.find(o => o.scale === scale), smaller = options.find(o => o.scale !== scale);
    return [sameScale, smaller].filter(Boolean);
}

/** Arkusz bez skali: obrazy albo tabele. */
export const isPictureSheet = drawing => (Array.isArray(drawing.pictures) && drawing.pictures.length > 0) || Array.isArray(drawing.tables) || typeof drawing.figure === 'function';

/**
 * Arkusz SVG. drawing: { items, title, pad, legend: [{ lines, color, fill?, rows }] } albo { pictures: [{ href, aspect, caption }], title }, { tables } lub { figure: pole => svg }.
 * Jednostką rysunku jest milimetr, więc 5 m w skali 1:100 ma dokładnie 50 jednostek.
 */
export function buildSheet(drawing, { scale, format, isPortrait = false, project = '', date = '', north = null, id = 'arkusz', sheet = '' }) {
    if (isPictureSheet(drawing)) {
        const { pictures, tables, figure, title = '' } = drawing, { width, height, area } = sheetSize(format, isPortrait, false);
        const svg = [
            `<svg xmlns="http://www.w3.org/2000/svg" width="${width}mm" height="${height}mm" viewBox="0 0 ${width} ${height}" font-family="'Segoe UI', Arial, sans-serif">`,
            `<rect width="${width}" height="${height}" fill="#fff"/>`,
            `<clipPath id="${id}-pole"><rect x="${area.x}" y="${area.y}" width="${area.w}" height="${area.h}"/></clipPath>`,
            `<g clip-path="url(#${id}-pole)">${figure ? figure(area) : tables ? drawTables(tables, area) : drawPictures(pictures, area, isPortrait)}</g>`,
            titleStrip({ width, height, title, project, scale: null, format, date, north, sheet }),
            '</svg>'
        ].join('');
        return { svg, width, height, fits: true, place: null };
    }
    const { items, title, pad, legend = [] } = drawing, bounds = itemBounds(items), hasLegend = legend.length > 0;
    const { width, height, area } = sheetSize(format, isPortrait, hasLegend), need = neededSize(bounds, pad, scale), k = 1000 / scale;
    const place = {
        k, x: area.x + (area.w - need.w) / 2 + pad.left - bounds.x0 * k, y: area.y + (area.h - need.h) / 2 + pad.top - bounds.y0 * k
    };
    const svg = [
        `<svg xmlns="http://www.w3.org/2000/svg" width="${width}mm" height="${height}mm" viewBox="0 0 ${width} ${height}" font-family="'Segoe UI', Arial, sans-serif">`,
        `<rect width="${width}" height="${height}" fill="#fff"/>`,
        `<clipPath id="${id}-pole"><rect x="${area.x}" y="${area.y}" width="${area.w}" height="${area.h}"/></clipPath>`,
        `<g clip-path="url(#${id}-pole)" stroke-linecap="round" stroke-linejoin="round">${items.map(item => drawItem(item, place)).join('')}</g>`,
        hasLegend ? drawLegend(legend, area) : '',
        titleStrip({ width, height, title, project, scale, format, date, north, sheet }),
        '</svg>'
    ].join('');
    return { svg, width, height, fits: fitsSheet({ bounds, pad, hasLegend }, { scale, format, isPortrait }), place };
}

function titleStrip({ width, height, title, project, scale, format, date, north, sheet = '' }) {
    const x0 = MARGIN, x1 = width - MARGIN, y1 = height - MARGIN, y0 = y1 - STRIP;
    const line = (a, b, c, d, w = 0.18) => `<path d="M${num(a)} ${num(b)}L${num(c)} ${num(d)}" stroke="${INK}" stroke-width="${w}" fill="none"/>`;
    const label = (x, y, s, size, extra = '') => `<text x="${num(x)}" y="${num(y)}" font-size="${num(size)}" fill="${INK}"${extra}>${escapeXml(s)}</text>`;
    const right = x1 - 128, barX = right + 27;
    const shrink = (s, size, room) => Math.max(size * 0.5, Math.min(size, size * room / textWidth(s, size)));
    // Podziałka ma okrągłą długość i około 5 cm na papierze
    let bar = '', marks = '';
    if (scale !== null) {
        const meters = scale <= 25 ? 1 : scale <= 50 ? 2 : scale <= 100 ? 5 : 10, unit = meters / 5 * 1000 / scale, barY = y0 + 5.2;
        bar = Array.from({ length: 5 }, (_, i) =>
            `<rect x="${num(barX + i * unit)}" y="${num(barY)}" width="${num(unit)}" height="1.2" fill="${i % 2 ? '#fff' : INK}" stroke="${INK}" stroke-width="0.12"/>`).join('');
        marks = [0, meters / 2, meters].map(m => label(barX + m * 1000 / scale, barY - 0.9, comma(m, Number.isInteger(m) ? 0 : 1) + (m === meters ? ' m' : ''), 2.1, ' text-anchor="middle"')).join('');
    }
    const compass = north === null ? '' : `<g transform="translate(${num(x1 - 8)} ${num(y0 + STRIP / 2 + 1)}) rotate(${num(north)})">`
        + `<circle r="5" fill="none" stroke="${INK}" stroke-width="0.18"/><path d="M0 -5L1.7 2.6L0 1.4L-1.7 2.6Z" fill="${INK}"/>`
        + `<text y="-5.5" font-size="2.4" text-anchor="middle" fill="${INK}">N</text></g>`;
    return [
        `<rect x="${x0}" y="${MARGIN}" width="${num(x1 - x0)}" height="${num(y1 - MARGIN)}" fill="none" stroke="${INK}" stroke-width="0.35"/>`,
        line(x0, y0, x1, y0, 0.35), line(right, y0, right, y1),
        label(x0 + 3, y0 + 7, title, shrink(title, 4.6, right - x0 - 6), ' font-weight="600"'),
        label(x0 + 3, y0 + 12.8, project, shrink(project, 3.2, right - x0 - 6)),
        label(right + 3, y0 + 6.2, scale === null ? 'bez skali' : `1:${scale}`, 4.4, ' font-weight="600"'), bar, marks,
        label(right + 88, y0 + 6.2, date, 3), label(right + 109, y0 + 6.2, format, 3),
        label(right + 3, y0 + 13.4, NOTE, 2.7), sheet ? label(right - 3, y0 + 12.8, `arkusz ${sheet}`, 3, ' text-anchor="end"') : '', compass
    ].join('');
}

function drawLegend(legend, area) {
    const x = area.x + area.w + 3, step = Math.min(8.5, (area.h - 14) / legend.length);
    const size = Math.min(2.4, (step - 0.6) / 2.4, ...legend.flatMap(l => l.rows).map(t => 38 / (t.length * 0.54)));
    const entries = legend.map(({ lines, color, fill = 'none', rows }, i) => {
        const y = area.y + 12 + (i + 0.5) * step, all = lines.flat(), us = all.map(p => p[0]), vs = all.map(p => p[1]);
        const w = Math.max(...us) - Math.min(...us), h = Math.max(...vs) - Math.min(...vs), k = Math.min(10, 8 / Math.max(w, 0.01), (step - 1.5) / Math.max(h, 0.01));
        const cx = (Math.max(...us) + Math.min(...us)) / 2, cy = (Math.max(...vs) + Math.min(...vs)) / 2;
        const d = lines.map(l => l.map(([u, v], j) => `${j ? 'L' : 'M'}${num(x + 5 + (u - cx) * k)} ${num(y + (cy - v) * k)}`).join('')).join('');
        return `<path d="${d}" stroke="${color}" stroke-width="0.3" fill="${fill}" stroke-linejoin="round"/>`
            + rows.map((row, j) => `<text x="${num(x + 12)}" y="${num(y + size * (0.35 + (j - (rows.length - 1) / 2) * 1.2))}" font-size="${num(size)}" fill="${INK}">${escapeXml(row)}</text>`).join('');
    });
    return `<text x="${num(x)}" y="${num(area.y + 7)}" font-size="3.2" font-weight="600" fill="${INK}">Legenda</text>${entries.join('')}`;
}

/**
 * Tabele jedna pod drugą: [{ title, columns: [{ name, width }], rows: [[tekst]] }]; szerokości kolumn są względne.
 * Wiersze maleją, żeby wszystko zmieściło się w polu; czego nie da się zmieścić, kończy dopisek.
 */
export function drawTables(tables, area) {
    const gap = 5, titleH = 6, total = tables.reduce((s, t) => s + t.rows.length + 1, 0) || 1;
    const rowH = Math.max(3.2, Math.min(6.5, (area.h - 4 - tables.length * (titleH + gap)) / total)), size = Math.min(3, rowH * 0.55);
    let y = area.y + 4, out = '';
    const text = (x, yy, s, extra = '') => `<text x="${num(x)}" y="${num(yy)}" font-size="${num(size)}" fill="${INK}"${extra}>${escapeXml(s)}</text>`;
    for (const { title = '', columns, rows } of tables) {
        if (y + titleH + rowH * 2 > area.y + area.h) break;
        const x0 = area.x + 4, w = area.w - 8, unit = w / columns.reduce((s, c) => s + c.width, 0);
        out += `<text x="${num(x0)}" y="${num(y + 4)}" font-size="3.6" font-weight="600" fill="${INK}">${escapeXml(title)}</text>`;
        y += titleH;
        const fit = Math.max(0, Math.min(rows.length, Math.floor((area.y + area.h - y) / rowH) - 1));
        const shown = fit < rows.length ? rows.slice(0, Math.max(0, fit - 1)) : rows;
        const lines = [];
        [columns.map(c => c.name), ...shown].forEach((row, r) => {
            let x = x0;
            row.forEach((cell, i) => {
                const cw = columns[i].width * unit, s = String(cell ?? ''), room = Math.floor((cw - 2) / (size * 0.54));
                out += text(x + 1, y + rowH * 0.7, s.length > room ? `${s.slice(0, Math.max(1, room - 1))}…` : s, r === 0 ? ' font-weight="600"' : '');
                x += cw;
            });
            y += rowH;
            lines.push(y);
        });
        if (shown.length < rows.length) { out += text(x0 + 1, y + rowH * 0.7, `… i ${rows.length - shown.length} dalszych wierszy (większy format kartki)`); y += rowH; }
        const top = lines[0] - rowH;
        out += `<rect x="${num(x0)}" y="${num(top)}" width="${num(w)}" height="${num(lines.at(-1) - top)}" fill="none" stroke="${INK}" stroke-width="0.25"/>`;
        out += lines.slice(0, -1).map((ly, i) => `<path d="M${num(x0)} ${num(ly)}H${num(x0 + w)}" stroke="${INK}" stroke-width="${i === 0 ? 0.25 : 0.1}"/>`).join('');
        let x = x0;
        out += columns.slice(0, -1).map(c => { x += c.width * unit; return `<path d="M${num(x)} ${num(top)}V${num(lines.at(-1))}" stroke="${INK}" stroke-width="0.1"/>`; }).join('');
        y += gap;
    }
    return out;
}

function drawPictures(pictures, area, isPortrait) {
    const gap = 4, captionSpace = 6, n = pictures.length;
    const cols = n === 1 ? 1 : n === 2 && isPortrait ? 1 : Math.ceil(Math.sqrt(n)), rows = Math.ceil(n / cols);
    const cellW = (area.w - (cols + 1) * gap) / cols, cellH = (area.h - (rows + 1) * gap) / rows, boxH = cellH - captionSpace;
    return pictures.map(({ href = '', aspect = 1, caption = '' }, i) => {
        const cellX = area.x + gap + (i % cols) * (cellW + gap), cellY = area.y + gap + Math.floor(i / cols) * (cellH + gap);
        const w = Math.min(cellW, boxH * aspect), h = w / aspect;
        const x = cellX + (cellW - w) / 2, y = cellY + (boxH - h) / 2;
        return `<image x="${num(x)}" y="${num(y)}" width="${num(w)}" height="${num(h)}" href="${escapeXml(href)}" preserveAspectRatio="none"/>`
            + `<rect x="${num(x)}" y="${num(y)}" width="${num(w)}" height="${num(h)}" fill="none" stroke="${INK}" stroke-width="0.18"/>`
            + (caption !== '' ? `<text x="${num(cellX + cellW / 2)}" y="${num(y + h + 4.2)}" font-size="3" text-anchor="middle" fill="${INK}">${escapeXml(caption)}</text>` : '');
    }).join('');
}

// ---- Elementy ----

function drawItem(item, { k, x: ox, y: oy }) {
    const at = ([x, y]) => `${num(ox + x * k)} ${num(oy + y * k)}`;
    const path = (line, closed) => `M${line.map(at).join('L')}${closed ? 'Z' : ''}`;
    const { color = INK, width = 0.18 } = item;
    if (item.type === 'lines') {
        if (!item.lines.length) return '';
        const dash = item.dash ? ` stroke-dasharray="${item.dash.join(' ')}"` : '';
        return `<path d="${item.lines.map(l => path(l, item.closed)).join('')}" fill="none" stroke="${color}" stroke-width="${width}"${dash}/>`;
    }
    if (item.type === 'area') {
        const stroke = item.color ? `stroke="${item.color}" stroke-width="${width}"` : 'stroke="none"';
        return item.polygons.length ? `<path d="${item.polygons.map(p => path(p, true)).join('')}" fill="${item.fill}" ${stroke}${item.opacity ? ` fill-opacity="${item.opacity}"` : ''}/>` : '';
    }
    if (item.type === 'walls') {
        // Obrys pod wypełnieniem: linie między stykającymi się ścianami znikają
        const all = item.groups.flatMap(g => g.polygons);
        return !all.length ? '' : `<path d="${all.map(p => path(p, true)).join('')}" fill="${INK}" stroke="${color}" stroke-width="${num(width * 2)}" stroke-linejoin="miter" stroke-miterlimit="1.5"/>`
            + item.groups.map(g => g.polygons.length ? `<path d="${g.polygons.map(p => path(p, true)).join('')}" fill="${g.fill}" stroke="${g.fill}" stroke-width="0.04" stroke-linejoin="miter"/>` : '').join('');
    }
    if (item.type === 'text') return drawText(item, ox + item.x * k, oy + item.y * k, k, ox, oy);
    if (item.type === 'dimension') return drawDimension(item, k, ox, oy);
    if (item.type === 'image') {
        const opacity = item.opacity ?? 1;
        return `<image x="${num(ox + item.x * k)}" y="${num(oy + item.y * k)}" width="${num(item.width * k)}" height="${num(item.height * k)}" href="${escapeXml(item.href)}" preserveAspectRatio="none"${opacity === 1 ? '' : ` opacity="${num(opacity)}"`}/>`;
    }
    return '';
}

function drawText({ rows, size = 2.4, color = INK, angle = 0, anchor = 'middle', bold = false, maxWidth = null, shift = [0, 0], halo = true, arrow = null }, x, y, k, ox = 0, oy = 0) {
    const longest = rows.length ? Math.max(...rows.map(r => textWidth(r, size))) : 0;
    const real = maxWidth === null ? size : Math.max(1.3, Math.min(size, size * maxWidth * k / longest)), step = real * 1.25;
    const first = -(rows.length - 1) * step / 2 + real * 0.35;
    const outline = halo ? ' stroke="#fff" stroke-width="0.6" paint-order="stroke"' : '';
    const turn = angle ? ` transform="rotate(${num(angle)} ${num(x)} ${num(y)})"` : '';
    let leader = '';
    if (arrow) {
        const box = {
            width: (rows.length ? Math.max(...rows.map(r => textWidth(r, real))) : 0) + 1.6,
            height: (rows.length ? real + (rows.length - 1) * step : 0) + 1.6
        };
        const shape = noteLeader([x + shift[0], y + shift[1]], box, [ox + arrow[0] * k, oy + arrow[1] * k], 2);
        if (shape) {
            const pt = ([px, py]) => `${num(px)} ${num(py)}`;
            leader = `<path d="M${shape.line.map(pt).join('L')}" fill="none" stroke="${color}" stroke-width="0.18"/>`
                + `<path d="M${shape.head.map(pt).join('L')}Z" fill="${color}"/>`;
        }
    }
    return `${leader}<g${turn} font-size="${num(real)}" fill="${color}" text-anchor="${anchor}"${outline}>${rows.map((row, i) =>
        `<text x="${num(x + shift[0])}" y="${num(y + shift[1] + first + i * step)}"${bold && i === 0 ? ' font-weight="600"' : ''}>${escapeXml(row)}</text>`).join('')}</g>`;
}

function drawDimension({ a, b, offset = 0, offsetMm = null, label = null, color = INK }, k, ox, oy) {
    const p = [ox + a[0] * k, oy + a[1] * k], q = [ox + b[0] * k, oy + b[1] * k], length = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (length < 0.01) return '';
    const u = [(q[0] - p[0]) / length, (q[1] - p[1]) / length], n = [-u[1], u[0]], out = offsetMm ?? offset * k;
    const at = (base, along, away) => `${num(base[0] + u[0] * along + n[0] * away)} ${num(base[1] + u[1] * along + n[1] * away)}`;
    const side = out < 0 ? -1 : 1, stub = offsetMm === null ? 0 : out - side * 2.5; // łańcuch wymiarów nie ciągnie linii przez cały rysunek
    const lines = [[at(p, 0, out), at(q, 0, out)], [at(p, -0.7, out - 0.7), at(p, 0.7, out + 0.7)], [at(q, -0.7, out - 0.7), at(q, 0.7, out + 0.7)]];
    if (Math.abs(out) > 0.5) lines.push([at(p, 0, stub), at(p, 0, out + side)], [at(q, 0, stub), at(q, 0, out + side)]);
    // Napis czyta się od dołu albo od prawej strony kartki
    let angle = Math.atan2(u[1], u[0]) * 180 / Math.PI;
    if (angle >= 90 - 1e-6) angle -= 180;
    else if (angle < -90 - 1e-6) angle += 180;
    const mid = at([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], 0, out).split(' ').map(Number), text = label ?? comma(length / k);
    const size = Math.max(1.4, Math.min(2.3, 2.3 * (length - 0.6) / textWidth(text, 2.3)));
    return `<path d="${lines.map(([s, e]) => `M${s}L${e}`).join('')}" fill="none" stroke="${color}" stroke-width="0.13"/>`
        + `<text x="${num(mid[0])}" y="${num(mid[1] - 0.7)}" transform="rotate(${num(angle)} ${num(mid[0])} ${num(mid[1])})" font-size="${num(size)}" fill="${color}" text-anchor="middle" stroke="#fff" stroke-width="0.5" paint-order="stroke">${escapeXml(text)}</text>`;
}

// ---- Rzut ----

/** Części ściany między otworami jako wielokąty; miter to narożniki lic z solveWallMiters. */
export function wallPolygons(wall, miter, openings = wall.openings || []) {
    const axis = [wall.start, wall.end], length = Math.hypot(wall.end.x - wall.start.x, wall.end.z - wall.start.z);
    const gaps = openings.map(o => [Math.max(0, (o.dist - o.width / 2) / length), Math.min(1, (o.dist + o.width / 2) / length)]).sort((a, b) => a[0] - b[0]);
    const polygons = [];
    let from = -1; // poza końcem osi facePoint zostaje w narożniku lica
    for (const [a, b] of [...gaps, [2, 2]]) {
        if (a > from && !(from < 0 && a <= 0) && !(a > 1 && from >= 1)) {
            const face = (line, t) => { const p = facePoint(line, axis, t); return [p.x, p.z]; };
            const left = [miter.startLeft, miter.endLeft], right = [miter.startRight, miter.endRight];
            polygons.push([face(left, from), face(left, a), face(right, a), face(right, from)]);
        }
        from = Math.max(from, b);
    }
    return polygons;
}

/**
 * Warstwy ściany na rzucie: dla każdej warstwy lista wielokątów między licami, z przerwami na otwory.
 * fractions: granice warstw od lica lewego (0) do prawego (1), np. [0, 0.04, 0.6, 1]; narożniki idą za ukosami lic.
 */
export function wallLayerPolygons(wall, miter, openings, fractions) {
    const pieces = wallPolygons(wall, miter, openings), lerp = (p, q, f) => [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f];
    return fractions.slice(1).map((f1, i) => {
        const f0 = fractions[i];
        // Wielokąt części: [lewe od, lewe do, prawe do, prawe od]
        return pieces.map(([l0, l1, r1, r0]) => [lerp(l0, r0, f0), lerp(l1, r1, f0), lerp(l1, r1, f1), lerp(l0, r0, f1)]);
    });
}

/**
 * Symbol otworu. Układ lokalny: u wzdłuż ściany, v wzdłuż jej normalnej.
 * kind: WINDOW, DOOR, DOUBLE_DOOR, SLIDE_DOOR, BALCONY, SLIDING, HS, GARAGE_DOOR, OPEN; swing (1/-1) to strona otwierania (HS: strona pokoju), hinge (1/-1) strona zawiasów (HS: ruchomego skrzydła).
 */
export function openingItems({ x, z, dir, normal, width, thickness, kind, hinge = -1, swing = -1, moving = null }, color = INK) {
    const at = (u, v) => [x + dir.x * u + normal.x * v, z + dir.z * u + normal.z * v], half = width / 2, t = thickness / 2;
    const thin = [], bold = [], dashed = [];
    const leaf = (h, w) => {
        const start = h * half, steps = 14;
        bold.push([at(start, swing * t), at(start, swing * (t + w))]);
        thin.push(Array.from({ length: steps + 1 }, (_, i) => {
            const a = Math.PI / 2 * i / steps;
            return at(start - h * w * Math.sin(a), swing * (t + w * Math.cos(a)));
        }));
    };
    if (kind === 'DOOR') leaf(hinge, width);
    else if (kind === 'DOUBLE_DOOR') {
        leaf(-1, half);
        leaf(1, half);
    } else if (kind === 'SLIDE_DOOR') {
        const v = swing * (t + 0.04);
        thin.push([at(-half, -t), at(-half, t)], [at(half, -t), at(half, t)]);
        bold.push([at(0, v), at(-hinge * width, v)]);
    } else if (kind === 'GARAGE_DOOR') {
        bold.push([at(-half, -swing * t * 0.5), at(half, -swing * t * 0.5)]);
        dashed.push([at(-half, swing * t), at(-half, swing * (t + 2.4)), at(half, swing * (t + 2.4)), at(half, swing * t)]);
    } else if (kind !== 'OPEN') {
        thin.push([at(-half, t), at(half, t)], [at(-half, -t), at(half, -t)]);
        if (kind === 'SLIDING') bold.push([at(hinge * half, -0.03), at(-hinge * 0.04, -0.03)], [at(hinge * 0.04, 0.03), at(-hinge * half, 0.03)]);
        else if (kind === 'HS') {
            bold.push([at(hinge * half, swing * 0.03), at(-hinge * 0.04, swing * 0.03)], [at(hinge * 0.04, -swing * 0.03), at(-hinge * half, -swing * 0.03)]);
            const v = swing * (t + 0.12), tip = hinge * half * 0.15; // strzałka: ruchome skrzydło jedzie za stałe
            thin.push([at(hinge * half * 0.85, v), at(tip, v), at(tip + hinge * 0.12, v + 0.05), at(tip, v), at(tip + hinge * 0.12, v - 0.05)]);
            thin.push([at(-hinge * half / 2, -0.09), at(-hinge * half / 2, 0.09)]); // kreska w poprzek: skrzydło stałe
        }
        else thin.push([at(-half, 0.025), at(half, 0.025)], [at(-half, -0.025), at(half, -0.025)]);
        if (kind === 'BALCONY') (moving === null ? [hinge] : [moving]).forEach(h => leaf(h, moving === null ? width : half));
    }
    return [
        { type: 'lines', lines: thin, width: 0.15, color }, { type: 'lines', lines: bold, width: 0.3, color },
        { type: 'lines', lines: dashed, width: 0.13, color, dash: [1.2, 0.8] }
    ].filter(i => i.lines.length);
}

/** Otoczka wypukła punktów [x, y]. */
export function convexHull(points) {
    const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]).filter((p, i, all) => !i || Math.hypot(p[0] - all[i - 1][0], p[1] - all[i - 1][1]) > 1e-5);
    if (sorted.length < 3) return sorted;
    const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const half = list => list.reduce((h, p) => {
        while (h.length > 1 && cross(h[h.length - 2], h[h.length - 1], p) <= 1e-9) h.pop();
        h.push(p);
        return h;
    }, []);
    const low = half(sorted), high = half(sorted.reverse());
    return [...low.slice(0, -1), ...high.slice(0, -1)];
}

/** Widok mebla z góry: bryły { points: [[x, z], ...], top, bottom, isGlass } malowane od najniższej. Wiszące tylko kreską przerywaną. */
export function furnitureItems(parts, color = '#5c636e') {
    const solids = parts.map(p => ({ ...p, hull: convexHull(p.points) })).filter(p => p.hull.length > 2).sort((a, b) => a.top - b.top);
    if (!solids.length) return [];
    if (Math.min(...solids.map(p => p.bottom)) > 1.2) {
        return [{ type: 'lines', lines: [convexHull(solids.flatMap(p => p.hull))], closed: true, width: 0.13, color, dash: [1, 0.7] }];
    }
    return solids.map(p => p.isGlass ? { type: 'lines', lines: [p.hull], closed: true, width: 0.1, color } : { type: 'area', polygons: [p.hull], fill: '#fff', color, width: 0.1 });
}

/**
 * Wymiary zewnętrzne: rzędy { points: [...], side } od najbliższego domu. Pierwszy rząd to otwory i narożniki, drugi narożniki, ostatni całość.
 * edges: krawędzie obrysu z floorFootprint, openings: [{ x, z, dir, normal, width, thickness }].
 * Obrys ukośnej ściany jest schodkowy, dlatego jej schodki są liczone jako jeden odcinek.
 */
export function outerChains(edges, openings, walls = []) {
    const chains = [], slanted = walls.filter(w => Math.abs(w.end.x - w.start.x) > 0.01 && Math.abs(w.end.z - w.start.z) > 0.01);
    const slantedAt = p => slanted.find(({ start, end, thickness }) => {
        const dx = end.x - start.x, dz = end.z - start.z, t = Math.max(0, Math.min(1, ((p.x - start.x) * dx + (p.z - start.z) * dz) / (dx * dx + dz * dz)));
        return Math.hypot(p.x - start.x - t * dx, p.z - start.z - t * dz) < thickness / 2 + 0.12;
    });
    for (const [side, along, across, sign] of [['N', 'x', 'z', -1], ['S', 'x', 'z', 1], ['W', 'z', 'x', -1], ['E', 'z', 'x', 1]]) {
        const own = edges.filter(e => e[`n${across}`] === sign).map(e => ({ from: e[`${along}0`], to: e[`${along}1`], level: e[`${across}0`] }));
        if (!own.length) continue;
        // Widać tylko krawędzie, przed którymi nie stoi inna część domu
        const cuts = [...new Set(own.flatMap(e => [e.from, e.to]))].sort((a, b) => a - b), seen = [];
        for (let i = 0; i + 1 < cuts.length; i++) {
            const mid = (cuts[i] + cuts[i + 1]) / 2, front = own.filter(e => e.from < mid && e.to > mid).sort((a, b) => (b.level - a.level) * sign)[0];
            if (!front) continue;
            const last = seen[seen.length - 1], wall = front.to - front.from < 0.5 ? slantedAt({ [along]: mid, [across]: front.level }) : undefined;
            if (last && (last.level === front.level || (wall && last.wall === wall)) && Math.abs(last.to - cuts[i]) < 1e-6) last.to = cuts[i + 1];
            else seen.push({ from: cuts[i], to: cuts[i + 1], level: front.level, wall });
        }
        const ends = merge(seen.flatMap(e => [e.from, e.to]));
        const holes = openings.filter(o => Math.abs(o.dir[across]) < 1e-6 && seen.some(e => o[along] > e.from && o[along] < e.to && Math.abs(o[across] + sign * o.thickness / 2 - e.level) < 0.08))
            .flatMap(o => [o[along] - o.width / 2, o[along] + o.width / 2]);
        const rows = [merge([...ends, ...holes]), ends, [ends[0], ends[ends.length - 1]]].filter((r, i, all) => i === all.length - 1 || r.length > all[i + 1].length);
        chains.push({ side, rows });
    }
    return chains;
}

const merge = values => [...values].sort((a, b) => a - b).filter((v, i, all) => !i || v - all[i - 1] > 0.02);

export const CHAIN_FIRST = 8, CHAIN_STEP = 6; // mm od rysunku do pierwszego rzędu i między rzędami

export function chainItems(chains, box) {
    return chains.flatMap(({ side, rows }) => rows.flatMap((points, row) => points.slice(1).map((to, i) => {
        const from = points[i], out = CHAIN_FIRST + row * CHAIN_STEP;
        // Normalna wymiaru to kierunek obrócony o 90° w prawo, więc znak zależy od strony
        if (side === 'N') return { type: 'dimension', a: [from, box.y0], b: [to, box.y0], offsetMm: -out };
        if (side === 'S') return { type: 'dimension', a: [from, box.y1], b: [to, box.y1], offsetMm: out };
        if (side === 'W') return { type: 'dimension', a: [box.x0, from], b: [box.x0, to], offsetMm: out };
        return { type: 'dimension', a: [box.x1, from], b: [box.x1, to], offsetMm: -out };
    })));
}

/** Miejsce w mm, którego potrzebują wymiary zewnętrzne z każdej strony. */
export function chainPad(chains, base = 3) {
    const size = side => {
        const rows = chains.find(c => c.side === side)?.rows.length || 0;
        return rows ? CHAIN_FIRST + (rows - 1) * CHAIN_STEP + 4 : base;
    };
    return { top: size('N'), bottom: size('S'), left: size('W'), right: size('E') };
}

const round3 = v => Math.round(v * 1000) / 1000 || 0;

/** Odcinki obrysu pokoju na prostej prostopadłej do `acrossIdx` na poziomie `level`. */
function outlineSpans(outline, alongIdx, acrossIdx, level) {
    const hits = [];
    for (let i = 0; i < outline.length; i++) {
        const p = outline[i], q = outline[(i + 1) % outline.length];
        if ((p[acrossIdx] > level) !== (q[acrossIdx] > level)) {
            hits.push(p[alongIdx] + (level - p[acrossIdx]) * (q[alongIdx] - p[alongIdx]) / (q[acrossIdx] - p[acrossIdx]));
        }
    }
    hits.sort((a, b) => a - b);
    const spans = [];
    for (let i = 0; i + 1 < hits.length; i += 2) spans.push([hits[i], hits[i + 1]]);
    return spans;
}

/** Przecięcie linii (z = level dla 'x', x = level dla 'z') z prostokątem ściany przedłużonym o pół grubości. */
function wallLineSpan(wall, axis, level) {
    const dx = wall.end.x - wall.start.x, dz = wall.end.z - wall.start.z, len = Math.hypot(dx, dz);
    if (len < 1e-6) return null;
    const ux = dx / len, uz = dz / len, half = wall.thickness / 2;
    const px = (axis === 'x' ? 0 : level) - wall.start.x, pz = (axis === 'x' ? level : 0) - wall.start.z;
    const lx = axis === 'x' ? 1 : 0, lz = axis === 'x' ? 0 : 1;
    let near = -Infinity, far = Infinity;
    for (const [pos, dir, lo, hi] of [
        [px * ux + pz * uz, lx * ux + lz * uz, -half, len + half],
        [pz * ux - px * uz, lz * ux - lx * uz, -half, half]
    ]) {
        if (Math.abs(dir) < 1e-9) {
            if (pos < lo || pos > hi) return null;
            continue;
        }
        const t0 = (lo - pos) / dir, t1 = (hi - pos) / dir;
        near = Math.max(near, Math.min(t0, t1));
        far = Math.min(far, Math.max(t0, t1));
    }
    return far - near > 1e-6 ? [near, far] : null;
}

/**
 * Łańcuchy wymiarów wewnętrznych pomieszczeń w świetle ścian: [{ axis: 'x' | 'z', a: { x, z }, b: { x, z } }].
 * Wybiera zachłannie najmniej linii pokrywających każdy pokój w obu kierunkach, z dala od środków pokoi.
 */
export function innerChains(walls, rooms) {
    if (!walls?.length || !rooms?.length) return [];
    const list = rooms.filter(r => r?.outline?.length >= 3);
    if (!list.length) return [];
    const boxes = list.map(({ outline }) => {
        const xs = outline.map(p => p[0]), zs = outline.map(p => p[1]);
        const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
        return { x: [x0, x1], z: [z0, z1], center: { x: (x0 + x1) / 2, z: (z0 + z1) / 2 } };
    });
    const out = [];

    for (const axis of ['x', 'z']) {
        const along = axis, across = axis === 'x' ? 'z' : 'x';
        const alongIdx = axis === 'x' ? 0 : 1, acrossIdx = axis === 'x' ? 1 : 0;
        const rawLevels = boxes.flatMap(b => {
            const [lo, hi] = b[across];
            return hi > lo ? [0.2, 0.3, 0.7, 0.8].map(f => lo + (hi - lo) * f) : [];
        }).sort((a, b) => a - b);
        const levels = rawLevels.filter((v, i) => !i || v - rawLevels[i - 1] > 1e-6);

        const parallelWalls = walls.filter(w => {
            const dAlong = w.end[along] - w.start[along], dAcross = w.end[across] - w.start[across];
            const len = Math.hypot(dAlong, dAcross);
            return len > 1e-6 && Math.abs(dAcross) <= 0.01 * len;
        });

        const candidates = [];
        for (const level of levels) {
            const passed = [];
            for (let i = 0; i < list.length; i++) {
                const spans = outlineSpans(list[i].outline, alongIdx, acrossIdx, level);
                if (spans.length) passed.push({ index: i, spans });
            }
            if (!passed.length) continue;

            const blocked = parallelWalls.some(w => {
                const half = w.thickness / 2, midAcross = (w.start[across] + w.end[across]) / 2;
                if (Math.abs(level - midAcross) > half + 0.05 + Math.abs(w.end[across] - w.start[across])) return false;
                const w0 = Math.min(w.start[along], w.end[along]), w1 = Math.max(w.start[along], w.end[along]);
                const dAlong = w.end[along] - w.start[along], dAcross = w.end[across] - w.start[across];
                return passed.some(({ index, spans }) => {
                    const low = outlineSpans(list[index].outline, alongIdx, acrossIdx, midAcross - half - 0.01);
                    const high = outlineSpans(list[index].outline, alongIdx, acrossIdx, midAcross + half + 0.01);
                    return [...spans, ...low, ...high].some(([s0, s1]) => {
                        const ov0 = Math.max(s0, w0), ov1 = Math.min(s1, w1);
                        if (ov1 - ov0 <= 0.02) return false;
                        const t = ((ov0 + ov1) / 2 - w.start[along]) / dAlong;
                        return Math.abs(level - (w.start[across] + t * dAcross)) <= half + 0.05 + 1e-9;
                    });
                });
            });
            if (blocked) continue;

            const wallSpans = walls.map(w => wallLineSpan(w, axis, level)).filter(Boolean).sort((a, b) => a[0] - b[0]);
            const merged = [];
            for (const [from, to] of wallSpans) {
                const last = merged[merged.length - 1];
                if (last && from <= last[1] + 1e-6) last[1] = Math.max(last[1], to);
                else merged.push([from, to]);
            }

            const segments = [];
            for (let i = 0; i + 1 < merged.length; i++) {
                const from = merged[i][1], to = merged[i + 1][0];
                if (to - from < 0.3 - 1e-6) continue;
                const mid = (from + to) / 2;
                const mx = axis === 'x' ? mid : level, mz = axis === 'x' ? level : mid;
                const room = list.findIndex(r => polygonContains(r.outline, mx, mz));
                if (room >= 0) segments.push({ from, to, room });
            }
            if (!segments.length) continue;

            const covered = [...new Set(segments.map(s => s.room))];
            const dists = passed.map(p => Math.abs(level - boxes[p.index].center[across]));
            const minDist = Math.min(...dists), avgDist = dists.reduce((s, d) => s + d, 0) / dists.length;
            candidates.push({ level, segments, covered, minDist, avgDist });
        }

        const coveredRooms = new Set(), roomSegments = list.map(() => []);
        while (coveredRooms.size < list.length) {
            let best = null, bestGain = 0;
            for (const cand of candidates) {
                const gain = cand.covered.filter(r => !coveredRooms.has(r)).length;
                if (!gain) continue;
                if (gain > bestGain
                    || (gain === bestGain && (cand.minDist > best.minDist + 1e-9
                        || (Math.abs(cand.minDist - best.minDist) <= 1e-9 && cand.avgDist > best.avgDist + 1e-9)))) {
                    best = cand;
                    bestGain = gain;
                }
            }
            if (!best) break;
            for (const seg of best.segments) {
                const dup = coveredRooms.has(seg.room)
                    && roomSegments[seg.room].some(([a, b]) => Math.abs(a - seg.from) <= 0.02 && Math.abs(b - seg.to) <= 0.02);
                if (!dup) {
                    roomSegments[seg.room].push([seg.from, seg.to]);
                    out.push(axis === 'x'
                        ? { axis, a: { x: round3(seg.from), z: round3(best.level) }, b: { x: round3(seg.to), z: round3(best.level) } }
                        : { axis, a: { x: round3(best.level), z: round3(seg.from) }, b: { x: round3(best.level), z: round3(seg.to) } });
                }
            }
            best.covered.forEach(r => coveredRooms.add(r));
        }
    }
    return out;
}

// ---- Widok za płaszczyzną przekroju ----
// Obraz pomocniczy pamięta w każdej kratce najbliższą płaszczyznę. Krawędź jest rysowana tam, gdzie nic jej nie zasłania
// i gdzie po jej dwóch stronach są różne płaszczyzny, dlatego szwy między kawałkami jednej ściany znikają.

/** triangles: kolejne wierzchołki u, y, depth (9 liczb na trójkąt). Części przed płaszczyzną cięcia (depth < 0) są pomijane. */
export function depthMap(triangles, { u0, y0, u1, y1 }, cell = 0.012) {
    const nx = Math.max(1, Math.ceil((u1 - u0) / cell)), ny = Math.max(1, Math.ceil((y1 - y0) / cell));
    const depth = new Float32Array(nx * ny).fill(Infinity), owner = new Int32Array(nx * ny).fill(-1), planes = [];
    for (let t = 0; t + 8 < triangles.length; t += 9) {
        const [au, ay, ad, bu, by, bd, cu, cy, cd] = triangles.slice(t, t + 9);
        const det = (bu - au) * (cy - ay) - (cu - au) * (by - ay);
        if (Math.abs(det) < 1e-8 || (ad < 0 && bd < 0 && cd < 0)) continue; // widoczny z boku albo w całości przed cięciem
        const a = ((bd - ad) * (cy - ay) - (cd - ad) * (by - ay)) / det, b = ((cd - ad) * (bu - au) - (bd - ad) * (cu - au)) / det, c = ad - a * au - b * ay;
        const id = planes.length / 3;
        planes.push(a, b, c);
        const i0 = Math.max(0, Math.floor((Math.min(au, bu, cu) - u0) / cell)), i1 = Math.min(nx - 1, Math.ceil((Math.max(au, bu, cu) - u0) / cell));
        const j0 = Math.max(0, Math.floor((Math.min(ay, by, cy) - y0) / cell)), j1 = Math.min(ny - 1, Math.ceil((Math.max(ay, by, cy) - y0) / cell));
        for (let j = j0; j <= j1; j++) {
            const y = y0 + (j + 0.5) * cell;
            for (let i = i0; i <= i1; i++) {
                const u = u0 + (i + 0.5) * cell;
                const s = ((u - au) * (cy - ay) - (cu - au) * (y - ay)) / det, r = ((bu - au) * (y - ay) - (u - au) * (by - ay)) / det;
                if (s < -1e-6 || r < -1e-6 || s + r > 1 + 1e-6) continue;
                const d = a * u + b * y + c, k = j * nx + i;
                if (d >= 0 && d < depth[k]) {
                    depth[k] = d;
                    owner[k] = id;
                }
            }
        }
    }
    return { u0, y0, cell, nx, ny, owner, planes };
}

/** Widoczne części krawędzi [[u, y, depth], [u, y, depth]] jako odcinki [[u, y], [u, y]]. */
export function visibleEdges(edges, map) {
    const { u0, y0, cell, nx, ny, owner, planes } = map, result = [], reach = cell * 1.3;
    const planeAt = (u, y) => {
        const i = Math.floor((u - u0) / cell), j = Math.floor((y - y0) / cell);
        return i < 0 || j < 0 || i >= nx || j >= ny ? -1 : owner[j * nx + i];
    };
    for (let [p, q] of edges) {
        if (p[2] < 0 && q[2] < 0) continue;
        if (p[2] < 0 || q[2] < 0) {
            const t = p[2] / (p[2] - q[2]), m = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, 0];
            [p, q] = p[2] < 0 ? [m, q] : [p, m];
        }
        const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
        if (length < cell) continue;
        const n = [-(q[1] - p[1]) / length * reach, (q[0] - p[0]) / length * reach], steps = Math.max(1, Math.round(length / (cell * 2)));
        const isDrawn = t => {
            const u = p[0] + (q[0] - p[0]) * t, y = p[1] + (q[1] - p[1]) * t, d = p[2] + (q[2] - p[2]) * t;
            const ids = [planeAt(u + n[0], y + n[1]), planeAt(u - n[0], y - n[1])];
            const at = id => id < 0 ? Infinity : planes[id * 3] * u + planes[id * 3 + 1] * y + planes[id * 3 + 2], [s, r] = ids.map(at);
            if (d > Math.max(s, r) + 0.01) return false;
            if (ids[0] < 0 || ids[1] < 0) return ids[0] !== ids[1];
            const [k, m] = ids, isSame = Math.abs(planes[k * 3] - planes[m * 3]) + Math.abs(planes[k * 3 + 1] - planes[m * 3 + 1]) < 0.02;
            return !(isSame && Math.abs(s - r) < 0.004);
        };
        let start = null;
        for (let i = 0; i <= steps; i++) {
            const isOn = i < steps && isDrawn((i + 0.5) / steps);
            if (isOn && start === null) start = i;
            if (!isOn && start !== null) {
                const at = s => [p[0] + (q[0] - p[0]) * s / steps, p[1] + (q[1] - p[1]) * s / steps];
                if ((i - start) * length / steps > cell * 2.5 || (start === 0 && i === steps)) result.push([at(start), at(i)]);
                start = null;
            }
        }
    }
    return result;
}
