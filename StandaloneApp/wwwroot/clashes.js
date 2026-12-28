// Koordynacja instalacji: kolizje tras, odstępy w ziemi i przepusty przez ściany, stropy i fundament.
// Czyste funkcje bez DOM i Three.js (testy: tests/clashes.test.mjs). Przypomnienia, nie projekt branżowy.
import { PIPE_KINDS } from './pipes.js';
import { levelAt } from './floor-levels.js';

export const CLASH_RULES = {
    diameter: 32,     // mm: kolizja liczy się, gdy oba przewody są co najmniej tak grube; cieńszy omija
    ends: 0.3,        // m przy końcach tras, gdzie przewody się schodzą
    merge: 0.5,       // m: kolizje tej samej pary bliżej siebie to jedna
    spacing: { usual: 0.5, sewage: 1.0 }, // odstęp w ziemi obok siebie
    depth: 0.2,       // odstęp w pionie przy skrzyżowaniu w ziemi
    along: 1.0,       // tyle metrów zbliżenia jest już problemem
    sleeves: [25, 32, 40, 50, 75, 110, 160, 200, 250, 315]
};

const round = v => Math.round(v * 100) / 100 + 0;
const number = v => String(round(v)).replace('.', ',');
const buried = run => run.kind.endsWith('_BURIED');
const diameterOf = run => run.diameter || PIPE_KINDS[run.kind].diameter;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const length = v => Math.hypot(...v);
const at = (a, d, t) => [a[0] + d[0] * t, a[1] + d[1] * t, a[2] + d[2] * t];
const clamp = t => Math.max(0, Math.min(1, t));
const segments = path => path.slice(1).map((b, i) => [path[i], b]).filter(([a, b]) => length(sub(b, a)) > 1e-6);

// Najbliższe punkty dwóch odcinków, tylko gdy się przecinają kierunkami (równoległe układa się obok siebie)
function closest([p, q], [r, s]) {
    const d1 = sub(q, p), d2 = sub(s, r), w = sub(p, r), a = dot(d1, d1), e = dot(d2, d2), b = dot(d1, d2);
    const det = a * e - b * b;
    if (det < 0.05 * a * e) return null;
    let t = clamp((b * dot(d2, w) - e * dot(d1, w)) / det);
    const u = clamp((b * t + dot(d2, w)) / e);
    t = clamp((b * u - dot(d1, w)) / a);
    const one = at(p, d1, t), two = at(r, d2, u);
    return { point: one, other: two, distance: length(sub(one, two)) };
}

const planDistance = (p, [a, b]) => {
    const dx = b[0] - a[0], dz = b[2] - a[2], t = clamp(((p[0] - a[0]) * dx + (p[2] - a[2]) * dz) / (dx * dx + dz * dz || 1));
    return Math.hypot(p[0] - a[0] - dx * t, p[2] - a[2] - dz * t);
};

/** Ile metrów trasy `a` biegnie w rzucie bliżej niż `limit` od równoległych odcinków `b`. */
function alongside(a, b, limit) {
    let total = 0, where = null, least = Infinity;
    for (const [p, q] of segments(a)) {
        const d = sub(q, p), len = Math.hypot(d[0], d[2]);
        if (len < 1e-6) continue;
        const parallel = segments(b).filter(([r, s]) => {
            const e = sub(s, r), other = Math.hypot(e[0], e[2]);
            return other > 1e-6 && Math.abs(d[0] * e[2] - d[2] * e[0]) < 0.2 * len * other;
        });
        for (let k = 0.125; k < len; k += 0.25) {
            const point = at(p, d, k / len), away = Math.min(Infinity, ...parallel.map(seg => planDistance(point, seg)));
            if (away >= limit) continue;
            total += 0.25;
            if (away < least) { least = away; where = point; }
        }
    }
    return { total, where, least };
}

/** Wynik: [{ type: 'CLASH' | 'SPACING', floor, x, y, z, kinds: [a, b], text }]. `y` względem posadzki kondygnacji. */
export function findClashes({ runs = [], floors = [] } = {}) {
    const found = [], world = runs.map(run => ({ run, path: run.path.map(([x, y, z]) => [x, y + floors[run.floor].elevation, z]) }));
    const name = run => / mm$|Ø/.test(PIPE_KINDS[run.kind].name) ? PIPE_KINDS[run.kind].name : `${PIPE_KINDS[run.kind].name} Ø${number(diameterOf(run))}`;
    const add = (type, run, point, kinds, text) => {
        const y = round(point[1] - floors[run.floor].elevation), x = round(point[0]), z = round(point[2]);
        if (found.some(f => f.type === type && f.floor === run.floor && f.kinds.join() === kinds.join() && Math.hypot(f.x - x, f.z - z) <= CLASH_RULES.merge)) return;
        found.push({ type, floor: run.floor, x, y, z, kinds, text });
    };
    world.forEach((one, i) => world.slice(i + 1).forEach(two => {
        const a = one.run, b = two.run;
        if (a.system === b.system) return;
        const kinds = [a.kind, b.kind].sort();
        if (buried(a) && buried(b)) {
            if (kinds.join() === 'GAS_BURIED,POWER_BURIED') return; // pilnuje tego kontrola przyłączy
            const limit = kinds.includes('SEWAGE_BURIED') ? CLASH_RULES.spacing.sewage : CLASH_RULES.spacing.usual;
            for (const s of segments(one.path)) for (const t of segments(two.path)) {
                const hit = closest(s, t);
                if (hit && Math.hypot(hit.point[0] - hit.other[0], hit.point[2] - hit.other[2]) < 0.01 && Math.abs(hit.point[1] - hit.other[1]) < CLASH_RULES.depth) {
                    add('SPACING', a, hit.point, kinds, `W ziemi krzyżują się na jednej głębokości: ${name(a)} i ${name(b)}.`);
                }
            }
            const near = alongside(one.path, two.path, limit);
            if (near.total >= CLASH_RULES.along) add('SPACING', a, near.where, kinds, `W ziemi ${name(a)} i ${name(b)} biegną obok siebie ${number(near.least)} m przez ok. ${number(near.total)} m; zalecane co najmniej ${number(limit)} m.`);
            return;
        }
        if (Math.min(diameterOf(a), diameterOf(b)) < CLASH_RULES.diameter) return;
        const ends = [one.path[0], one.path.at(-1), two.path[0], two.path.at(-1)];
        for (const s of segments(one.path)) for (const t of segments(two.path)) {
            const hit = closest(s, t);
            if (!hit || hit.distance >= (diameterOf(a) + diameterOf(b)) / 2000 - 0.005) continue;
            if (ends.some(e => length(sub(e, hit.point)) < CLASH_RULES.ends)) continue;
            add('CLASH', a, hit.point, kinds, `${name(a)} przecina się z: ${name(b)}, ${number(hit.point[1] - floors[a.floor].elevation - levelAt(floors[a.floor].lowered || [], hit.point[0], hit.point[2]))} m nad posadzką.`);
        }
    }));
    return found;
}

/** Średnica tulei w mm dla rur o podanych średnicach w jednym miejscu (z luzem 20 mm). */
export function sleeveSize(diameters) {
    const need = Math.hypot(...diameters) + 20;
    return CLASH_RULES.sleeves.find(s => s >= need) || CLASH_RULES.sleeves.at(-1);
}

// Przecięcie odcinka trasy z odcinkiem ściany w rzucie
function crossing([p, q], x0, z0, x1, z1, inclusive = false) {
    const dx = q[0] - p[0], dz = q[2] - p[2], ex = x1 - x0, ez = z1 - z0, det = dx * ez - dz * ex;
    if (Math.abs(det) <= 0.05 * Math.hypot(dx, dz) * Math.hypot(ex, ez)) return null;
    const t = ((x0 - p[0]) * ez - (z0 - p[2]) * ex) / det, u = ((x0 - p[0]) * dz - (z0 - p[2]) * dx) / det, eps = inclusive ? -1e-3 : 1e-3;
    if (t < eps || t > 1 - eps || u < -1e-3 || u > 1 + 1e-3) return null;
    return at(p, sub(q, p), t);
}

/**
 * Przepusty: [{ through: 'fundament' | 'ściana' | 'strop', floor, x, y, z, kinds, diameters, sleeve }].
 * Strop ma kondygnację, której jest podłogą. `edges` to obrys domu na kondygnacji `ground`.
 */
export function findPassages({ runs = [], floors = [], edges = [], ground = 0 } = {}) {
    const found = [];
    const add = (through, floor, point, run) => {
        const x = round(point[0]), y = round(point[1]), z = round(point[2]);
        let entry = found.find(f => f.through === through && f.floor === floor && Math.hypot(f.x - x, f.z - z) <= 0.15 && Math.abs(f.y - y) <= 0.15);
        if (!entry) found.push(entry = { through, floor, x, y, z, parts: [] });
        if (!entry.parts.some(p => p.kind === run.kind && p.diameter === diameterOf(run))) entry.parts.push({ kind: run.kind, diameter: diameterOf(run) });
    };
    for (const run of runs) {
        const floor = floors[run.floor];
        for (const [p, q] of segments(run.path)) {
            if (buried(run)) {
                for (const e of run.floor === ground ? edges : []) {
                    const hit = crossing([p, q], e.x0, e.z0, e.x1, e.z1, true);
                    if (hit && hit[1] < 0) add('fundament', run.floor, hit, run);
                }
                continue;
            }
            const low = floor.elevation + Math.min(p[1], q[1]), high = floor.elevation + Math.max(p[1], q[1]);
            if (Math.hypot(q[0] - p[0], q[2] - p[2]) < 1e-3) {
                floors.forEach((f, i) => { if (i > 0 && low < f.elevation - 0.01 && high >= f.elevation - 0.01) add('strop', i, [p[0], 0, p[2]], run); });
                continue;
            }
            for (const wall of floor.walls) {
                const hit = crossing([p, q], wall.start.x, wall.start.z, wall.end.x, wall.end.z);
                if (hit) add('ściana', run.floor, hit, run);
            }
        }
    }
    // Piony stojące jeden nad drugim to jedna rura, choć nie ma osobnej trasy przez strop
    floors.forEach((floor, i) => {
        if (i <= ground) return;
        for (const p of floor.points || []) if (p.category === 'STACK') add('strop', i, [p.x, 0, p.z], { kind: 'SEWAGE_110' });
    });
    const order = ['fundament', 'ściana', 'strop'];
    return found.map(({ parts, ...f }) => ({ ...f, kinds: parts.map(p => p.kind), diameters: parts.map(p => p.diameter), sleeve: sleeveSize(parts.map(p => p.diameter)) }))
        .sort((a, b) => order.indexOf(a.through) - order.indexOf(b.through) || a.floor - b.floor || a.x - b.x || a.z - b.z);
}

/** Wiersze: nr, kondygnacja, pomieszczenie, przez co, instalacje, tuleja (mm), wysokość (m). */
export function passageRows(passages, floorNames = [], roomAt = () => '') {
    return passages.map((p, i) => [`P${i + 1}`, floorNames[p.floor] ?? '', roomAt(p) || '', p.through,
        // Kable nie mają średnicy rury, a kanalizacja ma ją już w nazwie
        p.kinds.map((kind, k) => /kabel|OFC|U\/UTP|RG-6|HDMI|YKY/.test(PIPE_KINDS[kind].material) || / mm$/.test(PIPE_KINDS[kind].name) ? PIPE_KINDS[kind].name : `${PIPE_KINDS[kind].name} Ø${number(p.diameters[k])}`).join(', '), String(p.sleeve), number(p.y)]);
}
