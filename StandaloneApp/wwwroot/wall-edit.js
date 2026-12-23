/**
 * Edycja ścian z zachowaniem połączeń: przesuwanie ściany i jej końca, odstępy do równoległych ścian.
 * Czyste funkcje na liście ścian piętra ({ id, start, end, thickness, openings, ... }); zwracają nową listę.
 */

const TOL = 0.02;
export const MIN_LENGTH = 0.2;

const sub = (a, b) => ({ x: a.x - b.x, z: a.z - b.z });
const add = (a, b) => ({ x: a.x + b.x, z: a.z + b.z });
const mul = (a, k) => ({ x: a.x * k, z: a.z * k });
const dot = (a, b) => a.x * b.x + a.z * b.z;
const len = a => Math.hypot(a.x, a.z);
const round = v => Math.round(v * 1000) / 1000 + 0;
const point = p => ({ x: round(p.x), z: round(p.z) });
const ENDS = ['start', 'end'];

const dirOf = w => { const d = sub(w.end, w.start), l = len(d) || 1; return mul(d, 1 / l); };
export const wallNormal = w => { const d = dirOf(w); return { x: -d.z, z: d.x }; };
const isParallel = (a, b) => Math.abs(dot(wallNormal(a), dirOf(b))) < 0.02;
const reach = (a, b) => Math.max(a.thickness, b.thickness) / 2 + TOL;

/** Czy punkt leży w obrysie ściany: nie dalej od osi niż pół grubości (połączenia do osi i do lica). */
function touches(p, w) {
    const d = dirOf(w), v = sub(p, w.start), u = Math.max(0, Math.min(len(sub(w.end, w.start)), dot(v, d)));
    return len(sub(v, mul(d, u))) <= w.thickness / 2 + TOL;
}

/** Ściana razem z odcinkami leżącymi z nią w jednej linii i połączonymi. */
function lineGroup(walls, wall) {
    const group = [wall];
    for (let i = 0; i < group.length; i++) {
        for (const other of walls) {
            if (group.includes(other) || !isParallel(group[i], other)) continue;
            const g = group[i], offset = Math.abs(dot(sub(other.start, g.start), wallNormal(g)));
            if (offset > reach(g, other)) continue;
            if (ENDS.some(e => touches(other[e], g) || touches(g[e], other))) group.push(other);
        }
    }
    return group;
}

/** Przesuwa linię ściany o składową `delta` w poprzek niej; połączone ściany wydłużają się albo skracają. */
function shiftLine(walls, id, delta) {
    const wall = walls.find(w => w.id === id), n = wallNormal(wall), offset = dot(delta, n), d = mul(n, offset);
    const group = lineGroup(walls, wall), others = walls.filter(w => !group.includes(w));
    const moved = new Map();
    for (const g of group) {
        const next = {}, along = dirOf(g);
        for (const end of ENDS) {
            const p = g[end], stop = others.find(h => !isParallel(g, h) && touches(p, h));
            let slide = 0;
            if (stop) { const nh = wallNormal(stop); slide = -dot(d, nh) / dot(along, nh); } // koniec zostaje na ścianie, o którą jest oparty
            next[end] = point(add(add(p, d), mul(along, slide)));
        }
        moved.set(g.id, next);
    }
    for (const w of others) {
        const next = { start: w.start, end: w.end };
        let changed = false;
        for (const end of ENDS) {
            const g = group.find(g => !isParallel(g, w) && touches(w[end], g));
            if (!g) continue;
            const along = dirOf(w);
            next[end] = point(add(w[end], mul(along, offset / dot(along, n))));
            changed = true;
        }
        if (changed) moved.set(w.id, next);
    }
    return walls.map(w => (moved.has(w.id) ? { ...w, ...moved.get(w.id) } : w));
}

function translate(walls, id, delta) {
    return walls.map(w => (w.id === id ? { ...w, start: point(add(w.start, delta)), end: point(add(w.end, delta)) } : w));
}

/** Okna, płytki i punkty na ścianie zostają w tym samym miejscu domu, gdy zmienia się jej długość. */
function keepContents(before, after) {
    if (before === after) return structuredClone(before);
    const wall = structuredClone(after);
    const ds = sub(after.start, before.start), de = sub(after.end, before.end), rigid = len(sub(ds, de)) < 1e-6;
    const n = wallNormal(after), across = rigid ? ds : mul(n, dot(ds, n));
    for (const m of wall.mep || []) if (m.worldPos) Object.assign(m.worldPos, point(add(m.worldPos, across)));
    if (rigid) return wall;
    const shift = dot(ds, dirOf(after)), length = len(sub(after.end, after.start));
    const back = u => round(u - shift);
    for (const o of wall.openings || []) {
        o.dist = back(o.dist);
        const half = o.width / 2;
        if (o.dist + half > length + 1e-6 || o.dist - half < -1e-6) o.dist = round(Math.max(half, Math.min(length - half, o.dist)));
    }
    for (const f of wall.finishes || []) if (typeof f.at === 'number') f.at = back(f.at);
    for (const f of [...(wall.finishes || []), ...(wall.fields || [])]) if (f.origin) f.origin.u = back(f.origin.u);
    for (const f of wall.fields || []) {
        if (typeof f.u0 === 'number') { f.u0 = back(f.u0); f.u1 = back(f.u1); }
        if (f.start) f.start.u = back(f.start.u);
    }
    return wall;
}

const isSound = (before, after) => after.every((w, i) => {
    const old = before[i], v = sub(w.end, w.start), o = sub(old.end, old.start);
    return w === old || (dot(v, o) > 0 && len(v) >= Math.min(MIN_LENGTH, len(o)) - 1e-3);
});

/** Wykonuje ruch do granicy, przy której któraś ściana stałaby się krótsza niż 20 cm albo się odwróciła. */
function limited(walls, apply) {
    let after = apply(1);
    if (!isSound(walls, after)) {
        let low = 0, high = 1;
        for (let i = 0; i < 24; i++) {
            const mid = (low + high) / 2;
            if (isSound(walls, apply(mid))) low = mid; else high = mid;
        }
        after = apply(low);
    }
    return after.map((w, i) => keepContents(walls[i], w));
}

/** Przesuwa ścianę o `delta`. Ruch w poprzek rozciąga połączone ściany, ruch wzdłuż przesuwa ściany w narożnikach. */
export function moveWall(walls, id, delta, { alone = false } = {}) {
    const wall = walls.find(w => w.id === id);
    if (!wall) return walls.map(w => structuredClone(w));
    return limited(walls, f => {
        const d = mul(delta, f);
        if (alone) return translate(walls, id, d);
        const n = wallNormal(wall), across = mul(n, dot(d, n)), along = sub(d, across);
        let next = shiftLine(walls, id, across);
        if (len(along) < 1e-6) return next;
        const done = new Set(lineGroup(walls, wall).map(w => w.id));
        for (const h of walls) {
            if (done.has(h.id) || isParallel(wall, h) || !ENDS.some(e => touches(h[e], wall))) continue;
            lineGroup(walls, h).forEach(g => done.add(g.id));
            next = shiftLine(next, h.id, along);
        }
        // Wolne końce nie mają sąsiada, który by je przesunął
        const free = ENDS.filter(e => !walls.some(h => h !== wall && touches(wall[e], h)));
        return next.map(w => (w.id === id ? { ...w, ...Object.fromEntries(free.map(e => [e, point(add(w[e], along))])) } : w));
    });
}

/**
 * Przeciąga koniec ściany. Domyślnie wzdłuż niej: w narożniku przesuwa prostopadłą ścianę w bok.
 * `free` (Shift) stawia narożnik w dowolnym punkcie, `alone` (Alt) rusza tylko tę ścianę.
 */
export function moveWallEnd(walls, id, end, target, { alone = false, free = false } = {}) {
    const wall = walls.find(w => w.id === id);
    if (!wall) return walls.map(w => structuredClone(w));
    const from = wall[end], along = dirOf(wall);
    const move = free ? sub(target, from) : mul(along, dot(sub(target, from), along));
    const shares = (w, e) => len(sub(w[e], from)) <= TOL;
    const corner = alone ? null : walls.find(h => h !== wall && !isParallel(wall, h) && ENDS.some(e => len(sub(h[e], from)) <= reach(wall, h)));
    return limited(walls, f => {
        const d = mul(move, f);
        if (!free && corner) {
            const n = wallNormal(corner);
            return shiftLine(walls, corner.id, mul(n, dot(d, n)));
        }
        return walls.map(w => {
            if (w !== wall && alone) return w;
            const ends = w === wall ? [end] : ENDS.filter(e => shares(w, e));
            return ends.length ? { ...w, ...Object.fromEntries(ends.map(e => [e, point(add(w[e], d))])) } : w;
        });
    });
}

/** Najbliższa równoległa ściana po każdej stronie: { side: ±1, distance (w świetle), a, b }. */
export function clearances(walls, id) {
    const wall = walls.find(w => w.id === id);
    if (!wall) return [];
    const d = dirOf(wall), n = wallNormal(wall), length = len(sub(wall.end, wall.start)), found = new Map();
    for (const other of walls) {
        if (other === wall || !isParallel(wall, other)) continue;
        const offset = dot(sub(other.start, wall.start), n), halves = (wall.thickness + other.thickness) / 2;
        const u = ENDS.map(e => dot(sub(other[e], wall.start), d));
        const u0 = Math.max(0, Math.min(...u)), u1 = Math.min(length, Math.max(...u));
        if (u1 - u0 < 0.05 || Math.abs(offset) < halves + 0.01) continue;
        const side = Math.sign(offset), distance = Math.abs(offset) - halves;
        if (found.has(side) && found.get(side).distance <= distance) continue;
        const middle = add(wall.start, mul(d, (u0 + u1) / 2));
        found.set(side, { side, distance, a: add(middle, mul(n, side * wall.thickness / 2)), b: add(middle, mul(n, side * (wall.thickness / 2 + distance))) });
    }
    return [...found.values()];
}

/** Przesunięcie ściany, po którym odstęp po stronie `side` wynosi `value`. */
export function clearanceDelta(walls, id, side, value) {
    const wall = walls.find(w => w.id === id), current = clearances(walls, id).find(c => c.side === side);
    return current ? mul(wallNormal(wall), side * (current.distance - value)) : { x: 0, z: 0 };
}

/** Odsunięcie przeciąganej ściany: do linii innej równoległej ściany, gdy jest blisko, inaczej co 5 cm. */
export function snapOffset(walls, id, offset) {
    const wall = walls.find(w => w.id === id), n = wallNormal(wall);
    let best = null;
    for (const other of walls) {
        if (other === wall || !isParallel(wall, other)) continue;
        const o = dot(sub(other.start, wall.start), n);
        if (Math.abs(o) > 0.01 && Math.abs(o - offset) < 0.1 && (best === null || Math.abs(o - offset) < Math.abs(best - offset))) best = o;
    }
    return best ?? Math.round(offset * 20) / 20;
}
