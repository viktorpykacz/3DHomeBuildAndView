// Typy podziału (skrzydła) i kształty (łukowe, okrągłe) okien oraz drzwi.
// Czyste funkcje bez DOM i Three.js (tests/joinery.test.mjs).

const EPS = 1e-6;
const round4 = v => Math.round(v * 10000) / 10000 || 0;

export const STYLES = {
    WINDOW: { FIXED: 'Stałe', SINGLE: 'Jednoskrzydłowe', DOUBLE: 'Dwuskrzydłowe', TRIPLE: 'Trójdzielne', SLIDING: 'Przesuwne', HS: 'Przesuwne HS (jedno stałe)' },
    DOOR: { DOUBLE: 'Dwuskrzydłowe', SLIDING: 'Przesuwne', GLASS: 'Przeszklone' }
};

export const SHAPES = {
    WINDOW: { ARCH: 'Łukowe', ROUND: 'Okrągłe' },
    DOOR: { ARCH: 'Łukowe' }
};

const isSpecialWindow = op => op.type === 'WINDOW' && Boolean(op.balconyDoor || op.knee);

/** Styl otworu z tabeli dla jego typu albo null (także dla okna balkonowego i kolankowego). */
export function styleOf(op) {
    if (!op || isSpecialWindow(op)) return null;
    const map = STYLES[op.type];
    return map && Object.hasOwn(map, op.style) ? op.style : null;
}

/** Kształt otworu z tabeli dla jego typu albo null (także dla okna balkonowego i kolankowego). */
export function shapeOf(op) {
    if (!op || isSpecialWindow(op)) return null;
    const map = SHAPES[op.type];
    return map && Object.hasOwn(map, op.shape) ? op.shape : null;
}

/** Strona ruchomego skrzydła widziana ze środka. inside: 1, gdy pokój jest po stronie normalnej ściany, inaczej -1. */
export const movingSide = (op, inside) => (op.flip ? 1 : -1) * inside > 0 ? 'RIGHT' : 'LEFT';
/** Wartość flip, przy której rusza się skrzydło z podanej strony. */
export const flipFor = (side, inside) => movingSide({ flip: true }, inside) === side;

/** Podział otworu na skrzydła [{ x0, x1, hinge, opens }] względem środka (-innerWidth/2 .. innerWidth/2). */
export function leavesOf(op, innerWidth) {
    const style = styleOf(op);
    if (!style || style === 'SLIDING' || style === 'HS' || !(innerWidth > 0)) return [];
    const half = innerWidth / 2;
    if (style === 'FIXED') return [{ x0: -half, x1: half, hinge: 0, opens: false }];
    if (style === 'SINGLE' || style === 'GLASS') return [{ x0: -half, x1: half, hinge: op.flip ? 1 : -1, opens: true }];
    if (style === 'DOUBLE') {
        return [
            { x0: -half, x1: 0, hinge: -1, opens: true },
            { x0: 0, x1: half, hinge: 1, opens: true }
        ];
    }
    if (style === 'TRIPLE') {
        const s = innerWidth / 6;
        return [
            { x0: -half, x1: -s, hinge: -1, opens: true },
            { x0: -s, x1: s, hinge: 0, opens: false },
            { x0: s, x1: half, hinge: 1, opens: true }
        ];
    }
    return [];
}

/**
 * Obrys otworu z kształtem jako wypukły wielokąt [{ u, y }] przeciwnie do ruchu wskazówek zegara albo null bez kształtu.
 * Pierwszy punkt: lewy dolny (ARCH) albo najniższy (ROUND).
 */
export function openingOutline(op, segments = 16) {
    const shape = shapeOf(op);
    if (!shape || !(op.width > 0) || !(op.height > 0)) return null;
    const n = Math.max(2, Math.round(segments));
    const half = op.width / 2, sill = Number.isFinite(op.sill) ? op.sill : 0;
    const pt = (u, y) => ({ u: round4(u), y: round4(y) });

    if (shape === 'ARCH') {
        const u0 = op.dist - half, u1 = op.dist + half;
        const r = Math.min(half, op.height / 2), spring = sill + op.height - r;
        const points = [pt(u0, sill), pt(u1, sill)];
        for (let i = 0; i <= n; i++) {
            const a = Math.PI * i / n;
            const u = i === 0 ? u1 : i === n ? u0 : op.dist + half * Math.cos(a);
            const y = i === 0 || i === n ? spring : spring + r * Math.sin(a);
            points.push(pt(u, y));
        }
        return points;
    }

    const cy = sill + op.height / 2, ry = op.height / 2, total = 2 * n;
    return Array.from({ length: total }, (_, i) => {
        if (i === 0) return pt(op.dist, sill);
        if (i === n) return pt(op.dist, sill + op.height);
        const a = Math.PI * i / n;
        return pt(op.dist + half * Math.sin(a), cy - ry * Math.cos(a));
    });
}

/** Część wypukłego wielokąta [{ u, y }] w pasie od u0 do u1, np. obrys jednego skrzydła. */
export function clipOutline(shape, u0, u1) {
    const cut = (points, inside, at) => points.flatMap((p, i) => {
        const q = points[(i + 1) % points.length], crosses = inside(p.u) !== inside(q.u);
        const cross = crosses ? [{ u: at, y: round4(p.y + (q.y - p.y) * (at - p.u) / (q.u - p.u)) }] : [];
        return inside(p.u) ? [p, ...cross] : cross;
    });
    const points = cut(cut(shape, u => u >= u0 - EPS, u0), u => u <= u1 + EPS, u1);
    return points.filter((p, i) => {
        const q = points[(i + points.length - 1) % points.length];
        return points.length < 2 || Math.abs(p.u - q.u) > EPS || Math.abs(p.y - q.y) > EPS;
    });
}

/** Dolna krawędź wypukłego wielokąta [{ u, y }] w punkcie u; Infinity poza wielokątem. */
export function shapeBottom(shape, u) {
    let bottom = Infinity;
    if (!shape) return bottom;
    shape.forEach((p, i) => {
        const q = shape[(i + 1) % shape.length];
        if (Math.abs(q.u - p.u) < EPS || u < Math.min(p.u, q.u) || u > Math.max(p.u, q.u)) return;
        bottom = Math.min(bottom, p.y + (q.y - p.y) * (u - p.u) / (q.u - p.u));
    });
    return bottom;
}
