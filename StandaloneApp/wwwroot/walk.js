// Spacer: kolizje ze ścianami i wybór miejsca startu.
// Czyste funkcje bez DOM i Three.js (testy: tests/walk.test.mjs).

export const PERSON_RADIUS = 0.25; // m, bok człowieka mieści się w drzwiach 80 cm
export const MAX_STEP = 0.45;      // m, tyle w górę lub w dół da się przejść jednym krokiem
const BODY_HEIGHT = 1.6;           // m nad podłogą, do tej wysokości ciało zaczepia o ścianę
const SUBSTEP = 0.1;               // m, krótszy od promienia, żeby szybki krok nie przeskoczył ścianki

/** Przeszkoda: prostokąt obrócony o kierunek (ux, uz), od y0 do y1. along i across to połowy wymiarów. */
const solid = (cx, cz, ux, uz, along, across, y0, y1) => ({ cx, cz, ux, uz, along, across, y0, y1 });

/**
 * Ściany jednego piętra jako przeszkody. passageOf(opening) zwraca [od, do] w metrach od środka otworu
 * wzdłuż ściany, gdy otworem da się przejść, albo null, gdy jest zamknięty.
 * cutsOf(wall) zwraca odcinki [{ from, to, top }], w których ściana jest niższa (pod schodami).
 */
export function wallSolids(walls, elevation, passageOf = () => null, cutsOf = () => []) {
    const solids = [];
    for (const w of walls) {
        const dx = w.end.x - w.start.x, dz = w.end.z - w.start.z, length = Math.hypot(dx, dz);
        if (length < 1e-6) continue;
        const ux = dx / length, uz = dz / length;
        const gaps = (w.openings || []).map(op => ({ op, gap: passageOf(op) })).filter(p => p.gap)
            .map(({ op, gap }) => [op.dist + Math.min(...gap), op.dist + Math.max(...gap)]).sort((a, b) => a[0] - b[0]);
        const cuts = cutsOf(w);
        const piece = (from, to, height) => {
            if (to - from < 1e-6) return;
            const mid = (from + to) / 2;
            solids.push(solid(w.start.x + ux * mid, w.start.z + uz * mid, ux, uz, (to - from) / 2, w.thickness / 2, elevation, elevation + height));
        };
        const add = (from, to) => {
            let done = from;
            for (const c of cuts) {
                const a = Math.max(done, c.from), b = Math.min(to, c.to);
                if (b <= a) continue;
                piece(done, a, w.height);
                piece(a, b, Math.min(w.height, c.top));
                done = b;
            }
            piece(done, to, w.height);
        };
        let at = 0;
        for (const [from, to] of gaps) { add(at, Math.min(from, length)); at = Math.max(at, to); }
        add(at, length);
    }
    return solids;
}

/** Przeszkoda z bryły stojącej na podłodze, np. słupa. */
export const boxSolid = (x, z, width, depth, y0, y1, angle = 0) => solid(x, z, Math.cos(angle), -Math.sin(angle), width / 2, depth / 2, y0, y1);

/** Punkt we współrzędnych przeszkody i jego odległość od niej (ujemna w środku). */
function measure(s, x, z) {
    const dx = x - s.cx, dz = z - s.cz;
    const a = dx * s.ux + dz * s.uz, b = dz * s.ux - dx * s.uz;
    const ea = Math.abs(a) - s.along, eb = Math.abs(b) - s.across;
    return { a, b, ea, eb, distance: ea > 0 && eb > 0 ? Math.hypot(ea, eb) : Math.max(ea, eb) };
}

const blocks = (s, y) => s.y0 < y + BODY_HEIGHT && s.y1 > y + MAX_STEP;

/** Odległość od najbliższej przeszkody. */
export const clearance = (solids, x, z) => solids.reduce((min, s) => Math.min(min, measure(s, x, z).distance), Infinity);

/** Wypycha punkt z przeszkód najkrótszą drogą. null, gdy nie ma tu miejsca. */
function pushOut(solids, x, z, radius) {
    for (let i = 0; i < 12; i++) {
        let worst = null;
        for (const s of solids) {
            const m = measure(s, x, z);
            if (m.distance < radius - 1e-6 && (!worst || m.distance < worst.m.distance)) worst = { s, m };
        }
        if (!worst) return { x, z };
        const { s, m } = worst, push = radius - m.distance;
        let da = 0, db = 0;
        if (m.ea > 0 && m.eb > 0) { da = Math.sign(m.a) * m.ea / m.distance; db = Math.sign(m.b) * m.eb / m.distance; }
        else if (m.ea > m.eb) da = Math.sign(m.a) || 1;
        else db = Math.sign(m.b) || 1;
        x += (da * s.ux - db * s.uz) * push;
        z += (da * s.uz + db * s.ux) * push;
    }
    return null;
}

/** Ruch z miejsca from {x, y, z} o (dx, dz). Przy ścianie człowiek przesuwa się wzdłuż niej. */
export function movePerson(solids, from, dx, dz, radius = PERSON_RADIUS) {
    const near = solids.filter(s => blocks(s, from.y));
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / SUBSTEP));
    let at = { x: from.x, z: from.z };
    for (let i = 0; i < steps; i++) {
        const next = pushOut(near, at.x + dx / steps, at.z + dz / steps, radius);
        if (!next) break;
        at = next;
    }
    return at;
}

/** Długość widoku z punktu w kierunku (sx, sz) do najbliższej przeszkody, najwyżej max. */
function viewLength(solids, x, z, sx, sz, max = 30) {
    let length = max;
    for (const s of solids) {
        const { a, b } = measure(s, x, z), da = sx * s.ux + sz * s.uz, db = sz * s.ux - sx * s.uz;
        let from = 0, to = length;
        for (const [p, d, half] of [[a, da, s.along], [b, db, s.across]]) {
            if (Math.abs(d) < 1e-9) { if (Math.abs(p) > half) to = -1; continue; }
            const t0 = (-half - p) / d, t1 = (half - p) / d;
            from = Math.max(from, Math.min(t0, t1));
            to = Math.min(to, Math.max(t0, t1));
        }
        if (from <= to) length = from;
    }
    return length;
}

/**
 * Miejsce startu na zewnątrz, twarzą do wejścia. entrances: [{ p, dir }] od najważniejszego (dir na zewnątrz),
 * groundAt(x, z) to poziom podłoża albo -Infinity. null, gdy przed żadnym wejściem nie ma wolnego miejsca.
 */
export function outsidePlace(entrances, solids, groundAt) {
    for (const { p, dir } of entrances) {
        for (const away of [4.5, 4, 3.5, 3, 2.5, 2, 1.5, 1]) {
            const x = p[0] + dir[0] * away, z = p[1] + dir[1] * away, y = groundAt(x, z);
            if (!Number.isFinite(y)) continue;
            const near = solids.filter(s => blocks(s, y));
            if (clearance(near, x, z) < PERSON_RADIUS + 0.1 || viewLength(near, x, z, -dir[0], -dir[1], away) < away - 0.3) continue;
            return { x, y, z, yaw: Math.atan2(dir[0], dir[1]) };
        }
    }
    return null;
}

/** Miejsce startu: z dala od ścian i mebli, tam gdzie jest najdłuższy widok, twarzą w jego stronę. null, gdy nie ma podłogi. */
export function startPlace(footprint, solids, y, furniture = []) {
    const GRID = 0.5, ROOMY = 0.8;
    const near = solids.filter(s => blocks(s, y)), all = [...near, ...furniture];
    const tall = [...near, ...furniture.filter(s => s.y1 > y + 1.4)]; // niskie meble nie zasłaniają widoku
    let best = null;
    for (const r of footprint.rects) {
        const nx = Math.ceil((r.x1 - r.x0) / GRID), nz = Math.ceil((r.z1 - r.z0) / GRID);
        for (let i = 0; i < nx; i++) {
            for (let j = 0; j < nz; j++) {
                const x = r.x0 + (r.x1 - r.x0) * (i + 0.5) / nx, z = r.z0 + (r.z1 - r.z0) * (j + 0.5) / nz;
                const space = Math.min(clearance(all, x, z), ROOMY);
                if (best && space < best.space - 1e-6) continue;
                for (let k = 0; k < 16; k++) {
                    const yaw = k * Math.PI / 8; // trzy promienie, żeby mebel tuż obok nie zasłaniał połowy widoku
                    const length = [-0.4, 0, 0.4].reduce((sum, turn) => sum + Math.min(8, viewLength(tall, x, z, -Math.sin(yaw + turn), -Math.cos(yaw + turn))), 0);
                    if (!best || space > best.space + 1e-6 || length > best.length + 1e-6) best = { x, z, yaw, space, length };
                }
            }
        }
    }
    return best && { x: best.x, z: best.z, yaw: best.yaw };
}
