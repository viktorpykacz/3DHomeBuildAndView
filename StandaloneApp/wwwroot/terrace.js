// Taras, stopnie, pochylnia, balustrada i zadaszenie na zewnątrz domu.
// Czyste funkcje bez DOM i Three.js (testy: tests/terrace.test.mjs). Punkty to [x, z] w metrach, wysokości liczą się od terenu.
//
// Dodatkowe dane pól z projectData.outdoor.areas (reszta w paving.js):
//   AREA z `level`: podniesione pole (taras). level to rzędna względem ±0,00, rail: brak = samoczynnie, 'NONE' | 'BARS' | 'GLASS',
//        tread = głębokość stopnia, points[i].steps = stopnie wzdłuż boku od punktu i do następnego
//   { id, kind: 'RAMP', points: [góra, dół], width, level, rail, finish }   pochylnia od rzędnej level do terenu
//   { id, kind: 'COVER', points: [narożnik, narożnik], roof: 'SLATS' | 'FULL' | 'GLASS', height, finish }   zadaszenie na słupach
// Liczba i wysokość stopni, spadek oraz balustrada są liczone przy każdym odczycie.

import { areaShape, convexPieces, isSimple, outsideSpans, pavingLayout, subtractPieces } from './paving.js';

// Warunki techniczne z 20.11.2026 (Dz.U. 2026 poz. 1579): § 64 ust. 3, § 63 ust. 3, § 65, § 333 ust. 3, § 324 ust. 1, § 326 ust. 2
export const RULES = { riser: 0.15, tread: 0.32, steps: 10, stepsWidth: 1.2, slope: 0.25, ribbedSlope: 0.15, railFrom: 0.5, railHeight: 0.9 };
export const DEFAULT_TREAD = 0.35;
const FLAT = 0.02;  // m, niższe pole leży na terenie
const RAIL_INSET = 0.05, EPS = 1e-6;

const distance = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const cross = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
const area2 = pts => pts.reduce((s, p, i) => { const q = pts[(i + 1) % pts.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0);
const rectPolygon = r => [[r.x0, r.z0], [r.x1, r.z0], [r.x1, r.z1], [r.x0, r.z1]];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const contains = (polygon, p) => polygon.every((a, i) => cross(a, polygon[(i + 1) % polygon.length], p) >= -EPS);

export const raisedBy = (area, ground) => area.level === undefined || !['AREA', 'RAMP'].includes(area.kind) ? 0 : area.level - ground;
export const isRaised = (area, ground) => raisedBy(area, ground) > FLAT;

/** Stopnie na różnicę wysokości: count to liczba podniesień, o jedno więcej niż stopnic przed tarasem. */
export function stepsFor(height) {
    const count = Math.max(1, Math.ceil(height / RULES.riser - 1e-4));
    return { count, riser: height / count };
}

/** Wierzchołki tarasu zwrócone wnętrzem w lewo razem z bokami, na których są stopnie. */
function terraceRing(area) {
    let ring = area.points.map(p => ({ p: [p.x, p.z], steps: !!p.steps }));
    ring = ring.filter((v, i) => distance(v.p, ring[(i + 1) % ring.length].p) > 1e-3);
    if (area2(ring.map(v => v.p)) >= 0) return ring;
    const n = ring.length; // po odwróceniu bok i prowadzi od punktu n-1-i do n-2-i
    return ring.map((_, i) => ({ p: ring[n - 1 - i].p, steps: ring[(2 * n - 2 - i) % n].steps }));
}

const outward = (a, b) => { const l = distance(a, b) || 1; return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; };

/** Pasy stopni przed bokami: na wypukłym narożniku dwa pasy łączą się na ukos. */
function stepQuads(ring, reach) {
    const n = ring.length, at = i => ring[(i + n) % n];
    const corner = (i, own, other, hasOther) => {
        const p = at(i).p, isConvex = cross(at(i - 1).p, p, at(i + 1).p) > EPS;
        if (!hasOther || !isConvex) return [p[0] + own[0] * reach, p[1] + own[1] * reach];
        const k = reach / Math.max(0.3, 1 + own[0] * other[0] + own[1] * other[1]);
        return [p[0] + (own[0] + other[0]) * k, p[1] + (own[1] + other[1]) * k];
    };
    return ring.flatMap((v, i) => {
        if (!v.steps) return [];
        const normal = outward(v.p, at(i + 1).p), before = outward(at(i - 1).p, v.p), after = outward(at(i + 1).p, at(i + 2).p);
        return [[at(i + 1).p, v.p, corner(i, normal, before, at(i - 1).steps), corner(i + 1, normal, after, at(i + 1).steps)]];
    });
}

const closedEdges = ring => ring.map((p, i) => [p, ring[(i + 1) % ring.length]]);
const fail = error => ({ pieces: [], edges: [], ends: [], error });

/**
 * Kształt pola razem z częściami na różnych wysokościach: parts [{ pieces, y, slope?, isStep? }].
 * slope { from: [x, z], dir: [x, z], drop } oznacza część pochyłą, opadającą o drop na metr.
 */
export function outdoorShape(area, house = [], ground = 0) {
    const height = raisedBy(area, ground);
    if (area.kind === 'RAMP') {
        const [a, b] = area.points.map(p => [p.x, p.z]), length = distance(a, b);
        if (length < 0.3) return fail('Pochylnia jest za krótka');
        const { pieces, edges, ends, error } = areaShape({ ...area, kind: 'PATH', round: 0 });
        if (error) return fail(error);
        const y = Math.max(height, 0);
        return { pieces, edges, ends, parts: [{ pieces, y, slope: { from: a, dir: [(b[0] - a[0]) / length, (b[1] - a[1]) / length], drop: y / length } }] };
    }
    if (!isRaised(area, ground)) return areaShape(area, house);
    const ring = terraceRing(area), outline = ring.map(v => v.p);
    if (!isSimple(outline)) return fail('Boki pola się przecinają');
    if (ring.length < 3 || area2(outline) < 0.02) return fail('Pole jest za małe');
    const top = convexPieces(outline);
    if (!top.length) return fail('Boki pola się przecinają');
    const { count, riser } = stepsFor(height), tread = area.tread || DEFAULT_TREAD, parts = [{ pieces: top, y: height }];
    if (ring.some(v => v.steps)) {
        for (let k = 1; k < count; k++) parts.push({ pieces: stepQuads(ring, k * tread), y: height - k * riser, isStep: true });
    }
    // Części idą od najwyższej, a niższa nie wchodzi pod wyższą ani sama na siebie
    const all = [];
    for (const part of parts) {
        if (part.isStep) part.pieces = withoutOverlap(part.pieces, all);
        all.push(...part.pieces);
    }
    return { pieces: all, quads: all, edges: parts.flatMap(boundary), ends: [], parts };
}

function withoutOverlap(pieces, covers) {
    const out = [];
    for (const piece of pieces) out.push(...subtractPieces([piece], [...covers, ...out]));
    return out;
}

/** Krawędzie części bez styków między jej własnymi kawałkami. */
export const boundary = part => part.pieces.flatMap((piece, i) => closedEdges(piece).flatMap(e => outsideSpans(e, part.pieces.filter((_, j) => j !== i), 0.002)));

/** Wysokość powierzchni części w punkcie, względem wspólnego terenu układu (base: o ile teren pod polem leży wyżej). */
export const surfaceHeight = ({ y, slope, base = 0 }, [x, z]) => base + (slope ? Math.max(0, y - slope.drop * Math.max(0, (x - slope.from[0]) * slope.dir[0] + (z - slope.from[1]) * slope.dir[1])) : y);

/**
 * Układ wszystkich nawierzchni: podniesione leżą nad płaskimi, zadaszenia nie są nawierzchnią.
 * groundOf(area) to teren, od którego liczy się dane pole (na spadku: teren u stóp stopni albo na dole pochylni).
 * Wysokości części są potem względem ground: różnicę niesie ich base.
 */
export function outdoorLayout(areas, house = [], ground = 0, groundOf = () => ground) {
    const real = areas.filter(a => a.kind !== 'COVER'), isHigh = a => a.kind === 'RAMP' || isRaised(a, groundOf(a));
    return pavingLayout([...real.filter(a => !isHigh(a)), ...real.filter(isHigh)], house, (a, h) => {
        const own = groundOf(a), shape = outdoorShape(a, h, own), base = own - ground;
        return shape.parts && Math.abs(base) > 1e-9 ? { ...shape, parts: shape.parts.map(part => ({ ...part, base })) } : shape;
    });
}

/** Wysokość nawierzchni podniesionej w punkcie; null, gdy jest tu zwykły teren. */
export function raisedAt(layout, x, z) {
    for (const { parts } of layout) for (const part of parts || []) if (part.pieces.some(p => contains(p, [x, z]))) return surfaceHeight(part, [x, z]);
    return null;
}

/** Odcinek poza wielokątami z wysokościami na końcach. */
function cutRun({ a, b, ya, yb }, covers, margin) {
    const length = distance(a, b) || 1;
    return outsideSpans([a, b], covers, margin).map(([p, q]) => ({ a: p, b: q, ya: ya + (yb - ya) * distance(a, p) / length, yb: ya + (yb - ya) * distance(a, q) / length }));
}

/** Czy pole dostaje balustradę: wybraną albo, bez wyboru, wszędzie powyżej progu z przepisów. */
export const hasRail = (area, ground) => area.rail ? area.rail !== 'NONE' : raisedBy(area, ground) > RULES.railFrom + 1e-6;

/**
 * Odcinki balustrady pola [{ a, b, ya, yb }]: bez boków przy domu, boków ze stopniami i styku z innym polem na podobnej wysokości.
 * Przy stopniach balustrada schodzi razem z nimi po wolnych bokach.
 */
export function railRuns(item, layout, house = [], ground = 0) {
    const base = item.parts?.[0]?.base || 0, runs = railRunsOwn(item, layout, house, ground + base, base);
    return base ? runs.map(r => ({ ...r, ya: r.ya + base, yb: r.yb + base })) : runs;
}

/** Odcinki balustrady w układzie terenu pod polem; base to jego wysokość nad wspólnym terenem układu. */
function railRunsOwn(item, layout, house, ground, base) {
    const { area } = item;
    if (item.error || !item.parts || !hasRail(area, ground)) return [];
    const walls = house.map(rectPolygon), height = raisedBy(area, ground), shift = (p, n, k) => [p[0] + n[0] * k, p[1] + n[1] * k];
    const neighbours = layout.filter(l => l !== item && l.parts).flatMap(l => l.parts).flatMap(part => {
        const top = part.y + (part.base || 0) - base; // wysokość sąsiada liczona od terenu pod tym polem
        if (!part.slope) return top > height - RULES.railFrom ? part.pieces : [];
        // Z pochylni liczy się tylko górna część, z której nie ma skąd spaść
        const reach = (top - height + RULES.railFrom) / (part.slope.drop || 1), { from, dir } = part.slope;
        if (reach <= 0) return [];
        const far = p => (p[0] - from[0]) * dir[0] + (p[1] - from[1]) * dir[1], limit = p => { const d = far(p); return d <= reach ? p : [p[0] - dir[0] * (d - reach), p[1] - dir[1] * (d - reach)]; };
        return part.pieces.map(p => p.map(limit)).filter(p => area2(p) > 1e-3);
    });
    const runs = [], add = (a, b, ya, yb, inner, trim) => {
        for (const run of cutRun({ a, b, ya, yb }, [...walls, ...neighbours], 0.03)) {
            const length = distance(run.a, run.b);
            if (length < 0.25) continue;
            const t = trim / length, y = k => run.ya + (run.yb - run.ya) * k;
            runs.push({ a: shift(mix(run.a, run.b, t), inner, RAIL_INSET), b: shift(mix(run.a, run.b, 1 - t), inner, RAIL_INSET), ya: y(t), yb: y(1 - t) });
        }
    };
    if (area.kind === 'RAMP') {
        const [part] = item.parts, { from, dir } = part.slope, length = distance(...area.points.map(p => [p.x, p.z])), side = [-dir[1], dir[0]], half = area.width / 2;
        for (const s of [1, -1]) {
            const a = shift(from, side, s * half);
            add(a, shift(a, dir, length), part.y, 0, [-side[0] * s, -side[1] * s], RAIL_INSET);
        }
        return runs;
    }
    const ring = terraceRing(area), n = ring.length, { count, riser } = stepsFor(height), reach = (count - 1) * (area.tread || DEFAULT_TREAD);
    ring.forEach((v, i) => {
        const next = ring[(i + 1) % n], out = outward(v.p, next.p), along = [-out[1], out[0]];
        if (!v.steps || count < 2) { add(v.p, next.p, height, height, [-out[0], -out[1]], RAIL_INSET); return; }
        if (!ring[(i + n - 1) % n].steps) add(v.p, shift(v.p, out, reach), height, riser, along, 0);
        if (!next.steps) add(next.p, shift(next.p, out, reach), height, riser, [-along[0], -along[1]], 0);
    });
    return runs;
}

export const railLength = runs => runs.reduce((s, r) => s + Math.hypot(distance(r.a, r.b), r.yb - r.ya), 0);

const percent = v => `${(v * 100).toFixed(1).replace('.0', '').replace('.', ',')}%`;
const cm = v => `${(v * 100).toFixed(1).replace('.0', '').replace('.', ',')} cm`;
const plural = n => n === 1 ? 'stopień' : n % 10 >= 2 && n % 10 <= 4 && !(n % 100 >= 12 && n % 100 <= 14) ? 'stopnie' : 'stopni';

export const rampSlope = (area, ground) => Math.max(0, raisedBy(area, ground)) / (distance(...area.points.map(p => [p.x, p.z])) || 1);

/** Opis pola i uwagi do przepisów: { text, warnings[] }. */
export function describeRaised(area, ground) {
    const height = raisedBy(area, ground), warnings = [];
    if (area.kind === 'RAMP') {
        const slope = rampSlope(area, ground);
        if (slope > RULES.slope + 1e-4) warnings.push(`Za stroma: do własnego garażu najwyżej ${percent(RULES.slope)}`);
        else if (slope > RULES.ribbedSlope + 1e-4) warnings.push(`Powyżej ${percent(RULES.ribbedSlope)} nawierzchnia musi być karbowana`);
        if (area.rail === 'NONE' && height > RULES.railFrom + 1e-6) warnings.push('Powyżej 50 cm potrzebna jest balustrada');
        return { text: `spadek ${percent(slope)}`, warnings };
    }
    if (!isRaised(area, ground)) return { text: '', warnings };
    const ring = terraceRing(area), stepped = ring.map((v, i) => v.steps ? distance(v.p, ring[(i + 1) % ring.length].p) : 0).filter(Boolean), { count, riser } = stepsFor(height);
    if (area.rail === 'NONE' && height > RULES.railFrom + 1e-6) warnings.push('Powyżej 50 cm potrzebna jest balustrada');
    if (stepped.length) {
        if (count > RULES.steps) warnings.push(`Więcej niż ${RULES.steps} stopni w biegu`);
        if (count > 1 && (area.tread || DEFAULT_TREAD) < RULES.tread - 1e-6) warnings.push(`Stopień na zewnątrz ma mieć co najmniej ${cm(RULES.tread)} głębokości`);
        if (Math.min(...stepped) < RULES.stepsWidth - 1e-6) warnings.push('Schody zewnętrzne mają mieć co najmniej 1,2 m szerokości');
    }
    return { text: `${cm(height)} nad terenem${stepped.length ? `, ${count} ${plural(count)} po ${cm(riser)}` : ''}`, warnings };
}

// ---- Otwory, przy których stają schody i pochylnia ----

/** Miejsce przed otworem na zewnętrznej stronie ściany: { p, dir }, dir wskazuje na zewnątrz. null, gdy otwór nie wychodzi na teren. */
export function outsideOfOpening(wall, opening, house) {
    const dx = wall.end.x - wall.start.x, dz = wall.end.z - wall.start.z, length = Math.hypot(dx, dz) || 1, half = wall.thickness / 2;
    const c = [wall.start.x + dx / length * opening.dist, wall.start.z + dz / length * opening.dist], isInside = p => house.some(r => p[0] > r.x0 && p[0] < r.x1 && p[1] > r.z0 && p[1] < r.z1);
    const sides = [[-dz / length, dx / length], [dz / length, -dx / length]].filter(n => !isInside([c[0] + n[0] * (half + 0.15), c[1] + n[1] * (half + 0.15)]));
    if (sides.length !== 1) return null;
    const [dir] = sides;
    return { p: [c[0] + dir[0] * half, c[1] + dir[1] * half], dir };
}

const point = ([x, z]) => ({ x: Math.round(x * 1000) / 1000, z: Math.round(z * 1000) / 1000 });

/** Podest o głębokości depth ze stopniami z przodu, po pół metra szerszy od drzwi z każdej strony. */
export function doorSteps({ p, dir }, doorWidth, depth = 1.2) {
    const half = Math.max(doorWidth / 2 + 0.5, RULES.stepsWidth / 2), side = [-dir[1], dir[0]], at = (s, d) => point([p[0] + side[0] * s + dir[0] * d, p[1] + side[1] * s + dir[1] * d]);
    return [at(-half, 0), { ...at(-half, depth), steps: true }, at(half, depth), at(half, 0)];
}

/** Środek pochylni przed bramą: tak długiej, żeby spadek nie przekraczał 15%. */
export function gateRamp({ p, dir }, height) {
    const length = Math.max(1, Math.ceil(height / RULES.ribbedSlope * 20 - 1e-6) / 20);
    return [point(p), point([p[0] + dir[0] * length, p[1] + dir[1] * length])];
}

// ---- Zadaszenie ----

export const coverRect = ({ points: [a, b] }) => ({ x0: Math.min(a.x, b.x), z0: Math.min(a.z, b.z), x1: Math.max(a.x, b.x), z1: Math.max(a.z, b.z) });

/** Słupy zadaszenia: w narożnikach i co najwyżej co 4 m, bez tych, które wypadłyby przy ścianie domu. */
export function coverPosts(rect, house = [], size = 0.12) {
    const h = size / 2, spread = (from, to) => { const n = Math.max(1, Math.ceil((to - from) / 4 - 1e-6)); return Array.from({ length: n + 1 }, (_, i) => from + (to - from) * i / n); };
    const xs = spread(rect.x0 + h, rect.x1 - h), zs = spread(rect.z0 + h, rect.z1 - h);
    return xs.flatMap((x, i) => zs.filter((_, j) => i === 0 || i === xs.length - 1 || j === 0 || j === zs.length - 1).map(z => [x, z]))
        .filter(([x, z]) => !house.some(r => x > r.x0 - 0.25 && x < r.x1 + 0.25 && z > r.z0 - 0.25 && z < r.z1 + 0.25));
}
