// Trasy przewodów jednej kondygnacji w strefach instalacyjnych: w ścianach, w posadzce albo w stropie.
// Czyste funkcje bez DOM i Three.js (testy: tests/wiring.test.mjs).

export const WIRING_RULES = {
    bottom: 0.3,      // strefa dolna nad podłogą
    top: 0.3,         // strefa górna pod sufitem
    middle: 1.15,     // strefa przy blatach
    frame: 0.15,      // odstęp pionu od ościeżnicy
    endReserve: 0.3,  // zapas przewodu na każdym końcu
    join: 0.05        // ściany bliżej siebie są połączone
};

const round = v => Math.round(v * 1000) / 1000 + 0; // + 0 zamienia -0 na 0
const byId = (a, b) => String(a.id).localeCompare(String(b.id), 'pl', { numeric: true });
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** Oś ściany: długość, kierunek oraz miejsce i rzut punktu na nią. */
function axisOf(wall) {
    const dx = wall.end.x - wall.start.x, dz = wall.end.z - wall.start.z, length = Math.hypot(dx, dz);
    const x = length ? dx / length : 1, z = length ? dz / length : 0;
    return {
        wall, length, x, z,
        at: (u, y) => [round(wall.start.x + x * u), round(y), round(wall.start.z + z * u)],
        along: (px, pz) => (px - wall.start.x) * x + (pz - wall.start.z) * z,
        off: (px, pz) => Math.abs((px - wall.start.x) * z - (pz - wall.start.z) * x)
    };
}

const openingsOf = axis => (axis.wall.openings || []).map(o => ({ from: o.dist - o.width / 2, to: o.dist + o.width / 2, low: o.sill, high: o.sill + o.height }));

/** Czy poziomy odcinek od u0 do u1 na wysokości y wchodzi w otwór. */
const crossesRun = (axis, u0, u1, y) => openingsOf(axis).some(o => y > o.low + 1e-6 && y < o.high - 1e-6 && Math.max(u0, u1) > o.from + 1e-6 && Math.min(u0, u1) < o.to - 1e-6);

/** Czy pionowy odcinek w miejscu u od y0 do y1 wchodzi w otwór. */
const crossesDrop = (axis, u, y0, y1) => openingsOf(axis).some(o => u > o.from + 1e-6 && u < o.to - 1e-6 && Math.max(y0, y1) > o.low + 1e-6 && Math.min(y0, y1) < o.high - 1e-6);

const clampTo = (axis, u) => Math.max(0, Math.min(axis.length, u));
const framesOf = (axis, o, frame) => [clampTo(axis, o.from - frame), clampTo(axis, o.to + frame)];

/**
 * Jak z punktu na ścianie dojść pionem do wysokości `level`: warianty { path, u }. Gdy pion wchodzi w otwór,
 * przewód najpierw idzie w bok na wysokości punktu i schodzi przy ościeżnicy (po lewej albo po prawej).
 */
function drops(axis, u, y, level, frame) {
    const straight = !crossesDrop(axis, u, y, level);
    const places = straight ? [u] : openingsOf(axis).filter(o => u > o.from && u < o.to).flatMap(o => framesOf(axis, o, frame))
        .filter(v => !crossesRun(axis, u, v, y) && !crossesDrop(axis, v, y, level));
    return places.map(v => ({ u: v, path: [axis.at(u, y), axis.at(v, y), axis.at(v, level)] }));
}

/** Łamana bez powtórzonych punktów i punktów w środku prostego odcinka. */
function simplify(path) {
    const out = [];
    for (const p of path.map(q => q.map(round))) {
        if (out.length && distance(out.at(-1), p) < 1e-6) continue;
        if (out.length > 1) {
            const a = out.at(-2), b = out.at(-1);
            if (Math.abs(distance(a, b) + distance(b, p) - distance(a, p)) < 1e-9) out.pop();
        }
        out.push(p);
    }
    return out;
}

const lengthOf = path => path.slice(1).reduce((sum, p, i) => sum + distance(path[i], p), 0);

// ---- Graf tras w ścianach ----

/** Miejsca styku ścian: [{ a, ua, b, ub }] (narożniki, połączenia w T, skrzyżowania i odcinki w jednej linii). */
function junctions(axes, join) {
    const out = [];
    for (let i = 0; i < axes.length; i++) for (let j = i + 1; j < axes.length; j++) {
        const a = axes[i], b = axes[j], cross = a.x * b.z - a.z * b.x;
        if (Math.abs(cross) > 1e-3) {
            const rx = b.wall.start.x - a.wall.start.x, rz = b.wall.start.z - a.wall.start.z;
            const ua = (rx * b.z - rz * b.x) / cross, ub = (rx * a.z - rz * a.x) / cross;
            const reachA = b.wall.thickness / 2 + join, reachB = a.wall.thickness / 2 + join;
            if (ua >= -reachA && ua <= a.length + reachA && ub >= -reachB && ub <= b.length + reachB) out.push({ a, ua, b, ub });
            continue;
        }
        for (const ua of [0, a.length]) for (const ub of [0, b.length]) {
            const p = a.at(ua, 0), q = b.at(ub, 0);
            if (distance(p, q) <= join + 1e-9) out.push({ a, ua, b, ub });
        }
    }
    return out;
}

function createGraph() {
    const nodes = new Map();
    const node = p => {
        const key = p.join(' ');
        if (!nodes.has(key)) nodes.set(key, { key, p, next: new Set() });
        return nodes.get(key);
    };
    const edge = (p, q) => {
        const a = node(p), b = node(q);
        if (a !== b) { a.next.add(b); b.next.add(a); }
    };
    const chain = path => path.slice(1).forEach((p, i) => edge(path[i], p));
    return { nodes, node, edge, chain };
}

/** Najkrótsze drogi od punktu `from` (Dijkstra); zwraca funkcję dającą { path, length } do punktu albo null. */
function shortest(graph, from) {
    const best = new Map([[graph.node(from), { length: 0, previous: null }]]), open = new Set(best.keys()), done = new Set();
    while (open.size) {
        let current = null;
        for (const n of open) {
            const gap = current ? best.get(n).length - best.get(current).length : -1;
            if (gap < -1e-9 || (gap < 1e-9 && n.key < current.key)) current = n;
        }
        open.delete(current);
        done.add(current);
        for (const n of [...current.next].sort((a, b) => a.key < b.key ? -1 : 1)) {
            const length = best.get(current).length + distance(current.p, n.p);
            if (done.has(n) || (best.has(n) && best.get(n).length <= length + 1e-9)) continue;
            best.set(n, { length, previous: current });
            open.add(n);
        }
    }
    return to => {
        let current = graph.node(to);
        if (!best.has(current)) return null;
        const length = best.get(current).length, path = [];
        for (; current; current = best.get(current).previous) path.unshift(current.p);
        return { path, length };
    };
}

/** Funkcja route(a, b) dla przewodów w ścianach. */
function wallRouter(axes, ends, height, zone, rules) {
    const graph = createGraph(), upper = height - rules.top;
    const level = { BOTTOM: rules.bottom, TOP: upper, MIDDLE: rules.middle }[zone] ?? rules.bottom;
    const marks = new Map(axes.map(a => [a, new Set([0, a.length])]));
    const links = junctions(axes, rules.join);
    for (const { a, ua, b, ub } of links) { marks.get(a).add(ua); marks.get(b).add(ub); }

    // Piony przy ościeżnicach otworów przecinających strefę: tędy trasa przechodzi nad drzwiami
    for (const axis of axes) for (const o of openingsOf(axis)) {
        if (!(level > o.low && level < o.high)) continue;
        for (const u of framesOf(axis, o, rules.frame)) {
            marks.get(axis).add(u);
            if (!crossesDrop(axis, u, level, upper)) graph.edge(axis.at(u, level), axis.at(u, upper));
        }
    }

    for (const end of ends) {
        const face = [end.point.x, end.point.y, end.point.z].map(round);
        graph.node(face);
        if (end.axis) {
            for (const drop of drops(end.axis, end.u, face[1], level, rules.frame)) {
                marks.get(end.axis).add(drop.u);
                graph.chain([face, ...drop.path]);
            }
            continue;
        }
        // Punkt bez ściany: strop albo posadzka, prostopadle do najbliższej ściany i pionem do strefy
        const plane = face[1] > height / 2 ? height : 0;
        const feet = axes.map(axis => {
            const u = clampTo(axis, axis.along(face[0], face[2])), foot = axis.at(u, plane);
            return { axis, u, foot, gap: Math.hypot(foot[0] - face[0], foot[2] - face[2]) };
        }).filter(f => !crossesDrop(f.axis, f.u, plane, level)).sort((a, b) => a.gap - b.gap);
        const near = feet[0];
        if (!near) continue;
        marks.get(near.axis).add(near.u);
        graph.chain([face, [face[0], round(plane), face[2]], near.foot, near.axis.at(near.u, level)]);
    }

    for (const axis of axes) {
        const places = [...marks.get(axis)].sort((a, b) => a - b);
        for (const y of [level, upper]) for (let i = 1; i < places.length; i++) {
            if (!crossesRun(axis, places[i - 1], places[i], y)) graph.edge(axis.at(places[i - 1], y), axis.at(places[i], y));
        }
    }
    for (const { a, ua, b, ub } of links) for (const y of [level, upper]) graph.edge(a.at(ua, y), b.at(ub, y));

    const position = p => [p.x, p.y, p.z].map(round), cache = new Map();
    return (from, to) => {
        if (!cache.has(from)) cache.set(from, shortest(graph, position(from.point)));
        return cache.get(from)(position(to.point));
    };
}

// ---- Trasy w posadzce i w stropie ----

/** Funkcja route(a, b) dla przewodów w posadzce albo w stropie: pion w ścianie, potem prosto najpierw X, potem Z. */
function planeRouter(height, via, rules) {
    const plane = via === 'CEILING' ? height : 0;
    const access = ({ point, axis, u }) => {
        const face = [point.x, point.y, point.z].map(round);
        if (!axis) return [[face, [face[0], plane, face[2]]]];
        return drops(axis, u, face[1], plane, rules.frame).map(d => [face, ...d.path]);
    };
    return (from, to) => {
        let best = null;
        for (const a of access(from)) for (const b of access(to)) {
            const start = a.at(-1), end = b.at(-1), path = [...a, [end[0], plane, start[2]], ...[...b].reverse()];
            const length = lengthOf(path);
            if (!best || length < best.length - 1e-9) best = { path, length };
        }
        return best;
    };
}

/**
 * Trasa obwodu na jednej kondygnacji od `source` (rozdzielnica, szafa rack albo pion) przez `points`
 * { id, x, y, z, wallId? }. `star`: osobny przewód do każdego punktu, inaczej łańcuch od najbliższego.
 */
export function routeCircuit({ walls = [], height = 2.7, source, points = [], via = 'WALL', zone = 'BOTTOM', star = false, options = {} } = {}) {
    if (!source) return { routes: [], length: 0, cable: 0, unreached: points.map(p => p.id) };
    const rules = { ...WIRING_RULES, ...options };
    const axes = [...walls].sort(byId).map(axisOf).filter(a => a.length > 1e-6);
    const toEnd = point => {
        const axis = axes.find(a => a.wall.id === point.wallId) || null;
        return { point, id: point.id, axis, u: axis ? clampTo(axis, axis.along(point.x, point.z)) : 0 };
    };
    const root = toEnd(source), waiting = [...points].sort(byId).map(toEnd);
    const route = via === 'WALL' ? wallRouter(axes, [root, ...waiting], height, zone, rules) : planeRouter(height, via, rules);

    const routes = [], connected = [root];
    const add = (from, to, found) => {
        const path = simplify(found.path);
        routes.push({ from: from.id, to: to.id, path, length: round(lengthOf(path)) });
    };
    if (star) {
        for (const end of [...waiting]) {
            const found = route(root, end);
            if (!found) continue;
            add(root, end, found);
            waiting.splice(waiting.indexOf(end), 1);
        }
    } else {
        for (;;) {
            let best = null;
            for (const to of waiting) for (const from of connected) {
                const found = route(from, to);
                if (found && (!best || found.length < best.found.length - 1e-9)) best = { from, to, found };
            }
            if (!best) break;
            add(best.from, best.to, best.found);
            connected.push(best.to);
            waiting.splice(waiting.indexOf(best.to), 1);
        }
    }
    const length = round(routes.reduce((sum, r) => sum + r.length, 0));
    return { routes, length, cable: round(length + 2 * rules.endReserve * routes.length), unreached: waiting.map(e => e.id) };
}
