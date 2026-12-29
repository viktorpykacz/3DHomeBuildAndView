// Rozpoznawanie ścian, słupów i otworów z wektorowego rzutu CAD.
// Moduł bez zależności (DOM, Three.js), dzięki czemu da się go testować w Node: node --test "tests/*.test.mjs"
//
// Zasada: każdy element modelu musi mieć dowód na rysunku. Czego nie da się ustalić,
// to trafia do wyniku z oznaczeniem `uncertain` albo do `warnings`, nigdy w losowe miejsce.
//
// Wewnątrz modułu obowiązują metry i oś Y w górę; wynik używa układu aplikacji (z = -y).
// Kod jest wspólny dla obu kierunków ścian: `u` biegnie wzdłuż ściany, `v` w poprzek.
import { rotatePoint } from './plan-rotate.js';

const LINE_TOL = 0.015;        // linie bliższe niż 1,5 cm to jedna linia
const FACE_TOL = 0.03;         // zgodność lic dwóch fragmentów tej samej ściany
const MIN_THICK = 0.06;
const MAX_THICK = 0.68;
const MAX_PARTITION = 0.20;
const MIN_OPENING = 0.5;
const MAX_OPENING = 9.0;
const MAX_DOORWAY = 2.2;       // tyle co najwyżej ma wejście, którego ościeżami są krótkie występy
const WINDOW_HEAD = 2.40;      // typowa rzędna nadproża, z niej wynika parapet
export const ROOM_LAYER = /(powierzch|pomieszcz|room|area|raum|fl[aä]che|strefa|zone)/i;

// ---------------------------------------------------------------------------
// Geometria pomocnicza
// ---------------------------------------------------------------------------

export function readSegments(layer, scale, cx, cy) {
    return (layer?.segments || layer?.Segments || []).map(s => ({
        x1: ((s.x1 ?? s.X1) - cx) * scale, y1: ((s.y1 ?? s.Y1) - cy) * scale,
        x2: ((s.x2 ?? s.X2) - cx) * scale, y2: ((s.y2 ?? s.Y2) - cy) * scale
    }));
}

/** Ten sam rysunek widziany wzdłuż kierunku ściany: u wzdłuż, v w poprzek. */
export function orient(segs, dir) {
    return segs.map(s => dir === 'H'
        ? { u1: s.x1, v1: s.y1, u2: s.x2, v2: s.y2 }
        : { u1: s.y1, v1: s.x1, u2: s.y2, v2: s.x2 });
}

const isAlong = s => Math.abs(s.v2 - s.v1) <= 0.011 && Math.abs(s.u2 - s.u1) > 0.011;
const isAcross = s => Math.abs(s.u2 - s.u1) <= 0.011 && Math.abs(s.v2 - s.v1) > 0.011;
const overlap = (a1, a2, b1, b2) => Math.min(a2, b2) - Math.max(a1, b1);

export function mergeIntervals(list, gap) {
    const out = [];
    for (const [a, b] of list.slice().sort((p, q) => p[0] - q[0])) {
        const last = out[out.length - 1];
        if (last && a <= last[1] + gap) last[1] = Math.max(last[1], b);
        else out.push([a, b]);
    }
    return out;
}

export function subtractIntervals(base, holes) {
    let out = [base];
    for (const [h1, h2] of holes) {
        out = out.flatMap(([a, b]) => (h2 <= a || h1 >= b)
            ? [[a, b]]
            : [[a, h1], [h2, b]].filter(p => p[1] - p[0] > 1e-6));
    }
    return out;
}

/** Linie równoległe do ściany: [{ v, ints }] z połączonymi odcinkami, posortowane po v. */
export function collectLines(oriented) {
    const along = oriented.filter(isAlong)
        .map(s => ({ v: (s.v1 + s.v2) / 2, a: Math.min(s.u1, s.u2), b: Math.max(s.u1, s.u2) }))
        .sort((p, q) => p.v - q.v);
    const lines = [];
    for (const s of along) {
        const last = lines[lines.length - 1];
        if (last && s.v - last.v0 <= LINE_TOL) last.raw.push(s);
        else lines.push({ v0: s.v, raw: [s] });
    }
    return lines.map(l => {
        const total = l.raw.reduce((n, s) => n + (s.b - s.a), 0);
        return {
            v: l.raw.reduce((n, s) => n + s.v * (s.b - s.a), 0) / total,
            ints: mergeIntervals(l.raw.map(s => [s.a, s.b]), 0.02)
        };
    });
}

/** Prostokąty między parami najbliższych linii równoległych. */
function pairLines(lines, minT, maxT) {
    const bodies = [];
    for (let i = 0; i < lines.length; i++) {
        for (let j = i + 1; j < lines.length; j++) {
            const t = lines[j].v - lines[i].v;
            if (t > maxT) break;
            if (t < minT) continue;
            const between = lines.slice(i + 1, j).flatMap(l => l.ints);
            for (const p of lines[i].ints) {
                for (const q of lines[j].ints) {
                    const a = Math.max(p[0], q[0]), b = Math.min(p[1], q[1]);
                    if (b - a < 0.04) continue;
                    for (const [c, d] of subtractIntervals([a, b], between)) {
                        if (d - c >= 0.04) bodies.push({ a: c, b: d, f1: lines[i].v, f2: lines[j].v });
                    }
                }
            }
        }
    }
    return bodies;
}

const thick = w => w.f2 - w.f1;
const len = w => w.b - w.a;
const sameFaces = (p, q) => Math.abs(p.f1 - q.f1) <= FACE_TOL && Math.abs(p.f2 - q.f2) <= FACE_TOL;

/** Jaka część prostokąta leży w ścianach prostopadłych (ich a/b to nasze v, a f1/f2 to nasze u). */
function coveredByPerp(body, perps) {
    const hits = perps
        .filter(p => overlap(p.a, p.b, body.f1, body.f2) >= thick(body) * 0.85)
        .map(p => [Math.max(p.f1, body.a), Math.min(p.f2, body.b)])
        .filter(([a, b]) => b > a);
    return mergeIntervals(hits, 0.001).reduce((n, [a, b]) => n + b - a, 0) / len(body);
}

function mergeCollinear(bodies, perps) {
    const out = [];
    for (const body of bodies.slice().sort((p, q) => p.a - q.a)) {
        const prev = out.find(o => sameFaces(o, body) && (
            body.a - o.b <= 0.2 ||
            coveredByPerp({ a: o.b, b: body.a, f1: o.f1, f2: o.f2 }, perps) > 0.95));
        if (prev) prev.b = Math.max(prev.b, body.b);
        else out.push({ ...body });
    }
    return out;
}

/** Warstwy jednej ściany (np. mur i ocieplenie) rysowane osobnymi liniami to jedna ściana. */
function mergeLayered(bodies) {
    const out = bodies.map(b => ({ ...b }));
    const findPair = () => {
        for (const p of out) {
            for (const q of out) {
                if (p === q || Math.abs(p.f2 - q.f1) > LINE_TOL || q.f2 - p.f1 > MAX_THICK) continue;
                const ov = overlap(p.a, p.b, q.a, q.b);
                if (ov >= 1.0 && ov >= 0.7 * Math.max(len(p), len(q))) return [p, q];
            }
        }
        return null;
    };
    for (let pair = findPair(); pair; pair = findPair()) {
        const [p, q] = pair;
        out.splice(out.indexOf(q), 1);
        Object.assign(p, { a: Math.min(p.a, q.a), b: Math.max(p.b, q.b), f2: q.f2 });
    }
    return out;
}

// ---------------------------------------------------------------------------
// Ściany i słupy
// ---------------------------------------------------------------------------

const DIRS = [['H', 'V'], ['V', 'H']];

function findBodies(segs) {
    const raw = {}, long = {}, result = { stubs: {} };
    for (const [dir] of DIRS) {
        raw[dir] = mergeLayered(mergeCollinear(pairLines(collectLines(orient(segs, dir)), MIN_THICK, MAX_THICK), []));
        long[dir] = raw[dir].filter(b => len(b) >= thick(b));
        result[dir] = long[dir].slice();
        result.stubs[dir] = raw[dir].filter(b => len(b) < thick(b));
    }

    // Krótki zamknięty prostokąt pasuje do obu kierunków. Gdy leży na przedłużeniu ściany, należy do niej.
    for (const [dir, other] of DIRS) {
        for (const stub of raw[dir].filter(b => len(b) < thick(b))) {
            const twin = result[other].find(p =>
                Math.abs(p.f1 - stub.a) < 0.02 && Math.abs(p.f2 - stub.b) < 0.02 &&
                Math.abs(p.a - stub.f1) < 0.02 && Math.abs(p.b - stub.f2) < 0.02);
            if (!twin) continue;
            if (long[dir].some(p => sameFaces(p, stub) && Math.max(p.a - stub.b, stub.a - p.b) <= 3.0)) {
                result[other].splice(result[other].indexOf(twin), 1);
                result[dir].push(stub);
            }
        }
    }

    // Narożniki i skrzyżowania: prostokąt schowany w dłuższej ścianie prostopadłej jest jej częścią
    for (const [dir, other] of DIRS) {
        result[dir] = result[dir].filter(b =>
            coveredByPerp(b, result[other].filter(p => len(p) > len(b))) < 0.85);
    }
    for (const [dir, other] of DIRS) result[dir] = mergeCollinear(result[dir], result[other]);
    return result;
}

/** Ścianki działowe, których nie ma na warstwie ścian: odstępy między obrysami pomieszczeń. */
function addPartitions(bodies, roomSegs) {
    const found = {};
    for (const [dir, other] of DIRS) {
        found[dir] = pairLines(collectLines(orient(roomSegs, dir)), MIN_THICK, MAX_PARTITION).flatMap(b => {
            const same = bodies[dir].filter(p => overlap(p.f1, p.f2, b.f1, b.f2) > thick(b) * 0.4).map(p => [p.a, p.b]);
            const cross = bodies[other].filter(p => overlap(p.a, p.b, b.f1, b.f2) > thick(b) * 0.4).map(p => [p.f1, p.f2]);
            return subtractIntervals([b.a, b.b], same.concat(cross)).map(([c, d]) => ({ ...b, a: c, b: d }));
        }).filter(b => len(b) >= 0.3);
    }
    for (const [dir, other] of DIRS) {
        for (const p of mergeCollinear(found[dir], found[other])) bodies[dir].push({ ...p, partition: true });
    }
}

/**
 * Występy ściany krótsze niż jej grubość to ościeża, gdy naprzeciw stoi drugi kawałek o tych samych licach,
 * a między nimi są skrzydła drzwi z łukiem. Bez tego drzwi w narożniku nie mają ściany, w której mogą stać.
 */
function addJambStubs(bodies, stubs, doorSegs) {
    const same = (p, q) => Math.abs(p.a - q.f1) < 0.02 && Math.abs(p.b - q.f2) < 0.02 &&
        Math.abs(p.f1 - q.a) < 0.02 && Math.abs(p.f2 - q.b) < 0.02;
    for (const [dir, other] of DIRS) {
        const ds = orient(doorSegs, dir);
        const isDoorway = (p, q) => {
            const [a, b] = q.a >= p.b ? [p.b, q.a] : [q.b, p.a];
            if (b - a < MIN_OPENING || b - a > MAX_DOORWAY) return false;
            const leaves = findDoorLeaves({ a, b, f1: p.f1, f2: p.f2 }, ds)
                .map(([c, d]) => [Math.max(a, c), Math.min(b, d)]).filter(([c, d]) => d > c);
            return mergeIntervals(leaves, 0.1).reduce((n, [c, d]) => n + d - c, 0) > 0.6 * (b - a);
        };
        const free = stubs[dir].filter(s => !bodies[dir].some(p => sameFaces(p, s) && overlap(p.a, p.b, s.a, s.b) > 0));
        const all = bodies[dir].concat(free);
        const jambs = free.filter(s => all.some(q => q !== s && sameFaces(q, s) && isDoorway(s, q)));
        for (const s of jambs) {
            const twin = bodies[other].findIndex(p => same(p, s));
            if (twin >= 0) bodies[other].splice(twin, 1);
            bodies[dir].push(s);
        }
    }
}

/** Słupem jest tylko zwarty element wolnostojący. Resztki ścian przy otworach zostają ścianami. */
function takeColumns(bodies) {
    const rects = DIRS.flatMap(([dir]) => bodies[dir].map(b => dir === 'H'
        ? { dir, b, x1: b.a, x2: b.b, y1: b.f1, y2: b.f2 }
        : { dir, b, x1: b.f1, x2: b.f2, y1: b.a, y2: b.b }));
    const columns = [];
    for (const r of rects) {
        if (r.b.partition || len(r.b) > 0.9 || len(r.b) > thick(r.b) * 1.5) continue;
        const touches = rects.some(o => o !== r &&
            overlap(o.x1, o.x2, r.x1, r.x2) > -0.05 && overlap(o.y1, o.y2, r.y1, r.y2) > -0.05);
        // Filarek między otworami leży na przedłużeniu ściany
        const inLine = rects.some(o => o !== r && o.dir === r.dir && sameFaces(o.b, r.b) &&
            Math.max(o.b.a - r.b.b, r.b.a - o.b.b) <= 1.5);
        if (touches || inLine) continue;
        bodies[r.dir].splice(bodies[r.dir].indexOf(r.b), 1);
        columns.push({ x: (r.x1 + r.x2) / 2, y: (r.y1 + r.y2) / 2, width: r.x2 - r.x1, depth: r.y2 - r.y1 });
    }
    return columns;
}

// ---------------------------------------------------------------------------
// Otwory
// ---------------------------------------------------------------------------

/**
 * Skrzydła drzwi: linia prostopadła do ściany (otwarte skrzydło) i łuk o promieniu równym jej długości.
 * Zwraca odcinki [a, b], które skrzydło zajmuje w ścianie po zamknięciu.
 */
function findDoorLeaves(wall, doorSegs) {
    const leaves = [];
    for (const s of doorSegs.filter(isAcross)) {
        const r = Math.abs(s.v2 - s.v1);
        const u = (s.u1 + s.u2) / 2;
        if (r < 0.3 || r > 1.6 || u < wall.a - 0.1 || u > wall.b + 0.1) continue;
        for (const [hinge, tip] of [[s.v1, s.v2], [s.v2, s.v1]]) {
            if (hinge < wall.f1 - 0.08 || hinge > wall.f2 + 0.08) continue;
            if (tip > wall.f1 - 0.1 && tip < wall.f2 + 0.1) continue;
            const side = Math.sign(tip - hinge);
            for (const dir of [1, -1]) {
                let sweep = 0;
                for (const q of doorSegs) {
                    const p = [[q.u1, q.v1], [q.u2, q.v2]].map(([pu, pv]) => [(pu - u) * dir, (pv - hinge) * side]);
                    if (p.some(([pu, pv]) => pu < -0.06 || pv < -0.12 ||
                        Math.abs(Math.hypot(pu, pv) - r) > 0.07 * r + 0.03)) continue;
                    sweep += Math.abs(Math.atan2(p[0][1], p[0][0]) - Math.atan2(p[1][1], p[1][0]));
                }
                // Łuk kreskowany pokrywa około połowy kąta prostego
                const span = dir > 0 ? [u, u + r] : [u - r, u];
                const fits = span[0] >= wall.a - 0.1 && span[1] <= wall.b + 0.1;
                if (sweep > 0.6 && fits) leaves.push(span);
            }
        }
    }
    return leaves;
}

/**
 * Łączy skrzydła jednych drzwi. Skrzydła drzwi dwuskrzydłowych stykają się bez niczego pomiędzy,
 * a między sąsiednimi drzwiami stoją ich ościeżnice.
 */
function mergeLeaves(leaves, jambs) {
    const out = [];
    for (const [a, b] of leaves.slice().sort((p, q) => p[0] - q[0])) {
        const last = out[out.length - 1];
        const isSame = last && (last[1] - a > 0.3 * (b - a) ||
            (a - last[1] <= 0.12 && !jambs.some(c => c > Math.min(a, last[1]) - 0.1 && c < Math.max(a, last[1]) + 0.1)));
        if (isSame) last[1] = Math.max(last[1], b);
        else out.push([a, b]);
    }
    return out;
}

/** Symbol bramy: skrzydło narysowane po jednej stronie ściany, od jej lica, na całej szerokości otworu. */
function hasGateSymbol(wall, a, b, doorSegs) {
    return [[wall.f2, 1], [wall.f1, -1]].some(([face, side]) => {
        const front = doorSegs
            .map(s => ({ a: Math.min(s.u1, s.u2), b: Math.max(s.u1, s.u2), d1: (s.v1 - face) * side, d2: (s.v2 - face) * side }))
            .filter(s => s.a >= a - 0.3 && s.b <= b + 0.3 && Math.min(s.d1, s.d2) > -0.1 && Math.max(s.d1, s.d2) < 4);
        // Skrzydło to jedna linia (także kreskowana) przez prawie cały otwór; kawałki różnych drzwi
        // na różnych głębokościach razem go nie tworzą
        const covered = list => mergeIntervals(list.map(s => [s.a, s.b]), 0.25).reduce((n, [p, q]) => n + q - p, 0);
        const flat = front.filter(s => Math.abs(s.d1 - s.d2) < 0.02);
        const isWhole = flat.some(s => covered(flat.filter(o => Math.abs(o.d1 - s.d1) < 0.03)) > 0.8 * (b - a));
        return isWhole &&
            front.some(s => Math.min(s.d1, s.d2) < 0.15) && front.some(s => Math.max(s.d1, s.d2) > 0.5);
    });
}

/** Rozszerza odcinek do krawędzi ościeża, jeżeli jest narysowana tuż obok. */
function snapToJambs(span, wallCaps, symbolCaps) {
    const snap = (pos, outward) => {
        const near = caps => caps.map(c => (c - pos) * outward).filter(d => d >= -0.06 && d <= 0.16);
        const wall = near(wallCaps);
        if (wall.length) return pos + outward * wall.reduce((m, d) => Math.abs(d) < Math.abs(m) ? d : m);
        const symbol = near(symbolCaps);
        return symbol.length ? pos + outward * Math.max(...symbol) : pos;
    };
    return [snap(span[0], -1), snap(span[1], 1)];
}

function findOpenings(wall, gaps, { wallSegs, winSegs, doorSegs }) {
    const t = thick(wall);
    const caps = (segs, share) => segs.filter(isAcross)
        .filter(s => overlap(Math.min(s.v1, s.v2), Math.max(s.v1, s.v2), wall.f1, wall.f2) >= t * share)
        .map(s => (s.u1 + s.u2) / 2)
        .filter(u => u >= wall.a - 0.05 && u <= wall.b + 0.05);
    const wallCaps = caps(wallSegs, 0.9).concat(caps(winSegs, 0.9));
    const symbolCaps = caps(doorSegs, 0.5);

    const spansAt = (segs, test, gap) => mergeIntervals(segs.filter(isAlong)
        .filter(s => test((s.v1 + s.v2) / 2))
        .map(s => [Math.max(wall.a, Math.min(s.u1, s.u2)), Math.min(wall.b, Math.max(s.u1, s.u2))])
        .filter(([a, b]) => b - a > 0.02), gap);

    // Szyba biegnie wewnątrz grubości ściany, a rama otworu po jej licach
    const inner = Math.min(0.03, t * 0.2);
    const glass = spansAt(winSegs, v => v > wall.f1 + inner && v < wall.f2 - inner, 0.15).filter(([a, b]) => b - a >= 0.4);
    const leaves = mergeLeaves(findDoorLeaves(wall, doorSegs), symbolCaps);
    const nearFace = v => Math.abs(v - wall.f1) <= 0.02 || Math.abs(v - wall.f2) <= 0.02;
    const frames = spansAt(winSegs.concat(doorSegs), nearFace, 0.02)
        .filter(([a, b]) => [a, b].every(u => wallCaps.some(c => Math.abs(c - u) < 0.03)));

    const spans = [];
    const add = ([a, b]) => {
        const known = spans.some(s => overlap(s.a, s.b, a, b) > 0.3 * Math.min(s.b - s.a, b - a));
        if (!known && b - a >= MIN_OPENING && b - a <= MAX_OPENING) spans.push({ a, b });
    };
    gaps.forEach(add);
    leaves.forEach(l => add(snapToJambs(l, wallCaps, symbolCaps)));
    glass.forEach(g => add(snapToJambs(g, wallCaps, symbolCaps)));
    frames.forEach(add);

    // Ościeżnice sąsiednich drzwi potrafią na siebie zachodzić: granica biegnie w połowie
    spans.sort((p, q) => p.a - q.a);
    for (let i = 0; i + 1 < spans.length; i++) {
        if (spans[i].b > spans[i + 1].a) spans[i].b = spans[i + 1].a = (spans[i].b + spans[i + 1].a) / 2;
    }

    return spans.map(({ a, b }) => {
        const width = b - a;
        const share = list => list.reduce((n, [p, q]) => n + Math.max(0, overlap(p, q, a, b)), 0) / width;
        if (share(leaves) > 0.5) return { a, b, type: 'DOOR' };
        if (share(glass) > 0.6) return { a, b, type: 'WINDOW' };
        if (width >= 2.0 && hasGateSymbol(wall, a, b, doorSegs)) return { a, b, type: 'GARAGE_DOOR' };
        return {
            a, b, type: width <= 1.3 ? 'DOOR' : 'WINDOW', uncertain: true,
            note: 'Otwór bez czytelnego symbolu, sprawdź typ'
        };
    });
}

/** Łączy fragmenty ściany przez otwory. Przerwy zapamiętuje w `gaps`. */
function bridgeGaps(list, perps, ctx) {
    const symbols = ctx.winSegs.concat(ctx.doorSegs);
    const recognized = (a, b, w) => {
        const [found] = findOpenings({ ...w, a, b }, [[a, b]], ctx);
        return found && !found.uncertain ? found.type : null;
    };
    // Symbol w grubości ściany (choćby nieznany) albo rozpoznany symbol, który jej tylko dotyka
    const hasSymbol = (a, b, w) => recognized(a, b, w) || symbols.some(s =>
        overlap(Math.min(s.u1, s.u2), Math.max(s.u1, s.u2), a + 0.03, b - 0.03) >= 0 &&
        overlap(Math.min(s.v1, s.v2), Math.max(s.v1, s.v2), w.f1 + 0.01, w.f2 - 0.01) >= 0);
    const blocked = (a, b, w) => perps.some(p =>
        overlap(p.f1, p.f2, a + 0.02, b - 0.02) > 0 && overlap(p.a, p.b, w.f1, w.f2) > 0.02);

    const walls = [];
    for (const body of list.slice().sort((p, q) => p.a - q.a)) {
        const prev = walls.find(w => sameFaces(w, body) &&
            body.a - w.b >= MIN_OPENING && body.a - w.b <= MAX_OPENING &&
            !blocked(w.b, body.a, w) && hasSymbol(w.b, body.a, w));
        if (prev) {
            prev.gaps.push([prev.b, body.a]);
            prev.b = body.b;
        } else {
            walls.push({ ...body, gaps: [] });
        }
    }

    // Otwór między końcem ściany a licem ściany prostopadłej: przedłuż ścianę do tego lica
    for (const w of walls) {
        for (const p of perps) {
            if (overlap(p.a, p.b, w.f1, w.f2) < thick(w) * 0.8) continue;
            for (const gap of [[w.b, p.f1], [p.f2, w.a]]) {
                const size = gap[1] - gap[0];
                if (size < MIN_OPENING || size > MAX_OPENING || blocked(gap[0], gap[1], w)) continue;
                if (walls.some(o => o !== w && overlap(o.f1, o.f2, w.f1, w.f2) > 0.05 &&
                    overlap(o.a, o.b, gap[0], gap[1]) > 0.05)) continue;
                if (!['DOOR', 'WINDOW'].includes(recognized(gap[0], gap[1], w))) continue;
                w.a = Math.min(w.a, gap[0]);
                w.b = Math.max(w.b, gap[1]);
                w.gaps.push(gap);
            }
        }
    }
    return walls;
}

// ---------------------------------------------------------------------------
// Wymiary z opisów (tekst albo cyfry narysowane konturem)
// ---------------------------------------------------------------------------

// Wzorce cyfr 0-9 na siatce 8 x 12, dopasowane do prostokąta znaku
const DIGITS = [
    '001111000110011001000010110000111100001111000011110000111100001111000011010000100110011000111100',
    '000000110000111100111111111001110000011100000111000001110000011100000111000001110000011100000111',
    '001111000110011011000011010000110000001100000110000011000001100000110000011000001100000011111111',
    '001111000110011011000010000000100000011000011100000001100000001100000011110000110110011000111100',
    '000001000000110000001100000101000011010000100100010001001100010011111111000001000000010000000100',
    '011111100110000001000000010000000111110011100110000000110000001100000011110000110110011000111100',
    '001111000110011001000011110000001101110010110110110000111100001111000011110000110110011000111100',
    '111111110000001100000110000001000000110000011000000110000001000000110000001100000010000000100000',
    '001111000110011001000010010000100110011000111100011001101100001111000011110000110110011000111100',
    '001111000110011011000011110000111100001111000011011001010011101100000011110000100110011000111100'
];

// Wielkie litery na tej samej siatce. Służą tylko do porównania z listą znanych słów
const LETTERS = {
    A: '000110000001100000011000001011000010010000100100011001000111111001000010010000101100001110000001',
    B: '111111001000011010000010100000101000001011111100100001101000001110000001100000111000011011111100',
    C: '001111000110011001000011110000001000000010000000100000001000000011000001010000110110011000111100',
    D: '111111001000111010000010100000111000000110000001100000011000000110000011100000101000111011111100',
    E: '111111111000000010000000100000001000000011111110100000001000000010000000100000001000000011111111',
    F: '111111111100000011000000110000001100000011111110111111101100000011000000110000001100000011000000',
    G: '001111000110011001000011110000011000000010000000100011111000000111000001010000010110011100111100',
    H: '100000011000000110000001100000011000000111111111100000011000000110000001100000011000000110000001',
    I: '111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111',
    J: '000000110000001100000011000000110000001100000011000000110000001111000011110000111110011001111100',
    K: '100000101000011010001100100110001011000010110000110110001100100010001100100001101000011010000011',
    L: '110000001100000011000000110000001100000011000000110000001100000011000000110000001100000011111111',
    M: '110000111100001111000011110000111010010110100101101001011010010110011001100110011001100110011001',
    N: '110000011100000111100001101000011011000110010001100010011000110110000101100001111000001110000011',
    O: '001111000110011001000010100000111000000110000001100000011000000110000001010000100110011000111100',
    P: '111111101000011110000011100000011000001110000111111111101000000010000000100000001000000010000000',
    R: '111111001000011010000010100000101000001011111110111110001000110010000100100001101000001010000011',
    S: '001111000110011011000011110000100110000000111100000011100000001110000001110000110110011000111100',
    T: '111111110001100000011000000110000001100000011000000110000001100000011000000110000001100000011000',
    U: '100000011000000110000001100000011000000110000001100000011000000110000011110000110110011000111100',
    W: '100110011001100110011001100110010001100000000010010000100110011001100110011001100110011000100100',
    V: '100000011100001101000010010000100100001000100100001001000010010000100100000110000001100000011000',
    X: '010000110110001000100100001101000001100000011000000110000011110000100100011001100100001011000011',
    Y: '110000110100001001100110001001000011010000011000000110000001100000011000000110000001100000011000',
    Z: '011111110000001100000110000001000000110000011000000100000011000001100000010000001100000011111111',
    Ł: '011000000110000001100000011010000111000001100000111000001110000001100000011000000110000001111111'
};

export function boxOf(pts) {
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    return { x1: Math.min(...xs), x2: Math.max(...xs), y1: Math.min(...ys), y2: Math.max(...ys) };
}

/** Skleja kolejne odcinki w zamknięte kontury wielkości znaku. */
function glyphContours(segs) {
    const out = [];
    let cur = [];
    const flush = () => {
        const first = cur[0], last = cur[cur.length - 1];
        if (cur.length >= 4 && Math.hypot(last.x2 - first.x1, last.y2 - first.y1) < 0.02) {
            const pts = cur.map(s => [s.x1, s.y1]);
            const box = boxOf(pts);
            const size = Math.max(box.x2 - box.x1, box.y2 - box.y1);
            if (size > 0.03 && size < 0.6) out.push(pts);
        }
        cur = [];
    };
    for (const s of segs) {
        const last = cur[cur.length - 1];
        if (last && Math.hypot(s.x1 - last.x2, s.y1 - last.y2) > 0.002) flush();
        cur.push(s);
    }
    if (cur.length) flush();
    return out;
}

function glyphBits(contours, box) {
    const w = box.x2 - box.x1, h = box.y2 - box.y1;
    const isInside = (px, py) => {
        let inside = false;
        for (const pts of contours) {
            for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
                const [xi, yi] = pts[i], [xj, yj] = pts[j];
                if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) inside = !inside;
            }
        }
        return inside;
    };
    let bits = '';
    for (let r = 0; r < 12; r++) {
        for (let c = 0; c < 8; c++) bits += isInside(box.x1 + (c + 0.5) * w / 8, box.y2 - (r + 0.5) * h / 12) ? '1' : '0';
    }
    return bits;
}

const similarity = (pattern, bits) => [...pattern].filter((bit, i) => bit === bits[i]).length / 96;

function readDigit(bits) {
    const [best, second] = DIGITS
        .map((pattern, digit) => ({ digit, score: similarity(pattern, bits) }))
        .sort((p, q) => q.score - p.score);
    return best.score >= 0.75 && best.score > second.score ? String(best.digit) : null;
}

/**
 * Które ze słów (wielkie litery bez akcentów, poza Ł) jest w wierszu narysowanych znaków.
 * Porównuje całe słowa, więc pojedyncza niepewna litera nie przeszkadza.
 */
export function findDrawnWord({ glyphs, h }, words) {
    const letters = glyphs.filter(g => g.h > h * 0.7);
    let best = null;
    for (const word of words) {
        for (let at = 0; at + word.length <= letters.length; at++) {
            const scores = [...word].map((ch, i) => similarity(LETTERS[ch], letters[at + i].bits));
            const score = scores.reduce((n, s) => n + s, 0) / word.length;
            if (score > 0.8 && Math.min(...scores) > 0.6 && (!best || score > best.score)) best = { word, score };
        }
    }
    return best?.word ?? null;
}

/** Wiersze znaków narysowanych konturami, czytane poziomo i po obrocie o 90 stopni w obie strony. */
export function drawnRows(segs, turned = 0) {
    // Rzut obrócony przy imporcie: czytamy go w pierwotnym położeniu, a miejsca napisów obracamy z powrotem
    if (turned) {
        const back = segs.map(s => {
            const [x1, y1] = rotatePoint(s.x1, s.y1, -turned), [x2, y2] = rotatePoint(s.x2, s.y2, -turned);
            return { x1, y1, x2, y2 };
        });
        return drawnRows(back).map(row => {
            const [x, y] = rotatePoint(row.x, row.y, turned);
            const a = rotatePoint(row.box.x1, row.box.y1, turned), b = rotatePoint(row.box.x2, row.box.y2, turned);
            const box = { x1: Math.min(a[0], b[0]), y1: Math.min(a[1], b[1]), x2: Math.max(a[0], b[0]), y2: Math.max(a[1], b[1]) };
            return { ...row, x, y, box };
        });
    }
    const contours = glyphContours(segs);
    const turns = [
        [([x, y]) => [x, y], (a, b) => ({ x: a, y: b })],
        [([x, y]) => [y, -x], (a, b) => ({ x: -b, y: a })],
        [([x, y]) => [-y, x], (a, b) => ({ x: b, y: -a })]
    ];
    return turns.flatMap(([rotate, back]) => {
        const items = contours.map(c => { const pts = c.map(rotate); return { pts, box: boxOf(pts) }; });
        const within = (p, q) => p !== q && p.box.x1 > q.box.x1 && p.box.x2 < q.box.x2 &&
            p.box.y1 > q.box.y1 && p.box.y2 < q.box.y2;
        const glyphs = items.filter(g => !items.some(o => within(g, o)))
            .map(g => ({ ...g.box, h: g.box.y2 - g.box.y1, bits: glyphBits([g, ...items.filter(o => within(o, g))].map(o => o.pts), g.box) }))
            .filter(g => g.h > 0.05 && g.h < 0.5 && g.x2 - g.x1 < g.h * 1.2)
            .sort((p, q) => p.x1 - q.x1);
        const rows = [];
        for (const g of glyphs) {
            const row = rows.find(r => {
                const last = r[r.length - 1], h = Math.max(g.h, last.h);
                return overlap(g.y1, g.y2, last.y1, last.y2) > 0.8 * Math.min(g.h, last.h) && Math.min(g.h, last.h) > 0.5 * h &&
                    g.x1 - last.x2 < h * 0.6 && g.x1 > last.x1 + h * 0.1;
            });
            if (row) row.push(g);
            else rows.push([g]);
        }
        return rows.filter(r => r.length >= 2).map(row => {
            const middle = key => row.map(g => g[key]).sort((p, q) => p - q)[row.length >> 1];
            const box = boxOf(row.flatMap(g => [[g.x1, g.y1], [g.x2, g.y2]]));
            const corners = [back(box.x1, box.y1), back(box.x2, box.y2)];
            return {
                glyphs: row, h: middle('h'), base: middle('y1'), ...back((box.x1 + box.x2) / 2, (box.y1 + box.y2) / 2),
                box: boxOf(corners.map(p => [p.x, p.y]))
            };
        });
    });
}

/**
 * Opisy liczbowe narysowane konturami: cyfry, "x" i nawiasy.
 * Zwraca [{ text, x, y }]; znak, którego nie da się odczytać, to "?".
 */
function readDrawnTexts(segs, turned) {
    return drawnRows(segs, turned).filter(r => r.glyphs.length <= 12).map(({ glyphs: row, h, base, x, y }) => ({
        x, y, text: row.map((g, i) => {
            const isOnLine = Math.abs(g.y1 - base) < h * 0.15;
            if (isOnLine && Math.abs(g.h - h) < h * 0.15) return g.x2 - g.x1 < h * 0.95 ? readDigit(g.bits) ?? '?' : '?';
            if (isOnLine && g.h < h * 0.88) return 'x';
            if (g.h > h * 1.1 && g.y1 < base - h * 0.08 && g.x2 - g.x1 < h * 0.5) return i < row.length / 2 && !row.slice(0, i).some(o => o.h > h * 1.1) ? '(' : ')';
            return '?';
        }).join('')
    }));
}

/** Wymiar z opisu: liczba "240", para "78x135" albo wysokość okna ściętego skosem "(132)240". */
function parseSize(text) {
    const pair = /^(?:velux\s*)?(\d{2,3})\s*[x×]\s*(\d{2,3})$/i.exec(text.trim());
    if (pair) return { width: Number(pair[1]), height: Number(pair[2]) };
    const sloped = /^\((\d{2,3})\)\s*(\d{2,3})$/.exec(text.trim());
    if (sloped) return { n: Number(sloped[2]), low: Number(sloped[1]) };
    return /^\d+$/.test(text.trim()) ? { n: Number(text) } : null;
}

/**
 * Szuka obok otworu opisu "szerokość / wysokość" w centymetrach. Szerokość musi zgadzać się
 * z pomiarem, więc przypadkowe liczby z rysunku nie przejdą. `used` to opisy okien dachowych.
 */
function readLabel(opening, center, texts, labelLayers, used, turned) {
    const measured = opening.width * 100;
    const isDoor = opening.type === 'DOOR';
    // Opis drzwi podaje światło przejścia, węższe od otworu o ościeżnicę
    const fitsWidth = n => isDoor ? n >= measured - 22 && n <= measured + 3 : Math.abs(n - measured) <= 7;
    const fitsHeight = n => n >= (opening.type === 'WINDOW' ? 40 : 180) && n <= 350;
    const reach = 1.5;
    const pick = list => {
        const sizes = list
            .map(s => ({ ...parseSize(s.text), x: s.x, y: s.y, d: Math.hypot(s.x - center.x, s.y - center.y) }))
            .filter(s => (s.n || s.width) && s.d <= reach && !used.some(u => Math.hypot(u.x - s.x, u.y - s.y) < 0.05))
            .sort((p, q) => p.d - q.d);
        const pair = sizes.find(s => s.width && fitsWidth(s.width) && fitsHeight(s.height));
        if (pair) return { width: pair.width, height: pair.height, text: `${pair.width}x${pair.height}` };
        const numbers = sizes.filter(s => s.n);
        const width = numbers.find(s => !s.low && fitsWidth(s.n));
        const height = width && numbers.find(s => s !== width && fitsHeight(s.n));
        if (!height) return null;
        const low = opening.type === 'WINDOW' && height.low >= 40 && height.low < height.n ? height.low : 0;
        return { width: width.n, height: height.n, low, text: `${width.n}/${low ? `(${low})` : ''}${height.n}` };
    };

    const fromText = pick(texts);
    if (fromText) return fromText;
    for (const segs of labelLayers()) {
        const near = segs.filter(s => Math.abs(s.x1 - center.x) < reach && Math.abs(s.y1 - center.y) < reach);
        const found = near.length ? pick(readDrawnTexts(near, turned)) : null;
        if (found) return found;
    }
    return null;
}

// ---------------------------------------------------------------------------
// Okna dachowe
// ---------------------------------------------------------------------------

/**
 * Okno dachowe w rzucie poddasza to prostokąt (zwykle kreskowany) z opisem "78x140" w środku.
 * Jeden bok musi mieć opisaną szerokość. Drugi obejmuje też opis, więc głębokość wynika dopiero ze spadku dachu.
 */
function findRoofWindows(winSegs, texts) {
    const lines = {};
    for (const [dir] of DIRS) {
        lines[dir] = collectLines(orient(winSegs, dir)).map(l => ({ v: l.v, ints: mergeIntervals(l.ints, 0.1) }));
    }
    const found = [];
    for (const label of texts) {
        const size = parseSize(label.text);
        if (!size?.width || size.width < 40 || size.width > 200 || size.height < 50 || size.height > 250) continue;
        const width = size.width / 100, height = size.height / 100;
        const rects = DIRS.flatMap(([dir, other]) => {
            // Boki biegnące w głąb połaci (kierunek dir), po obu stronach opisu
            const [u, v] = dir === 'H' ? [label.x, label.y] : [label.y, label.x];
            const sides = lines[dir].flatMap(l => l.ints.filter(([a, b]) => a < u && b > u).map(([a, b]) => ({ v: l.v, a, b })));
            return sides.filter(p => p.v < v).flatMap(p => sides
                .filter(q => q.v > v && Math.abs(q.v - p.v - width) < 0.04 && Math.abs(p.a - q.a) < 0.08 && Math.abs(p.b - q.b) < 0.08)
                .map(q => {
                    const [a, b] = [(p.a + q.a) / 2, (p.b + q.b) / 2].map(end => lines[other].find(l => Math.abs(l.v - end) < 0.08 &&
                        l.ints.some(([c, d]) => overlap(c, d, p.v, q.v) > 0.7 * width))?.v);
                    return { dir, v1: p.v, v2: q.v, a, b };
                }))
                .filter(r => r.b - r.a > height * 0.4 && r.b - r.a < height * 1.6);
        });
        // Linia pod opisem dzieli ramkę, więc liczy się cała, a nie jej część
        const r = rects.sort((p, q) => (q.b - q.a) - (p.b - p.a))[0];
        if (!r) continue;
        const box = r.dir === 'H' ? { x1: r.a, x2: r.b, y1: r.v1, y2: r.v2 } : { x1: r.v1, x2: r.v2, y1: r.a, y2: r.b };
        found.push({ ...box, width, height, along: r.dir === 'H' ? 'Z' : 'X', label });
    }
    return found;
}

// ---------------------------------------------------------------------------
// Wynik
// ---------------------------------------------------------------------------

/** Dociąga końce ścian do osi ścian prostopadłych, żeby narożniki się domykały. */
function joinCorners(walls) {
    const moves = DIRS.flatMap(([dir, other]) => walls[dir].map(w => {
        const axis = (w.f1 + w.f2) / 2, reach = thick(w) / 2 + 0.06;
        const target = end => walls[other]
            .filter(p => end >= p.f1 - 0.06 && end <= p.f2 + 0.06 && axis >= p.a - reach && axis <= p.b + reach)
            .map(p => (p.f1 + p.f2) / 2)
            .sort((p, q) => Math.abs(p - end) - Math.abs(q - end))[0] ?? end;
        return { w, a: target(w.a), b: target(w.b) };
    }));
    for (const { w, a, b } of moves) {
        if (b - a >= 0.1) Object.assign(w, { a, b });
    }
}

const round = (n, digits) => Math.round(n * 10 ** digits) / 10 ** digits;

/**
 * @param {object} p
 * @param {Array} p.layers          wszystkie warstwy rysunku
 * @param {object} p.wallLayer      warstwa ścian
 * @param {object} [p.windowLayer]  warstwa okien
 * @param {object} [p.doorLayer]    warstwa drzwi i bram
 * @param {number} p.scale          metry na jednostkę rysunku
 * @param {number} p.cx             środek budynku (X) w jednostkach rysunku
 * @param {number} p.cy             środek budynku (Y) w jednostkach rysunku
 * @param {number} [p.turned]       ćwiartki, o które obrócono rzut przy imporcie (napisy kreskami czyta się w pierwotnym położeniu)
 * @param {number} [p.wallHeight]   wysokość ścian w metrach
 * @param {string|number} [p.forcedThickness] 'auto' albo grubość w metrach
 * @returns {{walls: Array, columns: Array, roofWindows: Array, warnings: string[]}} `dist` otworu jest liczony do jego ŚRODKA,
 *          okno dachowe to prostokąt z rysunku, a along to oś, wzdłuż której ma swoją szerokość
 */
export function recognizePlan({
    layers = [], wallLayer, windowLayer, doorLayer, scale, cx, cy, wallHeight = 2.75, forcedThickness = 'auto', turned = 0
}) {
    const read = layer => readSegments(layer, scale, cx, cy);
    const wallSegs = read(wallLayer);
    if (wallSegs.length === 0) return { walls: [], columns: [], roofWindows: [], warnings: [] };
    const winSegs = read(windowLayer), doorSegs = read(doorLayer);
    const otherLayers = layers.filter(l => l !== wallLayer && l !== windowLayer && l !== doorLayer);

    const bodies = findBodies(wallSegs);
    const roomLayer = otherLayers.find(l => ROOM_LAYER.test(l.name || l.Name || ''));
    if (roomLayer) addPartitions(bodies, read(roomLayer));
    addJambStubs(bodies, bodies.stubs, doorSegs);
    const columns = takeColumns(bodies);

    const walls = {};
    for (const [dir, other] of DIRS) {
        const ctx = { wallSegs: orient(wallSegs, dir), winSegs: orient(winSegs, dir), doorSegs: orient(doorSegs, dir) };
        walls[dir] = bridgeGaps(bodies[dir], bodies[other], ctx);
        walls[dir].forEach(w => { w.found = findOpenings(w, w.gaps, ctx); });
    }
    joinCorners(walls);
    joinCorners(walls); // drugi raz: ściana wydłużona w pierwszym przebiegu przyjmuje teraz sąsiadów

    const ownTexts = layers.flatMap(l => (l.textItems || l.TextItems || []).map(t => ({
        text: t.text ?? t.Text, x: ((t.x ?? t.X) - cx) * scale, y: ((t.y ?? t.Y) - cy) * scale
    })));
    const roofWindows = findRoofWindows(winSegs, ownTexts.concat(readDrawnTexts(winSegs, turned)));
    const usedLabels = roofWindows.map(w => w.label);

    // Najpierw warstwy stolarki, a pozostałe (bywają duże) dopiero wtedy, gdy tam nie ma opisu
    let otherSegs = null;
    const labelLayers = function* () {
        yield winSegs;
        yield doorSegs;
        otherSegs = otherSegs || otherLayers.map(read);
        yield* otherSegs;
    };

    let wallNo = 1, openingNo = 1;
    const describeOpening = (o, w, dir) => {
        const mid = (o.a + o.b) / 2, axis = (w.f1 + w.f2) / 2;
        const op = { id: `op_${openingNo++}`, type: o.type, dist: round(mid - w.a, 3), width: round(o.b - o.a, 2) };
        const label = readLabel(op, dir === 'H' ? { x: mid, y: axis } : { x: axis, y: mid }, ownTexts, labelLayers, usedLabels, turned);
        const typical = { WINDOW: 1.50, DOOR: 2.05, GARAGE_DOOR: 2.25 }[o.type];
        op.height = round(Math.min(label ? label.height / 100 : typical, wallHeight - 0.05), 2);
        op.sill = o.type === 'WINDOW' && op.height < 2.0
            ? round(Math.max(0, Math.min(WINDOW_HEAD, wallHeight - 0.05) - op.height), 2) : 0;
        op.label = label ? label.text : '';
        op.uncertain = !!o.uncertain;
        op.note = o.note || (label ? '' : 'Brak wysokości w opisie, przyjęto typową');
        // Opis jest ważniejszy od pomiaru; opis drzwi podaje światło przejścia, a nie szerokość otworu
        if (label && o.type !== 'DOOR') op.width = label.width / 100;
        if (label?.low) {
            op.lowHeight = label.low / 100;
            op.note = `Okno ścięte skosem: od strony okapu ${label.low} cm`;
        }
        // Okno dachowe nad oknem w ścianie, w tej samej osi, tworzy z nim okno kolankowe
        const above = o.type === 'WINDOW' && roofWindows.find(r => {
            const [u1, u2, v1, v2] = dir === 'H' ? [r.x1, r.x2, r.y1, r.y2] : [r.y1, r.y2, r.x1, r.x2];
            return r.along === (dir === 'H' ? 'X' : 'Z') && Math.abs((u1 + u2) / 2 - mid) < 0.1 &&
                Math.abs(r.width - op.width) < 0.07 && overlap(v1, v2, w.f1, w.f2) > 0.05;
        });
        if (above) {
            roofWindows.splice(roofWindows.indexOf(above), 1);
            op.knee = above.height;
            op.note = `Okno kolankowe, połączone z oknem dachowym ${Math.round(above.width * 100)}x${Math.round(above.height * 100)}`;
        }
        return op;
    };

    const result = DIRS.flatMap(([dir]) => walls[dir].map(w => {
        const axis = (w.f1 + w.f2) / 2;
        const toWorld = u => dir === 'H' ? { x: u, z: -axis } : { x: axis, z: -u };
        const start = toWorld(w.a), end = toWorld(w.b);
        return {
            id: `wall_${dir.toLowerCase()}_${wallNo++}`, type: dir,
            x1: start.x, z1: start.z, x2: end.x, z2: end.z,
            thickness: forcedThickness === 'auto' ? round(thick(w), 2) : parseFloat(forcedThickness),
            height: wallHeight,
            openings: w.found.sort((p, q) => p.a - q.a).map(o => describeOpening(o, w, dir))
        };
    }));

    return {
        walls: result,
        columns: columns.map((c, i) => ({
            id: `col_${i + 1}`, pos: { x: round(c.x, 3), z: round(-c.y, 3) },
            width: round(c.width, 2), depth: round(c.depth, 2), height: wallHeight, round: false
        })),
        roofWindows: roofWindows.map(r => ({
            x0: round(r.x1, 3), x1: round(r.x2, 3), z0: round(-r.y2, 3), z1: round(-r.y1, 3), width: r.width, height: r.height, along: r.along
        })),
        warnings: roomLayer ? [] : ['Brak warstwy z obrysami pomieszczeń: ścianki działowe spoza warstwy ścian trzeba dorysować ręcznie.']
    };
}
