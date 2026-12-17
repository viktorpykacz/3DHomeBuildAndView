// Otoczenie domu: poziom terenu, cokół i grunt wokół budynku.
// Czyste funkcje bez DOM i Three.js (testy: tests/outdoor.test.mjs).
//
// projectData.outdoor: { ground } to wysokość terenu w metrach względem podłogi parteru (±0,00), np. -0.3.
// Brak pola oznacza teren równo z podłogą, jak w projektach sprzed tej zmiany.

export const MAX_PLINTH = 1.5; // m, wyżej byłaby to już osobna kondygnacja
const EPS = 1e-6;

export const hasTerrain = project => Number.isFinite(project.outdoor?.ground);

export function groundLevel(project) {
    return hasTerrain(project) ? Math.max(-MAX_PLINTH, Math.min(0, project.outdoor.ground)) : 0;
}

/** Kondygnacja stojąca na terenie: najniższa, której podłoga nie jest pod ziemią. -1, gdy takiej nie ma. */
export function groundStorey(floors, ground) {
    const index = floors.findIndex(f => f.elevationY > ground - 0.01);
    return index >= 0 && floors[index].elevationY - ground <= MAX_PLINTH + EPS ? index : -1;
}

/** { index, height, isBuilt }: cokół pod kondygnacją na terenie. Nad piwnicą tworzą go krawędź stropu i ściany piwnicy. */
export function plinth(floors, ground, slab) {
    const index = groundStorey(floors, ground), height = index < 0 ? 0 : floors[index].elevationY - ground;
    return { index, height: height < 0.01 ? 0 : height, isBuilt: index === 0 && height > slab + 0.005 };
}

/** Pole powierzchni cokołu widocznej z zewnątrz: krawędzie obrysu razy wysokość nad terenem. */
export function plinthArea(edges, { height }) {
    return edges.reduce((s, e) => s + Math.hypot(e.x1 - e.x0, e.z1 - e.z0), 0) * height;
}

/** Prostokąty { x0, z0, x1, z1 } pokrywające kwadrat o boku 2 * reach z wyjątkiem obrysu domu. */
export function groundAround(rects, reach) {
    const inside = v => v > -reach + EPS && v < reach - EPS;
    const cuts = (a, b) => [...new Set([-reach, ...rects.flatMap(r => [r[a], r[b]]).filter(inside), reach])].sort((p, q) => p - q);
    const xs = cuts('x0', 'x1'), result = [];
    for (let i = 0; i + 1 < xs.length; i++) {
        const x = (xs[i] + xs[i + 1]) / 2;
        const taken = rects.filter(r => x > r.x0 && x < r.x1).map(r => [r.z0, r.z1]);
        for (const [z0, z1] of openSpans(-reach, reach, taken)) result.push({ x0: xs[i], z0, x1: xs[i + 1], z1 });
    }
    return result;
}

/** Części odcinka [from, to] poza zajętymi przedziałami. */
export function openSpans(from, to, taken) {
    const spans = [];
    let at = from;
    for (const [a, b] of [...taken].sort((p, q) => p[0] - q[0])) {
        if (a > at + EPS) spans.push([at, Math.min(a, to)]);
        at = Math.max(at, b);
        if (at >= to) return spans;
    }
    if (to > at + EPS) spans.push([at, to]);
    return spans;
}

/** Kreski gruntu pod linią terenu: [[{ u, y }, { u, y }], ...]. */
export function groundHatch(spans, y, step = 0.3, size = 0.14) {
    return spans.flatMap(([a, b]) => Array.from({ length: Math.floor((b - a - EPS) / step) + 1 }, (_, i) => a + i * step)
        .filter(u => u + size <= b + EPS).map(u => [{ u, y: y - size }, { u: u + size, y }]));
}
