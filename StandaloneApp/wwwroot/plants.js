// Katalog roślin ogrodowych: wzrost z wiekiem, modele z prostych brył, symbole rzutu i cień zimowy.
// Moduł bez zależności (DOM, Three.js), testy: node --test "tests/*.test.mjs"
//
// Układ lokalny rośliny: początek w środku tylnej krawędzi na ziemi, x w szerokość (-size.x/2..size.x/2),
// y w górę (0..size.y), z od tyłu do przodu (0..size.z); środek okrągłej korony leży w (0, size.z/2).

export const PLANT_GROUPS = {
    DECIDUOUS: 'Drzewa liściaste',
    CONIFER: 'Drzewa iglaste',
    FRUIT: 'Drzewa owocowe',
    SHRUB: 'Krzewy',
    GRASS: 'Trawy i byliny',
    HEDGE: 'Żywopłoty'
};

const plant = (group, name, ph, pw, mh, mw, years, deciduous, crown) => ({
    group,
    name,
    planted: { height: ph, width: pw },
    mature: { height: mh, width: mw },
    years,
    deciduous,
    crown
});

/** id → opis rośliny w katalogu aplikacji. */
export const PLANTS = {
    maple: plant('DECIDUOUS', 'Klon', 2.5, 0.8, 12, 8, 30, true, 'round'),
    birch: plant('DECIDUOUS', 'Brzoza', 2.5, 0.6, 15, 6, 25, true, 'oval'),
    linden: plant('DECIDUOUS', 'Lipa', 2.5, 0.8, 15, 10, 40, true, 'round'),
    columnar_hornbeam: plant('DECIDUOUS', 'Grab kolumnowy', 2.5, 0.6, 10, 3, 25, true, 'column'),
    globe_locust: plant('DECIDUOUS', 'Robinia kulista', 2, 0.8, 5, 4, 15, true, 'round'),

    spruce: plant('CONIFER', 'Świerk', 1.5, 0.8, 15, 5, 35, false, 'cone'),
    pine: plant('CONIFER', 'Sosna', 1.5, 0.8, 12, 6, 35, false, 'umbrella'),
    thuja_smaragd: plant('CONIFER', 'Tuja Szmaragd', 1.5, 0.5, 4, 1.2, 15, false, 'column'),
    fir: plant('CONIFER', 'Jodła', 1.2, 0.8, 12, 5, 40, false, 'cone'),

    apple: plant('FRUIT', 'Jabłoń', 2, 0.8, 4.5, 4, 10, true, 'round'),
    pear: plant('FRUIT', 'Grusza', 2, 0.7, 5, 3.5, 12, true, 'oval'),
    cherry: plant('FRUIT', 'Wiśnia', 2, 0.8, 4, 4, 10, true, 'round'),
    plum: plant('FRUIT', 'Śliwa', 2, 0.7, 4.5, 3.5, 10, true, 'oval'),

    hydrangea: plant('SHRUB', 'Hortensja', 0.5, 0.5, 1.5, 1.5, 5, true, 'bush'),
    lilac: plant('SHRUB', 'Bez', 1, 0.6, 3.5, 3, 10, true, 'bush'),
    barberry: plant('SHRUB', 'Berberys', 0.4, 0.4, 1.2, 1.2, 6, true, 'bush'),
    boxwood_ball: plant('SHRUB', 'Bukszpan kula', 0.3, 0.3, 0.8, 0.8, 10, false, 'round'),

    miscanthus: plant('GRASS', 'Miskant', 0.5, 0.4, 2, 1.2, 3, true, 'tuft'),
    fountain_grass: plant('GRASS', 'Rozplenica', 0.3, 0.3, 0.8, 0.8, 3, true, 'tuft'),
    lavender: plant('GRASS', 'Lawenda', 0.25, 0.3, 0.5, 0.6, 3, true, 'tuft'),

    hedge_hornbeam: plant('HEDGE', 'Żywopłot grabowy', 1.2, 0.4, 2.5, 0.8, 10, true, 'box'),
    hedge_thuja: plant('HEDGE', 'Żywopłot tujowy', 1.2, 0.4, 3, 0.9, 10, false, 'box'),
    hedge_boxwood: plant('HEDGE', 'Żywopłot bukszpanowy', 0.3, 0.3, 0.6, 0.5, 8, false, 'box')
};

const getPlant = id => (Object.hasOwn(PLANTS, id) ? PLANTS[id] : null);

/** Wymiar rośliny { x, y, z } w metrach dla podanego wieku w latach (0 = przy sadzeniu) albo null. */
export function plantSize(id, age = 0) {
    const def = getPlant(id);
    if (!def) return null;
    const t = Math.max(0, age ?? 0);
    const k = 1 - Math.exp((-3 * t) / def.years);
    const height = def.planted.height + (def.mature.height - def.planted.height) * k;
    const width = def.planted.width + (def.mature.width - def.planted.width) * k;
    return def.group === 'HEDGE'
        ? { x: 2.0, y: height, z: width }
        : { x: width, y: height, z: width };
}

/** Część światła zatrzymywana zimą: 1 dla iglastych i zimozielonych, 0.3 dla zrzucających liście. */
export function winterShade(id) {
    const def = getPlant(id);
    if (!def) return null;
    return def.deciduous ? 0.3 : 1;
}

// ---- Modele 3D z prostych brył (najwyżej 10 brył na roślinę) ----

/** Prostopadłościan: środek w x i z, spód na wysokości y. */
const box = (mat, x, y, z, w, h, d) => ({ shape: 'box', mat, x, y, z, w, h, d });
/** Walec pionowy o podstawie eliptycznej: rx i rz to promienie. */
const tube = (mat, x, y, z, rx, h, rz = rx) => ({ shape: 'tube', mat, x, y, z, w: rx * 2, h, d: rz * 2 });

const CROWN_LAYERS = {
    round: [
        [0.18, 0.66],
        [0.38, 0.90],
        [0.64, 1.00],
        [0.84, 0.88],
        [1.00, 0.58]
    ],
    oval: [
        [0.16, 0.64],
        [0.42, 1.00],
        [0.66, 0.92],
        [0.85, 0.72],
        [1.00, 0.44]
    ],
    cone: [
        [0.18, 1.00],
        [0.36, 0.84],
        [0.54, 0.68],
        [0.72, 0.50],
        [0.88, 0.32],
        [1.00, 0.16]
    ],
    column: [
        [0.14, 0.82],
        [0.46, 1.00],
        [0.74, 0.94],
        [0.90, 0.74],
        [1.00, 0.42]
    ],
    umbrella: [
        [0.22, 0.62],
        [0.56, 1.00],
        [0.82, 0.84],
        [1.00, 0.50]
    ],
    bush: [
        [0.24, 0.76],
        [0.60, 1.00],
        [0.84, 0.88],
        [1.00, 0.60]
    ],
    tuft: [
        [0.22, 0.68],
        [0.56, 0.92],
        [0.82, 1.00],
        [1.00, 0.72]
    ]
};

const isNeedlePlant = (id, def) => def.group === 'CONIFER' || id === 'hedge_thuja';

function crownBaseRatio(def) {
    if (def.crown === 'umbrella') return 0.56;
    if (def.crown === 'cone') return 0.10;
    if (def.crown === 'column') return def.group === 'CONIFER' ? 0.06 : 0.20;
    if (def.crown === 'oval') return 0.28;
    return 0.34;
}

function buildLayeredCrown(mat, w, d, y0, ch, profile) {
    const rx = w / 2, rz = d / 2, cz = d / 2;
    let prev = 0;
    return profile.map(([end, scale]) => {
        const ly = y0 + prev * ch;
        const lh = (end - prev) * ch;
        prev = end;
        return tube(mat, 0, ly, cz, rx * scale, lh, rz * scale);
    });
}

/** Tablica brył modelu o podanym wymiarze albo null dla nieznanego id. */
export function plantParts(id, size) {
    const def = getPlant(id);
    if (!def) return null;
    const { x: w, y: h, z: d } = size || plantSize(id, 0);
    const foliageMat = isNeedlePlant(id, def) ? 'needle' : 'leaf';

    if (def.crown === 'box') {
        return [box(foliageMat, 0, 0, d / 2, w, h, d)];
    }

    const profile = CROWN_LAYERS[def.crown] || CROWN_LAYERS.round;
    if (def.group === 'GRASS') {
        return buildLayeredCrown(foliageMat, w, d, 0, h, profile);
    }

    if (def.group === 'SHRUB') {
        const crownY0 = Math.min(0.03, h * 0.06);
        const trunkR = Math.max(0.012, Math.min(0.08, Math.min(w, d) * 0.045));
        const trunk = tube('bark', 0, 0, d / 2, Math.min(w * 0.2, trunkR), h * 0.18, Math.min(d * 0.2, trunkR));
        return [trunk, ...buildLayeredCrown(foliageMat, w, d, crownY0, h - crownY0, profile)];
    }

    const crownY0 = h * crownBaseRatio(def);
    const ch = h - crownY0;
    const trunkR = Math.max(0.025, Math.min(0.15, Math.min(w, d) * 0.025, h * 0.015)); // pień około 30 cm u dorosłego drzewa
    const trunkH = Math.min(h * 0.9, crownY0 + ch * 0.15);
    const trunk = tube('bark', 0, 0, d / 2, Math.min(w * 0.2, trunkR), trunkH, Math.min(d * 0.2, trunkR));
    const parts = [trunk, ...buildLayeredCrown(foliageMat, w, d, crownY0, ch, profile)];

    if (def.group === 'FRUIT') {
        const rx = w / 2, rz = d / 2, cz = d / 2;
        parts.push(
            tube('flower', rx * 0.76, crownY0 + ch * 0.68, cz + rz * 0.32, rx * 0.11, ch * 0.10, rz * 0.11),
            tube('flower', -rx * 0.72, crownY0 + ch * 0.72, cz - rz * 0.38, rx * 0.11, ch * 0.10, rz * 0.11)
        );
    }
    return parts;
}

// ---- Symbole na rzut ----

const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1], [x0, z0]];

const ellipse = (cx, cz, rx, rz = rx, n = 20) => {
    const pts = Array.from({ length: n }, (_, i) => {
        const a = (2 * Math.PI * i) / n;
        return [cx + rx * Math.cos(a), cz + rz * Math.sin(a)];
    });
    return [...pts, pts[0]];
};

const wavyEllipse = (cx, cz, rx, rz, waves = 8, n = 32) => {
    const baseRx = rx / 1.08, baseRz = rz / 1.08;
    const pts = Array.from({ length: n }, (_, i) => {
        const a = (2 * Math.PI * i) / n;
        const k = 1 + 0.08 * Math.cos(waves * a);
        return [cx + baseRx * k * Math.cos(a), cz + baseRz * k * Math.sin(a)];
    });
    return [...pts, pts[0]];
};

const centerCross = (cz, rx, rz, scale = 0.25) => [
    [[-rx * scale, cz], [rx * scale, cz]],
    [[0, cz - rz * scale], [0, cz + rz * scale]]
];

/** Symbol rzutu jako tablica łamanych [[x, z], ...] w metrach albo null dla nieznanego id. */
export function plantSymbol(id, size) {
    const def = getPlant(id);
    if (!def) return null;
    const { x: w, z: d } = size || plantSize(id, 0);
    const rx = w / 2, rz = d / 2, cz = d / 2;

    switch (def.group) {
        case 'DECIDUOUS':
            return [ellipse(0, cz, rx, rz, 20), ...centerCross(cz, rx, rz, 0.25)];

        case 'CONIFER':
            return [
                ellipse(0, cz, rx, rz, 20),
                ...Array.from({ length: 8 }, (_, i) => {
                    const a = (i * Math.PI) / 4;
                    return [[0, cz], [rx * 0.72 * Math.cos(a), cz + rz * 0.72 * Math.sin(a)]];
                })
            ];

        case 'FRUIT':
            return [
                ellipse(0, cz, rx, rz, 20),
                ...centerCross(cz, rx, rz, 0.40),
                ellipse(0, cz, rx * 0.24, rz * 0.24, 16)
            ];

        case 'SHRUB':
            return [wavyEllipse(0, cz, rx, rz, 8, 32), ...centerCross(cz, rx, rz, 0.18)];

        case 'GRASS': {
            const p0 = [0, cz - rz * 0.50];
            const tips = [
                [-rx * 0.58, cz + rz * 0.18],
                [-rx * 0.32, cz + rz * 0.48],
                [0, cz + rz * 0.60],
                [rx * 0.32, cz + rz * 0.48],
                [rx * 0.58, cz + rz * 0.18]
            ];
            return [ellipse(0, cz, rx, rz, 20), ...tips.map(tip => [p0, tip])];
        }

        case 'HEDGE': {
            const pad = Math.min(0.06, w * 0.04);
            const x0 = -rx + pad, span = w - 2 * pad;
            const waves = Math.max(2, Math.round(w / 0.5));
            const steps = waves * 8;
            const wave = Array.from({ length: steps + 1 }, (_, i) => {
                const u = i / steps;
                return [x0 + span * u, cz + rz * 0.45 * Math.sin(2 * Math.PI * waves * u)];
            });
            return [rect(-rx, 0, rx, d), wave];
        }

        default:
            return null;
    }
}
