// Wnętrze pokoju: listwy przypodłogowe i sufitowe wzdłuż obrysu z przerwami na drzwi, obrys sufitu podwieszanego.
// Czyste funkcje bez DOM i Three.js (testy: tests/interior.test.mjs). Obrys pokoju to [[x, z], ...] po licach ścian, w metrach.

/** Domyślne ustawienia wnętrza: wysokości listew i obniżenie sufitu w metrach (0 = brak). */
export const INTERIOR_DEFAULTS = { base: 0.08, crown: 0, drop: 0, led: false, color: '#f2f2f2' };

/** Ustawienia pokoju: domyślne, nadpisane ustawieniami domu, potem pokoju; wartości przycięte do rozsądnych granic. */
export function readInterior(...layers) {
    const out = { ...INTERIOR_DEFAULTS };
    for (const layer of layers) if (layer) Object.assign(out, layer);
    const clamp = (v, max) => Math.max(0, Math.min(max, Number(v) || 0));
    return {
        base: clamp(out.base, 0.3), crown: clamp(out.crown, 0.3), drop: clamp(out.drop, 0.6), led: !!out.led && clamp(out.drop, 0.6) > 0,
        color: /^#[0-9a-f]{6}$/i.test(out.color) ? out.color.toLowerCase() : INTERIOR_DEFAULTS.color
    };
}

const signedArea = outline => outline.reduce((s, [x, z], i) => { const [x2, z2] = outline[(i + 1) % outline.length]; return s + x * z2 - x2 * z; }, 0) / 2;

/**
 * Odcinki listwy wzdłuż boków obrysu bez przerw na drzwi: [{ a: [x, z], b: [x, z], nx, nz, length }], n skierowane do wnętrza pokoju.
 * gaps: przejścia { x, z, width } (środek otworu na osi ściany); przejście należy do boku, którego prosta leży bliżej niż reach.
 */
export function baseboardRuns(outline, gaps = [], reach = 0.4) {
    if (!outline || outline.length < 3) return [];
    const orient = Math.sign(signedArea(outline)) || 1, runs = [];
    outline.forEach((a, i) => {
        const b = outline[(i + 1) % outline.length], dx = b[0] - a[0], dz = b[1] - a[1], length = Math.hypot(dx, dz);
        if (length < 0.02) return;
        const ux = dx / length, uz = dz / length;
        // Normalna do środka: dla obrysu przeciwnie do wskazówek (dodatnie pole w układzie x, z) wnętrze jest po lewej
        const nx = -uz * orient, nz = ux * orient;
        let spans = [[0, length]];
        for (const g of gaps) {
            const rx = g.x - a[0], rz = g.z - a[1], across = Math.abs(rx * nx + rz * nz), t = rx * ux + rz * uz;
            if (across > reach || t < -0.05 || t > length + 0.05) continue; // środek drzwi leży na tym boku, nie na sąsiednim
            const g0 = t - g.width / 2, g1 = t + g.width / 2;
            spans = spans.flatMap(([s, e]) => g1 <= s || g0 >= e ? [[s, e]] : [...(g0 > s ? [[s, g0]] : []), ...(g1 < e ? [[g1, e]] : [])]);
        }
        for (const [s, e] of spans) {
            if (e - s < 0.05) continue;
            runs.push({ a: [a[0] + ux * s, a[1] + uz * s], b: [a[0] + ux * e, a[1] + uz * e], nx, nz, length: e - s });
        }
    });
    return runs;
}

/** Długość listew w metrach (do zestawienia). */
export const runsLength = runs => runs.reduce((s, r) => s + r.length, 0);

/** Obrys przesunięty do środka o d (boki równoległe, narożniki przecięte); null, gdy obrys znika. */
export function insetOutline(outline, d) {
    if (!outline || outline.length < 3) return null;
    const orient = Math.sign(signedArea(outline)) || 1, n = outline.length;
    const lines = outline.map((a, i) => {
        const b = outline[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz) || 1;
        const nx = -dz / len * orient, nz = dx / len * orient;
        return { p: [a[0] + nx * d, a[1] + nz * d], u: [dx / len, dz / len] };
    });
    const out = [];
    for (let i = 0; i < n; i++) {
        const l1 = lines[(i + n - 1) % n], l2 = lines[i];
        const cross = l1.u[0] * l2.u[1] - l1.u[1] * l2.u[0];
        if (Math.abs(cross) < 1e-9) { out.push(l2.p); continue; } // boki w jednej linii
        const t = ((l2.p[0] - l1.p[0]) * l2.u[1] - (l2.p[1] - l1.p[1]) * l2.u[0]) / cross;
        out.push([l1.p[0] + l1.u[0] * t, l1.p[1] + l1.u[1] * t]);
    }
    // Obrys odwrócony albo zbyt mały: nie ma miejsca na wnękę
    const area = signedArea(out);
    if (Math.sign(area) !== orient || Math.abs(area) < 0.05) return null;
    return out;
}
