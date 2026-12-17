// Miarka i linie wymiarowe: przyciąganie kursora do punktów domu i obliczenia. Bez DOM i Three.js.
// Punkty są w metrach { x, y, z }, kursor i tolerancja w pikselach ekranu.

const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const lerp = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t });
const round3 = v => Math.round(v * 1000) / 1000;

export const formatLength = meters => `${meters.toFixed(2).replace('.', ',')} m`;

/**
 * Najlepszy punkt przy kursorze: najpierw narożnik, potem miejsce dające pomiar prostopadły od punktu `from`, na końcu krawędź.
 * `project` zamienia punkt na { x, y, w } na ekranie (w = odległość od kamery, 1 w rzucie równoległym) albo null, gdy jest za kamerą.
 * `feet` to dodatkowe miejsca prostopadłe, np. na wskazanej płaszczyźnie. Zwraca { p, kind } albo null.
 */
export function snapToGeometry({ cursor, project, points = [], segments = [], feet = [], from = null, tolerance = 12, isVisible = () => true }) {
    const found = [];
    const offer = (p, kind, rank) => {
        const s = project(p);
        if (!s) return;
        const d = Math.hypot(s.x - cursor.x, s.y - cursor.y);
        if (d <= tolerance) found.push({ p, kind, rank, d });
    };
    points.forEach(p => offer(p, 'POINT', 0));
    if (from) feet.forEach(p => offer(p, 'FOOT', 1));
    for (const [a, b] of segments) {
        const sa = project(a), sb = project(b);
        if (!sa || !sb) continue;
        const dx = sb.x - sa.x, dy = sb.y - sa.y, length2 = dx * dx + dy * dy;
        if (length2 < 1e-6) continue;
        const s = Math.max(0, Math.min(1, ((cursor.x - sa.x) * dx + (cursor.y - sa.y) * dy) / length2));
        if (Math.hypot(sa.x + dx * s - cursor.x, sa.y + dy * s - cursor.y) > tolerance) continue;
        // W perspektywie połowa odcinka na ekranie nie jest jego połową w przestrzeni
        offer(lerp(a, b, (s / sb.w) / ((1 - s) / sa.w + s / sb.w)), 'EDGE', 2);
        if (!from) continue;
        const ab = sub(b, a), t = dot(sub(from, a), ab) / dot(ab, ab);
        if (t >= 0 && t <= 1) offer(lerp(a, b, t), 'FOOT', 1);
    }
    found.sort((a, b) => a.rank - b.rank || a.d - b.d);
    // Sprawdzenie widoczności jest kosztowne, więc ten sam punkt nie jest sprawdzany dwa razy
    const hidden = new Set();
    for (const { p, kind } of found) {
        const key = `${round3(p.x)} ${round3(p.y)} ${round3(p.z)}`;
        if (hidden.has(key)) continue;
        if (isVisible(p)) return { p, kind };
        hidden.add(key);
        if (hidden.size > 8) break;
    }
    return null;
}

/** Punkt przesunięty tak, żeby od `from` dzieliła go tylko odległość wzdłuż tej z osi, wzdłuż której jest dalej. */
export function lockToAxis(from, p, axes) {
    const d = sub(p, from);
    const axis = axes.reduce((best, a) => Math.abs(dot(d, a)) > Math.abs(dot(d, best)) ? a : best);
    const length = dot(d, axis);
    return { x: from.x + axis.x * length, y: from.y + axis.y * length, z: from.z + axis.z * length };
}

/**
 * Odległość dwóch punktów z podziałem na poziom i pion.
 * `view`: 'PLAN' pomija wysokość, 'WALL' pomija głębokość i wymaga kierunku `right` wzdłuż ściany, '3D' liczy wszystko.
 */
export function measureBetween(a, b, view = '3D', right = null) {
    const d = sub(b, a);
    const horizontal = view === 'WALL' ? Math.abs(dot(d, right)) : Math.hypot(d.x, d.z);
    const vertical = view === 'PLAN' ? 0 : Math.abs(d.y);
    return { total: Math.hypot(horizontal, vertical), horizontal, vertical };
}

export function measureText({ total, horizontal, vertical }) {
    if (horizontal < 0.005 || vertical < 0.005) return formatLength(total);
    return `${formatLength(total)} (poziom ${formatLength(horizontal)}, pion ${formatLength(vertical)})`;
}

/** Odsunięcie linii wymiarowej od mierzonych punktów, gdy ma przejść przez `pt`. */
export function dimensionOffset(a, b, pt) {
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    return round3(((pt.z - a.z) * (b.x - a.x) - (pt.x - a.x) * (b.z - a.z)) / length);
}

/** Rysunek linii wymiarowej na planie: odcinki, środek linii, obrót napisu oraz zmierzona długość. */
export function dimensionDrawing({ a, b, offset }) {
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    const ux = (b.x - a.x) / length, uz = (b.z - a.z) / length;
    const nx = -uz, nz = ux;
    const at = (p, along, out) => ({ x: p.x + ux * along + nx * out, z: p.z + uz * along + nz * out });
    const a1 = at(a, 0, offset), b1 = at(b, 0, offset);
    const beyond = offset + (offset < 0 ? -0.08 : 0.08), tick = 0.07;
    const lines = [
        [at(a, -0.08, offset), at(b, 0.08, offset)], [a, at(a, 0, beyond)], [b, at(b, 0, beyond)],
        [at(a, -tick, offset - tick), at(a, tick, offset + tick)], [at(b, -tick, offset - tick), at(b, tick, offset + tick)]
    ];
    // Napis czyta się od dołu albo od prawej strony rysunku
    let angle = Math.atan2(-uz, ux);
    if (angle > Math.PI / 2 + 1e-6) angle -= Math.PI;
    else if (angle <= -Math.PI / 2 + 1e-6) angle += Math.PI;
    return {
        length, lines, line: [a1, b1], angle,
        middle: { x: (a1.x + b1.x) / 2, z: (a1.z + b1.z) / 2 }
    };
}

const wallFrame = wall => {
    const length = Math.hypot(wall.end.x - wall.start.x, wall.end.z - wall.start.z);
    return { length, ux: (wall.end.x - wall.start.x) / length, uz: (wall.end.z - wall.start.z) / length };
};

/** Czy miejsce na planie jest w środku muru, a nie na jego licu. */
export function insideWall(walls, x, z) {
    return walls.some(wall => {
        const { length, ux, uz } = wallFrame(wall), px = x - wall.start.x, pz = z - wall.start.z;
        const along = px * ux + pz * uz, across = Math.abs(pz * ux - px * uz);
        return along > 0.002 && along < length - 0.002 && across < wall.thickness / 2 - 0.002;
    });
}

/** Narożniki tam, gdzie jedna ściana dochodzi do boku drugiej: bryły ścian nie mają w tych miejscach wierzchołków. */
export function wallCorners(walls) {
    const faces = walls.flatMap(wall => {
        const { length, ux, uz } = wallFrame(wall);
        if (length < 1e-6) return [];
        return [-1, 1].map(side => {
            const out = side * wall.thickness / 2;
            return { wall, length, ux, uz, x: wall.start.x - uz * out, z: wall.start.z + ux * out };
        });
    });
    const corners = [];
    faces.forEach((f, i) => faces.slice(i + 1).forEach(g => {
        const cross = f.ux * g.uz - f.uz * g.ux;
        if (f.wall === g.wall || Math.abs(cross) < 1e-3) return;
        const dx = g.x - f.x, dz = g.z - f.z;
        const s = (dx * g.uz - dz * g.ux) / cross, t = (dx * f.uz - dz * f.ux) / cross;
        if (s < -0.002 || s > f.length + 0.002 || t < -0.002 || t > g.length + 0.002) return;
        const x = f.x + f.ux * s, z = f.z + f.uz * s;
        if (!insideWall(walls, x, z)) corners.push({ x, z, height: Math.min(f.wall.height, g.wall.height) });
    }));
    return corners;
}

/** Odległość od (x, z) do ściany w kierunku (dx, dz) albo Infinity; 0, gdy punkt jest w ścianie. */
function distanceToWall(wall, x, z, dx, dz) {
    const { length, ux, uz } = wallFrame(wall);
    if (length < 1e-6) return Infinity;
    const px = x - wall.start.x, pz = z - wall.start.z;
    let near = 0, far = Infinity;
    for (const [pos, dir, lo, hi] of [
        [px * ux + pz * uz, dx * ux + dz * uz, 0, length],
        [pz * ux - px * uz, dz * ux - dx * uz, -wall.thickness / 2, wall.thickness / 2]
    ]) {
        if (Math.abs(dir) < 1e-9) {
            if (pos < lo || pos > hi) return Infinity;
            continue;
        }
        const t = [(lo - pos) / dir, (hi - pos) / dir];
        near = Math.max(near, Math.min(...t));
        far = Math.min(far, Math.max(...t));
    }
    return near <= far ? near : Infinity;
}

/**
 * Wymiary w świetle ścian przez wskazane miejsce: { x0, x1, z0, z1 }.
 * null w ścianie i tam, gdzie z którejś strony ściany nie ma.
 */
export function clearSpan(walls, x, z) {
    const reach = (dx, dz) => Math.min(Infinity, ...walls.map(w => distanceToWall(w, x, z, dx, dz)));
    const [left, right, back, front] = [reach(-1, 0), reach(1, 0), reach(0, -1), reach(0, 1)];
    if ([left, right, back, front].some(d => !Number.isFinite(d) || d <= 0)) return null;
    return { x0: x - left, x1: x + right, z0: z - back, z1: z + front };
}
