// Geometria i porządek kondygnacji: obrys stropu, ściany zewnętrzne, wyrównanie pięter.
// Czyste funkcje bez DOM i Three.js (testy: tests/floors.test.mjs).

export const DEFAULT_SLAB = 0.22;      // m, gdy wysokości kondygnacji nie zostawiają miejsca na strop
export const STOREY_GAP = 0.30;        // m, strop z warstwami między wysokością ścian a następną podłogą
const ANGLED_GRID = 0.1;               // m, dokładność obrysu przy ścianach pod kątem
const OUTER_MIN_THICKNESS = 0.2;       // m, cieńsze ściany nie biorą udziału w wyrównywaniu

import { normalizeOutline, signedArea } from './skeleton.js';

const isHorizontal = w => Math.abs(w.start.z - w.end.z) < 1e-3;
const isVertical = w => Math.abs(w.start.x - w.end.x) < 1e-3;
const round3 = v => Math.round(v * 1000) / 1000;

export function createFloor({ id, name, elevationY = 0, height = 2.75, walls = [] }) {
    return {
        id, name, elevationY, defaultHeight: height, isAttic: false,
        blueprint: { dataUrl: null, metersPerPixel: 0.01, widthPx: 1000, heightPx: 800, visible: true },
        walls, columns: [], furnitures: [], ceilingLights: [], mepLinks: [], slabOpenings: []
    };
}

export function nextFloorElevation(floors) {
    const top = floors[floors.length - 1];
    return top ? round3(top.elevationY + top.defaultHeight + STOREY_GAP) : 0;
}

/** Układa piętra od najniższego; aktywne zostaje to samo piętro. */
export function sortFloors(project) {
    const active = project.floors[project.activeFloorIndex];
    project.floors.sort((a, b) => a.elevationY - b.elevationY);
    project.floors.forEach((f, i) => { f.levelIndex = i; });
    project.activeFloorIndex = Math.max(0, project.floors.indexOf(active));
}

/** Grubość stropu pod piętrem: wypełnia przestrzeń od góry ścian niższego piętra. */
export function slabThickness(floors, index) {
    if (index === 0) return DEFAULT_SLAB;
    const below = floors[index - 1];
    const gap = floors[index].elevationY - below.elevationY - below.defaultHeight;
    return gap >= 0.1 && gap <= 1.0 ? gap : DEFAULT_SLAB;
}

function distanceToWall(p, w) {
    const dx = w.end.x - w.start.x, dz = w.end.z - w.start.z;
    const s = Math.max(0, Math.min(1, ((p.x - w.start.x) * dx + (p.z - w.start.z) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(p.x - w.start.x - dx * s, p.z - w.start.z - dz * s);
}

/** Prostokąt ściany. Końce dochodzące do innej ściany są wydłużone, żeby domknąć narożnik; wolne nie. */
function wallBox(w, walls) {
    const len = Math.hypot(w.end.x - w.start.x, w.end.z - w.start.z) || 1;
    const ux = (w.end.x - w.start.x) / len, uz = (w.end.z - w.start.z) / len;
    const cap = p => walls.some(o => o !== w && distanceToWall(p, o) <= (w.thickness + o.thickness) / 2 + 0.02) ? w.thickness / 2 : 0;
    const from = -len / 2 - cap(w.start), to = len / 2 + cap(w.end);
    return {
        cx: (w.start.x + w.end.x) / 2 + ux * (from + to) / 2, cz: (w.start.z + w.end.z) / 2 + uz * (from + to) / 2,
        ux, uz, along: (to - from) / 2, across: w.thickness / 2
    };
}

function uniqueSorted(values) {
    const sorted = [...values].sort((a, b) => a - b);
    return sorted.filter((v, i) => i === 0 || v - sorted[i - 1] > 1e-6);
}

/** Siatka kondygnacji: cells ma 1 w ścianie, 2 na zewnątrz i 0 tam, gdzie z zewnątrz nie da się dojść. Wymaga co najmniej jednej ściany. */
export function wallGrid(walls, holes = []) {
    const boxes = walls.map(w => wallBox(w, walls));
    const cuts = holes.map(h => ({
        x0: Math.min(h.x0, h.x1), x1: Math.max(h.x0, h.x1), z0: Math.min(h.z0, h.z1), z1: Math.max(h.z0, h.z1)
    }));
    const xs = [], zs = [];
    let angled = false;
    boxes.forEach(b => {
        const hx = Math.abs(b.ux) * b.along + Math.abs(b.uz) * b.across;
        const hz = Math.abs(b.uz) * b.along + Math.abs(b.ux) * b.across;
        xs.push(b.cx - hx, b.cx + hx);
        zs.push(b.cz - hz, b.cz + hz);
        if (Math.min(Math.abs(b.ux), Math.abs(b.uz)) > 1e-3) angled = true;
    });
    const minX = Math.min(...xs), maxX = Math.max(...xs), minZ = Math.min(...zs), maxZ = Math.max(...zs);
    cuts.forEach(c => {
        xs.push(...[c.x0, c.x1].filter(v => v > minX && v < maxX));
        zs.push(...[c.z0, c.z1].filter(v => v > minZ && v < maxZ));
    });
    if (angled) {
        for (let x = minX; x < maxX; x += ANGLED_GRID) xs.push(x);
        for (let z = minZ; z < maxZ; z += ANGLED_GRID) zs.push(z);
    }
    const gx = uniqueSorted(xs), gz = uniqueSorted(zs);
    const nx = gx.length - 1, nz = gz.length - 1;
    const at = (i, j) => j * nx + i;

    const WALL = 1, OUTSIDE = 2;
    const cells = new Uint8Array(nx * nz);
    for (let j = 0; j < nz; j++) {
        const z = (gz[j] + gz[j + 1]) / 2;
        for (let i = 0; i < nx; i++) {
            const x = (gx[i] + gx[i + 1]) / 2;
            if (boxes.some(b => {
                const dx = x - b.cx, dz = z - b.cz;
                return Math.abs(dx * b.ux + dz * b.uz) <= b.along && Math.abs(dx * b.uz - dz * b.ux) <= b.across;
            })) cells[at(i, j)] = WALL;
        }
    }

    const stack = [];
    const visit = (i, j) => {
        if (i < 0 || j < 0 || i >= nx || j >= nz || cells[at(i, j)] !== 0) return;
        cells[at(i, j)] = OUTSIDE;
        stack.push([i, j]);
    };
    for (let i = 0; i < nx; i++) { visit(i, 0); visit(i, nz - 1); }
    for (let j = 0; j < nz; j++) { visit(0, j); visit(nx - 1, j); }
    while (stack.length) {
        const [i, j] = stack.pop();
        visit(i + 1, j); visit(i - 1, j); visit(i, j + 1); visit(i, j - 1);
    }

    const isCut = (x, z) => cuts.some(c => x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1);
    return { gx, gz, nx, nz, cells, isCut };
}

/**
 * Obrys kondygnacji: wszystko, do czego nie da się dojść z zewnątrz, nie przechodząc przez ścianę.
 * holes: prostokątne otwory { x0, z0, x1, z1 }.
 */
export function floorFootprint(walls, holes = []) {
    const empty = { closed: false, area: 0, rects: [], edges: [], contains: () => false };
    if (walls.length === 0) return empty;

    const { gx, gz, nx, cells, isCut } = wallGrid(walls, holes), OUTSIDE = 2, closed = cells.includes(0);
    return { closed, ...gridRegion(gx, gz, (i, j) => !(closed && cells[j * nx + i] === OUTSIDE) && !isCut((gx[i] + gx[i + 1]) / 2, (gz[j] + gz[j + 1]) / 2)) };
}

/** Obszar z komórek siatki, dla których isIn(i, j): powierzchnia, prostokąty i krawędzie. */
export function gridRegion(gx, gz, isIn) {
    const nx = gx.length - 1, nz = gz.length - 1, solid = new Uint8Array(nx * nz);
    let area = 0;
    for (let j = 0; j < nz; j++) {
        for (let i = 0; i < nx; i++) {
            if (!isIn(i, j)) continue;
            solid[j * nx + i] = 1;
            area += (gx[i + 1] - gx[i]) * (gz[j + 1] - gz[j]);
        }
    }
    const isSolid = (i, j) => i >= 0 && j >= 0 && i < nx && j < nz && solid[j * nx + i] === 1;

    // Łączenie komórek w prostokąty: najpierw w wierszu, potem jednakowe wiersze w dół
    const rects = [];
    let open = new Map();
    for (let j = 0; j < nz; j++) {
        const row = new Map();
        for (let i = 0; i < nx; i++) {
            if (!isSolid(i, j)) continue;
            const from = i;
            while (isSolid(i + 1, j)) i++;
            const key = `${from}:${i}`;
            const r = open.get(key) || { x0: gx[from], x1: gx[i + 1], z0: gz[j], z1: gz[j] };
            if (!open.has(key)) rects.push(r);
            r.z1 = gz[j + 1];
            row.set(key, r);
        }
        open = row;
    }

    // Krawędzie stropu (także wokół otworów); nx/nz to kierunek na zewnątrz
    const edges = [];
    const pushRuns = (count, hasEdge, make) => {
        for (let k = 0; k < count; k++) {
            if (!hasEdge(k)) continue;
            const from = k;
            while (k + 1 < count && hasEdge(k + 1)) k++;
            edges.push(make(from, k + 1));
        }
    };
    for (let j = 0; j <= nz; j++) {
        for (const side of [-1, 1]) {
            pushRuns(nx, i => side < 0 ? isSolid(i, j) && !isSolid(i, j - 1) : isSolid(i, j - 1) && !isSolid(i, j),
                (a, b) => ({ x0: gx[a], z0: gz[j], x1: gx[b], z1: gz[j], nx: 0, nz: side }));
        }
    }
    for (let i = 0; i <= nx; i++) {
        for (const side of [-1, 1]) {
            pushRuns(nz, j => side < 0 ? isSolid(i, j) && !isSolid(i - 1, j) : isSolid(i - 1, j) && !isSolid(i, j),
                (a, b) => ({ x0: gx[i], z0: gz[a], x1: gx[i], z1: gz[b], nx: side, nz: 0 }));
        }
    }

    const contains = (x, z) => rects.some(r => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1);
    return { area, rects, edges, contains };
}

/** Ściany, które z jednej strony mają wnętrze, a z drugiej zewnętrze. */
export function outerWalls(walls) {
    const footprint = floorFootprint(walls);
    if (!footprint.closed) return walls.slice();
    return walls.filter(w => {
        const dx = w.end.x - w.start.x, dz = w.end.z - w.start.z;
        const off = (w.thickness / 2 + 0.05) / (Math.hypot(dx, dz) || 1);
        return [0.1, 0.3, 0.5, 0.7, 0.9].some(t => {
            const x = w.start.x + dx * t, z = w.start.z + dz * t;
            return footprint.contains(x - dz * off, z + dx * off) !== footprint.contains(x + dz * off, z - dx * off);
        });
    });
}

/**
 * Obrysy po zewnętrznych licach ścian: jeden wielokąt [{ x, z }] na każdy budynek (narożniki na przecięciu lic),
 * także ze ścianami pod kątem. Pusta lista, gdy ściany zewnętrzne nie tworzą pętli połączonych końcami.
 */
export function outerOutlines(walls) {
    const footprint = floorFootprint(walls);
    if (!footprint.closed) return [];
    const outer = walls.filter(w => { // dalej od lica niż outerWalls, bo obrys przy ścianach pod kątem jest schodkowy
        const dx = w.end.x - w.start.x, dz = w.end.z - w.start.z, len = Math.hypot(dx, dz), off = (w.thickness / 2 + 0.3) / (len || 1);
        return len > 0.01 && [0.25, 0.5, 0.75].some(t => {
            const x = w.start.x + dx * t, z = w.start.z + dz * t;
            return footprint.contains(x - dz * off, z + dx * off) !== footprint.contains(x + dz * off, z - dx * off);
        });
    });
    if (outer.length < 3) return [];
    const nodes = [], node = p => {
        let k = nodes.findIndex(q => Math.hypot(q.x - p.x, q.z - p.z) < 0.05);
        if (k < 0) { k = nodes.length; nodes.push({ x: p.x, z: p.z, walls: [] }); }
        return k;
    };
    const ends = new Map(outer.map(w => { const a = node(w.start), b = node(w.end); nodes[a].walls.push(w); nodes[b].walls.push(w); return [w, [a, b]]; }));
    if (nodes.some(n => n.walls.length !== 2)) return [];
    const left = new Set(outer), outlines = [];
    while (left.size) {
        const first = left.values().next().value, order = [];
        let wall = first, at = ends.get(first)[1];
        do {
            order.push(wall);
            left.delete(wall);
            wall = nodes[at].walls.find(w => w !== wall);
            const [a, b] = ends.get(wall);
            at = a === at ? b : a;
        } while (wall !== first && order.length <= outer.length);
        // Lico zewnętrzne każdej ściany: prosta n·p = d, gdzie n wskazuje na zewnątrz
        const faces = order.map(w => {
            const dx = w.end.x - w.start.x, dz = w.end.z - w.start.z, len = Math.hypot(dx, dz);
            let n = { x: -dz / len, z: dx / len };
            const mx = (w.start.x + w.end.x) / 2, mz = (w.start.z + w.end.z) / 2, off = w.thickness / 2 + 0.15;
            if (footprint.contains(mx + n.x * off, mz + n.z * off)) n = { x: -n.x, z: -n.z };
            return { n, d: n.x * mx + n.z * mz + w.thickness / 2 };
        });
        const corners = [];
        faces.forEach((f, i) => {
            const g = faces[(i + 1) % faces.length], det = f.n.x * g.n.z - f.n.z * g.n.x;
            if (Math.abs(det) < 1e-6) return; // ściany w jednej linii
            corners.push({ x: round3((f.d * g.n.z - g.d * f.n.z) / det), z: round3((f.n.x * g.d - g.n.x * f.d) / det) });
        });
        const outline = normalizeOutline(corners);
        if (outline.length < 3) return [];
        outlines.push(outline);
    }
    const total = outlines.reduce((sum, o) => sum + signedArea(o), 0);
    return Math.abs(total - footprint.area) > 0.05 * footprint.area + 0.5 ? [] : outlines;
}

/** Przesunięcie, po którym grube ściany rzutu pokrywają się ze ścianami innego piętra. */
export function alignToFloor(walls, reference) {
    const length = w => Math.hypot(w.end.x - w.start.x, w.end.z - w.start.z);
    const axis = (filter, pos) => {
        const pick = list => list.filter(w => filter(w) && w.thickness >= OUTER_MIN_THICKNESS).map(w => ({ p: pos(w), len: length(w) }));
        const own = pick(walls), ref = pick(reference);
        const total = own.reduce((s, w) => s + w.len, 0);
        if (!total) return { shift: 0, share: 0 };
        // Każda ściana głosuje raz, na najlepiej pasującą ścianę odniesienia
        const score = d => own.reduce((s, a) => s + Math.max(0, ...ref.map(b => Math.abs(a.p + d - b.p) < 0.04 ? Math.min(a.len, b.len) : 0)), 0) / total;
        let best = { shift: 0, share: score(0) };
        for (const a of own) {
            for (const b of ref) {
                const d = round3(b.p - a.p), share = score(d);
                const better = share > best.share + 0.05;
                const closer = share > best.share - 1e-9 && Math.abs(d) < Math.abs(best.shift);
                if (better || closer) best = { shift: d, share };
            }
        }
        return best;
    };
    const x = axis(isVertical, w => w.start.x), z = axis(isHorizontal, w => w.start.z);
    const confident = x.share >= 0.6 && z.share >= 0.6;
    return { dx: confident ? x.shift : 0, dz: confident ? z.shift : 0, confident };
}

/** Punkt przyciągnięty do najbliższego lica ściany, a bez ściany w pobliżu do siatki 5 cm. */
export function snapToWallFaces(pt, walls, tolerance = 0.25) {
    const grid = v => Math.round(Math.round(v / 0.05) * 5) / 100;
    const snapAxis = (value, across, filter, pos, span) => {
        let best = null;
        for (const w of walls) {
            if (!filter(w)) continue;
            const [a, b] = span(w);
            if (across < Math.min(a, b) - tolerance || across > Math.max(a, b) + tolerance) continue;
            for (const face of [pos(w) - w.thickness / 2, pos(w) + w.thickness / 2]) {
                const d = Math.abs(face - value);
                if (d <= tolerance && (!best || d < best.d)) best = { d, face };
            }
        }
        return best ? round3(best.face) : grid(value);
    };
    return {
        x: snapAxis(pt.x, pt.z, isVertical, w => w.start.x, w => [w.start.z, w.end.z]),
        z: snapAxis(pt.z, pt.x, isHorizontal, w => w.start.z, w => [w.start.x, w.end.x])
    };
}

/** Podpowiedź piętra dla importu: indeks istniejącego, 'new' albo piętro aktywne. */
export function guessFloorFromFileName(fileName, floors, activeIndex) {
    const name = fileName.toLowerCase();
    const groundOf = () => Math.max(0, floors.findIndex(f => /parter|ground/i.test(f.name)));
    if (/parter|przyziemi|ground|erdgeschoss/.test(name)) return groundOf();
    if (/poddasz|pi[eę]tr|attic|first.?floor|upper|obergeschoss|dachgeschoss/.test(name)) {
        const above = groundOf() + 1;
        return above < floors.length ? above : 'new';
    }
    return activeIndex;
}

/**
 * Krawędzie balkonu { x0, z0, x1, z1 }, które wymagają balustrady: bez odcinków przy ścianach piętra i przy innych balkonach.
 * Zwraca odcinki [{ x0, z0, x1, z1, side }], side to strona płyty: 'N' (mniejsze z), 'S', 'W' (mniejsze x) albo 'E'.
 */
export function railingEdges(balcony, walls, others = []) {
    const { x0, z0, x1, z1 } = balcony, reach = 0.1;
    const blocks = [
        ...walls.filter(w => w.height >= 1).map(w => {
            const half = w.thickness / 2;
            return (isVertical(w) || isHorizontal(w)) && {
                x0: Math.min(w.start.x, w.end.x) - half, x1: Math.max(w.start.x, w.end.x) + half,
                z0: Math.min(w.start.z, w.end.z) - half, z1: Math.max(w.start.z, w.end.z) + half
            };
        }).filter(Boolean),
        ...others
    ];
    const free = (from, to, line, along, across) => {
        const hit = blocks.filter(b => line > b[`${across}0`] - 1e-6 && line < b[`${across}1`] + 1e-6);
        const cuts = [from, to, ...hit.flatMap(b => [b[`${along}0`], b[`${along}1`]])]
            .filter(v => v >= from && v <= to).sort((a, b) => a - b);
        const parts = [];
        for (let i = 0; i + 1 < cuts.length; i++) {
            const mid = (cuts[i] + cuts[i + 1]) / 2;
            if (cuts[i + 1] - cuts[i] < 1e-6 || hit.some(b => mid > b[`${along}0`] && mid < b[`${along}1`])) continue;
            const last = parts[parts.length - 1];
            if (last && cuts[i] - last[1] < 1e-6) last[1] = cuts[i + 1];
            else parts.push([cuts[i], cuts[i + 1]]);
        }
        return parts.filter(([a, b]) => b - a > 0.1);
    };
    return [
        ...free(x0, x1, z0 - reach, 'x', 'z').map(([a, b]) => ({ x0: a, z0, x1: b, z1: z0, side: 'N' })),
        ...free(x0, x1, z1 + reach, 'x', 'z').map(([a, b]) => ({ x0: a, z0: z1, x1: b, z1, side: 'S' })),
        ...free(z0, z1, x0 - reach, 'z', 'x').map(([a, b]) => ({ x0, z0: a, x1: x0, z1: b, side: 'W' })),
        ...free(z0, z1, x1 + reach, 'z', 'x').map(([a, b]) => ({ x0: x1, z0: a, x1, z1: b, side: 'E' }))
    ];
}

/** Kierunek (1 albo -1) wektora normal, w którym otwór wychodzi na balkon, a 0, gdy nie wychodzi. */
export function balconyDirection(wall, opening, normal, balconies) {
    const len = Math.hypot(wall.end.x - wall.start.x, wall.end.z - wall.start.z) || 1;
    const t = opening.dist / len, off = wall.thickness / 2 + 0.1;
    const x = wall.start.x + (wall.end.x - wall.start.x) * t, z = wall.start.z + (wall.end.z - wall.start.z) * t;
    return [1, -1].find(s => balconies.some(b => {
        const px = x + normal.x * off * s, pz = z + normal.z * off * s;
        return px >= b.x0 && px <= b.x1 && pz >= b.z0 && pz <= b.z1;
    })) || 0;
}

/**
 * Dzieli krawędzie stropu na odcinki należące do lic ścian: [{ x0, z0, x1, z1, nx, nz, face, u0, u1 }].
 * faces: [{ start, dir, normal (na zewnątrz), length, half, rank, from?, to?, ranges() }], gdzie from..to to końce lica wzdłuż osi (domyślnie 0..length), a ranges() to odcinki [u0, u1] lica od strony elewacji.
 * Wygrywa niższy rank (ściana pod stropem), potem bliższe lico; face jest null, gdy przy krawędzi nie ma żadnej ściany.
 */
export function bandCells(edges, faces) {
    const ends = f => [f.from ?? 0, f.to ?? f.length];
    const REACH = 0.35; // m; lico w narożniku wychodzi poza oś, a ściany pięter bywają lekko przesunięte
    return edges.flatMap(e => {
        const dx = e.x1 - e.x0, dz = e.z1 - e.z0, near = [];
        const uAt = (f, t) => (e.x0 + dx * t - f.start.x) * f.dir.x + (e.z0 + dz * t - f.start.z) * f.dir.z;
        for (const face of faces) {
            if (face.normal.x * e.nx + face.normal.z * e.nz < 0.7) continue;
            const a = uAt(face, 0), b = uAt(face, 1);
            if (Math.max(a, b) < -REACH || Math.min(a, b) > face.length + REACH || Math.abs(b - a) < 1e-6) continue;
            const gapAt = t => Math.abs((e.x0 + dx * t - face.start.x) * face.normal.x + (e.z0 + dz * t - face.start.z) * face.normal.z - face.half);
            if (Math.min(gapAt(0), gapAt(0.5), gapAt(1)) < REACH) near.push({ face, a, b, gapAt, ranges: face.ranges() });
        }
        const marks = near.flatMap(({ face, a, b, ranges }) => [...ends(face), -REACH, face.length + REACH, ...ranges.flat()].map(u => (u - a) / (b - a)));
        const ts = [0, ...marks.filter(t => t > 1e-4 && t < 1 - 1e-4).sort((x, y) => x - y), 1].filter((t, i, all) => i === 0 || t - all[i - 1] > 1e-6);
        const cells = [];
        for (let i = 0; i + 1 < ts.length; i++) {
            const t = (ts[i] + ts[i + 1]) / 2;
            const best = near.map(n => {
                const u = n.a + (n.b - n.a) * t, [from, to] = ends(n.face), over = Math.max(0, from - u, u - to), gap = n.gapAt(t);
                return { face: n.face, score: n.face.rank * 10 + gap + over, fits: gap < REACH && over < REACH && u > -REACH && u < n.face.length + REACH && n.ranges.some(([u0, u1]) => u >= u0 && u <= u1) };
            }).filter(n => n.fits).sort((x, y) => x.score - y.score)[0]?.face || null;
            const last = cells.at(-1);
            if (last && last.face === best) last.t1 = ts[i + 1]; else cells.push({ face: best, t0: ts[i], t1: ts[i + 1] });
        }
        return cells.flatMap(cell => cell.face ? [cell] : capCells(e, cell, faces, REACH)).map(({ face, t0, t1, capAt }) => ({
            x0: e.x0 + dx * t0, z0: e.z0 + dz * t0, x1: e.x0 + dx * t1, z1: e.z0 + dz * t1, nx: e.nx, nz: e.nz,
            face, u0: capAt ?? (face ? uAt(face, t0) : 0), u1: capAt ?? (face ? uAt(face, t1) : 0), ...(capAt !== undefined && { isCap: true })
        }));
    });
}

/** Odcinek krawędzi stropu bez lica: może leżeć nad czołem ściany. Każda połowa czoła należy do lica po swojej stronie; capAt to koniec ściany. */
function capCells(e, { t0, t1 }, faces, reach) {
    const dx = e.x1 - e.x0, dz = e.z1 - e.z0, at = (f, v, t) => (e.x0 + dx * t - f.start.x) * v.x + (e.z0 + dz * t - f.start.z) * v.z;
    const caps = faces.flatMap(face => [0, face.length].map(end => ({ face, end, out: end ? 1 : -1 })))
        .filter(({ face, end, out }) => (face.dir.x * e.nx + face.dir.z * e.nz) * out > 0.7 && Math.abs(at(face, face.dir, (t0 + t1) / 2) - end) < reach);
    const marks = caps.flatMap(({ face }) => {
        const a = at(face, face.normal, 0), b = at(face, face.normal, 1);
        return Math.abs(b - a) < 1e-6 ? [] : [0, face.half].map(v => (v - a) / (b - a));
    });
    const ts = [t0, ...marks.filter(t => t > t0 + 1e-4 && t < t1 - 1e-4).sort((x, y) => x - y), t1].filter((t, i, all) => i === 0 || t - all[i - 1] > 1e-6);
    return ts.slice(1).map((to, i) => {
        const best = caps.map(c => ({ ...c, v: at(c.face, c.face.normal, (ts[i] + to) / 2) })).filter(c => c.v >= 0 && c.v < c.face.half + reach)
            .sort((x, y) => (x.face.rank - y.face.rank) * 10 + Math.max(0, x.v - x.face.half) - Math.max(0, y.v - y.face.half))[0];
        return best ? { face: best.face, t0: ts[i], t1: to, capAt: best.end } : { face: null, t0: ts[i], t1: to };
    });
}
