// Katalog mebli i wyposażenia oraz ich modele złożone z prostych brył.
// Czyste funkcje bez DOM i Three.js, testy: node --test "tests/*.test.mjs"
//
// Układ lokalny mebla: początek w środku tylnej krawędzi na podłodze, x w szerokość (-w/2..w/2),
// y w górę (0..h), z od tyłu do przodu (0..d). Każdy model wypełnia podany wymiar, a nie skaluje się z grubościami.

import { closedParts, handledFronts, isCabinet } from './cabinet.js';
import { sinkBowl, topParts } from './kitchen-wall.js';
import { closedWardrobe, wardrobeFronts } from './wardrobe.js';
import { wcParts } from './wc.js';

const item = (group, name, x, y, z, extra = {}) => ({
    group, name, size: { x, y, z }, mountY: 0, snapWall: true, hazard: false, hasDoor: false, ...extra
});
const free = { snapWall: false };

export const FURNITURE_GROUPS = { KITCHEN: 'Kuchnia', LIVING: 'Salon i jadalnia', BEDROOM: 'Sypialnia i gabinet', STORAGE: 'Przechowywanie', BATH: 'Łazienka i pralnia', DECOR: 'Tekstylia i dekoracje' };

/** Zlew podwieszany: misa na głębokość blatu (`depth`), w którym jest otwór; bez otworu płaska płyta na blacie. */
function underSink(w, h, d, depth) {
    const { x0, x1, z0, z1 } = sinkBowl({ x: w, z: d }), y = 0.002 - depth, mid = (z0 + z1) / 2;
    return [box('inox', (x0 + x1) / 2, y, mid, x1 - x0, 0.003, z1 - z0), tube('dark', (x0 + x1) / 2, y + 0.003, mid, 0.09, 0.002),
        box('inox', 0, 0, d * 0.09, 0.03, h, 0.03), box('inox', 0, h - 0.03, d * 0.09 + 0.1, 0.025, 0.025, 0.2)];
}

/** assetId → opis w formacie katalogu aplikacji. */
export const FURNITURE = {
    kitchen_worktop: item('KITCHEN', 'Blat z szafkami', 1.80, 0.90, 0.60),
    kitchen_base: item('KITCHEN', 'Szafka dolna', 0.60, 0.86, 0.58),
    kitchen_drawers: item('KITCHEN', 'Szafka z szufladami', 0.60, 0.86, 0.58),
    kitchen_countertop: item('KITCHEN', 'Blat', 1.80, 0.04, 0.62, { mountY: 0.86 }),
    kitchen_dishwasher: item('KITCHEN', 'Zmywarka w zabudowie', 0.60, 0.86, 0.58),
    kitchen_fridge: item('KITCHEN', 'Słupek z lodówką', 0.60, 2.10, 0.60),
    kitchen_hood: item('KITCHEN', 'Okap', 0.60, 0.50, 0.50, { mountY: 1.55 }),
    kitchen_filler: item('KITCHEN', 'Blenda', 0.05, 0.86, 0.58),
    kitchen_upstand: item('KITCHEN', 'Listwa przyblatowa', 1.20, 0.04, 0.015, { mountY: 0.90 }),
    kitchen_island: item('KITCHEN', 'Wyspa kuchenna', 2.40, 0.90, 0.90, free),
    kitchen_tall: item('KITCHEN', 'Szafka wysoka', 0.60, 2.20, 0.60),
    kitchen_wall: item('KITCHEN', 'Szafki wiszące', 1.20, 0.70, 0.35, { mountY: 1.45 }),
    kitchen_sink: item('KITCHEN', 'Zlew w blacie', 0.80, 0.30, 0.50, { mountY: 0.90 }),
    kitchen_hob: item('KITCHEN', 'Płyta grzewcza', 0.60, 0.02, 0.52, { mountY: 0.90 }),
    kitchen_gas_hob: item('KITCHEN', 'Płyta gazowa', 0.60, 0.06, 0.52, { mountY: 0.90 }),
    bar_stool: item('KITCHEN', 'Hoker', 0.42, 0.95, 0.42, free),

    dining_table: item('LIVING', 'Stół', 1.80, 0.76, 0.90, free),
    dining_chair: item('LIVING', 'Krzesło', 0.45, 0.88, 0.48, free),
    sofa_u: item('LIVING', 'Narożnik w kształcie U', 3.30, 0.80, 2.10),
    sofa_l: item('LIVING', 'Narożnik w kształcie L', 2.60, 0.80, 1.80),
    coffee_table: item('LIVING', 'Stolik kawowy', 1.20, 0.40, 0.60, free),
    tv_unit: item('LIVING', 'Szafka RTV z telewizorem', 2.00, 1.30, 0.45),
    fireplace: item('LIVING', 'Kominek', 1.50, 2.60, 0.55),

    bed_single: item('BEDROOM', 'Łóżko pojedyncze', 0.90, 0.90, 2.00),
    bed_double: item('BEDROOM', 'Łóżko podwójne', 1.60, 1.00, 2.00),
    desk: item('BEDROOM', 'Biurko', 1.20, 0.75, 0.60),
    office_chair: item('BEDROOM', 'Fotel obrotowy', 0.55, 1.00, 0.55, free),

    wardrobe: item('STORAGE', 'Szafa', 1.50, 2.30, 0.60),
    wardrobe_built: item('STORAGE', 'Szafa wnękowa (konfigurowana)', 2.00, 2.60, 0.65, { configurable: true }),
    shelf_unit: item('STORAGE', 'Regał', 0.90, 2.00, 0.35),
    dresser: item('STORAGE', 'Komoda', 1.20, 0.85, 0.45),
    block: item('STORAGE', 'Prosta bryła', 0.60, 0.85, 0.60),

    wc_hung: item('BATH', 'WC na stelażu', 0.90, 1.20, 0.74, { configurable: true }),
    toilet: item('BATH', 'WC stojące', 0.38, 0.80, 0.65),
    washbasin: item('BATH', 'Umywalka', 0.50, 0.97, 0.45),
    vanity: item('BATH', 'Szafka z umywalką', 0.90, 0.97, 0.50),
    bath_vanity: item('BATH', 'Szafka pod umywalkę (konfigurowana)', 0.80, 0.85, 0.48),
    bath_tall: item('BATH', 'Słupek łazienkowy (konfigurowany)', 0.35, 1.80, 0.35),
    bathtub: item('BATH', 'Wanna', 1.70, 0.62, 0.75),
    shower: item('BATH', 'Prysznic', 0.90, 2.05, 0.90),
    shower_tray: item('BATH', 'Brodzik', 0.90, 0.05, 0.90),
    shower_walkin: item('BATH', 'Kabina walk-in', 1.20, 2.00, 0.05, free),
    shower_sliding: item('BATH', 'Kabina z drzwiami przesuwnymi', 1.20, 2.00, 0.90),
    linear_drain: item('BATH', 'Odpływ liniowy', 0.80, 0.01, 0.06),
    wc_frame: item('BATH', 'Zabudowa stelaża WC', 0.60, 1.20, 0.20),
    wall_niche: item('BATH', 'Wnęka w ścianie (półka)', 0.60, 0.40, 0.12, { mountY: 1.10 }),
    washer: item('BATH', 'Pralka', 0.60, 0.85, 0.60),

    // fitWindow: wskazane okno na ścianie nadaje szerokość, wysokość i poziom (fitToWindow)
    curtains: item('DECOR', 'Zasłony', 2.00, 2.50, 0.14, { fitWindow: 'CURTAIN' }),
    roller_blind: item('DECOR', 'Roleta', 1.20, 1.50, 0.07, { mountY: 0.85, fitWindow: 'ROLLER' }),
    venetian_blind: item('DECOR', 'Żaluzja', 1.20, 1.50, 0.05, { mountY: 0.85, fitWindow: 'VENETIAN' }),
    rug: item('DECOR', 'Dywan', 2.00, 0.012, 1.40, free),
    rug_round: item('DECOR', 'Dywan okrągły', 1.60, 0.012, 1.60, free),
    plant_pot: item('DECOR', 'Roślina w donicy', 0.50, 1.40, 0.50, free),
    tv_wall: item('DECOR', 'Telewizor na ścianie', 1.45, 0.84, 0.05, { mountY: 1.00 }),
    picture: item('DECOR', 'Obraz', 0.90, 0.60, 0.03, { mountY: 1.30 }),
    mirror: item('DECOR', 'Lustro', 0.60, 1.20, 0.03, { mountY: 0.80 }),
    floor_lamp: item('DECOR', 'Lampa podłogowa', 0.40, 1.60, 0.40, free)
};

/**
 * Wymiar i poziom (nad podłogą) zasłon, rolety albo żaluzji dla okna { width, height, sill }.
 * Zasłony od podłogi do 30 cm nad oknem, po 30 cm z boków; roleta i żaluzja na licu, z kasetą nad oknem.
 */
export function fitToWindow(kind, opening, wallHeight = 2.7) {
    const top = opening.sill + opening.height;
    if (kind === 'CURTAIN') return { width: opening.width + 0.6, height: Math.max(0.5, Math.min(wallHeight - 0.02, top + 0.3)), mountY: 0 };
    const width = opening.width + (kind === 'ROLLER' ? 0.08 : 0.02);
    return { width, height: Math.max(0.3, Math.min(wallHeight - opening.sill + 0.03, opening.height + (kind === 'ROLLER' ? 0.15 : 0.08))), mountY: Math.max(0, opening.sill - 0.03) };
}

/** Prostopadłościan: środek w x i z, spód na wysokości y. */
const box = (mat, x, y, z, w, h, d) => ({ shape: 'box', mat, x, y, z, w, h, d });
/** Walec o podstawie eliptycznej: rx i rz to promienie. */
const tube = (mat, x, y, z, rx, h, rz = rx) => ({ shape: 'tube', mat, x, y, z, w: rx * 2, h, d: rz * 2 });

const steps = (from, to, size) => {
    const n = Math.max(1, Math.round((to - from) / size)), step = (to - from) / n;
    return Array.from({ length: n }, (_, i) => ({ at: from + step * (i + 0.5), size: step }));
};
const legs = (mat, w, d, h, inset = 0.05, size = 0.05) => [-1, 1].flatMap(sx => [inset, d - inset]
    .map(z => box(mat, sx * (w / 2 - inset), 0, z, size, h, size)));

/** Korpus z frontami, szczeliny między nimi pokazują podział na szafki. */
function cabinet(w, h, d, { y = 0, module = 0.6, plinth = 0, rows = 1, front = 'front' } = {}) {
    const t = 0.02, rowH = (h - plinth) / rows;
    return [
        ...(plinth ? [box('dark', 0, y, (d - 0.06) / 2, w - 0.02, plinth, d - 0.06)] : []),
        box('white', 0, y + plinth, (d - t) / 2, w, h - plinth, d - t),
        ...steps(-w / 2, w / 2, module).flatMap(({ at, size }) => Array.from({ length: rows }, (_, r) =>
            box(front, at, y + plinth + r * rowH + 0.003, d - t / 2, size - 0.006, rowH - 0.006, t)))
    ];
}

/** Prysznice z baterią na tylnej ścianie: przy wstawieniu dostają wodę i odpływ. */
export const SHOWERS = ['shower', 'shower_sliding'];
const MIXER_Y = 1.1;
const showerMixer = h => h < MIXER_Y + 0.2 ? [] : [
    box('inox', 0, MIXER_Y - 0.03, 0.04, 0.22, 0.06, 0.06), box('inox', 0, MIXER_Y - 0.01, 0.09, 0.03, 0.02, 0.05)
];
/** Przyłącza w ścianie za prysznicem (x od środka, y od podłogi); patrząc na baterię ciepła woda jest z lewej. */
export const showerSupply = () => [
    { category: 'WATER_HOT', x: -0.075, y: MIXER_Y },
    { category: 'WATER_COLD', x: 0.075, y: MIXER_Y }
];

const tap = (y, drain, category = 'SEWAGE_50') => [
    { category: 'WATER_HOT', x: -0.075, y }, { category: 'WATER_COLD', x: 0.075, y }, { category, x: 0, y: drain }
];
const cold = (x, y, drain, category = 'SEWAGE_50') => [{ category: 'WATER_COLD', x, y }, { category, x: 0, y: drain }];

/**
 * Przyłącza sprzętów wstawianych z katalogu: points w ścianie za meblem (x od środka, y od podłogi),
 * floorDrain = odpływ w podłodze pod nim, reach = z jak daleka wystarczy już istniejący punkt (zmywarka korzysta z zlewu).
 */
export const SUPPLIES = {
    shower: { points: showerSupply(), floorDrain: true },
    shower_sliding: { points: showerSupply(), floorDrain: true },
    washbasin: { points: tap(0.55, 0.42) },
    vanity: { points: tap(0.55, 0.42) },
    kitchen_sink: { points: tap(0.55, 0.42) },
    cabinet_sink_80: { points: tap(0.55, 0.42) },
    bathtub: { points: tap(0.75, 0.1) },
    toilet: { points: cold(-0.15, 0.8, 0.18, 'SEWAGE_110') },
    washer: { points: cold(0.2, 1.0, 0.7) },
    kitchen_dishwasher: { points: cold(0.075, 0.55, 0.42), reach: 1 },
    appliance_dishwasher_60: { points: cold(0.075, 0.55, 0.42), reach: 1 }
};

const MODELS = {
    kitchen_countertop: (w, h, d, options) => topParts({ x: w, y: h, z: d }, options?.holes),
    kitchen_hood: (w, h, d) => {
        const body = Math.min(0.08, h * 0.25), chimney = Math.min(0.26, d * 0.55);
        return [box('inox', 0, 0, d / 2, w, body, d), box('inox', 0, body, chimney / 2, w * 0.45, h - body, chimney)];
    },
    kitchen_filler: (w, h, d) => [box('front', 0, 0, d / 2, w, h, d)],
    kitchen_upstand: (w, h, d) => [box('wood', 0, 0, d / 2, w, h, d)],
    kitchen_sink: (w, h, d, options) => options?.under ? underSink(w, h, d, options.depth || 0) : [
        box('inox', 0, 0, d / 2, w, 0.012, d), box('dark', -w * 0.2, 0.012, d * 0.55, w * 0.45, 0.004, d * 0.7),
        box('inox', -w * 0.2, 0.012, d * 0.1, 0.03, h - 0.012, 0.03), box('inox', -w * 0.2, h - 0.03, d * 0.1 + 0.1, 0.025, 0.025, 0.2)
    ],
    kitchen_hob: (w, h, d) => [
        box('dark', 0, 0, d / 2, w, h * 0.7, d),
        ...[[-1, 0.28, 0.16], [1, 0.28, 0.12], [-1, 0.72, 0.12], [1, 0.72, 0.16]].map(([s, z, r]) => tube('metal', s * w * 0.23, h * 0.7, d * z, w * r, h * 0.3))
    ],
    kitchen_gas_hob: (w, h, d) => [
        box('inox', 0, 0, d / 2, w, h * 0.2, d),
        // Cztery palniki, a nad nimi żeliwne ruszty z dwóch skrzyżowanych prętów
        ...[[-1, 0.28, 0.1], [1, 0.28, 0.07], [-1, 0.72, 0.07], [1, 0.72, 0.1]].flatMap(([s, z, r]) => [
            tube('metal', s * w * 0.23, h * 0.2, d * z, w * r, h * 0.35), tube('dark', s * w * 0.23, h * 0.55, d * z, w * r * 0.6, h * 0.2),
            box('dark', s * w * 0.23, h * 0.75, d * z, w * 0.36, h * 0.25, 0.012), box('dark', s * w * 0.23, h * 0.75, d * z, 0.012, h * 0.25, d * 0.36)
        ])
    ],
    bar_stool: (w, h, d) => [
        tube('metal', 0, 0, d / 2, w * 0.42, 0.02), tube('metal', 0, 0.02, d / 2, 0.025, h * 0.72), tube('fabric', 0, h * 0.72, d / 2, w / 2, 0.06, d / 2),
        box('fabric', 0, h * 0.72 + 0.06, 0.03, w * 0.8, h * 0.28 - 0.06, 0.04)
    ],

    dining_table: (w, h, d) => [box('wood', 0, h - 0.04, d / 2, w, 0.04, d), ...legs('metal', w, d, h - 0.04, 0.08, 0.06)],
    dining_chair: (w, h, d) => [
        ...legs('metal', w, d, 0.43, 0.03, 0.03), box('fabric', 0, 0.43, d / 2, w, 0.05, d), box('fabric', 0, 0.48, 0.02, w, h - 0.48, 0.04)
    ],
    sofa_u: (w, h, d) => sofa(w, h, d, [-1, 1]),
    sofa_l: (w, h, d) => sofa(w, h, d, [-1]),
    coffee_table: (w, h, d) => [box('wood', 0, h - 0.03, d / 2, w, 0.03, d), ...legs('metal', w, d, h - 0.03), box('wood', 0, h * 0.3, d / 2, w - 0.12, 0.02, d - 0.12)],
    tv_unit: (w, h, d) => {
        const low = Math.min(0.5, h * 0.4), tv = Math.min(w * 0.9, 1.45), tvH = Math.min(h - low - 0.06, tv * 0.56);
        return [...cabinet(w, low, d, { rows: 1 }), box('metal', 0, low, d * 0.4, 0.3, 0.06, 0.18), box('dark', 0, low + 0.06, d * 0.4, tv, tvH, 0.04)];
    },
    fireplace: (w, h, d) => {
        const open = Math.min(0.6, h * 0.3), base = Math.min(0.4, h * 0.2), glass = w * 0.6;
        return [
            box('white', 0, 0, d / 2, w, base, d), box('white', 0, base + open, d / 2, w, h - base - open, d),
            box('white', -(w + glass) / 4, base, d / 2, (w - glass) / 2, open, d), box('white', (w + glass) / 4, base, d / 2, (w - glass) / 2, open, d),
            box('dark', 0, base, (d - 0.04) / 2, glass, open, d - 0.04), box('glow', 0, base + 0.04, d - 0.035, glass * 0.6, open * 0.3, 0.01)
        ];
    },

    curtains: (w, h, d) => {
        const panel = Math.min(w * 0.3, 0.7), folds = Math.max(2, Math.round(panel / 0.12)), fold = panel / folds;
        return [
            tube('metal', 0, h - 0.02, d - 0.012, w / 2, 0.02, 0.012), // karnisz (spłaszczony walec wzdłuż szerokości)
            ...[-1, 1].flatMap(s => Array.from({ length: folds }, (_, i) =>
                box('linen', s * (w / 2 - panel + fold * (i + 0.5)), 0.01, d * (i % 2 ? 0.2 : 0.55), fold * 1.05, h - 0.06, 0.02)))
        ];
    },
    roller_blind: (w, h, d) => [box('white', 0, h - 0.1, d / 2, w, 0.1, d), box('linen', 0, 0, d * 0.6, w - 0.04, h - 0.1, 0.006), box('metal', 0, 0, d * 0.6, w - 0.04, 0.025, 0.015)],
    venetian_blind: (w, h, d) => [
        box('white', 0, h - 0.04, d / 2, w, 0.04, d),
        ...steps(0, h - 0.04, 0.05).map(({ at }) => box('inox', 0, at, d / 2, w - 0.01, 0.004, d * 0.8))
    ],
    rug: (w, h, d) => [box('fabric', 0, 0, d / 2, w, h, d), box('linen', 0, h, d / 2, w - 0.16, 0.001, d - 0.16)],
    rug_round: (w, h, d) => [tube('fabric', 0, 0, d / 2, w / 2, h, d / 2), tube('linen', 0, h, d / 2, w / 2 - 0.08, 0.001, d / 2 - 0.08)],
    plant_pot: (w, h, d) => {
        const pot = Math.min(0.45, h * 0.3);
        return [
            tube('ceramic', 0, 0, d / 2, w * 0.35, pot, d * 0.35), tube('bark', 0, pot, d / 2, 0.02, h * 0.35),
            tube('leaf', 0, pot + h * 0.25, d / 2, w / 2, (h - pot) * 0.55, d / 2), tube('leaf', w * 0.12, h - (h - pot) * 0.4, d * 0.45, w * 0.32, (h - pot) * 0.4, d * 0.3)
        ];
    },
    tv_wall: (w, h, d) => [box('dark', 0, 0, d / 2, w, h, d), box('glass', 0, h * 0.03, d + 0.001, w - 0.02, h * 0.94, 0.002)],
    picture: (w, h, d) => [box('dark', 0, 0, d / 2, w, h, d), box('fabric', 0, 0.04, d + 0.001, w - 0.08, h - 0.08, 0.002)],
    mirror: (w, h, d) => [box('metal', 0, 0, d / 2, w, h, d), box('inox', 0, 0.015, d + 0.001, w - 0.03, h - 0.03, 0.002)],
    floor_lamp: (w, h, d) => [tube('metal', 0, 0, d / 2, w * 0.35, 0.03), tube('metal', 0, 0.03, d / 2, 0.012, h - 0.33), tube('linen', 0, h - 0.32, d / 2, w / 2, 0.32, d / 2)],

    bed_single: (w, h, d) => bed(w, h, d, 1),
    bed_double: (w, h, d) => bed(w, h, d, 2),
    desk: (w, h, d) => [
        box('wood', 0, h - 0.03, d / 2, w, 0.03, d), box('white', -w / 2 + 0.015, 0, d / 2, 0.03, h - 0.03, d), box('white', w / 2 - 0.015, 0, d / 2, 0.03, h - 0.03, d),
        box('white', 0, h * 0.5, 0.02, w - 0.06, h * 0.5 - 0.03, 0.02)
    ],
    office_chair: (w, h, d) => [
        box('dark', 0, 0.02, d / 2, w, 0.04, 0.06), box('dark', 0, 0.02, d / 2, 0.06, 0.04, d), tube('metal', 0, 0.06, d / 2, 0.03, 0.36),
        box('fabric', 0, 0.42, d / 2, w * 0.85, 0.08, d * 0.85), box('fabric', 0, 0.5, 0.06, w * 0.8, h - 0.5, 0.06)
    ],

    wardrobe: (w, h, d) => cabinet(w, h, d, { plinth: 0.06, module: 0.6 }),
    wardrobe_built: (w, h, d, options) => closedWardrobe({ x: w, y: h, z: d }, options),
    shelf_unit: (w, h, d) => {
        const gaps = Math.max(2, Math.round(h / 0.38));
        return [
            box('wood', -w / 2 + 0.01, 0, d / 2, 0.02, h, d), box('wood', w / 2 - 0.01, 0, d / 2, 0.02, h, d), box('wood', 0, 0, 0.005, w - 0.04, h, 0.01),
            ...Array.from({ length: gaps + 1 }, (_, i) => box('wood', 0, (h - 0.02) * i / gaps, d / 2, w - 0.04, 0.02, d))
        ];
    },
    dresser: (w, h, d) => cabinet(w, h, d, { plinth: 0.05, module: 0.8, rows: 3, front: 'wood' }),
    block: (w, h, d) => [box('white', 0, 0, d / 2, w, h - 0.02, d), box('metal', 0, h - 0.02, d / 2, w, 0.02, d)],

    wc_hung: (w, h, d, options) => wcParts({ x: w, y: h, z: d }, options),
    toilet: (w, h, d) => [
        box('ceramic', 0, 0.36, 0.06, w * 0.92, h - 0.36, 0.12),
        tube('ceramic', 0, 0.08, 0.12 + (d - 0.12) / 2, w * 0.36, 0.28, (d - 0.12) * 0.42),
        tube('ceramic', 0, 0.36, 0.12 + (d - 0.12) / 2, w / 2, 0.05, (d - 0.12) / 2),
        box('inox', 0, h - 0.12, 0.122, 0.1, 0.06, 0.005)
    ],
    washbasin: (w, h, d) => [...basin(w, h, d), tube('ceramic', 0, 0, d * 0.4, w * 0.16, h - 0.26)],
    vanity: (w, h, d) => [
        ...cabinet(w, h - 0.46, d - 0.02, { y: 0.22 }), box('wood', 0, h - 0.24, d / 2, w, 0.03, d),
        ...basin(Math.min(w * 0.8, 0.55), h, d * 0.9, 0.09)
    ],
    bathtub: (w, h, d) => {
        const rim = 0.07, top = h - 0.05;
        return [
            box('ceramic', 0, 0, rim / 2, w, top, rim), box('ceramic', 0, 0, d - rim / 2, w, top, rim),
            box('ceramic', -w / 2 + rim / 2, 0, d / 2, rim, top, d - 2 * rim), box('ceramic', w / 2 - rim / 2, 0, d / 2, rim, top, d - 2 * rim),
            box('ceramic', 0, 0, d / 2, w - 2 * rim, h * 0.3, d - 2 * rim), box('inox', w * 0.3, top, 0.04, 0.16, 0.05, 0.05)
        ];
    },
    shower: (w, h, d) => [
        ...showerMixer(h),
        box('ceramic', 0, 0, d / 2, w, 0.04, d), box('metal', 0, 0.04, d * 0.5, w * 0.12, 0.004, w * 0.12),
        box('glass', 0, 0.04, d - 0.006, w, h - 0.04, 0.008),
        box('inox', 0, 0.9, 0.02, 0.025, h - 0.9, 0.025), box('inox', 0, h - 0.03, 0.17, 0.02, 0.02, 0.3), tube('inox', 0, h - 0.05, Math.min(0.32, d / 2), 0.1, 0.02)
    ],
    shower_tray: (w, h, d) => {
        const rim = Math.min(0.04, w * 0.1, d * 0.1), base = h * 0.6, top = h - base;
        return [
            box('ceramic', 0, 0, d / 2, w, base, d),
            box('ceramic', 0, base, rim / 2, w, top, rim), box('ceramic', 0, base, d - rim / 2, w, top, rim),
            box('ceramic', -w / 2 + rim / 2, base, d / 2, rim, top, d - 2 * rim), box('ceramic', w / 2 - rim / 2, base, d / 2, rim, top, d - 2 * rim)
        ];
    },
    shower_walkin: (w, h, d) => {
        const bar = Math.min(0.02, h * 0.05), glassT = Math.min(0.01, d * 0.5);
        return [box('glass', 0, 0, d / 2, w, h - bar, glassT), box('metal', 0, h - bar, d / 2, w, bar, d)];
    },
    shower_sliding: (w, h, d) => {
        const tray = Math.min(0.05, h * 0.1), prof = Math.min(0.025, w * 0.08, d * 0.08), railD = Math.min(0.04, d * 0.25);
        const cabH = h - tray, paneH = cabH - 2 * prof, paneW = (w - 2 * prof) / 2 + Math.min(0.02, w * 0.03);
        const shift = Math.min(0.02, railD * 0.6), zFront = d - (railD - shift) / 2, zBack = zFront - shift;
        const sideX = w / 2 - prof / 2, sideD = d - railD - prof;
        return [
            ...showerMixer(h),
            box('inox', 0, 0.9, 0.02, 0.025, h - 0.98, 0.025), box('inox', 0, h - 0.08, Math.min(0.14, d * 0.3), 0.02, 0.02, Math.min(0.24, d * 0.55)), tube('inox', 0, h - 0.1, Math.min(0.24, d * 0.55), 0.09, 0.02),
            box('ceramic', 0, 0, d / 2, w, tray, d),
            box('metal', 0, tray, d - railD / 2, w, prof, railD),
            box('metal', 0, h - prof, d - railD / 2, w, prof, railD),
            box('metal', -w / 2 + prof / 2, tray + prof, d - railD / 2, prof, paneH, railD),
            box('metal', sideX, tray + prof, d - railD / 2, prof, paneH, railD),
            box('glass', -w / 2 + prof + paneW / 2, tray + prof, zFront, paneW, paneH, 0.008),
            box('glass', w / 2 - prof - paneW / 2, tray + prof, zBack, paneW, paneH, 0.008),
            box('metal', sideX, tray, prof / 2, prof, cabH, prof),
            box('metal', sideX, h - prof, prof + sideD / 2, prof, prof, sideD),
            box('glass', sideX, tray, prof + sideD / 2, 0.008, cabH - prof, sideD)
        ];
    },
    linear_drain: (w, h, d) => {
        const gap = Math.min(0.006, d * 0.15, w * 0.05);
        return [box('inox', 0, 0, d / 2, w, h * 0.5, d), box('inox', 0, h * 0.5, d / 2, w - 2 * gap, h * 0.5, d - 2 * gap)];
    },
    wc_frame: (w, h, d) => {
        const plateT = Math.min(0.006, d * 0.1), plateW = Math.min(0.24, w * 0.5), plateH = Math.min(0.16, h * 0.2);
        const plateY = Math.max(0.04, Math.min(1 - plateH / 2, h - plateH - 0.06));
        return [box('white', 0, 0, (d - plateT) / 2, w, h, d - plateT), box('metal', 0, plateY, d - plateT / 2, plateW, plateH, plateT)];
    },
    wall_niche: (w, h, d) => {
        const frame = Math.min(0.025, w * 0.12, h * 0.12), back = Math.min(0.02, d * 0.25);
        return [
            box('white', 0, 0, d / 2, w, frame, d), box('white', 0, h - frame, d / 2, w, frame, d),
            box('white', -w / 2 + frame / 2, frame, d / 2, frame, h - 2 * frame, d), box('white', w / 2 - frame / 2, frame, d / 2, frame, h - 2 * frame, d),
            box('dark', 0, frame, back / 2, w - 2 * frame, h - 2 * frame, back)
        ];
    },
    washer: (w, h, d) => [
        box('white', 0, 0, (d - 0.02) / 2, w, h, d - 0.02), box('metal', 0, h - 0.13, d - 0.015, w * 0.9, 0.09, 0.01),
        box('metal', 0, h * 0.25, d - 0.015, w * 0.6, w * 0.6, 0.01), box('dark', 0, h * 0.25 + w * 0.08, d - 0.005, w * 0.44, w * 0.44, 0.01)
    ]
};

/** Misa umywalki z baterią, która kończy się na wysokości h. */
function basin(w, h, d, rise = 0.14) {
    const rim = h - 0.12;
    return [
        tube('ceramic', 0, rim - rise, d / 2, w / 2, rise - 0.004, d / 2), tube('metal', 0, rim - 0.004, d * 0.55, w * 0.36, 0.004, d * 0.34),
        box('inox', 0, rim, 0.05, 0.03, 0.12, 0.03), box('inox', 0, h - 0.02, 0.11, 0.025, 0.02, 0.12)
    ];
}

function bed(w, h, d, pillows) {
    const mattress = Math.min(0.52, h * 0.6);
    return [
        box('wood', 0, 0, 0.03, w, h, 0.06), box('wood', 0, 0.06, d / 2 + 0.03, w, mattress * 0.45, d - 0.06),
        box('linen', 0, 0.06 + mattress * 0.45, d / 2 + 0.03, w - 0.04, mattress * 0.55 - 0.06, d - 0.08),
        box('fabric', 0, mattress, d * 0.64, w - 0.02, 0.05, d * 0.68),
        ...steps(-w / 2, w / 2, w / pillows).map(({ at, size }) => box('linen', at, mattress, 0.32, size * 0.78, 0.11, 0.42))
    ];
}

/** Narożnik: siedzisko pod tylną krawędzią i ramiona wysunięte do przodu po stronach sides. */
function sofa(w, h, d, sides) {
    const seat = Math.min(0.9, d * 0.5, w * 0.32), back = 0.2, low = Math.min(0.42, h * 0.55);
    return [
        box('fabric', 0, 0.06, seat / 2, w, low - 0.06, seat), box('fabric', 0, low, back / 2, w, h - low, back),
        ...sides.flatMap(s => [
            box('fabric', s * (w - seat) / 2, 0.06, (d + seat) / 2, seat, low - 0.06, d - seat),
            box('fabric', s * (w - back) / 2, low, (d + back) / 2, back, h - low, d - back)
        ])
    ];
}

/** Bryły modelu o podanym wymiarze albo null, gdy mebel nie ma tu swojego opisu. */
export function furnitureParts(assetId, { x: w, y: h, z: d }, options = null) {
    if (isCabinet(assetId)) return closedParts(assetId, { x: w, y: h, z: d }, options);
    return MODELS[assetId] ? MODELS[assetId](w, h, d, options).filter(p => Math.min(p.w, p.h, p.d) > 0.0005) : null;
}

// ---- Uchwyty frontów kuchni, zapisane w meblu jako handle i handleColor ----
export const HANDLES = { NONE: 'Bez uchwytów', BAR: 'Relingi', KNOB: 'Gałki', EDGE: 'Listwy na krawędzi frontu' };
export const HANDLE_COLORS = { inox: ['Stal', '#ced4da'], black: ['Czarne', '#22262a'], brass: ['Mosiądz', '#b08d4a'], white: ['Białe', '#f1f3f5'] };
export const isWardrobe = assetId => assetId === 'wardrobe_built';
export const hasHandles = isCabinet;

/** Uchwyty [[bryły uchwytu], ...], po jednym na front: na szufladach poziomo u góry, na drzwiach przy krawędzi bez zawiasów. */
export function frontHandles(assetId, size, type, config = null) {
    if (!(isCabinet(assetId) || isWardrobe(assetId)) || !HANDLES[type] || type === 'NONE') return [];
    return (isWardrobe(assetId) ? wardrobeFronts(size, config) : handledFronts(assetId, size, config)).map(({ part: p, across, isLow, side, at, free }) => {
        const face = p.z + p.d / 2, part = (x, y, z, w, h, d) => box('handle', x, y, face + z, w, h, d);
        if (type === 'EDGE' && free) return [part(p.x + side * (p.w / 2 - 0.01), p.y, 0.009, 0.02, free, 0.018)]; // skośna góra: listwa na pionowym brzegu
        if (type === 'EDGE') return [part(p.x, isLow ? p.y : p.y + p.h - 0.02, 0.009, p.w, 0.02, 0.018)];
        const x = across ? p.x : p.x + side * Math.max(0, p.w / 2 - 0.04);
        if (type === 'KNOB') return [part(x, at ? at - 0.014 : isLow ? p.y + 0.04 : p.y + p.h - 0.07, 0.013, 0.028, 0.028, 0.026)];
        const length = across ? Math.min(0.32, p.w * 0.6) : Math.min(0.2, p.h * 0.6), bar = 0.012, gap = 0.028;
        if (across) {
            const y = isLow ? p.y + 0.038 : p.y + p.h - 0.05;
            return [part(x, y, gap, length, bar, bar), ...[-1, 1].map(s => part(x + s * (length / 2 - 0.02), y, gap / 2, 0.01, bar, gap))];
        }
        const y = at ? at - length / 2 : isLow ? p.y + 0.04 : p.y + p.h - 0.04 - length;
        return [part(x, y, gap, bar, length, bar), ...[0.015, length - 0.025].map(o => part(x, y + o, gap / 2, bar, 0.01, gap))];
    });
}

