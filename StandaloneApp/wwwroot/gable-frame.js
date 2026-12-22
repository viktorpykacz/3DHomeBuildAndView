// Rama szczytu dachu dwuspadowego: portal ze słupków przy narożnikach i pasów pod połaciami.
// Czyste funkcje bez DOM i Three.js (testy: tests/gable-frame.test.mjs). Jednostki w metrach, y w górę.

import { verticalThickness } from './roof.js';

const DEFAULT_DEPTH = 0.25;
const DEFAULT_WIDTH = 0.6;
const DEFAULT_BAND = 0.45;
const EPS = 1e-9;

const toNumber = v => typeof v === 'number' && Number.isFinite(v)
    ? v
    : typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v)) ? Number(v) : NaN;

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

/** Poprawne ustawienia ramy szczytu { end, depth, width, band, finish? } albo null. */
export function readFrame(frame) {
    if (!frame || typeof frame !== 'object' || (frame.end !== 0 && frame.end !== 1)) return null;
    const rawDepth = toNumber(frame.depth);
    if (!Number.isNaN(rawDepth) && rawDepth <= 0) return null;
    const rawWidth = toNumber(frame.width);
    const rawBand = toNumber(frame.band);
    const out = {
        end: frame.end,
        depth: clamp(Number.isNaN(rawDepth) ? DEFAULT_DEPTH : rawDepth, 0.05, 1.5),
        width: clamp(Number.isNaN(rawWidth) ? DEFAULT_WIDTH : rawWidth, 0.1, 2),
        band: clamp(Number.isNaN(rawBand) ? DEFAULT_BAND : rawBand, 0.1, 2)
    };
    if (frame.finish !== undefined && frame.finish !== null) {
        out.finish = typeof frame.finish === 'object' ? { ...frame.finish } : frame.finish;
    }
    return out;
}

const outlineArea = pts => Math.abs(pts.reduce((sum, p, i) => {
    const q = pts[(i + 1) % pts.length];
    return sum + p.s * q.y - q.s * p.y;
}, 0)) / 2;

/**
 * Bryła ramy szczytu: { end, axis, from, to, outline, area } albo null, gdy nie dotyczy lub się nie mieści.
 * outline to 10 punktów [{ s, y }] w płaszczyźnie szczytu (przeciwnie do wskazówek zegara), base to poziom dołu słupków.
 */
export function frameSolid(roof, frame, base = 0) {
    if (!roof || roof.type !== 'GABLE' || (roof.ridge !== 'X' && roof.ridge !== 'Z')) return null;
    const f = readFrame(frame);
    if (!f) return null;

    const [a0, a1] = roof.ridge === 'X' ? [roof.x0, roof.x1] : [roof.z0, roof.z1];
    const [s0, s1] = roof.ridge === 'X' ? [roof.z0, roof.z1] : [roof.x0, roof.x1];
    if (![a0, a1, s0, s1, roof.pitch, roof.eave, roof.thickness, base].every(Number.isFinite)) return null;
    if (a1 <= a0 || !(roof.pitch >= 0 && roof.pitch < 89) || roof.thickness < 0) return null;

    const span = s1 - s0;
    if (2 * f.width >= span - 0.2 - EPS) return null;

    const t = Math.tan(roof.pitch * Math.PI / 180);
    const vt = verticalThickness(roof);
    const vb = f.band * Math.hypot(1, t);
    const yEave = roof.eave - vt;
    const yRidge = yEave + span / 2 * t;
    const yCorner = yEave + f.width * t - vb;
    const yInnerRidge = yRidge - vb;
    if (yCorner < base + 0.5 - EPS || yEave <= base + 1e-6) return null;

    const sm = (s0 + s1) / 2;
    const outline = [
        { s: s0, y: base },
        { s: s0 + f.width, y: base },
        { s: s0 + f.width, y: yCorner },
        { s: sm, y: yInnerRidge },
        { s: s1 - f.width, y: yCorner },
        { s: s1 - f.width, y: base },
        { s: s1, y: base },
        { s: s1, y: yEave },
        { s: sm, y: yRidge },
        { s: s0, y: yEave }
    ];

    const from = f.end === 0 ? a0 - f.depth : a1;
    const to = f.end === 0 ? a0 : a1 + f.depth;
    const front = outlineArea(outline);
    const sides = 2 * ((yEave - base) + (yCorner - base) + Math.hypot(sm - (s0 + f.width), yInnerRidge - yCorner)) * f.depth;

    return { end: f.end, axis: roof.ridge, from, to, outline, area: front + sides };
}
