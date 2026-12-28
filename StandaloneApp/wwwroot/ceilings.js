// Sufity podwieszane: cały pokój, pas przy ścianach, prostokąt; ich widoczne części, otwarte krawędzie i pole.
// Czyste funkcje bez DOM i Three.js (testy: tests/ceilings.test.mjs). Punkty to [x, z] w metrach.

import { ceilingBeams, insetOutline, spanItem, subRun } from './interior.js';
import { convexPieces, intersectPieces, piecesArea, subtractPieces } from './paving.js';
import { polygonContains } from './rooms.js';

export const CEILING_KINDS = { ROOM: 'Cały pokój', BAND: 'Pas przy ścianie', RECT: 'Prostokąt', LED: 'Taśma LED przy ścianie', BEAMS: 'Belki sufitowe' };
export const LED_LIGHTS = { 2700: 'ciepła 2700 K', 3000: 'ciepła 3000 K', 4000: 'neutralna 4000 K', 5000: 'chłodna 5000 K' };
export const MAX_CEILING_DROP = 0.6, MAX_BAND = 3;
const HEX = /^#[0-9a-f]{6}$/i, EPS = 1e-3;

/** Ustawienia obniżenia albo taśmy przycięte do rozsądnych granic; gap to odległość taśmy od sufitu. */
export function readCeiling(v = {}) {
    const clamp = (n, max) => Math.max(0, Math.min(max, Number(n) || 0));
    return {
        drop: clamp(v.drop, MAX_CEILING_DROP), width: clamp(v.width, MAX_BAND), led: !!v.led, light: LED_LIGHTS[v.light] ? Number(v.light) : 3000,
        color: HEX.test(v.color) ? v.color.toLowerCase() : '#f2f2f2', gap: clamp(v.gap, 1)
    };
}

/** Pas (BAND) albo taśma (LED) przy ścianie, zapisane obok listew w wall.mouldings; null, gdy nic tam nie ma. */
export function wallCeiling(list, span, part) {
    const own = spanItem(list, span, part);
    return own ? readCeiling(own) : null;
}

const rectangle = ({ x0, z0, x1, z1 }) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

/**
 * Części wypukłe obniżenia przycięte do pokoi. shape: { kind: 'ROOM', outline, width? } (width: tylko pas przy ścianach),
 * { kind: 'BAND', outline, runs, width } (runs z baseboardRuns) albo { kind: 'RECT', rect: { x0, z0, x1, z1 } }.
 */
export function shapePieces(shape, rooms) {
    if (shape.kind === 'ROOM') {
        const inner = shape.width > 0 ? insetOutline(shape.outline, shape.width) : null, whole = convexPieces(shape.outline);
        return inner ? subtractPieces(whole, convexPieces(inner)) : whole;
    }
    if (shape.kind === 'BAND') {
        const quads = shape.runs.map(r => [r.a, r.b, [r.b[0] + r.nx * shape.width, r.b[1] + r.nz * shape.width], [r.a[0] + r.nx * shape.width, r.a[1] + r.nz * shape.width]]);
        return intersectPieces(quads.flatMap(convexPieces), convexPieces(shape.outline));
    }
    return intersectPieces([rectangle(shape.rect)], rooms.flatMap(convexPieces));
}

/** Czy część to resztka węższa niż 2 cm wzdłuż otworu w stropie: otwór i ściana rzadko kończą się co do milimetra w tym samym miejscu. */
const isSliver = (piece, open) => {
    const sides = piece.map((a, i) => [a, piece[(i + 1) % piece.length]]), length = ([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1]);
    const longest = Math.max(...sides.map(length));
    return piecesArea([piece]) < longest * 0.02 && sides.some(([a, b]) => length([a, b]) > longest * 0.5 && open.some(h => h.some((p, i) => {
        const q = h[(i + 1) % h.length], l = length([p, q]);
        return [a, b].every(r => Math.abs((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])) < EPS * l);
    })));
};

/**
 * Widoczne części obniżeń: gdzie zachodzą na siebie, liczy się najniższe, a przy równych późniejsze.
 * holes: otwory w stropie nad piętrem { x0, z0, x1, z1 }, pod którymi sufitu nie ma.
 * Zwraca obniżenia z polami pieces, area i edges: [{ a, b, n }], krawędzie otwarte na wyższy sufit (n na zewnątrz płyty).
 */
export function ceilingLayout(rooms, shapes, holes = []) {
    const open = holes.map(h => rectangle(h)), list = [], sorted = shapes.map((s, i) => [s, i]).filter(([s]) => s.drop > 0).sort(([a, i], [b, j]) => b.drop - a.drop || j - i);
    for (const [shape] of sorted) {
        const pieces = subtractPieces(shapePieces(shape, rooms), [...open, ...list.flatMap(s => s.pieces)]).filter(p => !isSliver(p, open));
        if (pieces.length) list.push({ ...shape, pieces, area: piecesArea(pieces) });
    }
    const corners = [...rooms.flat(), ...open.flat(), ...list.flatMap(s => s.pieces.flat())];
    for (const shape of list) {
        const covers = list.filter(s => s.drop >= shape.drop - 1e-6).flatMap(s => s.pieces);
        shape.edges = joinEdges(shape.pieces.flatMap(piece => piece.flatMap((a, i) => {
            const b = piece[(i + 1) % piece.length], length = Math.hypot(b[0] - a[0], b[1] - a[1]);
            if (length < EPS) return [];
            const u = [(b[0] - a[0]) / length, (b[1] - a[1]) / length], n = [u[1], -u[0]]; // części są zwrócone tak, że wnętrze leży po lewej
            const at = t => [a[0] + u[0] * t, a[1] + u[1] * t];
            // Sąsiedztwo zmienia się tylko w narożnikach leżących na tym boku
            const cuts = corners.map(p => [(p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1], Math.abs((p[0] - a[0]) * n[0] + (p[1] - a[1]) * n[1])])
                .filter(([t, away]) => away < EPS && t > EPS && t < length - EPS).map(([t]) => t);
            const stops = [0, ...cuts.sort((x, y) => x - y), length];
            return stops.slice(1).flatMap((to, k) => {
                const from = stops[k], [x, z] = at((from + to) / 2), out = [x + n[0] * 0.005, z + n[1] * 0.005];
                if (to - from < EPS || !rooms.some(r => polygonContains(r, ...out)) || covers.some(p => polygonContains(p, ...out))) return [];
                return [{ a: at(from), b: at(to), n }];
            });
        })));
    }
    return list;
}

/** Łączy krawędzie leżące w jednej linii, które się stykają. */
function joinEdges(edges) {
    const near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 2 * EPS, out = [...edges];
    for (let i = 0; i < out.length; i++) for (let j = 0; j < out.length; j++) {
        if (i === j || !near(out[i].b, out[j].a) || out[i].n[0] * out[j].n[0] + out[i].n[1] * out[j].n[1] < 0.9999) continue;
        out[i] = { ...out[i], b: out[j].b };
        out.splice(j, 1);
        if (j < i) i--;
        j = -1;
    }
    return out;
}

/** O ile sufit jest obniżony w punkcie; layout z ceilingLayout. */
export const dropAt = (layout, x, z) => layout.find(s => s.pieces.some(p => polygonContains(p, x, z)))?.drop || 0;

/** Belki pokoju bez części pod otworami w stropie; każda jest prosta i wisi pod najniższym sufitem na swojej drodze (low): [{ a, b, nx, nz, length, low }] (oś belki). */
export function beamRuns(outline, spacing, layout, holes = []) {
    const open = holes.map(h => ({ drop: 1, pieces: [rectangle(h)] }));
    return ceilingBeams(outline, spacing).flatMap(b => splitByDrop({ ...b, nx: -(b.b[1] - b.a[1]) / b.length, nz: (b.b[0] - b.a[0]) / b.length }, open))
        .filter(r => !r.low && r.length > 0.05).map(r => ({ ...r, low: Math.max(...splitByDrop(r, layout).map(p => p.low)) }));
}

/** Odcinek przy ścianie podzielony tam, gdzie zmienia się wysokość sufitu; low to obniżenie nad odcinkiem. */
export function splitByDrop(run, layout) {
    const x = run.a[0] + run.nx * 0.02, z = run.a[1] + run.nz * 0.02, u = [(run.b[0] - run.a[0]) / run.length, (run.b[1] - run.a[1]) / run.length];
    const cuts = layout.flatMap(s => s.pieces).flatMap(piece => piece.flatMap((a, i) => {
        const b = piece[(i + 1) % piece.length], sa = (a[0] - x) * run.nx + (a[1] - z) * run.nz, sb = (b[0] - x) * run.nx + (b[1] - z) * run.nz;
        if (sa > 0 === sb > 0) return [];
        const k = sa / (sa - sb), t = (a[0] + (b[0] - a[0]) * k - x) * u[0] + (a[1] + (b[1] - a[1]) * k - z) * u[1];
        return t > EPS && t < run.length - EPS ? [t] : [];
    }));
    const stops = [0, ...cuts.sort((p, q) => p - q), run.length], out = [];
    for (let i = 1; i < stops.length; i++) {
        if (stops[i] - stops[i - 1] < EPS) continue;
        const mid = (stops[i] + stops[i - 1]) / 2, low = dropAt(layout, x + u[0] * mid, z + u[1] * mid);
        if (out.at(-1)?.low === low) out.at(-1).to = stops[i]; else out.push({ from: stops[i - 1], to: stops[i], low });
    }
    return out.length === 1 ? [{ ...run, low: out[0].low }] : out.map(({ from, to, low }) => ({ ...run, ...subRun(run, from, to), low }));
}

/** Odcinki taśm LED: krawędzie obniżeń z taśmą i taśmy przy ścianach: [{ light, a, b, length }], a-b centymetr w głąb płyty albo pokoju. */
const ledParts = (layout, leds) => [
    ...layout.filter(s => s.led).flatMap(s => s.edges.map(e => ledPart(s.light, e.a, e.b, -e.n[0], -e.n[1]))),
    ...leds.flatMap(l => l.runs.map(r => ledPart(l.light, r.a, r.b, r.nx, r.nz)))
];

const ledPart = (light, a, b, nx, nz) => ({ light, a: [a[0] + nx * 0.01, a[1] + nz * 0.01], b: [b[0] + nx * 0.01, b[1] + nz * 0.01], length: Math.hypot(b[0] - a[0], b[1] - a[1]) });

/** Jaka część odcinka a-b leży w wielokątach wypukłych (rozłącznych). */
const shareInside = ({ a, b }, pieces) => pieces.reduce((sum, piece) => {
    const area = piece.reduce((s, [x, z], i) => { const [x2, z2] = piece[(i + 1) % piece.length]; return s + x * z2 - x2 * z; }, 0);
    let from = 0, to = 1;
    piece.forEach((p, i) => {
        const q = piece[(i + 1) % piece.length], away = r => ((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])) * Math.sign(area), sa = away(a), sb = away(b);
        if (sa < 0 && sb < 0) to = -1;
        else if (sa < 0) from = Math.max(from, sa / (sa - sb));
        else if (sb < 0) to = Math.min(to, sa / (sa - sb));
    });
    return sum + Math.max(0, to - from);
}, 0);

/** Długość taśm LED według barwy: Map(kelwiny -> metry). */
export function ledLengths(layout, leds) {
    const out = new Map();
    for (const { light, length } of ledParts(layout, leds)) out.set(light, (out.get(light) || 0) + length);
    return out;
}

/** Sufit jednego pokoju do zestawień: { drops: [{ drop, area }] od najwyższego, isWhole (obniżony cały), led (metry taśm) }. */
export function ceilingSummary(layout, leds, outline) {
    const room = convexPieces(outline), areas = new Map();
    for (const s of layout) {
        const area = piecesArea(intersectPieces(s.pieces, room));
        if (area > 0.01) areas.set(s.drop, (areas.get(s.drop) || 0) + area);
    }
    const drops = [...areas].sort(([a], [b]) => a - b).map(([drop, area]) => ({ drop, area }));
    return {
        drops, isWhole: drops.length > 0 && drops.reduce((s, d) => s + d.area, 0) > piecesArea(room) * 0.98,
        led: ledParts(layout, leds).reduce((s, p) => s + p.length * shareInside(p, room), 0)
    };
}
