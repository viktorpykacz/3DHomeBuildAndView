// Jedna płaszczyzna ściany przez kilka pięter i odcinków: łączenie lic i podział prostokąta.
// Czyste funkcje bez DOM i Three.js (testy: tests/wall-plane.test.mjs). Jednostki w metrach, y w górę.

const SAME_NORMAL = 0.9999; // minimalny iloczyn skalarny zgodnych normalnych
const MERGE_GAP = 0.001;    // 1 mm: stykające się lub nakładające zakresy dają jeden kawałek
const TOP_SNAP = 0.01;      // 1 cm od góry lica oznacza sięganie do wierzchu (Infinity)
const MIN_PIECE = 0.02;     // 2 cm: węższe lub niższe skrawki odpadają
const EPS = 1e-9;
const PIECE_EPS = 1e-7;

const round4 = v => (Number.isFinite(v) ? Math.round(v * 1e4) / 1e4 || 0 : v);
const intervalGap = (a0, a1, b0, b1) => Math.max(0, a0 - b1, b0 - a1);
const cmpRange = (x, y) => (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : x[1] < y[1] ? -1 : x[1] > y[1] ? 1 : 0);

/** Widoczne odcinki lica [u0, u1] połączone przy odstępie <= mergeGap i przycięte do from..to. */
function visibleRanges(face, mergeGap = 0) {
    if (!(face.to > face.from) || !Array.isArray(face.ranges)) return [];
    const raw = [];
    for (const [r0, r1] of face.ranges) {
        if (r1 > r0) raw.push([r0, r1]);
    }
    raw.sort(cmpRange);
    const merged = [];
    for (const [a, b] of raw) {
        const last = merged.at(-1);
        if (last && a <= last[1] + mergeGap + EPS) last[1] = Math.max(last[1], b);
        else merged.push([a, b]);
    }
    const clipped = [];
    for (const [r0, r1] of merged) {
        const a = Math.max(face.from, r0), b = Math.min(face.to, r1);
        if (b - a > EPS) clipped.push([a, b]);
    }
    return clipped;
}

/**
 * Lica leżące w jednej płaszczyźnie z target i połączone z nim (także przechodnio).
 * Zwraca [{ face, sign, shift }] z target na pierwszym miejscu; s = shift + sign * u.
 */
export function planeFaces(target, faces = [], { offset = 0.05, gap = 0.35, rise = 1 } = {}) {
    const toSpanS = (ranges, sign, shift) => ranges.map(([u0, u1]) => {
        const a = shift + sign * u0, b = shift + sign * u1;
        return a <= b ? [a, b] : [b, a];
    });

    const first = { face: target, sign: 1, shift: 0 };
    const targetSpans = toSpanS(visibleRanges(target), 1, 0);
    if (!targetSpans.length) return [first];

    const seen = new Set([target]);
    const candidates = [];
    for (const face of faces) {
        if (!face || seen.has(face)) continue;
        seen.add(face);
        const dotN = face.normal.x * target.normal.x + face.normal.z * target.normal.z;
        if (!(dotN > SAME_NORMAL)) continue;
        const ranges = visibleRanges(face);
        if (!ranges.length) continue;

        const uMid = (ranges[0][0] + ranges.at(-1)[1]) / 2;
        const dx = face.start.x - target.start.x, dz = face.start.z - target.start.z;
        const planeDist = Math.abs(
            dx * target.normal.x + dz * target.normal.z +
            (Number.isFinite(uMid) ? uMid * (face.dir.x * target.normal.x + face.dir.z * target.normal.z) : 0) +
            face.half * dotN - target.half
        );
        if (!(planeDist <= offset + EPS)) continue;

        const sign = face.dir.x * target.dir.x + face.dir.z * target.dir.z >= 0 ? 1 : -1;
        const shift = (
            dx * target.dir.x + dz * target.dir.z +
            face.half * (face.normal.x * target.dir.x + face.normal.z * target.dir.z) -
            target.half * (target.normal.x * target.dir.x + target.normal.z * target.dir.z)
        ) || 0;
        candidates.push({ entry: { face, sign, shift }, spans: toSpanS(ranges, sign, shift) });
    }

    const connected = (a, b) => {
        if (intervalGap(a.entry.face.y0, a.entry.face.y1, b.entry.face.y0, b.entry.face.y1) > rise + EPS) return false;
        return a.spans.some(([a0, a1]) => b.spans.some(([b0, b1]) => intervalGap(a0, a1, b0, b1) <= gap + EPS));
    };

    const reached = new Set();
    const queue = [{ entry: first, spans: targetSpans }];
    while (queue.length) {
        const cur = queue.shift();
        for (const cand of candidates) {
            if (!reached.has(cand) && connected(cur, cand)) {
                reached.add(cand);
                queue.push(cand);
            }
        }
    }

    return [first, ...candidates.filter(c => reached.has(c)).map(c => c.entry)];
}

/**
 * Dzieli prostokąt { s0, s1, y0, y1 } (wysokości bezwzględne) na części [{ face, u0, u1, y0, y1 }]
 * na poszczególnych licach z members, w kolejności members i z u rosnąco.
 */
export function splitAcross(rect, members = []) {
    if (!rect || !(rect.s1 > rect.s0) || !(rect.y1 > rect.y0)) return [];
    const pieces = [];
    for (const { face, sign, shift } of members) {
        const bottom = Math.max(rect.y0, face.y0);
        const clippedTop = Math.min(rect.y1, face.y1);
        if (clippedTop - bottom < MIN_PIECE - PIECE_EPS) continue;

        const y0 = round4(bottom - face.y0);
        const y1 = rect.y1 >= face.y1 - TOP_SNAP - EPS ? Infinity : round4(clippedTop - face.y0);
        if (y1 - y0 < MIN_PIECE - PIECE_EPS) continue;

        const a = sign * (rect.s0 - shift), b = sign * (rect.s1 - shift);
        const ru0 = Math.min(a, b), ru1 = Math.max(a, b);

        for (const [v0, v1] of visibleRanges(face, MERGE_GAP)) {
            const c0 = Math.max(v0, ru0), c1 = Math.min(v1, ru1);
            if (c1 - c0 < MIN_PIECE - PIECE_EPS) continue;
            const u0 = round4(c0), u1 = round4(c1);
            if (u1 - u0 >= MIN_PIECE - EPS && u0 < u1) pieces.push({ face, u0, u1, y0, y1 });
        }
    }
    return pieces;
}
