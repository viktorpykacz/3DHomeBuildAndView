// Schody: stopnie, wysokość pod stopami i odczyt z rzutu CAD.
// Czyste funkcje bez DOM i Three.js (testy: tests/stairs.test.mjs).
//
// Schody: { id, x0, z0, x1, z1, shape: 'STRAIGHT' | 'U', entry: 'N' | 'S' | 'E' | 'W', turn: 'LEFT' | 'RIGHT',
//           winders, turnDepth, risers, open }
// entry to bok prostokąta, od którego się wchodzi (N = mniejsze z). Bieg 'U' wraca na ten sam bok,
// turn mówi, w którą stronę się skręca. winders to liczba stopni zabiegowych, 0 oznacza spocznik.

const STAIR_LAYER = /(schod|stair|trepp|escal)/i;
const OUTDOOR = /(zewn|taras|extern|exterior|outdoor|au(ss|ß)en)/i;
const MIN_WIDTH = 0.6, MAX_WIDTH = 2.5;    // m, szerokość biegu
const MIN_GOING = 0.2, MAX_GOING = 0.36;   // m, głębokość stopnia
const MIN_STRAIGHT_TREADS = 10;            // krótszy pojedynczy bieg to schody przecięte na rzucie

const isPlanX = entry => entry === 'W' || entry === 'E';

/** Wymiary prostokąta widziane przez wchodzącego: szerokość i głębokość. */
export function stairSize(s) {
    const dx = s.x1 - s.x0, dz = s.z1 - s.z0;
    return isPlanX(s.entry) ? { width: dz, depth: dx } : { width: dx, depth: dz };
}

/** Punkt lokalny (u od lewej do prawej, v w głąb) w układzie budynku. */
function toWorld(s, u, v) {
    if (s.entry === 'N') return { x: s.x1 - u, z: s.z0 + v };
    if (s.entry === 'S') return { x: s.x0 + u, z: s.z1 - v };
    if (s.entry === 'W') return { x: s.x0 + v, z: s.z0 + u };
    return { x: s.x1 - v, z: s.z1 - u };
}

export const defaultRisers = height => Math.max(2, Math.round(height / 0.175));

/** Liczba stopni zabiegowych, przy której oba biegi wychodzą równe. */
export const defaultWinders = risers => risers % 2 === 0 ? 5 : 6;

/** Szerokość biegu schodów L: oba biegi mieszczą się w prostokącie. */
export const lFlightWidth = (width, depth) => Math.max(0.6, Math.min(1.0, width * 0.5, depth * 0.5));

/** Promień i kąt jednego stopnia schodów kręconych; linia chodu na 60% promienia. */
export function spiralLayout(s) {
    const { width, depth } = stairSize(s), radius = Math.min(width, depth) / 2, treads = s.risers - 1;
    const step = Math.max(2 * Math.PI * 0.75 / treads, 0.22 / (0.6 * radius));
    return { radius, step, core: Math.min(0.1, radius * 0.15) };
}

/** Podział na biegi: { first, second, going } (dla schodów prostych second = 0). */
export function stairLayout(s) {
    const { width, depth } = stairSize(s);
    const treads = s.risers - 1;
    if (s.shape === 'SPIRAL') { const { radius, step } = spiralLayout(s); return { first: treads, second: 0, going: step * 0.6 * radius }; }
    if (s.shape === 'L') {
        const b = lFlightWidth(width, depth), straight = Math.max(2, treads - (s.winders || 1)), run1 = depth - b, run2 = width - b;
        const first = Math.max(1, Math.min(straight - 1, Math.round(straight * run1 / (run1 + run2))));
        return { first, second: straight - first, going: run1 / first, secondGoing: run2 / (straight - first), flight: b };
    }
    if (s.shape !== 'U') return { first: treads, second: 0, going: depth / treads };
    const turnDepth = Math.min(s.turnDepth || width / 2, depth * 0.8);
    const straight = Math.max(2, treads - (s.winders || 1));
    const first = Math.ceil(straight / 2);
    return { first, second: straight - first, going: (depth - turnDepth) / first };
}

/** Stopnie od dołu: [{ polygon: [{x, z}], y }], y to wysokość nad podłogą. Ostatnie podniesienie to już strop. */
export function stairTreads(s, height) {
    const local = localTreads(s), { width } = stairSize(s), mirror = (s.shape === 'U' || s.shape === 'L' || s.shape === 'SPIRAL') && s.turn === 'RIGHT';
    const rise = height / (local.length + 1);
    return local.map((polygon, i) => ({
        polygon: polygon.map(p => toWorld(s, mirror ? width - p.u : p.u, p.v)),
        y: rise * (i + 1)
    }));
}

/** Słupki balustrady: na krawędziach stopni leżących na boku prostokąta (side N/S/W/E), od strony duszy schodów L (INNER) albo na obwodzie kręconych (ARC). y to wierzch stopnia. */
export function stairRailPosts(s, height) {
    const treads = stairTreads(s, height), eps = 1e-6, x0 = Math.min(s.x0, s.x1), x1 = Math.max(s.x0, s.x1), z0 = Math.min(s.z0, s.z1), z1 = Math.max(s.z0, s.z1);
    const entrySide = { N: 'N', S: 'S', W: 'W', E: 'E' }[s.entry];
    const { width, depth } = stairSize(s), layout = s.shape === 'L' ? stairLayout(s) : null, mirror = s.turn === 'RIGHT';
    const local = (x, z) => { // odwrotność toWorld
        let u, v;
        if (s.entry === 'N') { u = s.x1 - x; v = z - s.z0; } else if (s.entry === 'S') { u = x - s.x0; v = s.z1 - z; }
        else if (s.entry === 'W') { u = z - s.z0; v = x - s.x0; } else { u = s.z1 - z; v = s.x1 - x; }
        return { u: mirror ? width - u : u, v };
    };
    const posts = [], exitSide = s.shape === 'SPIRAL' ? null : stairExit(s, height)?.side; // przez tę krawędź ostatniego stopnia się wychodzi
    treads.forEach(({ polygon, y }, k) => {
        if (s.shape === 'SPIRAL') {
            const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, far = polygon.reduce((best, p) => Math.hypot(p.x - cx, p.z - cz) > Math.hypot(best.x - cx, best.z - cz) - eps ? p : best, polygon[0]);
            const outer = polygon.filter(p => Math.abs(Math.hypot(p.x - cx, p.z - cz) - Math.hypot(far.x - cx, far.z - cz)) < 1e-3);
            const mid = outer[Math.floor(outer.length / 2)] || far;
            posts.push({ x: mid.x, z: mid.z, y, side: 'ARC' });
            return;
        }
        polygon.forEach((p, i) => {
            const q = polygon[(i + 1) % polygon.length], x = (p.x + q.x) / 2, z = (p.z + q.z) / 2;
            if (Math.hypot(q.x - p.x, q.z - p.z) < 0.05) return;
            let side = Math.abs(p.x - q.x) < eps && Math.abs(p.x - x0) < 1e-4 ? 'W' : Math.abs(p.x - q.x) < eps && Math.abs(p.x - x1) < 1e-4 ? 'E'
                : Math.abs(p.z - q.z) < eps && Math.abs(p.z - z0) < 1e-4 ? 'N' : Math.abs(p.z - q.z) < eps && Math.abs(p.z - z1) < 1e-4 ? 'S' : null;
            if (!side && layout) {
                const a = local(p.x, p.z), b = local(q.x, q.z), b0 = width - layout.flight, d0 = depth - layout.flight;
                const onInner = (Math.abs(a.u - b0) < 1e-4 && Math.abs(b.u - b0) < 1e-4 && Math.max(a.v, b.v) <= d0 + 1e-4) || (Math.abs(a.v - d0) < 1e-4 && Math.abs(b.v - d0) < 1e-4 && Math.max(a.u, b.u) <= b0 + 1e-4);
                if (onInner) side = 'INNER';
            }
            if (side && side !== entrySide && !(k === treads.length - 1 && side === exitSide)) posts.push({ x, z, y, side });
        });
    });
    return posts;
}

/** Stopnie w układzie lokalnym (u od lewej, v w głąb), dla skrętu w lewo. */
function localTreads(s) {
    const { width, depth } = stairSize(s);
    const { first, second, going } = stairLayout(s);
    const local = [];
    const rect = (u0, v0, u1, v1) => local.push([{ u: u0, v: v0 }, { u: u1, v: v0 }, { u: u1, v: v1 }, { u: u0, v: v1 }]);
    if (s.shape === 'SPIRAL') {
        // Stopnie w wachlarzu wokół słupa, od frontu w prawo i dalej w lewo dookoła (skręt w lewo)
        const { radius, step, core } = spiralLayout(s), cu = width / 2, cv = depth / 2, at = (a, r) => ({ u: cu + r * Math.sin(a), v: cv - r * Math.cos(a) });
        for (let i = 0; i < first; i++) {
            const a0 = i * step, a1 = (i + 1) * step, arc = Array.from({ length: 5 }, (_, k) => a0 + (a1 - a0) * k / 4);
            local.push([...arc.map(a => at(a, radius)), ...arc.reverse().map(a => at(a, core))]);
        }
        return local;
    }
    if (s.shape === 'L') {
        // Pierwszy bieg wzdłuż prawego boku, narożnik w prawym tylnym rogu, drugi bieg wzdłuż tylnego boku w lewo
        const { flight: b, secondGoing } = stairLayout(s), u0 = width - b, v0 = depth - b;
        for (let i = 0; i < first; i++) rect(u0, i * going, width, (i + 1) * going);
        if (!s.winders) rect(u0, v0, width, depth);
        else {
            const onEdge = a => { const t = Math.min(b / Math.max(1e-9, Math.abs(Math.cos(a))), b / Math.max(1e-9, Math.sin(a))); return { u: u0 + Math.cos(a) * t, v: v0 + Math.sin(a) * t }; };
            for (let i = 0; i < s.winders; i++) {
                const a0 = Math.PI / 2 * i / s.winders, a1 = Math.PI / 2 * (i + 1) / s.winders;
                const corner = Math.PI / 4 > a0 + 1e-6 && Math.PI / 4 < a1 - 1e-6 ? [{ u: width, v: depth }] : [];
                local.push([{ u: u0, v: v0 }, onEdge(a0), ...corner, onEdge(a1)]);
            }
        }
        for (let i = 0; i < second; i++) rect(u0 - (i + 1) * secondGoing, v0, u0 - i * secondGoing, depth);
        return local;
    }
    if (s.shape !== 'U') {
        for (let i = 0; i < first; i++) rect(0, i * going, width, (i + 1) * going);
    } else {
        // Opis dla skrętu w lewo: pierwszy bieg po prawej
        const mid = width / 2, start = first * going, far = depth - start;
        for (let i = 0; i < first; i++) rect(mid, i * going, width, (i + 1) * going);
        if (!s.winders) {
            rect(0, start, width, depth);
        } else {
            const corner = Math.atan2(far, mid);
            const onEdge = a => {
                const t = Math.min(mid / Math.max(1e-9, Math.abs(Math.cos(a))), far / Math.max(1e-9, Math.sin(a)));
                return { u: mid + Math.cos(a) * t, v: start + Math.sin(a) * t };
            };
            for (let i = 0; i < s.winders; i++) {
                const a0 = Math.PI * i / s.winders, a1 = Math.PI * (i + 1) / s.winders;
                const corners = [corner, Math.PI - corner].filter(a => a > a0 + 1e-6 && a < a1 - 1e-6).map(onEdge);
                local.push([{ u: mid, v: start }, onEdge(a0), ...corners, onEdge(a1)]);
            }
        }
        for (let i = 0; i < second; i++) rect(0, start - (i + 1) * going, mid, start - i * going);
    }
    return local;
}

function contains(polygon, x, z) {
    let hit = false;
    polygon.forEach((p, i) => {
        const q = polygon[(i + 1) % polygon.length];
        if ((p.z > z) !== (q.z > z) && x < p.x + (z - p.z) * (q.x - p.x) / (q.z - p.z)) hit = !hit;
    });
    return hit;
}

/** Wysokość stopnia pod punktem albo null. */
export function treadHeightAt(treads, x, z) {
    const tread = treads.find(t => contains(t.polygon, x, z));
    return tread ? tread.y : null;
}

/** Schody z prostokąta narysowanego dwoma kliknięciami: pierwsze wskazuje bok, od którego się wchodzi. */
export function stairFromCorners(a, b, shape) {
    const rect = { x0: Math.min(a.x, b.x), z0: Math.min(a.z, b.z), x1: Math.max(a.x, b.x), z1: Math.max(a.z, b.z) };
    const alongX = rect.x1 - rect.x0 > rect.z1 - rect.z0;
    const entry = alongX ? (a.x <= b.x ? 'W' : 'E') : (a.z <= b.z ? 'N' : 'S');
    return { ...rect, shape, entry };
}

/** Równe stopnie: grupy równoległych linii tej samej długości w stałych odstępach. u wzdłuż linii, v w poprzek. */
function findFlights(segs) {
    const groups = [];
    for (const s of segs) {
        if (Math.abs(s.v2 - s.v1) > 0.011) continue;
        const a = Math.min(s.u1, s.u2), b = Math.max(s.u1, s.u2);
        if (b - a < MIN_WIDTH || b - a > MAX_WIDTH) continue;
        let g = groups.find(x => Math.abs(x.a - a) < 0.03 && Math.abs(x.b - b) < 0.03);
        if (!g) groups.push(g = { a, b, vs: [] });
        g.vs.push(s.v1);
    }
    const flights = [];
    for (const g of groups) {
        const vs = g.vs.sort((p, q) => p - q).filter((v, i, all) => i === 0 || v - all[i - 1] > 0.02);
        let run = [];
        const flush = () => {
            if (run.length >= 4) flights.push({ a: g.a, b: g.b, from: run[0], to: run[run.length - 1], treads: run.length - 1 });
        };
        for (const v of vs) {
            const step = v - run[run.length - 1], going = run[1] - run[0];
            if (run.length && (step < MIN_GOING || step > MAX_GOING || (run.length > 1 && Math.abs(step - going) > 0.02))) {
                flush();
                run = step >= MIN_GOING && step <= MAX_GOING ? [run[run.length - 1]] : [];
            }
            run.push(v);
        }
        flush();
    }
    return flights;
}

/**
 * Odczytuje schody z warstwy schodów wewnętrznych.
 * @returns {{stairs: Array, partial: boolean}} partial: widać tylko przecięty bieg, kompletne schody są na rzucie wyższego piętra
 */
export function recognizeStairs({ layers = [], scale, cx, cy }) {
    const segs = layers
        .filter(l => STAIR_LAYER.test(l.name || l.Name || '') && !OUTDOOR.test(l.name || l.Name || ''))
        .flatMap(l => l.segments || l.Segments || [])
        .map(s => ({
            x1: ((s.x1 ?? s.X1) - cx) * scale, z1: -((s.y1 ?? s.Y1) - cy) * scale,
            x2: ((s.x2 ?? s.X2) - cx) * scale, z2: -((s.y2 ?? s.Y2) - cy) * scale
        }));
    const stairs = [];
    let partial = false;

    for (const alongZ of [true, false]) { // kierunek wchodzenia
        const local = segs.map(s => alongZ
            ? { u1: s.x1, v1: s.z1, u2: s.x2, v2: s.z2 }
            : { u1: s.z1, v1: s.x1, u2: s.z2, v2: s.x2 });
        const slanted = local.filter(s => Math.abs(s.u2 - s.u1) > 0.03 && Math.abs(s.v2 - s.v1) > 0.03);
        // Grot strzałki: ukośna linia kończąca się na osi biegu przy jego krawędzi
        const hasTip = (flight, v) => slanted.some(s => Math.hypot(s.u2 - s.u1, s.v2 - s.v1) > 0.1 &&
            [[s.u1, s.v1], [s.u2, s.v2]].some(([u, w]) => Math.abs(u - (flight.a + flight.b) / 2) < 0.05 && Math.abs(w - v) < 0.05));
        const flights = findFlights(local).sort((p, q) => p.a - q.a);
        const used = new Set();
        const add = (u0, u1, v0, v1, entryAtLow, props) => {
            const rect = alongZ ? { x0: u0, x1: u1, z0: v0, z1: v1 } : { z0: u0, z1: u1, x0: v0, x1: v1 };
            for (const k of Object.keys(rect)) rect[k] = Math.round(rect[k] * 1000) / 1000;
            stairs.push({ ...rect, entry: alongZ ? (entryAtLow ? 'N' : 'S') : (entryAtLow ? 'W' : 'E'), ...props });
        };

        flights.forEach((f, i) => {
            if (used.has(f)) return;
            const pair = flights.slice(i + 1).find(g => !used.has(g) && g.a >= f.b - 0.05 && g.a - f.b < 0.3 &&
                Math.abs((g.b - g.a) - (f.b - f.a)) < 0.1 && Math.min(f.to, g.to) - Math.max(f.from, g.from) > 0.5 * (f.to - f.from));
            if (!pair) return;
            used.add(f).add(pair);
            const low = Math.min(f.from, pair.from), high = Math.max(f.to, pair.to);
            const reach = local.filter(s => Math.min(s.u1, s.u2) > f.a - 0.05 && Math.max(s.u1, s.u2) < pair.b + 0.05).flatMap(s => [s.v1, s.v2]);
            const beyondLow = low - Math.min(...reach.filter(v => v > low - MAX_WIDTH));
            const beyondHigh = Math.max(...reach.filter(v => v < high + MAX_WIDTH)) - high;
            if (Math.max(beyondLow, beyondHigh) < MIN_WIDTH * 0.8) { partial = true; return; } // bez nawrotu to dwa osobne biegi
            const entryAtLow = beyondHigh >= beyondLow;
            const turnAt = entryAtLow ? high : low, turnDepth = Math.max(beyondLow, beyondHigh);

            const mid = (f.b + pair.a) / 2;
            const rays = new Set(slanted.flatMap(s => {
                const ends = [[s.u1, s.v1, s.u2, s.v2], [s.u2, s.v2, s.u1, s.v1]];
                return ends.filter(([u, v, u2, v2]) => Math.hypot(u - mid, v - turnAt) < 0.15 && Math.hypot(u2 - u, v2 - v) > 0.5)
                    .map(([u, v, u2, v2]) => Math.round(Math.atan2(v2 - v, u2 - u) / 0.09));
            }));
            const winders = rays.size >= 2 ? rays.size + 1 : 0;
            const open = entryAtLow ? low : high;
            const tipF = hasTip(f, open), tipP = hasTip(pair, open);
            // f ma mniejsze u. Wchodzący od N i od E widzi u rosnące w lewo
            const firstIsF = tipP && !tipF;
            const growsLeft = alongZ ? entryAtLow : !entryAtLow;
            const firstOnLeft = firstIsF !== growsLeft;
            add(f.a, pair.b, entryAtLow ? low : low - turnDepth, entryAtLow ? high + turnDepth : high, entryAtLow, {
                shape: 'U', turn: firstOnLeft ? 'RIGHT' : 'LEFT', winders, turnDepth: Math.round(turnDepth * 1000) / 1000,
                risers: f.treads + pair.treads + (winders || 1) + 1, uncertain: tipF === tipP
            });
        });
        for (const f of flights) {
            if (used.has(f)) continue;
            if (f.treads < MIN_STRAIGHT_TREADS) { partial = true; continue; }
            const up = hasTip(f, f.to), down = hasTip(f, f.from);
            add(f.a, f.b, f.from, f.to, up || !down, { shape: 'STRAIGHT', turn: 'LEFT', winders: 0, risers: f.treads + 1, uncertain: up === down });
        }
    }
    return { stairs, partial: partial && !stairs.length };
}

/**
 * Wyjście ze schodów na piętrze: bok prostokąta otworu (N/S/W/E), przez który schodzi się z ostatniego stopnia,
 * i zakres wzdłuż tego boku zajęty przez ostatni stopień ({ side, from, to } w x albo z). Tam balustrada otworu ma przerwę.
 */
export function stairExit(s, height) {
    const treads = stairTreads(s, height);
    if (treads.length < 2) return null;
    const centre = poly => ({ x: poly.reduce((a, p) => a + p.x, 0) / poly.length, z: poly.reduce((a, p) => a + p.z, 0) / poly.length });
    const last = treads.at(-1).polygon, a = centre(treads.at(-2).polygon), b = centre(last), dx = b.x - a.x, dz = b.z - a.z;
    const side = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 'E' : 'W') : (dz > 0 ? 'S' : 'N');
    const along = side === 'N' || side === 'S' ? last.map(p => p.x) : last.map(p => p.z);
    return { side, from: Math.min(...along), to: Math.max(...along) };
}

/** Spód stopnia nad podłogą: pod ażurowym i kręconym sama deska, pod pełnym płyta biegu. y to wierzch, rise to podniesienie. */
export const treadBottom = (stair, y, rise) => stair.open || stair.shape === 'SPIRAL' ? y - 0.05 : Math.max(0, y - rise - 0.18);

const EDGE = 0.01; // m, ściana licująca z brzegiem schodów nie stoi pod nimi

function nearSegment(p, q, x, z) {
    const dx = q.x - p.x, dz = q.z - p.z, t = Math.max(0, Math.min(1, ((x - p.x) * dx + (z - p.z) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(x - p.x - dx * t, z - p.z - dz * t) < 0.001;
}

const covers = (polygon, x, z) => contains(polygon, x, z) || polygon.some((p, i) => nearSegment(p, polygon[(i + 1) % polygon.length], x, z));

/**
 * Odcinki ściany stojące pod schodami: [{ from, to, top }] w metrach od jej początku, top to spód stopni nad podłogą.
 * Liczy się oś ściany; na styku dwóch biegów ściana sięga pod wyższy.
 */
export function wallCutsUnderStairs(stairs, height, { start, end }) {
    const dx = end.x - start.x, dz = end.z - start.z, length = Math.hypot(dx, dz);
    if (length < 1e-6 || !stairs?.length) return [];
    const under = stairs.map(stair => {
        const treads = stairTreads(stair, height), rise = height / (treads.length + 1);
        const x0 = Math.min(stair.x0, stair.x1) + EDGE, x1 = Math.max(stair.x0, stair.x1) - EDGE;
        const z0 = Math.min(stair.z0, stair.z1) + EDGE, z1 = Math.max(stair.z0, stair.z1) - EDGE;
        return { treads: treads.map(t => ({ polygon: t.polygon, bottom: treadBottom(stair, t.y, rise) })), inside: (x, z) => x > x0 && x < x1 && z > z0 && z < z1,
            lines: [[{ x: x0, z: z0 }, { x: x1, z: z0 }], [{ x: x1, z: z0 }, { x: x1, z: z1 }], [{ x: x1, z: z1 }, { x: x0, z: z1 }], [{ x: x0, z: z1 }, { x: x0, z: z0 }]] };
    });
    // Podział osi w miejscach, gdzie przecina krawędzie stopni i brzeg schodów
    const cuts = [0, length];
    for (const { treads, lines } of under) {
        for (const [p, q] of [...lines, ...treads.flatMap(t => t.polygon.map((p, i) => [p, t.polygon[(i + 1) % t.polygon.length]]))]) {
            const ex = q.x - p.x, ez = q.z - p.z, det = dx * ez - dz * ex;
            if (Math.abs(det) < 1e-9) continue;
            const t = ((p.x - start.x) * ez - (p.z - start.z) * ex) / det, s = ((p.x - start.x) * dz - (p.z - start.z) * dx) / det;
            if (t > 0 && t < 1 && s > -1e-6 && s < 1 + 1e-6) cuts.push(t * length);
        }
    }
    cuts.sort((a, b) => a - b);
    const out = [];
    let from = 0;
    for (const to of cuts) {
        if (to - from < 1e-4) continue;
        const x = start.x + dx * (from + to) / 2 / length, z = start.z + dz * (from + to) / 2 / length;
        const bottoms = under.flatMap(u => u.inside(x, z) ? u.treads.filter(t => covers(t.polygon, x, z)).map(t => t.bottom) : []);
        if (bottoms.length) {
            const top = Math.max(...bottoms), last = out.at(-1);
            if (last && Math.abs(last.to - from) < 1e-4 && Math.abs(last.top - top) < 1e-4) last.to = to;
            else out.push({ from, to, top });
        }
        from = to;
    }
    // Ściana zaczynająca się tuż przy brzegu schodów nie zostawia tam centymetrowego słupka
    for (const cut of out) { if (cut.from < EDGE + 1e-4) cut.from = 0; if (cut.to > length - EDGE - 1e-4) cut.to = length; }
    return out;
}

/** Wierzch ściany (odcinki wallTopProfile, t 0..1) obniżony pod schodami; obcięte odcinki liczą się jak pod dachem, więc przycinają też otwory. */
export function underStairs(top, cuts, length) {
    if (!cuts.length) return top;
    const spans = cuts.map(c => ({ t0: c.from < 1e-6 ? -Infinity : c.from / length, t1: c.to > length - 1e-6 ? Infinity : c.to / length, top: c.top }));
    return top.flatMap(part => {
        const ts = [...new Set([part.t0, part.t1, ...spans.flatMap(c => [c.t0, c.t1]).filter(t => t > part.t0 + 1e-6 && t < part.t1 - 1e-6)])].sort((a, b) => a - b);
        const at = (line, t) => line[0] + (line[1] - line[0]) * (t - part.t0) / (part.t1 - part.t0);
        return ts.slice(1).map((t1, i) => {
            const t0 = ts[i], cut = spans.find(c => c.t0 < (t0 + t1) / 2 && c.t1 > (t0 + t1) / 2);
            const line = l => [at(l, t0), at(l, t1)].map(y => cut ? Math.min(y, cut.top) : y);
            const front = line(part.front), back = line(part.back);
            const lowered = cut && (cut.top < at(part.front, t0) - 1e-6 || cut.top < at(part.back, t1) - 1e-6);
            return { t0, t1, front, back, roofed: part.roofed || !!lowered };
        });
    });
}
