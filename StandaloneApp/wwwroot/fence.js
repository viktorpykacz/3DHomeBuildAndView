// Ogrodzenie działki: układ odcinków, słupków i bram, modele 3D z prostych brył, symbole na rzut i zestawienie.
// Czyste funkcje bez DOM i Three.js (testy: tests/fence.test.mjs). Punkty to [x, z] w metrach, wysokości od terenu (y = 0).

export const FENCE_TYPES = {
    PANEL:  { name: 'Panele',    height: 1.5, spacing: 2.5, plinth: 0.2, post: 0.06 },
    PICKET: { name: 'Sztachety', height: 1.2, spacing: 2.0, plinth: 0.2, post: 0.08 },
    MESH:   { name: 'Siatka',    height: 1.5, spacing: 3.0, plinth: 0,   post: 0.05 },
    WALL:   { name: 'Mur',       height: 1.6, spacing: 3.0, plinth: 0,   post: 0.3 }
};

export const GATE_TYPES = {
    SLIDING: { name: 'Brama przesuwna',  width: 4.0 },
    SWING:   { name: 'Brama skrzydłowa', width: 4.0 },
    WICKET:  { name: 'Furtka',           width: 1.0 }
};

const EPS = 1e-9;
const MIN_SIDE = 0.1;
const CORNER_MARGIN = 0.1;
const POST_MERGE = 0.05;
const SLIDING_ZONE_DEPTH = 0.2;
const GATE_GAP = 0.02;

const clean = v => (v === 0 ? 0 : v);
const pt2 = (x, z) => [clean(x), clean(z)];
const distance = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const mix = (a, b, t) => pt2(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t);
const shift = (p, dir, along, normal = [0, 0], across = 0) => pt2(
    p[0] + dir[0] * along + normal[0] * across,
    p[1] + dir[1] * along + normal[1] * across
);
const dirAngle = dir => clean(Math.atan2(-dir[1], dir[0]));

const boxWithAngle = (mat, x, y, z, w, h, d, angle) => ({
    shape: 'box', mat, x: clean(x), y: clean(y), z: clean(z), w, h, d, angle: clean(angle)
});

const localBox = (mat, x, y, z, w, h, d) => ({
    shape: 'box', mat, x: clean(x), y: clean(y), z: clean(z), w, h, d
});

function resolveFenceParams(fence) {
    const type = fence && Object.hasOwn(FENCE_TYPES, fence.type) ? fence.type : 'PANEL';
    const def = FENCE_TYPES[type];
    const height = fence?.height > 0 ? fence.height : def.height;
    const spacing = fence?.spacing > 0 ? fence.spacing : def.spacing;
    const plinth = Number.isFinite(fence?.plinth) && fence.plinth >= 0 ? fence.plinth : def.plinth;
    return { type, def, height, spacing, plinth, post: def.post };
}

function gateZone(kind, a, b, dir, normal, width, flip) {
    if (kind === 'SLIDING') {
        const pStart = flip ? b : shift(a, dir, -width);
        const pEnd = flip ? shift(b, dir, width) : a;
        const half = SLIDING_ZONE_DEPTH / 2;
        const c0 = shift(pStart, dir, 0, normal, -half);
        const c1 = shift(pEnd, dir, 0, normal, -half);
        const c2 = shift(pEnd, dir, 0, normal, half);
        const c3 = shift(pStart, dir, 0, normal, half);
        return [c0, c1, c2, c3, c0];
    }
    const reach = (kind === 'SWING' ? width / 2 : width) * (flip ? -1 : 1);
    const aOut = shift(a, dir, 0, normal, reach);
    const bOut = shift(b, dir, 0, normal, reach);
    return [a, b, bOut, aOut, a];
}

/** Wewnętrzny układ z metadanymi odcinków i słupków potrzebnymi do budowy brył 3D i symboli 2D. */
function computeFence(fence) {
    const fail = error => ({
        runs: [], posts: [], gates: [], rejected: [], length: 0, error,
        internalRuns: [], internalPosts: []
    });

    if (!fence || !Array.isArray(fence.points) || fence.points.length < 2) {
        return fail('Ogrodzenie wymaga co najmniej 2 punktów');
    }
    if (!fence.points.every(p => p && Number.isFinite(p.x) && Number.isFinite(p.z))) {
        return fail('Nieprawidłowe współrzędne punktów ogrodzenia');
    }
    const closed = !!fence.closed;
    if (closed && fence.points.length < 3) {
        return fail('Zamknięte ogrodzenie wymaga co najmniej 3 punktów');
    }

    const pts = fence.points.map(p => pt2(p.x, p.z));
    const sideCount = closed ? pts.length : pts.length - 1;
    const sides = [];
    for (let i = 0; i < sideCount; i++) {
        const p0 = pts[i];
        const p1 = pts[(i + 1) % pts.length];
        const len = distance(p0, p1);
        if (len < MIN_SIDE - EPS) {
            return fail('Odcinek ogrodzenia jest krótszy niż 0,1 m');
        }
        const dir = pt2((p1[0] - p0[0]) / len, (p1[1] - p0[1]) / len);
        const normal = pt2(-dir[1], dir[0]);
        sides.push({ index: i, p0, p1, length: len, dir, normal, angle: dirAngle(dir) });
    }

    const params = resolveFenceParams(fence);
    const rawGates = Array.isArray(fence.gates) ? fence.gates : [];
    const gates = [];
    const gatesBySide = Array.from({ length: sideCount }, () => []);
    const rejected = [];

    for (const g of rawGates) {
        if (!g || !Object.hasOwn(GATE_TYPES, g.kind)) {
            rejected.push(g?.id);
            continue;
        }
        if (!Number.isInteger(g.side) || g.side < 0 || g.side >= sideCount || !Number.isFinite(g.at)) {
            rejected.push(g.id);
            continue;
        }
        const hasWidth = g.width !== undefined && g.width !== null;
        if (hasWidth && !(Number.isFinite(g.width) && g.width > 0)) {
            rejected.push(g.id);
            continue;
        }
        const width = hasWidth ? g.width : GATE_TYPES[g.kind].width;
        const flip = !!g.flip;
        const side = sides[g.side];
        const t0 = g.at - width / 2;
        const t1 = g.at + width / 2;

        if (t0 < CORNER_MARGIN - EPS || t1 > side.length - CORNER_MARGIN + EPS) {
            rejected.push(g.id);
            continue;
        }
        if (g.kind === 'SLIDING') {
            const z0 = flip ? t1 : t0 - width;
            const z1 = flip ? t1 + width : t0;
            if (z0 < -EPS || z1 > side.length + EPS) {
                rejected.push(g.id);
                continue;
            }
        }
        const onSide = gatesBySide[g.side];
        if (onSide.some(o => t0 < o.t1 - EPS && t1 > o.t0 + EPS)) {
            rejected.push(g.id);
            continue;
        }

        const center = shift(side.p0, side.dir, g.at);
        const a = shift(side.p0, side.dir, t0);
        const b = shift(side.p0, side.dir, t1);
        const zone = gateZone(g.kind, a, b, side.dir, side.normal, width, flip);
        const gateObj = {
            id: g.id,
            kind: g.kind,
            side: g.side,
            width,
            center,
            dir: side.dir,
            normal: side.normal,
            a,
            b,
            flip,
            zone
        };
        gates.push(gateObj);
        onSide.push({ gate: gateObj, t0, t1 });
    }

    const internalRuns = [];
    const internalPosts = [];

    const addPost = (pos, info) => {
        const existing = internalPosts.find(p => distance(p.pos, pos) < POST_MERGE);
        if (!existing) {
            internalPosts.push({ pos, ...info });
            return;
        }
        if (info.priority > existing.priority) {
            Object.assign(existing, { pos, ...info });
        } else if (info.priority === 1 && existing.priority === 1) {
            const gap = distance(existing.pos, pos);
            const mid = mix(existing.pos, pos, 0.5);
            existing.pos = mid;
            existing.boxPos = mid;
            existing.postW = Math.min(params.post, gap);
            existing.skipBox = gap < 1e-3;
        }
    };

    for (const side of sides) {
        const sortedGates = [...gatesBySide[side.index]].sort((p, q) => p.t0 - q.t0);

        addPost(side.p0, {
            boxPos: side.p0,
            postW: params.post,
            dir: side.dir,
            normal: side.normal,
            angle: side.angle,
            priority: 2,
            skipBox: false
        });

        const emitRun = (aPt, bPt, tStart, tEnd, hasGateStart, hasGateEnd) => {
            const runLen = tEnd - tStart;
            if (runLen <= 1e-6) return;
            const spans = Math.max(1, Math.ceil(runLen / params.spacing - EPS));
            internalRuns.push({
                a: aPt,
                b: bPt,
                length: runLen,
                dir: side.dir,
                normal: side.normal,
                angle: side.angle,
                spans,
                hasGateStart,
                hasGateEnd
            });

            for (let k = 1; k < spans; k++) {
                const p = mix(aPt, bPt, k / spans);
                addPost(p, {
                    boxPos: p,
                    postW: params.post,
                    dir: side.dir,
                    normal: side.normal,
                    angle: side.angle,
                    priority: 0,
                    skipBox: false
                });
            }
        };

        if (!sortedGates.length) {
            emitRun(side.p0, side.p1, 0, side.length, false, false);
        } else {
            emitRun(side.p0, sortedGates[0].gate.a, 0, sortedGates[0].t0, false, true);

            for (let gi = 0; gi < sortedGates.length; gi++) {
                const { gate, t0, t1 } = sortedGates[gi];
                const lenBefore = gi === 0 ? t0 : t0 - sortedGates[gi - 1].t1;
                const wBefore = Math.min(params.post, Math.max(0, lenBefore));
                addPost(gate.a, {
                    boxPos: shift(gate.a, side.dir, -wBefore / 2),
                    postW: wBefore,
                    dir: side.dir,
                    normal: side.normal,
                    angle: side.angle,
                    priority: 1,
                    skipBox: lenBefore < 1e-3
                });

                const nextT0 = gi + 1 < sortedGates.length ? sortedGates[gi + 1].t0 : side.length;
                const nextPt = gi + 1 < sortedGates.length ? sortedGates[gi + 1].gate.a : side.p1;
                const lenAfter = nextT0 - t1;
                const wAfter = Math.min(params.post, Math.max(0, lenAfter));
                addPost(gate.b, {
                    boxPos: shift(gate.b, side.dir, wAfter / 2),
                    postW: wAfter,
                    dir: side.dir,
                    normal: side.normal,
                    angle: side.angle,
                    priority: 1,
                    skipBox: lenAfter < 1e-3
                });

                emitRun(gate.b, nextPt, t1, nextT0, true, gi + 1 < sortedGates.length);
            }
        }

        addPost(side.p1, {
            boxPos: side.p1,
            postW: params.post,
            dir: side.dir,
            normal: side.normal,
            angle: side.angle,
            priority: 2,
            skipBox: false
        });
    }

    const runs = internalRuns.map(({ a, b, length }) => ({ a, b, length }));
    const posts = internalPosts.map(p => p.pos);
    const length = runs.reduce((sum, r) => sum + r.length, 0);

    return { runs, posts, gates, rejected, length, error: null, internalRuns, internalPosts, params };
}

/** Układ ogrodzenia: odcinki bez bram, słupki, przyjęte i odrzucone bramy, łączna długość oraz błąd walidacji. */
export function fenceLayout(fence) {
    const { runs, posts, gates, rejected, length, error } = computeFence(fence);
    return { runs, posts, gates, rejected, length, error };
}

function picketOffsets(spanW) {
    const width = Math.min(0.08, spanW);
    const step = 0.14;
    const count = spanW <= 0.08 ? 1 : Math.max(1, Math.floor((spanW - 0.08) / step) + 1);
    return Array.from({ length: count }, (_, i) => ({
        offset: (i - (count - 1) / 2) * step,
        width
    }));
}

/** Bryły 3D płotu bez skrzydeł bram w układzie rzutu. */
export function fenceParts(fence) {
    const data = computeFence(fence);
    if (data.error) return [];

    const { internalRuns, internalPosts, params } = data;
    const { type, height, plinth, post } = params;
    const parts = [];

    for (const p of internalPosts) {
        if (p.skipBox || p.postW <= 1e-4) continue;
        const postMat = type === 'WALL' ? 'wall' : 'post';
        const postH = type === 'WALL' ? height + 0.1 : height;
        parts.push(boxWithAngle(postMat, p.boxPos[0], 0, p.boxPos[1], p.postW, postH, post, p.angle));
    }

    const infillTop = height - 0.05;
    const infillY = Math.min(plinth, Math.max(0, infillTop - 0.05));
    const infillH = Math.max(0.05, infillTop - infillY);

    for (const run of internalRuns) {
        const mid = mix(run.a, run.b, 0.5);
        if (plinth > 0) {
            parts.push(boxWithAngle('plinth', mid[0], 0, mid[1], run.length, plinth, 0.15, run.angle));
        }

        if (type === 'WALL') {
            parts.push(boxWithAngle('wall', mid[0], 0, mid[1], run.length, height, 0.24, run.angle));
            continue;
        }

        const startPostW = run.hasGateStart ? Math.min(post, run.length) : post;
        const endPostW = run.hasGateEnd ? Math.min(post, run.length) : post;
        const uPositions = Array.from({ length: run.spans + 1 }, (_, k) => {
            if (k === 0) return run.hasGateStart ? startPostW / 2 : 0;
            if (k === run.spans) return run.hasGateEnd ? run.length - endPostW / 2 : run.length;
            return (run.length * k) / run.spans;
        });

        for (let s = 0; s < run.spans; s++) {
            const leftClear = s === 0 ? startPostW / 2 : post / 2;
            const rightClear = s === run.spans - 1 ? endPostW / 2 : post / 2;
            const u0 = uPositions[s] + leftClear;
            const u1 = uPositions[s + 1] - rightClear;
            const uMid = (uPositions[s] + uPositions[s + 1]) / 2;
            const spanW = u1 - u0 > 0.01 ? u1 - u0 : Math.max(0.01, (uPositions[s + 1] - uPositions[s]) * 0.5);
            const spanCenterU = u1 - u0 > 0.01 ? (u0 + u1) / 2 : uMid;
            const c = shift(run.a, run.dir, spanCenterU);

            if (type === 'PANEL') {
                parts.push(boxWithAngle('infill', c[0], infillY, c[1], spanW, infillH, 0.04, run.angle));
            } else if (type === 'MESH') {
                parts.push(boxWithAngle('mesh', c[0], infillY, c[1], spanW, infillH, 0.01, run.angle));
            } else if (type === 'PICKET') {
                const railH = Math.min(0.05, infillH * 0.15);
                const railLowY = infillY + infillH * 0.2;
                const railHighY = infillY + infillH * 0.78 - railH;
                parts.push(boxWithAngle('infill', c[0], railLowY, c[1], spanW, railH, 0.025, run.angle));
                parts.push(boxWithAngle('infill', c[0], railHighY, c[1], spanW, railH, 0.025, run.angle));
                for (const { offset, width } of picketOffsets(spanW)) {
                    const pc = shift(c, run.dir, offset);
                    parts.push(boxWithAngle('infill', pc[0], infillY, pc[1], width, infillH, 0.02, run.angle));
                }
            }
        }
    }

    return parts;
}

function buildLeafParts(x0, x1, gateH, type) {
    const leafW = Math.max(0.06, x1 - x0);
    const cx = (x0 + x1) / 2;
    const clearY = Math.min(0.04, gateH * 0.1);
    const leafH = Math.max(0.1, gateH - clearY);
    const frameW = Math.min(0.05, leafW * 0.2);
    const frameH = Math.min(0.05, leafH * 0.15);
    const frameD = 0.05;
    const innerW = Math.max(0.02, leafW - 2 * frameW);
    const innerH = Math.max(0.02, leafH - 2 * frameH);
    const innerY = clearY + frameH;
    const fillMat = type === 'MESH' ? 'mesh' : 'infill';

    const frame = [
        localBox('post', x0 + frameW / 2, clearY, 0, frameW, leafH, frameD),
        localBox('post', x1 - frameW / 2, clearY, 0, frameW, leafH, frameD),
        localBox('post', cx, clearY, 0, innerW, frameH, frameD),
        localBox('post', cx, gateH - frameH, 0, innerW, frameH, frameD)
    ];

    if (type === 'MESH') {
        return [...frame, localBox('mesh', cx, innerY, 0, innerW, innerH, 0.01)];
    }
    if (type === 'PICKET') {
        const pickets = picketOffsets(innerW).map(({ offset, width }) =>
            localBox('infill', cx + offset, innerY, 0, width, innerH, 0.02)
        );
        return [...frame, ...pickets];
    }
    return [...frame, localBox(fillMat, cx, innerY, 0, innerW, innerH, 0.025)];
}

/**
 * Zmiana istniejącej bramy albo furtki: { kind, width, flip, side, at, edge }, gdzie edge to odległość od początku
 * boku do krawędzi. Zwraca { gates, gate, placed } albo { error }, gdy po zmianie nie mieściłaby się w płocie.
 */
export function changeGate(fence, id, change) {
    const old = (fence.gates || []).find(g => g.id === id);
    if (!old) return { error: 'Nie ma takiej bramy' };
    const { edge, ...rest } = change, gate = { ...old, ...rest };
    // Furtka i brama mają zupełnie inne szerokości, więc po zamianie obowiązuje domyślna
    if (change.width === undefined && (gate.kind === 'WICKET') !== (old.kind === 'WICKET')) delete gate.width;
    if (edge !== undefined) gate.at = Math.round((edge + (gate.width > 0 ? gate.width : GATE_TYPES[gate.kind].width) / 2) * 1000) / 1000;
    // Kierunek odjazdu dobiera się sam, chyba że właśnie o niego chodzi
    const flips = gate.kind === 'SLIDING' && change.flip === undefined ? [!!old.flip, !old.flip] : [!!gate.flip];
    const before = fenceLayout(fence).rejected;
    for (const flip of flips) {
        const next = { ...gate, flip }, gates = fence.gates.map(g => g.id === id ? next : g);
        const layout = fenceLayout({ ...fence, gates });
        // Przy zachodzeniu odpada brama dalsza na liście, więc żadna nie może odpaść przez tę zmianę
        if (layout.rejected.every(r => r !== id && before.includes(r))) return { gates, gate: next, placed: layout.gates.find(g => g.id === id) };
    }
    return { error: `${GATE_TYPES[gate.kind].name} nie mieści się w tym miejscu płotu` };
}

/** Miejsce przeciąganej bramy: najbliższy bok płotu i odległość środka od jego początku, albo null z dala od płotu. */
export function gateSpot(fence, id, x, z) {
    const gate = (fence.gates || []).find(g => g.id === id);
    if (!gate) return null;
    const half = (gate.width > 0 ? gate.width : GATE_TYPES[gate.kind].width) / 2;
    const points = fence.points, sides = fence.closed ? points.length : points.length - 1;
    let best = null;
    for (let side = 0; side < sides; side++) {
        const a = points[side], b = points[(side + 1) % points.length], length = Math.hypot(b.x - a.x, b.z - a.z);
        if (length < 2 * (half + CORNER_MARGIN)) continue;
        const t = ((x - a.x) * (b.x - a.x) + (z - a.z) * (b.z - a.z)) / length;
        const near = Math.max(0, Math.min(length, t)), d = Math.hypot(a.x + (b.x - a.x) * near / length - x, a.z + (b.z - a.z) * near / length - z);
        if (d > 1.5 || (best && d >= best.d)) continue;
        const at = Math.max(half + CORNER_MARGIN, Math.min(length - half - CORNER_MARGIN, Math.round(t * 20) / 20));
        best = { d, side, at: Math.round(at * 1000) / 1000 };
    }
    return best && { side: best.side, at: best.at };
}

/** Miejsce zasilania napędu [x, z]: za słupkiem po stronie otwierania, przy przesuwnej po stronie, w którą odjeżdża. */
export function gateSupplyPoint(gate) {
    const inward = gate.flip ? -1 : 1, [dx, dz] = gate.dir, [nx, nz] = gate.normal;
    const [px, pz] = gate.kind === 'SLIDING' ? (gate.flip ? [gate.b[0] + dx * 0.6, gate.b[1] + dz * 0.6] : [gate.a[0] - dx * 0.6, gate.a[1] - dz * 0.6]) : [gate.b[0] + dx * 0.3, gate.b[1] + dz * 0.3];
    return [px + nx * 0.35 * inward, pz + nz * 0.35 * inward];
}

/** Skrzydła bramy w jej układzie lokalnym (początek w center, oś x wzdłuż dir, oś z wzdłuż normal). */
export function gateLeaves(gate, fence) {
    if (!gate || !Object.hasOwn(GATE_TYPES, gate.kind)) return [];
    const width = gate.width > 0 ? gate.width : GATE_TYPES[gate.kind].width;
    const flip = !!gate.flip;
    const { type, height } = resolveFenceParams(fence);
    const gateH = type === 'WALL' ? 1.6 : height;

    if (gate.kind === 'SWING') {
        const sign = flip ? -1 : 1;
        return [
            {
                pivot: pt2(-width / 2, 0),
                turn: clean(sign * (Math.PI / 2)),
                slide: 0,
                parts: buildLeafParts(GATE_GAP, width / 2 - GATE_GAP / 2, gateH, type)
            },
            {
                pivot: pt2(width / 2, 0),
                turn: clean(-sign * (Math.PI / 2)),
                slide: 0,
                parts: buildLeafParts(-(width / 2 - GATE_GAP / 2), -GATE_GAP, gateH, type)
            }
        ];
    }

    if (gate.kind === 'WICKET') {
        const sign = flip ? -1 : 1;
        return [
            {
                pivot: pt2(-width / 2, 0),
                turn: clean(sign * (Math.PI / 2)),
                slide: 0,
                parts: buildLeafParts(GATE_GAP, width - GATE_GAP, gateH, type)
            }
        ];
    }

    // SLIDING
    return [
        {
            pivot: [0, 0],
            turn: 0,
            slide: clean(flip ? width : -width),
            parts: buildLeafParts(-width / 2 + GATE_GAP, width / 2 - GATE_GAP, gateH, type)
        }
    ];
}

function swingArc(hinge, closedDir, openDir, radius, pointsCount = 8) {
    return Array.from({ length: pointsCount }, (_, i) => {
        const alpha = (Math.PI / 2) * (i / (pointsCount - 1));
        const ca = Math.cos(alpha);
        const sa = Math.sin(alpha);
        return pt2(
            hinge[0] + radius * (ca * closedDir[0] + sa * openDir[0]),
            hinge[1] + radius * (ca * closedDir[1] + sa * openDir[1])
        );
    });
}

/** Symbol ogrodzenia na rzut 2D i wydruk: odcinki, kwadraty słupków, łuki otwierania i strefy odjazdu. */
export function fenceSymbol(fence) {
    const data = computeFence(fence);
    if (data.error) return { lines: [], posts: [], swings: [], zones: [] };

    const { runs, gates, internalPosts, params } = data;
    const lines = runs.map(r => [r.a, r.b]);

    const halfPost = Math.max(0.08, params.post) / 2;
    const posts = internalPosts.map(p => {
        const c0 = shift(p.pos, p.dir, -halfPost, p.normal, -halfPost);
        const c1 = shift(p.pos, p.dir, halfPost, p.normal, -halfPost);
        const c2 = shift(p.pos, p.dir, halfPost, p.normal, halfPost);
        const c3 = shift(p.pos, p.dir, -halfPost, p.normal, halfPost);
        return [c0, c1, c2, c3, c0];
    });

    const swings = [];
    const zones = [];
    for (const g of gates) {
        if (g.kind === 'SLIDING') {
            zones.push(g.zone);
            continue;
        }
        const sign = g.flip ? -1 : 1;
        const openDir = pt2(sign * g.normal[0], sign * g.normal[1]);
        if (g.kind === 'WICKET') {
            swings.push(swingArc(g.a, g.dir, openDir, g.width));
        } else if (g.kind === 'SWING') {
            const half = g.width / 2;
            const negDir = pt2(-g.dir[0], -g.dir[1]);
            swings.push(swingArc(g.a, g.dir, openDir, half));
            swings.push(swingArc(g.b, negDir, openDir, half));
        }
    }

    return { lines, posts, swings, zones };
}

/** Zestawienie wielu ogrodzeń: metry bieżące płotu bez bram oraz liczby słupków, bram i furtek. */
export function fenceReport(fences) {
    const totals = { length: 0, posts: 0, gates: 0, wickets: 0 };
    if (!Array.isArray(fences)) return totals;

    for (const fence of fences) {
        const layout = fenceLayout(fence);
        if (layout.error) continue;
        totals.length += layout.length;
        totals.posts += layout.posts.length;
        for (const g of layout.gates) {
            if (g.kind === 'WICKET') totals.wickets++;
            else if (g.kind === 'SLIDING' || g.kind === 'SWING') totals.gates++;
        }
    }
    return totals;
}
