// Więźba dachowa: elementy drewniane i ilości materiałów na dach, policzone z widocznych połaci.
// Szacunek do rozmów z wykonawcami, nie projekt konstrukcyjny: przekroje podaje użytkownik, nic nie jest liczone z obciążeń.
// Czyste funkcje bez DOM i Three.js (testy: tests/truss.test.mjs).

import { cutChimneys, cutRoofWindows, dormerRoof, expandRoofs, heightOn, isPitched, polygonArea, ridgeHeight, roofWindowRect, visibleRoofPieces } from './roof.js';

/** Przekroje [szerokość, wysokość] w metrach, spacing = największy rozstaw krokwi, gauge = rozstaw łat po spadku, headroom = wysokość spodu jętek nad podłogą, waste w procentach. */
export const TRUSS_DEFAULTS = {
    system: 'AUTO', spacing: 0.9, rafter: [0.08, 0.18], hip: [0.1, 0.2], plate: [0.14, 0.14], purlin: [0.14, 0.16], post: [0.14, 0.14],
    collar: [0.08, 0.16], tie: [0.05, 0.16], batten: [0.05, 0.04], counter: [0.05, 0.025], gauge: 0.33, headroom: 2.6, waste: 10, showBattens: false
};
export const SYSTEMS = { AUTO: 'Automatycznie z rozpiętości', RAFTER: 'Krokwiowy', COLLAR: 'Jętkowy', PURLIN: 'Płatwiowo-kleszczowy' };
/** Rozpiętości, do których układ automatyczny jest krokwiowy i jętkowy (reguła orientacyjna). */
export const SPANS = { RAFTER: 6, COLLAR: 10 };
export const MEMBERS = {
    RAFTER: { name: 'Krokiew', color: '#c79a5b' }, HIP: { name: 'Krokiew narożna', color: '#a9713a' }, VALLEY: { name: 'Krokiew koszowa', color: '#a9713a' },
    TRIMMER: { name: 'Wymian', color: '#d98f3f' }, PLATE: { name: 'Murłata', color: '#8a5a2b' }, PURLIN: { name: 'Płatew', color: '#8a5a2b' },
    POST: { name: 'Słup', color: '#8a5a2b' }, COLLAR: { name: 'Jętka', color: '#dcb67c' }, TIE: { name: 'Kleszcze (deska)', color: '#dcb67c' }
};
export const BOARD = 0.025;          // m, deskowanie pod blachę
export const TRUSS_NOTE = 'Szacunek z modelu, nie projekt konstrukcyjny. Przekroje i układ ustala konstruktor.';

const MIN_PIECE = 0.4;               // m, krótszych kawałków krokwi się nie liczy
const NOTCH = 0.03;                  // m, zacios krokwi na murłacie i płatwi
const PLATE_INSET = 0.1;             // m, od lica ściany do murłaty
const MAX_POST_GAP = 4;              // m
const TILE = 0.05, SHEET = 0.005;    // m, grubość samego pokrycia
const EPS = 1e-6;

const LIMITS = { spacing: [0.4, 1.5], gauge: [0.1, 0.6], headroom: [1.8, 5], waste: [0, 50] };
const SECTIONS = ['rafter', 'hip', 'plate', 'purlin', 'post', 'collar', 'tie', 'batten', 'counter'];
const isSection = s => Array.isArray(s) && s.length === 2 && s.every(v => Number.isFinite(v) && v >= 0.01 && v <= 0.6);

export function readTruss(stored = {}) {
    const out = { ...TRUSS_DEFAULTS }, own = stored || {};
    if (SYSTEMS[own.system]) out.system = own.system;
    for (const [key, [min, max]] of Object.entries(LIMITS)) if (Number.isFinite(own[key])) out[key] = Math.max(min, Math.min(max, own[key]));
    for (const key of SECTIONS) if (isSection(own[key])) out[key] = [...own[key]];
    out.showBattens = own.showBattens === true;
    return out;
}

/** „8x18” w centymetrach → [0.08, 0.18] albo null. */
export function parseSection(text) {
    const m = /^\s*(\d+(?:[.,]\d+)?)\s*[x×*]\s*(\d+(?:[.,]\d+)?)\s*$/i.exec(String(text));
    const section = m && [m[1], m[2]].map(v => Math.round(parseFloat(v.replace(',', '.')) * 10) / 1000);
    return isSection(section) ? section : null;
}
export const formatSection = section => section.map(v => String(Math.round(v * 1000) / 10).replace('.', ',')).join('×');

/** Rozpiętość dachu między ścianami, z wysokości kalenicy. */
export const trussSpan = roof => isPitched(roof) ? 2 * (ridgeHeight(roof) - roof.eave) / Math.tan(roof.pitch * Math.PI / 180) : 0;

export function trussSystem(roof, settings) {
    if (settings.system !== 'AUTO') return settings.system;
    const span = trussSpan(roof) - 1e-3;
    return span <= SPANS.RAFTER ? 'RAFTER' : span <= SPANS.COLLAR ? 'COLLAR' : 'PURLIN';
}

/** Grubość warstw nad krokwią, prostopadle do połaci. */
export const coverDepth = (settings, isBoarded) => settings.counter[1] + (isBoarded ? BOARD + SHEET : settings.batten[1] + TILE);

/** O ile w pionie spód murłaty leży pod wierzchem dachu: do tej wysokości sięgają ściany w widoku więźby. */
export const trussDepth = (roof, settings, isBoarded) =>
    (coverDepth(settings, isBoarded) + settings.rafter[1]) / Math.cos(roof.pitch * Math.PI / 180) - NOTCH + settings.plate[1];

// ---- Odcinki ----

/** Zakres drugiej współrzędnej wielokąta wypukłego na prostej, gdzie pierwsza (axis 0 albo 1) ma podaną wartość. */
function spanAt(polygon, axis, value) {
    let lo = Infinity, hi = -Infinity;
    polygon.forEach((p, i) => {
        const q = polygon[(i + 1) % polygon.length], d = q[axis] - p[axis];
        if (value < Math.min(p[axis], q[axis]) - EPS || value > Math.max(p[axis], q[axis]) + EPS) return;
        for (const v of Math.abs(d) < EPS ? [p[1 - axis], q[1 - axis]] : [p[1 - axis] + (q[1 - axis] - p[1 - axis]) * (value - p[axis]) / d]) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
    });
    return hi - lo > 1e-4 ? [lo, hi] : null;
}

function merged(spans, gap = 1e-3) {
    const out = [];
    for (const [a, b] of spans.filter(Boolean).sort((p, q) => p[0] - q[0])) {
        const last = out.at(-1);
        if (last && a <= last[1] + gap) last[1] = Math.max(last[1], b); else out.push([a, b]);
    }
    return out;
}

const minus = (spans, [from, to]) => spans.flatMap(([a, b]) => to <= a || from >= b ? [[a, b]] : [[a, Math.min(b, from)], [Math.max(a, to), b]].filter(([p, q]) => q - p > 1e-4));
const range = values => [Math.min(...values), Math.max(...values)];

// ---- Połacie ----

/** Kawałki połaci zebrane w płaszczyzny. s biegnie poziomo wzdłuż połaci, t w górę spadku (oba mierzone w rzucie). */
function planesOf(pieces) {
    const planes = new Map();
    for (const piece of pieces) {
        const g = Math.hypot(piece.a, piece.b);
        if (!isPitched(piece.roof) || g < EPS) continue;
        const key = [piece.roof.id, ...[piece.a, piece.b, piece.c].map(v => v.toFixed(5))].join('|');
        if (!planes.has(key)) {
            const u = { x: piece.a / g, z: piece.b / g }, flip = -u.z > 1e-9 || (Math.abs(u.z) <= 1e-9 && u.x > 0) ? 1 : -1;
            const e = { x: -u.z * flip, z: u.x * flip };
            planes.set(key, {
                key, roof: piece.roof, side: piece.side, face: piece, g, u, e, stretch: Math.hypot(1, g), polygons: [],
                family: `${piece.roof.id}|${e.x.toFixed(3)}|${e.z.toFixed(3)}`,
                local: p => [p.x * e.x + p.z * e.z, p.x * u.x + p.z * u.z],
                at: (s, t) => ({ x: s * e.x + t * u.x, z: s * e.z + t * u.z })
            });
        }
        const plane = planes.get(key);
        plane.polygons.push(piece.polygon.map(plane.local));
    }
    return [...planes.values()];
}

/** Krawędzie, w których stykają się dwie różne połacie na tej samej wysokości: kalenice, naroża i kosze [{ p, q, kind, length, roof }]. */
export function creases(pieces) {
    const found = [], own = pieces.filter(p => isPitched(p.roof));
    const inward = (piece, p, d) => { // normalna krawędzi do środka wielokąta
        const c = piece.polygon.reduce((m, v) => ({ x: m.x + v.x / piece.polygon.length, z: m.z + v.z / piece.polygon.length }), { x: 0, z: 0 });
        const n = { x: -d.z, z: d.x };
        return (c.x - p.x) * n.x + (c.z - p.z) * n.z >= 0 ? n : { x: -n.x, z: -n.z };
    };
    own.forEach((A, i) => own.slice(i + 1).forEach(B => {
        if (Math.abs(A.a - B.a) + Math.abs(A.b - B.b) < 1e-5 && Math.abs(A.c - B.c) < 1e-3) return;
        A.polygon.forEach((p, k) => {
            const q = A.polygon[(k + 1) % A.polygon.length], len = Math.hypot(q.x - p.x, q.z - p.z);
            if (len < 0.02) return;
            const d = { x: (q.x - p.x) / len, z: (q.z - p.z) / len };
            B.polygon.forEach((r, m) => {
                const w = B.polygon[(m + 1) % B.polygon.length];
                if ([r, w].some(v => Math.abs((v.x - p.x) * d.z - (v.z - p.z) * d.x) > 2e-3)) return;
                const [u0, u1] = range([r, w].map(v => (v.x - p.x) * d.x + (v.z - p.z) * d.z)), from = Math.max(0, u0), to = Math.min(len, u1);
                if (to - from < 0.02) return;
                const ends = [from, to].map(v => ({ x: p.x + d.x * v, z: p.z + d.z * v }));
                if (ends.some(v => Math.abs(heightOn(A, v.x, v.z) - heightOn(B, v.x, v.z)) > 0.01)) return;
                const nA = inward(A, p, d), nB = inward(B, p, d);
                if (nA.x * nB.x + nA.z * nB.z > 0) return; // oba kawałki po tej samej stronie
                const bend = A.a * nA.x + A.b * nA.z + B.a * nB.x + B.b * nB.z;
                const isLevel = Math.abs(heightOn(A, ends[0].x, ends[0].z) - heightOn(A, ends[1].x, ends[1].z)) < 0.01 * (to - from);
                found.push({ p: ends[0], q: ends[1], d, kind: bend > 0 ? 'VALLEY' : isLevel ? 'RIDGE' : 'HIP', face: A, isLevel });
            });
        });
    }));
    // Kawałki jednej linii w całość
    const lines = [];
    for (const c of found) {
        const line = lines.find(l => l.kind === c.kind && Math.abs(l.d.x * c.d.z - l.d.z * c.d.x) < 1e-3
            && Math.abs((c.p.x - l.p.x) * l.d.z - (c.p.z - l.p.z) * l.d.x) < 5e-3 && Math.abs(heightOn(l.face, c.p.x, c.p.z) - heightOn(c.face, c.p.x, c.p.z)) < 0.02);
        const at = (l, v) => (v.x - l.p.x) * l.d.x + (v.z - l.p.z) * l.d.z;
        if (line) line.spans.push(range([at(line, c.p), at(line, c.q)]));
        else lines.push({ ...c, spans: [range([0, (c.q.x - c.p.x) * c.d.x + (c.q.z - c.p.z) * c.d.z])] });
    }
    return lines.flatMap(l => merged(l.spans, 0.02).map(([a, b]) => {
        const [p, q] = [a, b].map(v => ({ x: l.p.x + l.d.x * v, z: l.p.z + l.d.z * v }));
        const rise = heightOn(l.face, q.x, q.z) - heightOn(l.face, p.x, p.z);
        return { p, q, kind: l.kind, isLevel: l.isLevel, face: l.face, roof: l.face.roof, length: Math.hypot(b - a, rise) };
    })).filter(c => c.length > 0.1);
}

// ---- Układ ----

/**
 * Elementy więźby i ilości. roofs: dachy projektu (razem z oknami kolankowymi), floorOf(roof): poziom podłogi poddasza albo null,
 * isBoarded(roof): pokrycie na pełnym deskowaniu zamiast na łatach.
 * members: [{ kind, roofId, a, b (oś, {x, y, z}), w, h, length }]; długości w metrach, area i boards w m² połaci.
 */
export function trussLayout({ roofs = [], chimneys = [], settings = TRUSS_DEFAULTS, floorOf = () => null, isBoarded = () => false }) {
    const set = settings, members = [], [rw, rh] = set.rafter;
    const boarded = roof => !!isBoarded(roof.parent || roof), cover = roof => coverDepth(set, boarded(roof));
    // Lukarna z płaskim daszkiem to dla krokwi otwór, a z dwuspadowym – mały dach z koszami
    const open = roofs.map(r => ({ ...r, dormers: (r.dormers || []).filter(d => d.type === 'GABLE') }));
    const pieces = visibleRoofPieces(expandRoofs(open)).filter(p => isPitched(p.roof));
    const planes = planesOf(pieces);
    const rect = r => [{ x: r.x0, z: r.z0 }, { x: r.x1, z: r.z0 }, { x: r.x1, z: r.z1 }, { x: r.x0, z: r.z1 }];
    const holes = [
        ...roofs.filter(isPitched).flatMap(r => [
            ...(r.windows || []).map(w => {
                const box = roofWindowRect(r, w);
                return { roofId: r.id, side: w.side, corners: rect(box), toEave: !!w.knee };
            }),
            ...(r.dormers || []).filter(d => d.type !== 'GABLE').map(d => ({ d, own: dormerRoof(r, d) })).filter(x => x.own)
                .map(({ d, own }) => ({ roofId: r.id, side: d.side, corners: rect(own), toEave: d.setback < 0.05 }))
        ]),
        ...chimneys.filter(c => c?.width > 0 && c?.depth > 0).map(c => ({ corners: rect({ x0: c.x - c.width / 2, x1: c.x + c.width / 2, z0: c.z - c.depth / 2, z1: c.z + c.depth / 2 }) }))
    ];
    const holesOf = plane => holes.filter(h => !h.roofId || (h.roofId === plane.roof.id && h.side === plane.side)).map(h => {
        const points = h.corners.map(plane.local), [t0, t1] = range(points.map(p => p[1])), [s0, s1] = range(points.map(p => p[0]));
        return { s0, s1, t0: h.toEave ? -Infinity : t0, t1 };
    });
    const add = (kind, roof, a, b, [w, h]) => {
        const length = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
        if (length > 0.05) members.push({ kind, roofId: roof.id, a, b, w, h, length });
    };
    /** Punkt połaci obniżony w pionie o depth mierzone prostopadle do niej. */
    const under = (plane, s, t, depth) => { const p = plane.at(s, t); return { x: p.x, y: heightOn(plane.face, p.x, p.z) - depth * plane.stretch, z: p.z }; };

    // Krokwie obu połaci dachu dwuspadowego stoją w tych samych miejscach, bo rozstaw liczy się dla całej rodziny połaci
    const families = new Map();
    for (const plane of planes) {
        const family = families.get(plane.family) || { planes: [], s: [Infinity, -Infinity] };
        const [from, to] = range(plane.polygons.flat().map(p => p[0]));
        family.planes.push(plane);
        family.s = [Math.min(family.s[0], from), Math.max(family.s[1], to)];
        families.set(plane.family, family);
    }

    const systems = {}, gaps = {}, thin = [];
    for (const roof of roofs.filter(isPitched)) {
        if (!pieces.some(p => p.roof.id === roof.id)) continue;
        systems[roof.id] = trussSystem(roof, set);
        const needed = cover(roof) + rh;
        if (roof.thickness < needed - 1e-6) thin.push({ roofId: roof.id, thickness: roof.thickness, needed });
    }

    for (const { planes: own, s: [from, to] } of families.values()) {
        const { roof } = own[0], isDormer = !!roof.parent, length = to - from - rw, fields = Math.max(1, Math.ceil(length / set.spacing - 1e-6)), gap = length / fields;
        const positions = length <= 0 ? [(from + to) / 2] : Array.from({ length: fields + 1 }, (_, i) => from + rw / 2 + i * gap);
        if (!isDormer) gaps[roof.id] = Math.max(gaps[roof.id] || 0, length > 0 ? gap : 0);
        const depth = cover(roof), axis = depth + rh / 2, whole = new Map(); // whole: krokwie przed wycięciem otworów

        for (const plane of own) {
            const cuts = holesOf(plane), pieceList = [];
            positions.forEach((s, i) => {
                const spans = merged(plane.polygons.map(p => spanAt(p, 0, s))).filter(([a, b]) => (b - a) * plane.stretch >= MIN_PIECE);
                if (!spans.length) return;
                const hit = cuts.filter(h => s + rw / 2 > h.s0 + 1e-3 && s - rw / 2 < h.s1 - 1e-3);
                const left = hit.reduce((list, h) => minus(list, [h.t0, h.t1]), spans).filter(([a, b]) => (b - a) * plane.stretch >= MIN_PIECE);
                pieceList[i] = left;
                whole.set(`${plane.key}#${i}`, { plane, i, s, spans, left });
                for (const [a, b] of left) add('RAFTER', roof, under(plane, s, a, axis), under(plane, s, b, axis), set.rafter);
            });
            const trimmers = new Map(); // t → odcinki; wymiany sąsiednich okien na tej samej wysokości to jedna belka
            for (const h of cuts) {
                const cut = positions.map((s, i) => i).filter(i => pieceList[i] && positions[i] + rw / 2 > h.s0 + 1e-3 && positions[i] - rw / 2 < h.s1 - 1e-3);
                if (!cut.length) continue;
                const holds = (i, t) => pieceList[i]?.some(([a, b]) => t > a && t < b); // krokiew nieprzecięta w tym miejscu
                const ends = (t, k) => cut.some(i => pieceList[i].some(span => Math.abs(span[k] - t) < 0.01)); // kawałek krokwi opiera się na wymianie
                const lay = (t, inside) => {
                    let before = cut[0] - 1, after = cut.at(-1) + 1;
                    while (pieceList[before] && !holds(before, inside)) before--;
                    while (pieceList[after] && !holds(after, inside)) after++;
                    const key = t.toFixed(3);
                    trimmers.set(key, [...(trimmers.get(key) || []), [pieceList[before] ? positions[before] + rw / 2 : h.s0, pieceList[after] ? positions[after] - rw / 2 : h.s1]]);
                };
                if (ends(h.t0, 1)) lay(h.t0 - rw / 2, h.t0 + 0.02);
                if (ends(h.t1, 0)) lay(h.t1 + rw / 2, h.t1 - 0.02);
            }
            for (const [t, spans] of trimmers) for (const [a, b] of merged(spans)) add('TRIMMER', roof, under(plane, a, Number(t), axis), under(plane, b, Number(t), axis), set.rafter);
        }
        if (isDormer) continue;

        // Poziome belki pod krokwiami, na odcinku między ścianami
        const walls = plane => {
            if (roof.type === 'POLY') return [-Infinity, Infinity];
            const [a, b] = range(rect(roof).map(p => plane.local(p)[0]));
            return [a, b];
        };
        const levelRuns = (plane, t) => {
            const [a, b] = walls(plane);
            const runs = merged(plane.polygons.map(p => spanAt(p, 1, t))).map(([p, q]) => [Math.max(p, a), Math.min(q, b)]).filter(([p, q]) => q - p > 0.2);
            return holesOf(plane).filter(h => t > h.t0 && t < h.t1).reduce((list, h) => minus(list, [h.s0, h.s1]), runs);
        };
        const lay = (kind, plane, t, section) => levelRuns(plane, t).map(([a, b]) => {
            const drop = s => { const p = under(plane, s, t, depth + rh); return { ...p, y: p.y + NOTCH - section[1] / 2 }; };
            const run = { a: drop(a), b: drop(b), s0: a, s1: b };
            add(kind, roof, run.a, run.b, section);
            return run;
        });
        const heightT = (plane, y) => (y - plane.face.c) / plane.g; // t, przy którym wierzch dachu jest na wysokości y
        for (const plane of own) lay('PLATE', plane, heightT(plane, roof.eave) + PLATE_INSET + set.plate[0] / 2, set.plate);

        const system = systems[roof.id], floor = floorOf(roof);
        if (system === 'RAFTER') continue;
        const section = system === 'COLLAR' ? set.collar : set.tie, rise = ridgeHeight(roof) - roof.eave, base = roof.eave - axis * own[0].stretch;
        const wanted = floor === null ? base + rise / 2 : floor + set.headroom + section[1] / 2;
        const level = Math.max(base + rise * 0.2, Math.min(base + rise * 0.75, wanted));

        const pairs = []; // krokwie naprzeciw siebie, które spotykają się w kalenicy i obie dochodzą do poziomu belki
        const list = [...whole.values()];
        list.forEach((A, k) => list.slice(k + 1).forEach(B => {
            if (A.i !== B.i || A.plane.u.x * B.plane.u.x + A.plane.u.z * B.plane.u.z > -0.99) return;
            const [topA, topB] = [A, B].map(r => r.plane.at(r.s, r.spans.at(-1)[1]));
            if (Math.hypot(topA.x - topB.x, topA.z - topB.z) > 0.05) return;
            const ts = [A, B].map(r => heightT(r.plane, level + axis * r.plane.stretch));
            if ([A, B].some((r, n) => !r.left.some(([a, b]) => ts[n] >= a && ts[n] <= b))) return;
            pairs.push({ s: A.s, e: A.plane.e, ends: [A, B].map((r, n) => ({ ...r.plane.at(r.s, ts[n]), y: level })) });
        }));
        if (system === 'COLLAR') {
            for (const { ends } of pairs) add('COLLAR', roof, ...ends, set.collar);
            continue;
        }
        const tied = new Set();
        for (const plane of own) {
            const top = level + section[1] / 2 + set.purlin[1]; // kleszcze tuż pod płatwią
            for (const run of lay('PURLIN', plane, heightT(plane, top - NOTCH + (depth + rh) * plane.stretch), set.purlin)) {
                const n = Math.max(1, Math.ceil((run.s1 - run.s0) / MAX_POST_GAP - 1e-6));
                const isOnWalls = roof.type === 'GABLE'; // końce płatwi leżą na ścianach szczytowych
                for (let i = isOnWalls ? 1 : 0; i <= (isOnWalls ? n - 1 : n); i++) {
                    const k = i / n, x = run.a.x + (run.b.x - run.a.x) * k, z = run.a.z + (run.b.z - run.a.z) * k, y = run.a.y - set.purlin[1] / 2;
                    const near = members.some(m => m.kind === 'POST' && m.roofId === roof.id && Math.hypot(m.a.x - x, m.a.z - z) < 0.5);
                    if (floor !== null && y - floor > 0.3 && !near) add('POST', roof, { x, y: floor, z }, { x, y, z }, set.post);
                    const s = run.s0 + (run.s1 - run.s0) * k;
                    const pair = pairs.reduce((best, p) => !best || Math.abs(p.s - s) < Math.abs(best.s - s) ? p : best, null);
                    if (pair && Math.abs(pair.s - s) <= set.spacing) tied.add(pair);
                }
            }
        }
        for (const { ends, e } of tied) for (const side of [-1, 1]) {
            const off = side * (rw + set.tie[0]) / 2;
            add('TIE', roof, ...ends.map(p => ({ x: p.x + e.x * off, y: p.y, z: p.z + e.z * off })), set.tie);
        }
    }

    const lines = creases(pieces);
    for (const c of lines) {
        if (c.isLevel) continue;
        const drop = cover(c.roof) * Math.hypot(1, c.face.a, c.face.b) + set.hip[1] / 2, y = p => heightOn(c.face, p.x, p.z) - drop;
        add(c.kind, c.roof.parent || c.roof, { ...c.p, y: y(c.p) }, { ...c.q, y: y(c.q) }, set.hip);
    }

    // Warstwy na krokwiach liczą się bez okien i kominów
    const net = planesOf(cutChimneys(cutRoofWindows(visibleRoofPieces(expandRoofs(roofs))), chimneys)), battens = [];
    let area = 0, boards = 0;
    for (const plane of net) {
        const size = plane.polygons.reduce((s, p) => s + polygonArea(p.map(([x, z]) => ({ x, z }))), 0) * plane.stretch;
        area += size;
        if (boarded(plane.roof)) { boards += size; continue; }
        const [low, high] = range(plane.polygons.flat().map(p => p[1])), step = set.gauge / plane.stretch, depth = TILE + set.batten[1] / 2;
        for (let t = low + 0.01; t < high; t += step) {
            for (const [a, b] of merged(plane.polygons.map(p => spanAt(p, 1, t)))) {
                battens.push({ kind: 'BATTEN', roofId: plane.roof.id, a: under(plane, a, t, depth), b: under(plane, b, t, depth), w: set.batten[0], h: set.batten[1], length: b - a });
            }
        }
    }
    const sum = list => list.reduce((s, m) => s + m.length, 0), rafters = members.filter(m => m.kind === 'RAFTER');
    return {
        members, battens, systems, gaps, thin, lines, area, boards, isEmpty: !members.length,
        batten: sum(battens), counter: sum(rafters),
        ridge: sum(lines.filter(l => l.kind !== 'VALLEY')), valley: sum(lines.filter(l => l.kind === 'VALLEY'))
    };
}

// ---- Zestawienie ----

const ORDER = Object.keys(MEMBERS);

/**
 * Elementy pogrupowane po rodzaju, przekroju i długości zaokrąglonej w górę do 10 cm (rows: { kind, name, section, length, count, total, volume }).
 * Objętość wynika z długości z modelu; zapas jest osobno w volumeWithWaste.
 */
export function trussSchedule(layout, settings) {
    const groups = new Map();
    for (const m of layout.members) {
        const length = Math.ceil(m.length * 10 - 0.05) / 10, section = formatSection([m.w, m.h]), key = [m.kind, section, length].join('|');
        const row = groups.get(key) || { kind: m.kind, name: MEMBERS[m.kind].name, section, length, count: 0, total: 0, volume: 0 };
        row.count++;
        row.total += m.length;
        row.volume += m.length * m.w * m.h;
        groups.set(key, row);
    }
    const rows = [...groups.values()].sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) || b.length - a.length);
    const volume = rows.reduce((s, r) => s + r.volume, 0), factor = 1 + settings.waste / 100;
    return { rows, volume, volumeWithWaste: volume * factor, count: layout.members.length, factor };
}

const fmt = (v, d) => v.toFixed(d).replace('.', ',');
export const TRUSS_COLUMNS = ['Element', 'Przekrój [cm]', 'Długość [m]', 'Szt.', 'Razem [m]', 'Drewno [m³]'];

export function trussRows(schedule, waste) {
    return [
        ...schedule.rows.map(r => [r.name, r.section, fmt(r.length, 1), String(r.count), fmt(r.total, 1), fmt(r.volume, 2)]),
        ['Razem', '', '', String(schedule.count), '', fmt(schedule.volume, 2)],
        [`Z zapasem ${fmt(waste, waste % 1 ? 1 : 0)}%`, '', '', '', '', fmt(schedule.volumeWithWaste, 2)]
    ];
}

export const LAYER_COLUMNS = ['Materiał na dach', 'Opis', 'Ilość', 'Z zapasem', 'Jednostka'];

/** Warstwy i obróbki; coverings: [{ name, area }], gutters i pipes w metrach. */
export function layerRows(layout, settings, { coverings = [], gutters = 0, pipes = 0, pipeCount = 0 } = {}) {
    const factor = 1 + settings.waste / 100, rows = [];
    const row = (name, note, amount, unit, digits = 1) => { if (amount > 0) rows.push([name, note, fmt(amount, digits), fmt(amount * factor, digits), unit]); };
    for (const c of coverings) row('Pokrycie', c.name, c.area, 'm²');
    row('Membrana', 'zakłady w zapasie', layout.area, 'm²');
    row('Łaty', `${formatSection(settings.batten)} cm co ${fmt(settings.gauge * 100, settings.gauge * 100 % 1 > 0.05 ? 1 : 0)} cm`, layout.batten, 'm');
    row('Łaty', 'objętość', layout.batten * settings.batten[0] * settings.batten[1], 'm³', 2);
    row('Kontrłaty', `${formatSection(settings.counter)} cm na krokwiach`, layout.counter, 'm');
    row('Kontrłaty', 'objętość', layout.counter * settings.counter[0] * settings.counter[1], 'm³', 2);
    row('Deskowanie', 'pełne, 2,5 cm', layout.boards, 'm²');
    row('Deskowanie', 'objętość', layout.boards * BOARD, 'm³', 2);
    row('Gąsiory', 'kalenice i naroża', layout.ridge, 'm');
    row('Kosze', '', layout.valley, 'm');
    row('Rynny', '', gutters, 'm');
    row('Rury spustowe', `${pipeCount} szt.`, pipes, 'm');
    return rows;
}
