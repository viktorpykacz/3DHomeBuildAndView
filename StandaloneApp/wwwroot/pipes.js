// Rodzaje rur i kanałów instalacyjnych, automatyczne trasy (gwiazda, drzewo ze spadkiem, wykop),
// przejścia przez przegrody oraz zestawienie rur i kształtek. Czyste funkcje bez DOM i Three.js (testy: tests/pipes.test.mjs).

import { routeCircuit } from './wiring.js';

export const PIPE_KINDS = {
    POWER_BURIED:       { name: 'Kabel ziemny zasilający',  material: 'kabel YKY 5×10', diameter: 20,   color: 0xd9730d, dash: [3, 1.2],   system: 'POWER' },
    GAS_BURIED:         { name: 'Przyłącze gazowe w ziemi', material: 'PE',             diameter: 32,   color: 0xd99b00, dash: [3, 1.2],   system: 'GAS' },
    GAS:                { name: 'Przewód gazowy',           material: 'stal',           diameter: 22,   color: 0xc98a00, dash: [],         system: 'GAS' },
    WATER_COLD:         { name: 'Woda zimna',               material: 'PEX',            diameter: 16,   color: 0x1c7ed6, dash: [],         system: 'WATER' },
    WATER_HOT:          { name: 'Woda ciepła',              material: 'PEX',            diameter: 16,   color: 0xe03131, dash: [],         system: 'WATER' },
    WATER_CIRC:         { name: 'Cyrkulacja c.w.u.',        material: 'PEX',            diameter: 16,   color: 0x2f9e44, dash: [2, 1],     system: 'WATER' },
    HEATING_SUPPLY:     { name: 'Zasilanie c.o.',           material: 'PEX',            diameter: 20,   color: 0xc2255c, dash: [],         system: 'HEATING' },
    HEATING_RETURN:     { name: 'Powrót c.o.',              material: 'PEX',            diameter: 20,   color: 0x3b5bdb, dash: [2.5, 1.2], system: 'HEATING' },
    SEWAGE_50:          { name: 'Kanalizacja 50 mm',        material: 'PVC',            diameter: 50,   color: 0x9c6644, dash: [],         system: 'SEWAGE' },
    SEWAGE_110:         { name: 'Kanalizacja 110 mm',       material: 'PVC',            diameter: 110,  color: 0x7f5539, dash: [],         system: 'SEWAGE' },
    SEWAGE_UNDER:       { name: 'Poziom pod posadzką',      material: 'PVC',            diameter: 160,  color: 0x5c3d2e, dash: [],         system: 'SEWAGE' },
    SEWAGE_BURIED:      { name: 'Przykanalik w ziemi',      material: 'PVC-U',          diameter: 160,  color: 0x5c3d2e, dash: [3, 1.2],   system: 'SEWAGE' },
    WATER_BURIED:       { name: 'Przyłącze wody w ziemi',   material: 'PE',             diameter: 32,   color: 0x1864ab, dash: [3, 1.2],   system: 'WATER' },
    CONDENSATE:         { name: 'Odpływ skroplin',          material: 'PVC',            diameter: 32,   color: 0x6c757d, dash: [1.5, 1],   system: 'SEWAGE' },
    DUCT_SUPPLY:        { name: 'Kanał nawiewny',           material: 'PE karbowany',   diameter: 90,   color: 0x0c8599, dash: [],         system: 'VENT' },
    DUCT_EXHAUST:       { name: 'Kanał wywiewny',           material: 'PE karbowany',   diameter: 90,   color: 0x099268, dash: [3, 1.2],   system: 'VENT' },
    DUCT_MAIN_SUPPLY:   { name: 'Kanał główny nawiewu',      material: 'spiro izolowany', diameter: 160, color: 0x0b7285, dash: [],         system: 'VENT' },
    DUCT_MAIN_EXHAUST:  { name: 'Kanał główny wywiewu',      material: 'spiro izolowany', diameter: 160, color: 0x087f5b, dash: [3, 1.2],   system: 'VENT' },
    DUCT_INTAKE:        { name: 'Kanał z czerpni',           material: 'spiro izolowany', diameter: 160, color: 0x1971c2, dash: [],         system: 'VENT' },
    DUCT_OUTLET:        { name: 'Kanał do wyrzutni',         material: 'spiro izolowany', diameter: 160, color: 0x495057, dash: [],         system: 'VENT' },
    AC_CABLE:           { name: 'Przewód komunikacyjny klimatyzacji', material: 'kabel 4×1,5', diameter: 8, color: 0x495057, dash: [0.6, 0.6], system: 'AIRCON' },
    SPEAKER_15:         { name: 'Przewód głośnikowy 2×1,5',   material: 'OFC 2×1,5',     diameter: 6,  color: 0xc92a6d, dash: [],         system: 'AUDIO' },
    SPEAKER_25:         { name: 'Przewód głośnikowy 2×2,5',   material: 'OFC 2×2,5',     diameter: 7,  color: 0xa61e4d, dash: [],         system: 'AUDIO' },
    SPEAKER_40:         { name: 'Przewód głośnikowy 2×4',     material: 'OFC 2×4',       diameter: 9,  color: 0x862e9c, dash: [],         system: 'AUDIO' },
    SUB_CABLE:          { name: 'Przewód do subwoofera',      material: 'koncentryczny RG-6', diameter: 7, color: 0x5f3dc4, dash: [2, 1],  system: 'AUDIO' },
    HDMI:               { name: 'HDMI w peszlu Ø40',          material: 'HDMI + peszel 40', diameter: 40, color: 0x212529, dash: [3, 1],   system: 'AUDIO' },
    AUDIO_LAN:          { name: 'Sieć do sprzętu audio',      material: 'U/UTP kat. 6',   diameter: 6,  color: 0x1864ab, dash: [0.8, 0.8], system: 'AUDIO' },
    REFRIGERANT_LIQUID: { name: 'Chłodnicza cieczowa',      material: 'miedź',          diameter: 6.35, color: 0x15aabf, dash: [],         system: 'AIRCON' },
    REFRIGERANT_GAS:    { name: 'Chłodnicza gazowa',        material: 'miedź',          diameter: 9.52, color: 0x1098ad, dash: [2.5, 1],   system: 'AIRCON' }
};

const EPS = 1e-6;
const KIND_KEYS = Object.keys(PIPE_KINDS);

const round = v => Math.round(v * 1000) / 1000 + 0; // + 0 zamienia -0 na 0
const cmpId = (a, b) => String(a).localeCompare(String(b), 'pl', { numeric: true }) || (String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0);
const byId = (a, b) => cmpId(a.id, b.id);
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const lengthOf = path => path.slice(1).reduce((sum, p, i) => sum + distance(path[i], p), 0);

/** Łamana z punktami zaokrąglonymi do mm, bez duplikatów i punktów w środku prostego odcinka. */
function simplify(path) {
    const out = [];
    for (const q of path) {
        const p = [round(q[0]), round(q[1]), round(q[2])];
        if (out.length && distance(out.at(-1), p) < EPS) continue;
        if (out.length > 1) {
            const a = out.at(-2), b = out.at(-1);
            if (Math.abs(distance(a, b) + distance(b, p) - distance(a, p)) < 1e-9) out.pop();
        }
        out.push(p);
    }
    return out;
}

/** Łączy współliniowe odcinki tego samego zwrotu bez zaokrąglania współrzędnych pośrednich. */
function mergeCollinear(path) {
    const out = [];
    for (const q of path) {
        const p = [q[0], q[1], q[2]];
        if (out.length && distance(out.at(-1), p) < EPS) continue;
        if (out.length > 1) {
            const a = out.at(-2), b = out.at(-1);
            if (Math.abs(distance(a, b) + distance(b, p) - distance(a, p)) < 1e-9) out.pop();
        }
        out.push(p);
    }
    return out;
}

/**
 * Układ gwiazdowy: osobny przewód od `source` do każdego z `targets` ({ id, x, y, z, wallId? }).
 * Dla `WALL` prowadzi w ścianach przez `routeCircuit`, dla `FLOOR`/`CEILING` w poziomie 0 lub `height` przez `waypoints[id]`.
 */
export function routeStar({ walls = [], height = 2.7, source, targets = [], via = 'FLOOR', waypoints = {} } = {}) {
    const ordered = [...targets].sort(byId);
    if (!source) return { runs: [], unreached: ordered.map(t => t.id) };
    if (via === 'WALL') {
        const routed = routeCircuit({ walls, height, source, points: ordered, via: 'WALL', star: true });
        return { runs: routed.routes, unreached: routed.unreached };
    }
    const level = via === 'CEILING' ? height : 0;
    const sy = source.y ?? level;
    const runs = ordered.map(target => {
        const ty = target.y ?? level;
        const stops = [...(waypoints?.[target.id] || []), target];
        const raw = [[source.x, sy, source.z], [source.x, level, source.z]];
        let cz = source.z;
        for (const stop of stops) {
            raw.push([stop.x, level, cz], [stop.x, level, stop.z]);
            cz = stop.z;
        }
        raw.push([target.x, ty, target.z]);
        const path = simplify(raw);
        return { from: source.id, to: target.id, path, length: round(lengthOf(path)) };
    });
    return { runs, unreached: [] };
}

/** Porównanie dwóch kandydatów przyłączenia do sieci w `routeTree`. */
function betterAttach(a, b) {
    if (Math.abs(a.gap - b.gap) > 1e-9) return a.gap < b.gap;
    if (a.isOutlet !== b.isOutlet) return a.isOutlet;
    if (Math.abs(a.distToOutlet - b.distToOutlet) > 1e-9) return a.distToOutlet < b.distToOutlet;
    const idCmp = cmpId(a.to, b.to);
    if (idCmp !== 0) return idCmp < 0;
    if (Math.abs(a.x - b.x) > 1e-9) return a.x < b.x;
    return a.z < b.z - 1e-9;
}

/**
 * Drzewo odpływowe w płaszczyźnie `level`: cele dołączają kolejno od najbliższego (|dx|+|dz|)
 * do najbliższego punktu na dowolnym odcinku już poprowadzonej sieci (albo do `outlet`, gdy pusta).
 */
export function routeTree({ outlet, targets = [], level = 0, waypoints = {} } = {}) {
    if (!outlet || !targets.length) return { runs: [], tees: [] };
    const waiting = [...targets].sort(byId);
    const ox = round(outlet.x), oz = round(outlet.z), ly = round(level);
    const segments = [];
    const runs = [], tees = [];

    const nearestAttach = (px, pz) => {
        let best = { x: ox, z: oz, to: outlet.id, isOutlet: true, gap: Math.abs(px - ox) + Math.abs(pz - oz), distToOutlet: 0 };
        for (const seg of segments) {
            const minX = Math.min(seg.ax, seg.bx), maxX = Math.max(seg.ax, seg.bx);
            const minZ = Math.min(seg.az, seg.bz), maxZ = Math.max(seg.az, seg.bz);
            const qx = round(Math.max(minX, Math.min(maxX, px)));
            const qz = round(Math.max(minZ, Math.min(maxZ, pz)));
            const cand = {
                x: qx, z: qz, to: seg.ownerId, isOutlet: false,
                gap: Math.abs(px - qx) + Math.abs(pz - qz),
                distToOutlet: seg.distB + Math.hypot(qx - seg.bx, qz - seg.bz)
            };
            if (betterAttach(cand, best)) best = cand;
        }
        return best;
    };

    while (waiting.length) {
        let choice = null;
        for (const target of waiting) {
            const wps = waypoints?.[target.id] || [];
            let prefix = 0, cx = target.x, cz = target.z;
            for (const wp of wps) {
                prefix += Math.abs(wp.x - cx) + Math.abs(wp.z - cz);
                cx = wp.x;
                cz = wp.z;
            }
            const attach = nearestAttach(cx, cz);
            const totalGap = prefix + attach.gap;
            if (!choice || totalGap < choice.totalGap - 1e-9) {
                choice = { target, wps, attach, totalGap };
            }
        }

        const { target, wps, attach } = choice;
        waiting.splice(waiting.indexOf(target), 1);

        const planar = [[target.x, ly, target.z]];
        let cz = target.z;
        for (const stop of [...wps, attach]) {
            planar.push([stop.x, ly, cz], [stop.x, ly, stop.z]);
            cz = stop.z;
        }
        const horiz = simplify(planar);
        let acc = attach.distToOutlet;
        for (let i = horiz.length - 1; i >= 1; i--) {
            const a = horiz[i - 1], b = horiz[i];
            segments.push({ ax: a[0], az: a[2], bx: b[0], bz: b[2], ownerId: target.id, distB: acc });
            acc += Math.hypot(a[0] - b[0], a[2] - b[2]);
        }

        const ty = target.y ?? level;
        const path = simplify([[target.x, ty, target.z], ...horiz]);
        runs.push({ from: target.id, to: attach.to, path, length: round(lengthOf(path)) });
        if (!attach.isOutlet) tees.push([attach.x, ly, attach.z]);
    }

    return { runs, tees };
}

/**
 * Nadaje poziomym odcinkom przebiegów z `routeTree` wznios `slope` (m/m) od odpływu (`outletY`) w górę sieci,
 * zachowując wspólną rzędną w trójnikach i skracając piony przy przyborach.
 */
export function applySlope(runs = [], { slope = 0.02, outletY } = {}) {
    if (!runs.length) return [];
    const byFrom = new Map(runs.map(r => [r.from, r]));
    const rootRun = runs.find(r => !byFrom.has(r.to)) || runs[0];
    const baseY = outletY ?? rootRun.path.at(-1)?.[1] ?? 0;
    const memo = new Map(), visiting = new Set();

    const analyze = run => {
        if (memo.has(run)) return memo.get(run);
        const { path } = run;
        const hasDrop = path.length >= 2 && Math.hypot(path[0][0] - path[1][0], path[0][2] - path[1][2]) < EPS;
        const startIdx = hasDrop ? 1 : 0;
        const horiz = path.slice(startIdx);

        let baseDist = 0;
        const parent = byFrom.get(run.to);
        if (parent && horiz.length && !visiting.has(run)) {
            visiting.add(run);
            const pInfo = analyze(parent);
            visiting.delete(run);
            const [tx, , tz] = horiz.at(-1);
            if (pInfo.horiz.length === 1) {
                const h0 = pInfo.horiz[0];
                baseDist = pInfo.dists[0] + Math.hypot(tx - h0[0], tz - h0[2]);
            } else if (pInfo.horiz.length >= 2) {
                let bestErr = Infinity;
                for (let k = 0; k < pInfo.horiz.length - 1; k++) {
                    const a = pInfo.horiz[k], b = pInfo.horiz[k + 1];
                    const dx = b[0] - a[0], dz = b[2] - a[2], l2 = dx * dx + dz * dz;
                    const t = l2 > 1e-12 ? Math.max(0, Math.min(1, ((tx - a[0]) * dx + (tz - a[2]) * dz) / l2)) : 0;
                    const qx = a[0] + dx * t, qz = a[2] + dz * t;
                    const err = Math.hypot(tx - qx, tz - qz);
                    const candDist = pInfo.dists[k + 1] + Math.hypot(qx - b[0], qz - b[2]);
                    if (err < bestErr - EPS || (Math.abs(err - bestErr) <= EPS && candDist < baseDist)) {
                        bestErr = err;
                        baseDist = candDist;
                    }
                }
            }
        }

        const dists = new Array(horiz.length).fill(0);
        if (horiz.length) {
            dists[horiz.length - 1] = baseDist;
            for (let i = horiz.length - 2; i >= 0; i--) {
                dists[i] = dists[i + 1] + Math.hypot(horiz[i][0] - horiz[i + 1][0], horiz[i][2] - horiz[i + 1][2]);
            }
        }
        const info = { hasDrop, horiz, dists };
        memo.set(run, info);
        return info;
    };

    return runs.map(run => {
        const { hasDrop, horiz, dists } = analyze(run);
        const sloped = horiz.map((p, i) => [round(p[0]), round(baseY + slope * dists[i]), round(p[2])]);
        const raw = hasDrop ? [[round(run.path[0][0]), round(run.path[0][1]), round(run.path[0][2])], ...sloped] : sloped;
        const path = [];
        for (const p of raw) {
            if (!path.length || distance(path.at(-1), p) >= EPS) path.push(p);
        }
        if (!path.length && raw.length) path.push(raw[0]);
        return { ...run, path, length: round(lengthOf(path)) };
    });
}

/**
 * Trasa w wykopie przez `points` [{ x, z }] na głębokości `depth` pod terenem `groundAt(x, z)`,
 * próbkowana co najwyżej co `step` m z zachowaniem narożników, wraz z taśmą ostrzegawczą 0,3 m wyżej.
 */
export function trenchRun({ points = [], depth = 0.8, groundAt = () => 0, step = 1 } = {}) {
    if (!points.length) return { path: [], length: 0, tape: [] };
    const maxStep = Math.max(1e-3, Number(step) || 1);
    const at = (x, z) => [round(x), round(groundAt(x, z) - depth), round(z)];
    const path = [at(points[0].x, points[0].z)];

    for (let i = 0; i < points.length - 1; i++) {
        const a = points[i], b = points[i + 1];
        const span = Math.hypot(b.x - a.x, b.z - a.z);
        if (span < 1e-9) continue;
        const parts = Math.max(1, Math.ceil(span / maxStep - 1e-9));
        for (let k = 1; k <= parts; k++) {
            const t = k / parts;
            path.push(at(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t));
        }
    }

    const tape = path.map(([x, y, z]) => [x, round(y + 0.3), z]);
    return { path, length: round(lengthOf(path)), tape };
}

/**
 * Przejścia łamanej przez osie ścian (y w zakresie [low, height], low < 0 przy niższej podłodze) oraz pionowe przebicia podłogi (y = 0) i stropu (y = height).
 */
export function penetrations(path = [], walls = [], height = 2.7, low = 0) {
    const pts = mergeCollinear(path);
    if (pts.length < 2) return [];
    const orderedWalls = [...walls].sort(byId);
    const hasHeight = Number.isFinite(height);
    const kindOrder = { FLOOR: 0, CEILING: 1, WALL: 2 };
    const out = [];

    for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1];
        const rx = b[0] - a[0], ry = b[1] - a[1], rz = b[2] - a[2];
        const planarLen = Math.hypot(rx, rz);
        const hits = [];

        if (planarLen <= EPS) {
            if (Math.min(a[1], b[1]) < -EPS && Math.max(a[1], b[1]) > EPS) {
                hits.push({ t: (0 - a[1]) / ry, item: { kind: 'FLOOR', at: [round(a[0]), 0, round(a[2])] } });
            }
            if (hasHeight && Math.min(a[1], b[1]) < height - EPS && Math.max(a[1], b[1]) > height + EPS) {
                hits.push({ t: (height - a[1]) / ry, item: { kind: 'CEILING', at: [round(a[0]), round(height), round(a[2])] } });
            }
        } else {
            for (const wall of orderedWalls) {
                const sx = wall.start.x, sz = wall.start.z;
                const wx = wall.end.x - sx, wz = wall.end.z - sz, wLen = Math.hypot(wx, wz);
                if (wLen <= EPS) continue;
                const cross = rx * wz - rz * wx;
                if (Math.abs(cross) <= EPS * planarLen * wLen) continue;
                const dx = sx - a[0], dz = sz - a[2];
                const t = (dx * wz - dz * wx) / cross;
                const u = (dx * rz - dz * rx) / cross;
                const perpScale = Math.abs(cross) / wLen, epsU = EPS / wLen;
                if (t <= 0 || t >= 1 || t * perpScale <= EPS || (1 - t) * perpScale <= EPS || u < -epsU || u > 1 + epsU) continue;
                const py = a[1] + ry * t;
                if (py < low - EPS || (hasHeight && py > height + EPS)) continue;
                hits.push({
                    t,
                    item: { kind: 'WALL', wallId: wall.id, at: [round(a[0] + rx * t), round(py), round(a[2] + rz * t)] }
                });
            }
        }

        hits.sort((p, q) => (Math.abs(p.t - q.t) > 1e-9 ? p.t - q.t : kindOrder[p.item.kind] - kindOrder[q.item.kind] || cmpId(p.item.wallId || '', q.item.wallId || '')));
        for (const h of hits) out.push(h.item);
    }

    return out;
}

/** Liczba kolan (zmian kierunku w łamanych o kąt > 1°) oraz trójników. */
export function fittings(runs = [], tees = []) {
    let elbows = 0;
    for (const run of runs) {
        const pts = Array.isArray(run) ? run : run?.path || [];
        const clean = [];
        for (const p of pts) {
            if (!clean.length || distance(clean.at(-1), p) > 1e-9) clean.push(p);
        }
        for (let i = 1; i < clean.length - 1; i++) {
            const a = clean[i - 1], b = clean[i], c = clean[i + 1];
            const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
            const vx = c[0] - b[0], vy = c[1] - b[1], vz = c[2] - b[2];
            const sin = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
            const cos = ux * vx + uy * vy + uz * vz;
            const angleDeg = Math.atan2(sin, cos) * 180 / Math.PI;
            if (angleDeg > 1 + 1e-9) elbows++;
        }
    }
    const teeCount = Array.isArray(tees) ? tees.length : Number(tees) || 0;
    return { elbows, tees: teeCount };
}

/**
 * Zestawienie rur i kształtek zgrupowane po rodzaju i średnicy z zapasem długości `reserve`,
 * ułożone w kolejności kluczy `PIPE_KINDS`, a wewnątrz rodzaju rosnąco po średnicy.
 */
export function pipeSchedule(items = [], { reserve = 0.1 } = {}) {
    const groups = new Map();
    for (const item of items) {
        if (!item) continue;
        const def = PIPE_KINDS[item.kind] || { name: String(item.kind), material: '', diameter: 0 };
        const diameter = round(item.diameter ?? def.diameter);
        const runs = item.runs || [];
        const rawLength = runs.reduce((sum, r) => sum + (Number.isFinite(r?.length) ? r.length : lengthOf(Array.isArray(r) ? r : r?.path || [])), 0);
        const counts = fittings(runs, item.tees ?? []);
        if (rawLength <= 0 && counts.elbows === 0 && counts.tees === 0) continue;
        const key = `${item.kind}|${diameter}`;
        const group = groups.get(key) || {
            kind: item.kind, name: def.name, material: def.material, diameter,
            rawLength: 0, elbows: 0, tees: 0
        };
        group.rawLength += rawLength;
        group.elbows += counts.elbows;
        group.tees += counts.tees;
        groups.set(key, group);
    }

    const orderOf = kind => {
        const idx = KIND_KEYS.indexOf(kind);
        return idx >= 0 ? idx : KIND_KEYS.length;
    };

    return [...groups.values()]
        .sort((a, b) => orderOf(a.kind) - orderOf(b.kind) || cmpId(a.kind, b.kind) || a.diameter - b.diameter)
        .map(({ rawLength, ...row }) => ({
            kind: row.kind,
            name: row.name,
            material: row.material,
            diameter: row.diameter,
            length: round(rawLength * (1 + reserve)),
            elbows: row.elbows,
            tees: row.tees
        }));
}
