// Urządzenia elektryczne i niskoprądowe: rodzaje, układy modułowe, bryły 3D, symbole na plan i pole widzenia kamery.
// Czyste funkcje bez DOM i Three.js (testy: tests/equipment.test.mjs).

const BATTERY_BASE_H = 0.05;
const BATTERY_MOD_H = 0.18;
const BATTERY_CTRL_H = 0.16;
const BATTERY_WIDTH = 0.58;
const BATTERY_DEPTH = 0.3;
const DEFAULT_BATTERY_MODULES = 4;
const DEFAULT_RACK_UNITS = 15;

/** Wyposażenie szafy rack 19": wysokość w U, typowy pobór mocy [W] i kolejność montażu od dołu. */
export const RACK_ITEMS = {
    UPS: { name: 'Zasilacz UPS', height: 2, powerW: 15, order: 1 },
    PDU: { name: 'Listwa PDU', height: 1, powerW: 0, order: 2 },
    NVR: { name: 'Rejestrator NVR', height: 2, powerW: 25, order: 3 },
    MINI_PC: { name: 'Mini PC', height: 2, powerW: 20, order: 4 },
    SWITCH_POE: { name: 'Switch PoE', height: 1, powerW: 60, order: 5 },
    PATCH_PANEL: { name: 'Patch panel', height: 1, powerW: 0, order: 6 }
};

const DEFAULT_RACK_LIST = ['UPS', 'PDU', 'NVR', 'MINI_PC', 'SWITCH_POE', 'PATCH_PANEL'];

const clampBatteryModules = modules => {
    const n = Number(modules);
    return Number.isFinite(n) ? Math.max(1, Math.min(8, Math.round(n))) : DEFAULT_BATTERY_MODULES;
};

const clampRackUnits = units => {
    const n = Number(units);
    return Number.isFinite(n) ? Math.max(6, Math.min(42, Math.round(n))) : DEFAULT_RACK_UNITS;
};

/** Układ modułowego magazynu energii (1–8 modułów w stosie ze sterownikiem na górze). */
export function batteryLayout(modules = DEFAULT_BATTERY_MODULES, moduleKwh = 2.56) {
    const count = clampBatteryModules(modules);
    const unitKwh = Number(moduleKwh) > 0 ? Number(moduleKwh) : 2.56;
    const kwh = Math.round(count * unitKwh * 10000) / 10000;
    const d = Math.round((BATTERY_BASE_H + count * BATTERY_MOD_H + BATTERY_CTRL_H) * 1000) / 1000;
    return {
        modules: count,
        kwh,
        size: { w: BATTERY_WIDTH, h: BATTERY_DEPTH, d }
    };
}

/**
 * Definicje urządzeń elektrycznych i teletechnicznych w formacie MEP_TYPES z mep.js.
 * Na ścianie size = { w: szerokość, h: wysokość, d: grubość }; na podłodze i suficie h to głębokość, a d wysokość.
 */
export const EQUIPMENT_TYPES = {
    INVERTER: {
        name: 'Falownik 3-fazowy',
        layer: 'POWER',
        mounts: ['WALL'],
        elev: 1.2,
        fromBottom: true,
        size: { w: 0.53, h: 0.47, d: 0.2 }
    },
    BATTERY: {
        name: 'Magazyn energii',
        layer: 'POWER',
        mounts: ['FLOOR'],
        size: batteryLayout(DEFAULT_BATTERY_MODULES).size
    },
    SUBBOARD: {
        name: 'Podrozdzielnica',
        layer: 'POWER',
        mounts: ['WALL'],
        elev: 1.2,
        fromBottom: true,
        size: { w: 0.35, h: 0.4, d: 0.1 },
        resizable: true
    },
    RACK: {
        name: 'Szafa rack',
        layer: 'DATA',
        mounts: ['FLOOR', 'WALL'],
        elev: 1.4,
        fromBottom: true,
        size: { w: 0.6, h: 0.6, d: 0.8 },
        wallSize: { w: 0.6, h: 0.55, d: 0.45 },
        resizable: true
    },
    CAMERA: {
        name: 'Kamera IP',
        layer: 'DATA',
        mounts: ['WALL', 'CEILING'],
        elev: 2.7,
        size: { w: 0.12, h: 0.12, d: 0.14 },
        outdoor: true
    }
};

const SWITCHBOARD_DEFAULT_SIZE = { w: 0.45, h: 0.6, d: 0.1 };

function readRackEntries(items) {
    if (items === undefined || items === null) {
        return DEFAULT_RACK_LIST.map(id => ({ id, ...RACK_ITEMS[id] }));
    }
    if (Array.isArray(items)) {
        const out = [];
        for (const entry of items) {
            if (typeof entry === 'string') {
                if (Object.hasOwn(RACK_ITEMS, entry)) out.push({ id: entry, ...RACK_ITEMS[entry] });
            } else if (entry && typeof entry === 'object' && Object.hasOwn(RACK_ITEMS, entry.id)) {
                const spec = RACK_ITEMS[entry.id];
                const count = entry.count !== undefined ? Math.max(0, Math.round(Number(entry.count) || 0)) : 1;
                for (let i = 0; i < count; i++) {
                    out.push({ id: entry.id, name: entry.name ?? spec.name, height: spec.height, powerW: spec.powerW, order: spec.order });
                }
            }
        }
        return out;
    }
    if (typeof items === 'object') {
        const out = [];
        for (const [id, raw] of Object.entries(items)) {
            if (!Object.hasOwn(RACK_ITEMS, id)) continue;
            const count = raw === true ? 1 : Math.max(0, Math.round(Number(raw) || 0));
            for (let i = 0; i < count; i++) out.push({ id, ...RACK_ITEMS[id] });
        }
        return out;
    }
    return [];
}

/** Układ wyposażenia szafy rack (6–42 U, od dołu: UPS najniżej, patch panel najwyżej). */
export function rackLayout(units = DEFAULT_RACK_UNITS, items = DEFAULT_RACK_LIST) {
    const totalUnits = clampRackUnits(units);
    const sorted = readRackEntries(items).sort((a, b) => a.order - b.order);
    let nextU = 1;
    let powerW = 0;
    const rows = sorted.map(item => {
        const row = { id: item.id, name: item.name, u: nextU, height: item.height };
        nextU += item.height;
        powerW += item.powerW;
        return row;
    });
    const used = nextU - 1;
    return {
        rows,
        free: Math.max(0, totalUnits - used),
        fits: used <= totalUnits,
        powerW
    };
}

// ---- Bryły 3D ----

const partBox = (mat, x, y, z, w, h, d) => ({ shape: 'box', mat, x, y, z, w, h, d });
const partTube = (mat, x, y, z, w, h, d = w) => ({ shape: 'tube', mat, x, y, z, w, h, d });

function fallbackSize(category, mount, options) {
    if (category === 'SWITCHBOARD') return SWITCHBOARD_DEFAULT_SIZE;
    if (category === 'BATTERY' && options?.modules !== undefined) return batteryLayout(options.modules).size;
    const type = EQUIPMENT_TYPES[category];
    if (!type) return null;
    return (mount === 'WALL' && type.wallSize) || type.size;
}

function inverterParts(sx, sy, sz) {
    return [
        partBox('metal', 0, sy * 0.08, -sz * 0.36, sx * 0.92, sy * 0.9, sz * 0.28),
        partBox('dark', -sx * 0.22, 0, -sz * 0.04, sx * 0.14, sy * 0.08, sz * 0.36),
        partBox('metal', sx * 0.16, 0, -sz * 0.04, sx * 0.28, sy * 0.08, sz * 0.3),
        partBox('white', 0, sy * 0.08, sz * 0.11, sx, sy * 0.92, sz * 0.66),
        partBox('dark', 0, sy * 0.44, sz * 0.46, sx * 0.54, sy * 0.26, sz * 0.04),
        partBox('glow', 0, sy * 0.34, sz * 0.46, sx * 0.22, sy * 0.035, sz * 0.04),
        partBox('red', -sx * 0.36, sy * 0.22, sz * 0.46, sx * 0.07, sy * 0.07, sz * 0.04)
    ];
}

function batteryParts(sx, sy, sz, modules) {
    const count = clampBatteryModules(modules);
    const totalW = BATTERY_BASE_H + count * BATTERY_MOD_H + BATTERY_CTRL_H;
    const k = sy / totalW;
    const baseH = BATTERY_BASE_H * k;
    const slotH = BATTERY_MOD_H * k;
    const ctrlH = BATTERY_CTRL_H * k;
    const gap = slotH * 0.08;
    const ctrlY = baseH + count * slotH;
    const parts = [
        partBox('dark', 0, 0, -sz * 0.02, sx * 0.94, baseH, sz * 0.9),
        partBox('metal', 0, baseH, -sz * 0.1, sx * 0.86, count * slotH, sz * 0.72)
    ];
    for (let i = 0; i < count; i++) {
        parts.push(partBox('white', 0, baseH + i * slotH + gap / 2, sz * 0.02, sx, slotH - gap, sz * 0.9));
    }
    parts.push(
        partBox('dark', 0, ctrlY + gap / 2, sz * 0.01, sx, ctrlH - gap / 2, sz * 0.92),
        partBox('glow', 0, ctrlY + ctrlH * 0.45, sz * 0.485, sx * 0.42, ctrlH * 0.14, sz * 0.03)
    );
    return parts;
}

function boardParts(sx, sy, sz, isMain) {
    const rowCount = isMain ? 2 : 1;
    const parts = [
        partBox('body', 0, 0, -sz * 0.12, sx, sy, sz * 0.76),
        partBox('white', -sx * 0.43, sy * 0.03, sz * 0.365, sx * 0.12, sy * 0.94, sz * 0.21),
        partBox('white', sx * 0.43, sy * 0.03, sz * 0.365, sx * 0.12, sy * 0.94, sz * 0.21),
        partBox('white', 0, sy * 0.03, sz * 0.365, sx * 0.74, sy * 0.15, sz * 0.21),
        partBox('white', 0, sy * 0.82, sz * 0.365, sx * 0.74, sy * 0.15, sz * 0.21),
        partBox('glass', 0, sy * 0.18, sz * 0.44, sx * 0.74, sy * 0.64, sz * 0.04),
        partBox('metal', sx * 0.43, sy * 0.46, sz * 0.485, sx * 0.04, sy * 0.08, sz * 0.03)
    ];
    for (let r = 0; r < rowCount; r++) {
        const cy = rowCount === 1 ? sy * 0.5 : sy * (0.34 + r * 0.32);
        const modH = sy * (rowCount === 1 ? 0.28 : 0.2);
        const mainMat = isMain && r === rowCount - 1 ? 'red' : 'dark';
        parts.push(
            partBox('metal', 0, cy - modH * 0.2, sz * 0.28, sx * 0.68, modH * 0.4, sz * 0.04),
            partBox(mainMat, -sx * 0.25, cy - modH / 2, sz * 0.34, sx * 0.12, modH, sz * 0.08),
            partBox('white', sx * 0.07, cy - modH / 2, sz * 0.34, sx * 0.48, modH, sz * 0.08),
            partBox('dark', sx * 0.07, cy - modH * 0.08, sz * 0.395, sx * 0.46, modH * 0.16, sz * 0.03)
        );
    }
    return parts;
}

function rackParts(sx, sy, sz, options) {
    const totalUnits = clampRackUnits(options?.units);
    const { rows } = rackLayout(totalUnits, options?.items);
    const parts = [
        partBox('dark', 0, 0, 0, sx, sy * 0.06, sz),
        partBox('dark', 0, sy * 0.94, 0, sx, sy * 0.06, sz),
        partBox('dark', 0, sy * 0.06, -sz * 0.46, sx, sy * 0.88, sz * 0.08),
        partBox('dark', -sx * 0.46, sy * 0.06, 0, sx * 0.08, sy * 0.88, sz * 0.84),
        partBox('dark', sx * 0.46, sy * 0.06, 0, sx * 0.08, sy * 0.88, sz * 0.84),
        partBox('metal', -sx * 0.39, sy * 0.06, sz * 0.34, sx * 0.03, sy * 0.88, sz * 0.04),
        partBox('metal', sx * 0.39, sy * 0.06, sz * 0.34, sx * 0.03, sy * 0.88, sz * 0.04),
        partBox('glass', 0, sy * 0.06, sz * 0.46, sx * 0.84, sy * 0.88, sz * 0.04),
        partBox('metal', sx * 0.38, sy * 0.46, sz * 0.49, sx * 0.03, sy * 0.08, sz * 0.02)
    ];
    const innerY0 = sy * 0.08;
    const uH = (sy * 0.84) / totalUnits;
    for (const row of rows) {
        if (row.u + row.height - 1 > totalUnits) continue;
        const mat = row.id === 'SWITCH_POE' || row.id === 'PATCH_PANEL' ? 'metal' : row.id === 'PDU' ? 'red' : 'body';
        parts.push(partBox(mat, 0, innerY0 + (row.u - 1) * uH + uH * 0.08, -sz * 0.02, sx * 0.74, row.height * uH - uH * 0.16, sz * 0.68));
    }
    return parts;
}

function cameraParts(sx, sy, sz, mount) {
    if (mount === 'CEILING') {
        return [
            partTube('white', 0, sy * 0.68, 0, sx * 0.92, sy * 0.32, sz * 0.92),
            partTube('white', 0, sy * 0.16, 0, sx * 0.72, sy * 0.52, sz * 0.72),
            partBox('dark', 0, sy * 0.12, sz * 0.2, sx * 0.36, sy * 0.3, sz * 0.36),
            partBox('glass', 0, sy * 0.18, sz * 0.4, sx * 0.22, sy * 0.18, sz * 0.04),
            partBox('red', 0, sy * 0.06, sz * 0.32, sx * 0.12, sy * 0.05, sz * 0.06)
        ];
    }
    return [
        partBox('white', 0, sy * 0.2, -sz * 0.44, sx * 0.56, sy * 0.56, sz * 0.12),
        partBox('metal', 0, sy * 0.38, -sz * 0.26, sx * 0.2, sy * 0.2, sz * 0.24),
        partBox('white', 0, sy * 0.22, sz * 0.15, sx * 0.58, sy * 0.5, sz * 0.58),
        partBox('white', 0, sy * 0.72, sz * 0.16, sx * 0.66, sy * 0.08, sz * 0.64),
        partBox('dark', 0, sy * 0.25, sz * 0.46, sx * 0.5, sy * 0.44, sz * 0.04),
        partBox('glass', 0, sy * 0.35, sz * 0.49, sx * 0.26, sy * 0.26, sz * 0.02),
        partBox('red', 0, sy * 0.27, sz * 0.49, sx * 0.14, sy * 0.05, sz * 0.02)
    ];
}

/**
 * Bryły urządzenia w układzie lokalnym (x i z to środek, y to spód od 0, przód w stronę +z) albo null.
 * Na ścianie size.h to wysokość, a na podłodze i suficie size.d to wysokość.
 */
export function equipmentParts(category, size, options = {}) {
    // Urządzenia kina i dźwięku mają rodzaje tylko w mep.js i zawsze przychodzą z rozmiarem
    if (AUDIO_PARTS[category]) return size?.w > 0 ? AUDIO_PARTS[category](size.w, options?.mount === 'WALL' ? size.h : size.d, options?.mount === 'WALL' ? size.d : size.h) : null;
    const isSwitchboard = category === 'SWITCHBOARD';
    if (!isSwitchboard && !Object.hasOwn(EQUIPMENT_TYPES, category)) return null;
    const defaultMount = isSwitchboard ? 'WALL' : EQUIPMENT_TYPES[category].mounts[0];
    const mount = options?.mount || defaultMount;
    const base = fallbackSize(category, mount, options);
    const sx = size?.w > 0 ? size.w : base.w;
    const rawH = size?.h > 0 ? size.h : base.h;
    const rawD = size?.d > 0 ? size.d : base.d;
    const sy = mount === 'WALL' ? rawH : rawD;
    const sz = mount === 'WALL' ? rawD : rawH;
    if (category === 'INVERTER') return inverterParts(sx, sy, sz);
    if (category === 'BATTERY') return batteryParts(sx, sy, sz, options?.modules);
    if (category === 'SUBBOARD' || isSwitchboard) return boardParts(sx, sy, sz, isSwitchboard);
    if (category === 'RACK') return rackParts(sx, sy, sz, options);
    if (category === 'CAMERA') return cameraParts(sx, sy, sz, mount);
    return null;
}

// Kino i dźwięk: [shape, mat, x, y, z, w, h, d] w częściach obrysu (x, z od środka, y od spodu)
const scaled = list => (sx, sy, sz) => list.map(([shape, mat, x, y, z, w, h, d]) => ({ shape, mat, x: x * sx, y: y * sy, z: z * sz, w: w * sx, h: h * sy, d: d * sz }));
const cabinetParts = scaled([['box', 'dark', 0, 0, 0, 1, 1, 0.96], ['box', 'metal', 0, 0.12, 0.485, 0.6, 0.36, 0.03], ['box', 'metal', 0, 0.62, 0.485, 0.3, 0.18, 0.03]]);
const AUDIO_PARTS = {
    SPEAKER: cabinetParts,
    SUBWOOFER: cabinetParts,
    SPEAKER_CEILING: scaled([['tube', 'white', 0, 0, 0, 1, 1, 1], ['tube', 'dark', 0, -0.05, 0, 0.6, 0.1, 0.6]]),
    AV_RECEIVER: scaled([['box', 'dark', 0, 0, 0, 1, 1, 0.96], ['box', 'glow', 0, 0.55, 0.49, 0.4, 0.18, 0.02]]),
    AV_SCREEN: scaled([['box', 'dark', 0, 0, 0, 1, 1, 0.8], ['box', 'glass', 0, 0.02, 0.42, 0.98, 0.96, 0.04]]),
    AV_PROJECTOR: scaled([['box', 'white', 0, 0, 0, 1, 0.8, 1], ['box', 'metal', 0, 0.8, 0, 0.12, 0.2, 0.12], ['box', 'dark', 0, 0.2, 0.51, 0.25, 0.4, 0.02]]),
    AV_SEAT: scaled([['box', 'body', 0, 0, 0.05, 1, 0.9, 0.85], ['box', 'body', 0, 0, -0.4, 1, 2, 0.15]]),
    AUDIO_PANEL: scaled([['box', 'white', 0, 0, 0, 1, 1, 0.8], ['box', 'dark', 0, 0.2, 0.42, 0.7, 0.6, 0.04]])
};

// ---- Symbole na plan ----

const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];
const sineWave = (u0, u1, vMid, amp, steps = 10) => Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    return [u0 + (u1 - u0) * t, vMid + amp * Math.sin(t * Math.PI * 2)];
});

/** Symbole urządzeń na planie: ({ w, h }) => [[[u, v], ...], ...] (u wzdłuż ściany, v od ściany). */
export const EQUIPMENT_SYMBOLS = {
    INVERTER: ({ w = 0.53, h = 0.2 } = {}) => {
        const d = Math.max(0.18, h);
        return [
            rect(-w / 2, 0, w / 2, d),
            [[-w / 2, 0], [w / 2, d]],
            [[-w * 0.36, d * 0.74], [-w * 0.14, d * 0.74]],
            [[-w * 0.36, d * 0.6], [-w * 0.27, d * 0.6]],
            [[-w * 0.23, d * 0.6], [-w * 0.14, d * 0.6]],
            sineWave(w * 0.12, w * 0.36, d * 0.3, d * 0.1)
        ];
    },
    BATTERY: ({ w = BATTERY_WIDTH, h = BATTERY_DEPTH } = {}) => [
        rect(-w / 2, -h / 2, w / 2, h / 2),
        [[-w * 0.34, 0], [-w * 0.12, 0]],
        [[-w * 0.12, -h * 0.28], [-w * 0.12, h * 0.28]],
        [[-w * 0.03, -h * 0.16], [-w * 0.03, h * 0.16]],
        [[w * 0.04, -h * 0.28], [w * 0.04, h * 0.28]],
        [[w * 0.13, -h * 0.16], [w * 0.13, h * 0.16]],
        [[w * 0.13, 0], [w * 0.34, 0]]
    ],
    SUBBOARD: ({ w = 0.35, h = 0.12 } = {}) => {
        const d = Math.max(0.12, Math.min(0.16, h));
        return [
            rect(-w / 2, 0, w / 2, d),
            [[-w / 2, 0], [w / 2, d]],
            [[0, d * 0.5], [w / 2, d * 0.5]]
        ];
    },
    RACK: ({ w = 0.6, h = 0.6 } = {}) => [
        rect(-w / 2, -h / 2, w / 2, h / 2),
        [[-w * 0.36, -h * 0.36], [-w * 0.36, h * 0.36]],
        [[w * 0.36, -h * 0.36], [w * 0.36, h * 0.36]],
        [[-w * 0.36, -h * 0.2], [w * 0.36, -h * 0.2]],
        [[-w * 0.36, 0], [w * 0.36, 0]],
        [[-w * 0.36, h * 0.2], [w * 0.36, h * 0.2]]
    ],
    CAMERA: () => [
        [[0, 0], [0, 0.04]],
        rect(-0.05, 0.04, 0.05, 0.15),
        [[-0.035, 0.15], [-0.07, 0.2], [0.07, 0.2], [0.035, 0.15]]
    ]
};

// ---- Pole widzenia kamery ----

const RAY_OFFSET = 0.02;

function rayHitDistance(ox, oz, dx, dz, startT, maxT, walls) {
    let bestT = maxT;
    for (const seg of walls) {
        const [a, b] = seg;
        const sx = b[0] - a[0];
        const sz = b[1] - a[1];
        const qx = a[0] - ox;
        const qz = a[1] - oz;
        const denom = dx * sz - dz * sx;
        if (Math.abs(denom) > 1e-12) {
            const t = (qx * sz - qz * sx) / denom;
            const u = (qx * dz - qz * dx) / denom;
            if (u >= -1e-9 && u <= 1 + 1e-9 && t >= startT - 1e-9 && t < bestT) {
                bestT = Math.max(startT, t);
            }
        } else if (Math.abs(qz * dx - qx * dz) <= 1e-9) {
            const t0 = qx * dx + qz * dz;
            const t1 = (b[0] - ox) * dx + (b[1] - oz) * dz;
            const near = Math.min(t0, t1);
            const far = Math.max(t0, t1);
            if (far >= startT && near < bestT) bestT = Math.max(startT, near);
        }
    }
    return bestT;
}

/**
 * Wielokąt [[x, z], ...] pola widzenia kamery na planie, obcięty na odcinkach ścian [[x0, z0], [x1, z1]].
 * Wierzchołek leży w punkcie kamery, a promienie (co ok. 2°) zaczynają sprawdzenie kolizji 0,02 m od niej.
 */
export function viewCone({ x, z }, direction, { fov = 90, range = 15, walls = [] } = {}) {
    if (!(range > 0) || !(fov > 0)) return [];
    const dirX = direction?.x ?? 0;
    const dirZ = direction?.z ?? 1;
    const len = Math.hypot(dirX, dirZ);
    const center = len > 1e-9 ? Math.atan2(dirZ, dirX) : Math.PI / 2;
    const spanDeg = Math.min(360, fov);
    const rawSteps = Math.max(2, Math.round(spanDeg / 2));
    const steps = rawSteps % 2 === 0 ? rawSteps : rawSteps + 1;
    const halfRad = (spanDeg * Math.PI / 180) / 2;
    const startT = Math.min(RAY_OFFSET, range);
    const points = [[x, z]];
    for (let i = 0; i <= steps; i++) {
        const angle = center - halfRad + (2 * halfRad * i) / steps;
        const dx = Math.cos(angle);
        const dz = Math.sin(angle);
        const dist = rayHitDistance(x, z, dx, dz, startT, range, walls);
        points.push([x + dx * dist, z + dz * dist]);
    }
    return points;
}
