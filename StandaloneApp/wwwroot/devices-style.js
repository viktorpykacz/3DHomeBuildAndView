// Serie, kolory, ramki wielokrotne (1–5 pól co 71 mm), przyciąganie, bryły 3D i zestawienie osprzętu elektrycznego.
// Czyste funkcje bez importów, DOM i Three.js (testy: tests/devices-style.test.mjs). Jednostki w metrach, Y w górę.

export const GANG = 0.071;
export const MAX_GANGS = 5;

const FRAME_BASE = 0.082;
const HEIGHT_TOL = 0.005;
const GANG_TOL = 0.004;
const SNAP_REACH = 0.03;

/** Serie osprzętu: nazwa, szerokość widocznej ramki wokół wkładu i grubość ramki [m]. */
export const DEVICE_SERIES = {
    CLASSIC: { name: 'Zaokrąglona', rim: 0.013, depth: 0.011 },
    SQUARE: { name: 'Prosta', rim: 0.012, depth: 0.010 },
    SLIM: { name: 'Cienka', rim: 0.009, depth: 0.006 },
    GLASS: { name: 'Szklana ramka', rim: 0.014, depth: 0.009 }
};

/** Kolory klawiszy, wkładów i ramek: nazwa po polsku, kolor #rrggbb oraz parametry powierzchni PBR. */
export const DEVICE_COLORS = {
    white: { name: 'Biały', color: '#f1f3f5', roughness: 0.35, metalness: 0 },
    cream: { name: 'Kremowy', color: '#efe6d5', roughness: 0.38, metalness: 0 },
    black: { name: 'Czarny', color: '#1f2226', roughness: 0.45, metalness: 0 },
    anthracite: { name: 'Antracyt', color: '#373b40', roughness: 0.45, metalness: 0.05 },
    champagne: { name: 'Szampański', color: '#cbb799', roughness: 0.32, metalness: 0.55 },
    steel: { name: 'Stal', color: '#c8cdd2', roughness: 0.28, metalness: 0.75 },
    brass: { name: 'Mosiądz', color: '#b5924c', roughness: 0.3, metalness: 0.8 }
};

/** Polskie nazwy rodzajów wkładów do zestawień. */
export const INSERT_NAMES = {
    SOCKET: 'Gniazdo 230 V',
    USB: 'Gniazdo z USB',
    KEY: 'Włącznik pojedynczy',
    KEY2: 'Włącznik podwójny',
    KEY_CROSS: 'Włącznik krzyżowy',
    DIMMER: 'Ściemniacz',
    BLIND: 'Sterownik rolet',
    MOTION: 'Czujnik ruchu',
    LAN: 'Gniazdo sieciowe',
    TV: 'Gniazdo antenowe',
    THERMOSTAT: 'Termostat'
};

/** Ten sam klawisz, inny mechanizm: w zestawieniu do zakupu to osobne pozycje. */
const CATEGORY_NAMES = { SWITCH_STAIR: 'Włącznik schodowy' };

/** Rodzaje punktów instalacji wchodzące do ramek: wkład i liczba zajmowanych pól. */
export const DEVICE_MODULES = {
    SOCKET_230: { insert: 'SOCKET', gangs: 1 },
    SOCKET_230_DOUBLE: { insert: 'SOCKET', gangs: 2 },
    SOCKET_USB: { insert: 'USB', gangs: 1 },
    SWITCH_SINGLE: { insert: 'KEY', gangs: 1 },
    SWITCH_DOUBLE: { insert: 'KEY2', gangs: 1 },
    SWITCH_STAIR: { insert: 'KEY', gangs: 1 },
    SWITCH_CROSS: { insert: 'KEY_CROSS', gangs: 1 },
    DIMMER: { insert: 'DIMMER', gangs: 1 },
    BLIND_SWITCH: { insert: 'BLIND', gangs: 1 },
    MOTION_SENSOR: { insert: 'MOTION', gangs: 1 },
    LAN: { insert: 'LAN', gangs: 1 },
    TV: { insert: 'TV', gangs: 1 },
    THERMOSTAT: { insert: 'THERMOSTAT', gangs: 1 }
};

const SERIES_ORDER = Object.keys(DEVICE_SERIES);
const COLOR_ORDER = Object.keys(DEVICE_COLORS);
const INSERT_ORDER = Object.keys(INSERT_NAMES);

const clean = v => Math.round(v * 1e6) / 1e6 || 0;
const cmpStr = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const hasSeries = v => typeof v === 'string' && Object.hasOwn(DEVICE_SERIES, v);
const hasColor = v => typeof v === 'string' && Object.hasOwn(DEVICE_COLORS, v);
const sameStyle = (a, b) => a.series === b.series && a.color === b.color && a.frame === b.frame;
const styleKey = s => `${s.series}|${s.color}|${s.frame}`;

/**
 * Styl osprzętu złożony z warstw od najbliższej (punkt, pokój, dom).
 * Poprawny kolor bez `frame` w tej samej warstwie ustawia także ramkę, o ile bliższa warstwa jej nie podała.
 */
export function readDeviceStyle(...layers) {
    let series, color, frame;
    for (const layer of layers) {
        if (!layer || typeof layer !== 'object') continue;
        if (series === undefined && hasSeries(layer.series)) series = layer.series;
        const ownFrame = hasColor(layer.frame) ? layer.frame : undefined;
        const ownColor = hasColor(layer.color) ? layer.color : undefined;
        if (frame === undefined) {
            if (ownFrame !== undefined) frame = ownFrame;
            else if (ownColor !== undefined) frame = ownColor;
        }
        if (color === undefined && ownColor !== undefined) color = ownColor;
    }
    return {
        series: series ?? 'CLASSIC',
        color: color ?? 'white',
        frame: frame ?? 'white'
    };
}

/** Czy podany styl odpowiada domyślnemu { series: 'CLASSIC', color: 'white', frame: 'white' }. */
export function isDefaultStyle(style) {
    const s = readDeviceStyle(style);
    return s.series === 'CLASSIC' && s.color === 'white' && s.frame === 'white';
}

const isValidFramedPoint = p => Boolean(
    p && typeof p === 'object'
    && Object.hasOwn(DEVICE_MODULES, p.category)
    && p.wallId !== undefined && p.wallId !== null && p.wallId !== ''
    && (p.side === 1 || p.side === -1)
    && Number.isFinite(p.u) && Number.isFinite(p.y)
);

const rankOf = (list, key) => {
    const idx = list.indexOf(key);
    return idx < 0 ? list.length : idx;
};

/**
 * Łączy sąsiednie punkty osprzętu na tej samej ścianie, stronie, wysokości (±5 mm) i tego samego stylu
 * w ramki od 1 do 5 pól rozstawionych co GANG (±4 mm). Wynik nie zależy od kolejności wejścia.
 */
export function deviceFrames(points = [], styleOf = null) {
    if (!Array.isArray(points) || !points.length) return [];
    const groups = new Map();

    for (const p of points) {
        if (!isValidFramedPoint(p)) continue;
        const mod = DEVICE_MODULES[p.category];
        const style = typeof styleOf === 'function' ? readDeviceStyle(styleOf(p), p.style) : readDeviceStyle(p.style);
        const id = p.id === undefined || p.id === null ? '' : p.id;
        const slots = mod.gangs === 2
            ? [
                { id, category: p.category, insert: mod.insert, u: clean(p.u - GANG / 2), y: clean(p.y) },
                { id, category: p.category, insert: mod.insert, u: clean(p.u + GANG / 2), y: clean(p.y) }
            ]
            : [{ id, category: p.category, insert: mod.insert, u: clean(p.u), y: clean(p.y) }];
        const entry = {
            id,
            wallId: p.wallId,
            side: p.side,
            y: clean(p.y),
            gangs: mod.gangs,
            firstSlotU: slots[0].u,
            lastSlotU: slots[slots.length - 1].u,
            style,
            slots
        };
        const key = `${String(p.wallId)}\0${p.side}\0${styleKey(style)}`;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(entry);
    }

    const out = [];
    for (const entries of groups.values()) {
        entries.sort((a, b) => a.firstSlotU - b.firstSlotU || a.y - b.y || a.gangs - b.gangs || cmpStr(String(a.id), String(b.id)));
        const open = [];
        for (const item of entries) {
            let best = null, bestGap = Infinity, bestDy = Infinity;
            for (const chain of open) {
                if (chain.gangs + item.gangs > MAX_GANGS) continue;
                if (Math.max(chain.maxY, item.y) - Math.min(chain.minY, item.y) > HEIGHT_TOL + 1e-9) continue;
                const gapErr = Math.abs((item.firstSlotU - chain.lastSlotU) - GANG);
                if (gapErr > GANG_TOL + 1e-9) continue;
                const dy = Math.abs(item.y - chain.firstY);
                if (gapErr < bestGap - 1e-12 || (Math.abs(gapErr - bestGap) <= 1e-12 && dy < bestDy)) {
                    best = chain;
                    bestGap = gapErr;
                    bestDy = dy;
                }
            }
            if (best) {
                best.ids.push(item.id);
                best.slots.push(...item.slots);
                best.gangs += item.gangs;
                best.lastSlotU = item.lastSlotU;
                best.minY = Math.min(best.minY, item.y);
                best.maxY = Math.max(best.maxY, item.y);
            } else {
                open.push({
                    ids: [item.id],
                    wallId: item.wallId,
                    side: item.side,
                    style: item.style,
                    gangs: item.gangs,
                    firstY: item.y,
                    minY: item.y,
                    maxY: item.y,
                    lastSlotU: item.lastSlotU,
                    slots: [...item.slots]
                });
            }
        }

        for (const chain of open) {
            const firstU = chain.slots[0].u, lastU = chain.slots[chain.slots.length - 1].u;
            const sameY = chain.slots.every(s => s.y === chain.slots[0].y);
            const avgY = sameY ? chain.slots[0].y : chain.slots.reduce((s, m) => s + m.y, 0) / chain.slots.length;
            out.push({
                ids: chain.ids,
                wallId: chain.wallId,
                side: chain.side,
                u: clean((firstU + lastU) / 2),
                y: clean(avgY),
                gangs: chain.gangs,
                style: { ...chain.style },
                modules: chain.slots.map(({ id, category, insert, u }) => ({ id, category, insert, u }))
            });
        }
    }

    out.sort((a, b) =>
        cmpStr(String(a.wallId), String(b.wallId))
        || a.side - b.side
        || a.y - b.y
        || a.u - b.u
        || rankOf(SERIES_ORDER, a.style.series) - rankOf(SERIES_ORDER, b.style.series)
        || rankOf(COLOR_ORDER, a.style.color) - rankOf(COLOR_ORDER, b.style.color)
        || rankOf(COLOR_ORDER, a.style.frame) - rankOf(COLOR_ORDER, b.style.frame)
        || cmpStr(String(a.ids[0] ?? ''), String(b.ids[0] ?? ''))
    );
    return out;
}

/**
 * Przyciąga wstawiany lub przesuwany punkt do wolnego pola obok istniejącej ramki (< 3 cm, a gdy zachodziłby na nią, z większej odległości) na tej samej ścianie i stronie.
 * Nie proponuje miejsca zajętego ani szóstego pola; dla gniazda podwójnego wymaga dwóch wolnych pól i zwraca środek pary.
 */
export function snapGang(point, points = []) {
    if (!isValidFramedPoint(point) || !Array.isArray(points) || !points.length) return null;
    const need = DEVICE_MODULES[point.category].gangs;
    const ownStyle = point.style !== undefined ? readDeviceStyle(point.style) : null;
    const hasId = point.id !== undefined && point.id !== null;

    const sameSide = points.filter(p =>
        p && typeof p === 'object'
        && p.wallId === point.wallId && p.side === point.side
        && (!hasId || p.id !== point.id)
        && Number.isFinite(p.u) && Number.isFinite(p.y)
    );
    if (!sameSide.length) return null;

    const frames = deviceFrames(sameSide);
    const obstacles = sameSide.filter(p => !Object.hasOwn(DEVICE_MODULES, p.category));
    let best = null, bestDist = SNAP_REACH;

    for (const frame of frames) {
        if (frame.gangs + need > MAX_GANGS) continue;
        if (ownStyle && !sameStyle(ownStyle, frame.style)) continue;

        const leftSlot = frame.modules[0].u;
        const rightSlot = frame.modules[frame.modules.length - 1].u;
        const candidates = [
            need === 1
                ? { u: clean(leftSlot - GANG), slots: [clean(leftSlot - GANG)], dir: -1 }
                : { u: clean(leftSlot - 1.5 * GANG), slots: [clean(leftSlot - 2 * GANG), clean(leftSlot - GANG)], dir: -1 },
            need === 1
                ? { u: clean(rightSlot + GANG), slots: [clean(rightSlot + GANG)], dir: 1 }
                : { u: clean(rightSlot + 1.5 * GANG), slots: [clean(rightSlot + GANG), clean(rightSlot + 2 * GANG)], dir: 1 }
        ];

        for (const cand of candidates) {
            // Od strony ramki sięga dalej (do połowy wstawianego osprzętu), bo tam osobna ramka i tak zaszłaby na sąsiednią
            const over = (cand.u - point.u) * cand.dir, reach = need * GANG / 2;
            const along = over > 0 && over < reach ? over * SNAP_REACH / reach : cand.u - point.u;
            const dist = Math.hypot(along, point.y - frame.y);
            if (!(dist < bestDist)) continue;

            if (obstacles.some(o => Math.abs(o.y - frame.y) < FRAME_BASE - 1e-6 && cand.slots.some(s => Math.abs(o.u - s) < FRAME_BASE - 1e-6))) {
                continue;
            }

            const outerSlot = cand.dir < 0 ? cand.slots[0] : cand.slots[cand.slots.length - 1];
            let blocked = false;
            for (const other of frames) {
                if (other === frame || Math.abs(other.y - frame.y) >= FRAME_BASE - 1e-6) continue;
                if (other.modules.some(m => cand.slots.some(s => Math.abs(m.u - s) < GANG - GANG_TOL - 1e-6))) {
                    blocked = true;
                    break;
                }
                const nearModule = cand.dir < 0 ? other.modules[other.modules.length - 1].u : other.modules[0].u;
                const edgeGap = cand.dir < 0 ? outerSlot - nearModule : nearModule - outerSlot;
                if (edgeGap < FRAME_BASE - 1e-6) {
                    const canBridge = sameStyle(other.style, frame.style)
                        && Math.abs(other.y - frame.y) <= HEIGHT_TOL + 1e-9
                        && Math.abs(edgeGap - GANG) <= GANG_TOL + 1e-9
                        && frame.gangs + need + other.gangs <= MAX_GANGS;
                    if (!canBridge) {
                        blocked = true;
                        break;
                    }
                }
            }
            if (!blocked) {
                bestDist = dist;
                best = { u: cand.u, y: frame.y };
            }
        }
    }
    return best;
}

const part = (shape, mat, x, y, z, w, h, d) => ({
    shape, mat, x: clean(x), y: clean(y), z: clean(z), w: clean(w), h: clean(h), d: clean(d)
});
const box = (mat, x, y, z, w, h, d) => part('box', mat, x, y, z, w, h, d);
const tube = (mat, x, y, z, diameter, d) => part('tube', mat, x, y, z, diameter, diameter, d);

const onKey = (key, p) => ({ ...p, key });

function insertParts(insert, cx, s, fd) {
    const insD = 0.002, z1 = fd + insD;
    const plate = () => box('insert', cx, 0, fd + insD / 2, s, s, insD);

    if (insert === 'SOCKET') {
        return [
            plate(),
            tube('detail', cx, 0, z1 + 0.0008, 0.038, 0.0016),
            tube('dark', cx - 0.0095, 0, z1 + 0.0022, 0.0045, 0.0012),
            tube('dark', cx + 0.0095, 0, z1 + 0.0022, 0.0045, 0.0012)
        ];
    }
    if (insert === 'USB') {
        return [
            plate(),
            tube('detail', cx, 0.005, z1 + 0.0008, 0.032, 0.0016),
            tube('dark', cx - 0.008, 0.005, z1 + 0.0022, 0.004, 0.0012),
            tube('dark', cx + 0.008, 0.005, z1 + 0.0022, 0.004, 0.0012),
            box('dark', cx - 0.008, -0.018, z1 + 0.001, 0.010, 0.003, 0.002),
            box('dark', cx + 0.008, -0.018, z1 + 0.001, 0.010, 0.003, 0.002)
        ];
    }
    if (insert === 'KEY2') {
        const gap = 0.003, kw = (s - gap) / 2, off = (kw + gap) / 2;
        return [
            onKey(0, box('insert', cx - off, 0, fd + 0.0025, kw, s, 0.005)),
            onKey(1, box('insert', cx + off, 0, fd + 0.0025, kw, s, 0.005)),
            box('dark', cx, 0, fd + 0.0015, 0.0022, s - 0.002, 0.003)
        ];
    }
    if (insert === 'KEY_CROSS') {
        return [
            box('insert', cx, 0, fd + 0.0025, s, s, 0.005),
            box('detail', cx, 0, fd + 0.0055, 0.012, 0.0024, 0.001),
            box('detail', cx, 0.0036, fd + 0.0055, 0.0024, 0.0048, 0.001),
            box('detail', cx, -0.0036, fd + 0.0055, 0.0024, 0.0048, 0.001)
        ].map(p => onKey(0, p));
    }
    if (insert === 'DIMMER') {
        return [
            plate(),
            tube('detail', cx, 0, z1 + 0.00075, 0.032, 0.0015),
            tube('detail', cx, 0, z1 + 0.00375, 0.025, 0.0045)
        ];
    }
    if (insert === 'BLIND') {
        const gap = 0.003, kh = (s - gap) / 2, off = (kh + gap) / 2;
        return [
            box('insert', cx, off, fd + 0.0025, s, kh, 0.005),
            box('insert', cx, -off, fd + 0.0025, s, kh, 0.005),
            box('dark', cx, 0, fd + 0.0015, s - 0.002, 0.0022, 0.003),
            box('detail', cx, off, fd + 0.0055, 0.008, 0.003, 0.001),
            box('detail', cx, -off, fd + 0.0055, 0.008, 0.003, 0.001)
        ];
    }
    if (insert === 'MOTION') {
        return [
            plate(),
            tube('detail', cx, 0, z1 + 0.0015, 0.030, 0.003),
            tube('dark', cx, 0, z1 + 0.00425, 0.020, 0.0025)
        ];
    }
    if (insert === 'THERMOSTAT') {
        return [
            plate(),
            box('dark', cx, 0.004, z1 + 0.001, s * 0.72, s * 0.48, 0.002),
            box('detail', cx - 0.009, -0.017, z1 + 0.001, 0.007, 0.0035, 0.002),
            box('detail', cx + 0.009, -0.017, z1 + 0.001, 0.007, 0.0035, 0.002)
        ];
    }
    if (insert === 'LAN') {
        return [
            plate(),
            box('dark', cx, 0, z1 + 0.0015, 0.022, 0.018, 0.003)
        ];
    }
    if (insert === 'TV') {
        return [
            plate(),
            tube('dark', cx - 0.014, 0, z1 + 0.003, 0.014, 0.006),
            tube('dark', cx + 0.014, 0, z1 + 0.003, 0.014, 0.006)
        ];
    }
    // Domyślnie pojedynczy klawisz (KEY)
    return [
        box('insert', cx, 0, fd + 0.0025, s, s, 0.005),
        box('detail', cx, -0.015, fd + 0.0055, 0.014, 0.0025, 0.001)
    ].map(p => onKey(0, p));
}

/**
 * Bryły 3D ramki z wkładami: [{ shape: 'box' | 'tube', mat: 'frame' | 'insert' | 'detail' | 'dark', x, y, z, w, h, d, key? }], key to numer przechylanego klawisza.
 * Początek układu w środku ramki na licu ściany, oś Z do wnętrza pokoju, oś walca `tube` wzdłuż Z.
 */
export function frameParts(frame) {
    if (!frame || typeof frame !== 'object') return [];
    const modules = Array.isArray(frame.modules) ? frame.modules : [];
    const rawGangs = Number(frame.gangs) || modules.length;
    if (!rawGangs || rawGangs < 1) return [];

    const gangs = Math.max(1, Math.min(MAX_GANGS, Math.round(rawGangs)));
    const style = readDeviceStyle(frame.style);
    const { rim, depth: fd } = DEVICE_SERIES[style.series];
    const frameW = GANG * (gangs - 1) + FRAME_BASE, frameH = FRAME_BASE;
    const insertSize = FRAME_BASE - 2 * rim;

    const parts = [];
    if (style.series === 'CLASSIC') {
        parts.push(
            box('frame', 0, 0, fd * 0.35, frameW, frameH, fd * 0.7),
            box('frame', 0, 0, fd * 0.85, frameW - 0.004, frameH - 0.004, fd * 0.3)
        );
    } else if (style.series === 'GLASS') {
        parts.push(
            box('frame', 0, 0, fd * 0.2, frameW - 0.004, frameH - 0.004, fd * 0.4),
            box('frame', 0, 0, fd * 0.7, frameW, frameH, fd * 0.6)
        );
    } else {
        parts.push(box('frame', 0, 0, fd / 2, frameW, frameH, fd));
    }

    const list = modules.slice(0, gangs);
    list.forEach((mod, i) => {
        const cx = (i - (gangs - 1) / 2) * GANG;
        const kind = Object.hasOwn(INSERT_NAMES, mod?.insert) ? mod.insert : 'KEY';
        parts.push(...insertParts(kind, cx, insertSize, fd));
    });
    return parts;
}

/**
 * Część wspólnej ramki należąca do jednego punktu, w układzie tego punktu (środek w jego u, y): jego pola z kawałkiem ramki,
 * skrajne razem z brzegiem. Dzięki temu każdy punkt można osobno zaznaczyć, ukryć i przesunąć, a razem wyglądają jak jedna ramka.
 */
export function pointParts(frame, point) {
    const own = frame?.modules?.flatMap((m, i) => m.id === point?.id ? [i] : []) || [];
    if (!own.length) return [];
    const last = frame.modules.length - 1, half = GANG / 2, slot = i => (i - last / 2) * GANG;
    const x0 = own[0] === 0 ? -Infinity : slot(own[0]) - half, x1 = own.at(-1) === last ? Infinity : slot(own.at(-1)) + half;
    const dx = frame.u - point.u, dy = frame.y - point.y;
    return frameParts(frame).flatMap(p => {
        let { x, w } = p;
        if (p.mat === 'frame') {
            const from = Math.max(x0, x - w / 2), to = Math.min(x1, x + w / 2);
            [x, w] = [(from + to) / 2, to - from];
        } else if (x < x0 || x > x1) return [];
        return [{ ...p, x: clean(x + dx), y: clean(p.y + dy), w: clean(w) }];
    });
}

/**
 * Zestawienie ramek i wkładów według serii, koloru i liczby pól (stała kolejność).
 * Ramki zliczają się w kolorze `style.frame`, a wkłady i klawisze w kolorze `style.color`.
 */
export function deviceRows(frames = []) {
    if (!Array.isArray(frames) || !frames.length) return { frames: [], inserts: [] };
    const frameCounts = new Map(), insertCounts = new Map();

    for (const f of frames) {
        if (!f || typeof f !== 'object') continue;
        const modules = Array.isArray(f.modules) ? f.modules : [];
        const gangs = Math.max(1, Math.min(MAX_GANGS, Math.round(Number(f.gangs) || modules.length)));
        if (!Number(f.gangs) && !modules.length) continue;
        const style = readDeviceStyle(f.style);

        const fKey = `${style.series}|${style.frame}|${gangs}`;
        if (!frameCounts.has(fKey)) {
            frameCounts.set(fKey, { series: style.series, color: style.frame, gangs, count: 0 });
        }
        frameCounts.get(fKey).count += 1;

        for (const m of modules) {
            if (!m || !Object.hasOwn(INSERT_NAMES, m.insert)) continue;
            const name = CATEGORY_NAMES[m.category] || INSERT_NAMES[m.insert];
            const iKey = `${style.series}|${style.color}|${m.insert}|${name}`;
            if (!insertCounts.has(iKey)) {
                insertCounts.set(iKey, {
                    insert: m.insert,
                    name,
                    series: style.series,
                    color: style.color,
                    count: 0
                });
            }
            insertCounts.get(iKey).count += 1;
        }
    }

    const sortedFrames = [...frameCounts.values()].sort((a, b) =>
        rankOf(SERIES_ORDER, a.series) - rankOf(SERIES_ORDER, b.series)
        || rankOf(COLOR_ORDER, a.color) - rankOf(COLOR_ORDER, b.color)
        || a.gangs - b.gangs
    );
    const sortedInserts = [...insertCounts.values()].sort((a, b) =>
        rankOf(SERIES_ORDER, a.series) - rankOf(SERIES_ORDER, b.series)
        || rankOf(COLOR_ORDER, a.color) - rankOf(COLOR_ORDER, b.color)
        || rankOf(INSERT_ORDER, a.insert) - rankOf(INSERT_ORDER, b.insert)
        || cmpStr(a.name, b.name)
    );

    return { frames: sortedFrames, inserts: sortedInserts };
}
