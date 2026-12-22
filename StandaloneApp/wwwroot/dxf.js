// Eksport rysunku (elementy z drawing.js, w metrach, y w dół arkusza) do DXF R12 w milimetrach, y w górę.
// Czyste funkcje bez DOM i Three.js (tests/dxf.test.mjs). Linie wymiarowe idą jako linie i tekst, nie jako obiekty DIMENSION.

import { noteLeader } from './notes.js';

/** Warstwy i kolory ACI. Element może podać własną warstwę w polu layer. */
export const DXF_LAYERS = { SCIANY: 7, STOLARKA: 4, MEBLE: 8, WYMIARY: 1, OPISY: 2, POMIESZCZENIA: 3, LINIE: 7, WYPELNIENIA: 9 };
const BY_TYPE = { walls: 'SCIANY', dimension: 'WYMIARY', text: 'OPISY', area: 'WYPELNIENIA', lines: 'LINIE' };

const n = v => String(Math.round(v * 1000) / 1000 || 0);

/** Zamienia elementy rysunku na plik DXF. scale: skala rysunku, z której liczone są wysokości napisów i odsunięcia wymiarów. */
export function toDxf(items, { scale = 100 } = {}) {
    const P = ([x, y]) => [x * 1000, -y * 1000]; // metry → milimetry, y w górę
    const paper = mm => mm * scale; // milimetry na kartce → milimetry w modelu
    const used = new Set(), out = [];
    const line = (layer, a, b) => { used.add(layer); const [x1, y1] = P(a), [x2, y2] = P(b); out.push('0', 'LINE', '8', layer, '10', n(x1), '20', n(y1), '30', '0', '11', n(x2), '21', n(y2), '31', '0'); };
    const poly = (layer, points, closed) => { for (let i = 0; i + 1 < points.length; i++) line(layer, points[i], points[i + 1]); if (closed && points.length > 2) line(layer, points.at(-1), points[0]); };
    const text = (layer, [x, y], s, height, angle = 0) => {
        if (!String(s).trim()) return;
        used.add(layer);
        const [tx, ty] = P([x, y]);
        out.push('0', 'TEXT', '8', layer, '10', n(tx), '20', n(ty), '30', '0', '40', n(height), '1', String(s).replace(/[\r\n]+/g, ' '), '50', n(angle), '72', '1', '73', '2', '11', n(tx), '21', n(ty), '31', '0');
    };
    for (const item of items) {
        const layer = item.layer || BY_TYPE[item.type];
        if (!layer) continue;
        if (item.type === 'lines') item.lines.forEach(l => poly(layer, l, item.closed));
        else if (item.type === 'area') item.polygons.forEach(p => poly(layer, p, true));
        else if (item.type === 'walls') item.groups.forEach(g => g.polygons.forEach(p => poly(layer, p, true)));
        else if (item.type === 'text') {
            const rows = item.rows || [], size = item.size || 2.4, h = paper(size) / 1000, step = h * 1.25;
            if (item.arrow) {
                const longest = rows.length ? Math.max(...rows.map(r => r.length * size * 0.54)) : 0;
                const real = item.maxWidth == null ? size : Math.max(1.3, Math.min(size, size * item.maxWidth * 1000 / scale / longest));
                const rh = paper(real) / 1000, rstep = rh * 1.25, pad = paper(1.6) / 1000, shift = item.shift || [0, 0];
                const box = {
                    width: (rows.length ? Math.max(...rows.map(r => r.length * rh * 0.54)) : 0) + pad,
                    height: (rows.length ? rh + (rows.length - 1) * rstep : 0) + pad
                };
                const leader = noteLeader([item.x + paper(shift[0]) / 1000, item.y + paper(shift[1]) / 1000], box, item.arrow, paper(2) / 1000);
                if (leader) {
                    line(layer, leader.line[0], leader.line[1]);
                    poly(layer, leader.head, true);
                }
            }
            rows.forEach((row, i) => text(layer, [item.x, item.y + (i - (rows.length - 1) / 2) * step], row, h * 1000, -(item.angle || 0)));
        } else if (item.type === 'dimension') {
            const { a, b } = item, len = Math.hypot(b[0] - a[0], b[1] - a[1]);
            if (len < 1e-4) continue;
            const u = [(b[0] - a[0]) / len, (b[1] - a[1]) / len], nn = [-u[1], u[0]];
            const off = item.offsetMm != null ? paper(item.offsetMm) / 1000 : item.offset || 0, tick = paper(0.7) / 1000;
            const at = (p, along, away) => [p[0] + u[0] * along + nn[0] * away, p[1] + u[1] * along + nn[1] * away];
            line(layer, at(a, 0, off), at(b, 0, off));
            for (const p of [a, b]) {
                line(layer, at(p, -tick, off - tick), at(p, tick, off + tick));
                if (Math.abs(off) > tick) line(layer, at(p, 0, Math.sign(off) * tick), at(p, 0, off + Math.sign(off) * tick));
            }
            let angle = Math.atan2(-u[1], u[0]) * 180 / Math.PI; // w DXF y rośnie w górę
            if (angle > 90 + 1e-6) angle -= 180; else if (angle < -90 - 1e-6) angle += 180;
            const label = item.label ?? (len).toFixed(2).replace('.', ',');
            text(layer, at([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], 0, off - Math.sign(off || 1) * tick * 1.5), label, paper(2.2));
        }
    }
    const layers = [...used].flatMap(name => ['0', 'LAYER', '2', name, '70', '0', '62', String(DXF_LAYERS[name] ?? 7), '6', 'CONTINUOUS']);
    return [
        '0', 'SECTION', '2', 'HEADER', '9', '$ACADVER', '1', 'AC1009', '9', '$INSUNITS', '70', '4', '0', 'ENDSEC',
        '0', 'SECTION', '2', 'TABLES', '0', 'TABLE', '2', 'LAYER', '70', String(used.size), ...layers, '0', 'ENDTAB', '0', 'ENDSEC',
        '0', 'SECTION', '2', 'ENTITIES', ...out, '0', 'ENDSEC', '0', 'EOF', ''
    ].join('\r\n');
}
