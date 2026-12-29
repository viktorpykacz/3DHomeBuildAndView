// WC podwieszane na stelażu: zabudowa, przycisk i miska o zaokrąglonym kształcie oraz przyłącza.
// Czyste funkcje bez DOM i Three.js, testy: tests/wc.test.mjs
//
// Układ jak w furniture.js: początek w środku tylnej krawędzi na podłodze, z od ściany do przodu.
// Zapis w meblu: wc = { frame?, rim?, plate?, color? }, brak = domyślne. Głębokość mebla to zabudowa razem z miską.

export const WC = {
    frame: 0.2,   // głębokość zabudowy przed ścianą; 0 = stelaż schowany w ścianie
    rim: 0.42,    // wierzch miski nad posadzką
    limits: { frame: [0, 0.35], rim: [0.36, 0.5] },
    plates: { inox: ['Stal', 'inox'], white: ['Biały', 'white'], black: ['Czarny', 'dark'] },
    water: { x: -0.15, y: 1.0 }, drain: { x: 0, y: 0.23 }
};

const clamp = (v, [low, high]) => Math.min(high, Math.max(low, v));
const given = (v, usual) => Number.isFinite(v) ? v : usual;

export const readWc = config => ({
    frame: clamp(given(config?.frame, WC.frame), WC.limits.frame),
    rim: clamp(given(config?.rim, WC.rim), WC.limits.rim),
    plate: WC.plates[config?.plate] ? config.plate : 'inox',
    color: /^#[0-9a-f]{6}$/i.test(config?.color || '') ? config.color : null
});

/** To, co różni się od domyślnych, albo undefined. */
export function packWc(config) {
    const full = readWc(config), usual = readWc(), own = Object.keys(full).filter(k => full[k] !== usual[k]);
    return own.length ? Object.fromEntries(own.map(k => [k, full[k]])) : undefined;
}

const ARC = 16;

/** Obrys miski w planie: proste plecy i boki, z przodu pół elipsy. Narożniki pleców są podwojone, żeby zostały ostre. */
function outline(half, z0, z1) {
    const round = Math.min(half * 1.25, (z1 - z0) * 0.6), zc = z1 - round;
    const arc = Array.from({ length: ARC + 1 }, (_, i) => {
        const t = Math.PI * i / ARC;
        return [half * Math.cos(t), zc + round * Math.sin(t)];
    });
    return [[-half, z0], [half, z0], [half, z0], ...arc, [-half, z0]];
}

/** Bryła rozpięta na poziomych obrysach od dołu do góry: rings = [{ y, points: [[x, z]] }]. */
function loft(mat, rings) {
    const points = rings.flatMap(r => r.points), xs = points.map(p => p[0]), zs = points.map(p => p[1]);
    const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)], y = rings[0].y;
    return { shape: 'loft', mat, x: (x0 + x1) / 2, y, z: (z0 + z1) / 2, w: x1 - x0, h: rings.at(-1).y - y, d: z1 - z0, rings };
}

/** Siatka bryły loft względem środka jej prostopadłościanu: { positions, index }. */
export function loftGeometry({ x, y, z, h, rings }) {
    const n = rings[0].points.length, positions = [], index = [];
    const add = ring => ring.points.forEach(([px, pz]) => positions.push(px - x, ring.y - y - h / 2, pz - z));
    rings.forEach(add);
    for (let i = 0; i + 1 < rings.length; i++) {
        for (let j = 0; j < n; j++) {
            const low = i * n + j, lowNext = i * n + (j + 1) % n, up = low + n, upNext = lowNext + n;
            index.push(low, up, lowNext, lowNext, up, upNext);
        }
    }
    // Denko i wierzch mają własne wierzchołki, żeby wygładzanie nie zaokrągliło ich krawędzi
    for (const [ring, isTop] of [[rings[0], false], [rings.at(-1), true]]) {
        const first = positions.length / 3;
        add(ring);
        for (let j = 1; j + 1 < n; j++) index.push(first, first + j + (isTop ? 1 : 0), first + j + (isTop ? 0 : 1));
    }
    return { positions, index };
}

const box = (mat, x, y, z, w, h, d) => ({ shape: 'box', mat, x, y, z, w, h, d });

/** Bryły WC o wymiarze { x, y, z }. */
export function wcParts({ x: w, y: h, z: d }, config) {
    const { frame: wanted, rim, plate } = readWc(config);
    const frame = Math.min(wanted, Math.max(0, d - 0.3)), length = d - frame, half = Math.min(0.18, w / 2);
    const plateW = Math.min(0.24, w * 0.6), plateH = Math.min(0.16, h * 0.2), plateY = Math.max(rim + 0.1, Math.min(0.92, h - plateH - 0.06));
    // Miska od dołu: [wysokość pod wierzchem, część szerokości, część wysięgu]
    const rings = [[0.31, 0.42, 0.45], [0.27, 0.56, 0.62], [0.2, 0.72, 0.78], [0.11, 0.9, 0.93], [0.04, 1, 1], [0, 1, 1]]
        .map(([below, wide, long]) => ({ y: rim - below, points: outline(half * wide, frame, frame + length * long) }));
    return [
        ...(frame > 0.001 ? [box('boxing', 0, 0, frame / 2, w, h, frame)] : []),
        box(WC.plates[plate][1], 0, plateY, frame + 0.004, plateW, plateH, 0.008),
        loft('ceramic', rings),
        loft('ceramic', [[0, 0.98, 0.99], [0.018, 0.98, 0.99], [0.028, 0.86, 0.93]]
            .map(([up, wide, long]) => ({ y: rim + up, points: outline(half * wide, frame + 0.02, frame + length * long) })))
    ];
}

/**
 * Wąska wisząca szafka nad stelażem: wymiar słupka łazienkowego (y to jego góra) i wysokość korpusu.
 * Spód zostaje nad zabudową (albo nad przyciskiem, gdy stelaż jest w ścianie), góra mieści się pod sufitem.
 */
export function cabinetOverWc({ x: w, y: h }, config, ceiling = 2.7) {
    const { frame } = readWc(config);
    const bottom = Math.max(h, 1.2) + 0.15, top = Math.max(bottom + 0.3, Math.min(2.4, ceiling - 0.05));
    const mm = v => Math.round(v * 1000) / 1000;
    return { size: { x: mm(Math.min(0.6, w)), y: mm(top), z: mm(clamp(frame || 0.2, [0.15, 0.35])) }, body: mm(top - bottom) };
}

/** Przyłącza w ścianie za WC: x od środka mebla, y nad posadzką. */
export const wcSupply = () => [
    { category: 'WATER_COLD', ...WC.water },
    { category: 'SEWAGE_110', ...WC.drain }
];
