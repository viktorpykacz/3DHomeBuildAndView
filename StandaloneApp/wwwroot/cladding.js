// Okładziny elewacji z bryłą: lamele, blacha na rąbek i płyty z fugami jako prostopadłościany na licu ściany.
// Czyste funkcje bez DOM i Three.js (testy: tests/cladding.test.mjs). Współrzędne lica: u wzdłuż ściany, y w górę, w metrach.

/** Rodzaje okładzin: szczelina lub fuga, głębokość elementu i szerokość żebra. */
export const RELIEF = {
    SLATS: { gap: 0.02, depth: 0.03 },          // lamele: szczelina 2 cm, grubość 3 cm
    SEAM: { rib: 0.012, depth: 0.025 },          // rąbek stojący co szerokość arkusza
    PANELS: { joint: 0.008, depth: 0.012 },      // płyty z fugą 8 mm
    RUSTIC: { joint: 0.015, depth: 0.015 }       // boniowanie: pasy tynku z poziomą bruzdą 1,5 cm
};

const EPS = 1e-6;

/** Prostokąt bez części wspólnej z otworem: do czterech prostokątów. */
function subtractRect(r, h) {
    if (h.u0 >= r.u1 - EPS || h.u1 <= r.u0 + EPS || h.y0 >= r.y1 - EPS || h.y1 <= r.y0 + EPS) return [r];
    const out = [];
    if (h.y0 > r.y0 + EPS) out.push({ ...r, y1: h.y0 });
    if (h.y1 < r.y1 - EPS) out.push({ ...r, y0: h.y1 });
    const y0 = Math.max(r.y0, h.y0), y1 = Math.min(r.y1, h.y1);
    if (h.u0 > r.u0 + EPS) out.push({ ...r, u1: h.u0, y0, y1 });
    if (h.u1 < r.u1 - EPS) out.push({ ...r, u0: h.u1, y0, y1 });
    return out;
}

/** Rozmiar z katalogu w metrach: '6' → [0.06], '60x120' → [0.6, 1.2]. */
export const sizeOf = size => String(size || '').split('x').map(v => parseFloat(v) / 100).filter(v => v > 0);

/**
 * Elementy okładziny na prostokącie lica: [{ u0, u1, y0, y1, depth }].
 * kind: 'SLATS' | 'SEAM' | 'PANELS' | 'RUSTIC' (pasy na całą szerokość pola, size to wysokość pasa); size z katalogu materiału; vertical: lamele i rąbki pionowo (płyty: dłuższy bok pionowo).
 * origin: { u, y, reversed } początek wzoru poza polem, żeby rytm przechodził między piętrami i ścianami (reversed: ściana biegnie w przeciwną stronę niż wzór).
 * holes: prostokąty otworów i innych pól do pominięcia; top(u): opcjonalna górna krawędź lica (np. pod skosem).
 */
export function claddingBoxes({ kind, u0, u1, y0, y1, size, vertical = true, holes = [], top = null, origin = null }) {
    const spec = RELIEF[kind];
    if (!spec || u1 - u0 < 0.01 || y1 - y0 < 0.01) return [];
    const [a, b] = sizeOf(size);
    const raw = [];
    // Pas wzdłuż osi: s0..s1 to zakres w kierunku powtarzania, element o szerokości w i odstępie step
    const strips = (from, to, w, step, make, first = from) => {
        for (let s = first; s < to - EPS; s += step) {
            const b = Math.max(s, from), e = Math.min(s + w, to);
            if (e - b > 0.004) raw.push(make(b, e));
        }
    };
    // Ostatnia wielokrotność kroku od początku wzoru, która nie leży za początkiem pola
    const firstOf = (from, at, step) => at + Math.floor((from - at + EPS) / step) * step;
    const firstU = (step, shift = 0) => origin ? firstOf(u0, origin.u + (origin.reversed ? -shift : 0), step) : u0;
    const firstY = step => origin ? firstOf(y0, origin.y, step) : y0;
    // Krawędź elementu z połową fugi; element przecięty brzegiem pola (dalszy ciąg jest na sąsiedniej ścianie) nie ma tam fugi
    const edge = (v, joint, limit) => {
        const cut = joint > 0 ? v < limit - EPS : v > limit + EPS;
        return cut ? limit + (origin ? 0 : joint / 2) : v + joint / 2;
    };
    if (kind === 'SLATS') {
        const w = a || 0.06, step = w + spec.gap;
        if (vertical) strips(u0, u1, w, step, (s, e) => ({ u0: s, u1: e, y0, y1, depth: spec.depth }), firstU(step, w));
        else strips(y0, y1, w, step, (s, e) => ({ u0, u1, y0: s, y1: e, depth: spec.depth }), firstY(step));
    } else if (kind === 'SEAM') {
        const step = a || 0.5, r = spec.rib;
        // Żebro na samej krawędzi pola należy do sąsiedniego arkusza
        if (vertical) strips(firstU(step) + step - r / 2, u1 - r, r, step, (s, e) => ({ u0: s, u1: e, y0, y1, depth: spec.depth }));
        else strips(firstY(step) + step - r / 2, y1 - r, r, step, (s, e) => ({ u0, u1, y0: s, y1: e, depth: spec.depth }));
    } else if (kind === 'RUSTIC') {
        const h = a || 0.3, j = spec.joint;
        for (let y = firstY(h); y < y1 - EPS; y += h) raw.push({ u0, u1, y0: edge(y, j, y0), y1: edge(y + h, -j, y1), depth: spec.depth });
    } else {
        const [pw, ph] = vertical ? [Math.min(a || 0.6, b || 1.2), Math.max(a || 0.6, b || 1.2)] : [Math.max(a || 1.2, b || 0.6), Math.min(a || 1.2, b || 0.6)];
        const j = spec.joint;
        for (let u = firstU(pw); u < u1 - EPS; u += pw) {
            for (let y = firstY(ph); y < y1 - EPS; y += ph) {
                const e = { u0: edge(u, j, u0), u1: edge(u + pw, -j, u1), y0: edge(y, j, y0), y1: edge(y + ph, -j, y1), depth: spec.depth };
                if (e.u1 - e.u0 > 0.01 && e.y1 - e.y0 > 0.01) raw.push(e);
            }
        }
    }
    let boxes = raw;
    for (const h of holes) boxes = boxes.flatMap(r => subtractRect(r, h));
    if (top) {
        // Górę elementu tnie najniższy punkt krawędzi lica nad nim
        boxes = boxes.map(r => ({ ...r, y1: Math.min(r.y1, top(r.u0), top(r.u1), top((r.u0 + r.u1) / 2)) }));
    }
    return boxes.filter(r => r.u1 - r.u0 > 0.004 && r.y1 - r.y0 > 0.004);
}

/** Pas gzymsu na licu: prostokąt u0..u1 × y0..y1 o wysięgu depth, z przerwami na otwory. */
export function bandBoxes({ u0, u1, y0, y1, depth, holes = [] }) {
    if (u1 - u0 < 0.01 || y1 - y0 < 0.005) return [];
    let rects = [{ u0, u1, y0, y1, depth }];
    for (const h of holes) rects = rects.flatMap(r => subtractRect(r, h));
    return rects.filter(r => r.u1 - r.u0 > 0.02 && r.y1 - r.y0 > 0.004);
}

/** Pole powierzchni okładziny w m² (sam prostokąt bez otworów), do zestawienia. */
export function claddingArea({ u0, u1, y0, y1, holes = [] }) {
    let rects = [{ u0, u1, y0, y1 }];
    for (const h of holes) rects = rects.flatMap(r => subtractRect(r, h));
    return rects.reduce((s, r) => s + (r.u1 - r.u0) * (r.y1 - r.y0), 0);
}
