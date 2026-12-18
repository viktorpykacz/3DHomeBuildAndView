// Układ jednorzędowej zabudowy kuchennej: dobór modułów szafek, urządzeń, blend, blatu i rzędu wiszącego.
// Czyste funkcje bez DOM i Three.js (testy: tests/kitchen.test.mjs).
//
// Ciąg biegnie wzdłuż jednej ściany od u = 0 do u = length (w metrach).

export const MODULES = [0.8, 0.6, 0.5, 0.45, 0.4, 0.3];

const STEP_MM = 50; // największy wspólny dzielnik szerokości z MODULES
const MODULES_MM = MODULES.map(m => Math.round(m * 1000));
const SINK_MM = 800, DISHWASHER_MM = 600, HOB_MM = 600, FRIDGE_MM = 600;
const BETWEEN_WET_HOB_MM = 400, AFTER_HOB_MM = 300, MIN_CABINET_MM = 300, MAX_FILLER_MM = 150;
const EPS = 1e-6;

const toM = mm => Math.round(mm) / 1000 || 0;
const formatMin = mm => (mm / 1000).toFixed(2).replace('.', ',');

/** Najmniejsza liczba szafek (a przy remisie najbardziej wyrównane szerokości) dla każdej wielokrotności 50 mm. */
function packSingleSlots(maxUnits) {
    const dp = new Array(maxUnits + 1).fill(null);
    dp[0] = { count: 0, sq: 0, mods: [] };
    for (let u = 1; u <= maxUnits; u++) {
        let best = null;
        for (const m of MODULES_MM) {
            const prev = dp[u - m / STEP_MM];
            if (!prev) continue;
            const count = prev.count + 1, sq = prev.sq + m * m;
            if (!best || count < best.count || (count === best.count && sq < best.sq)) {
                best = { count, sq, mods: [...prev.mods, m] };
            }
        }
        if (best) best.mods.sort((a, b) => b - a);
        dp[u] = best;
    }
    return dp;
}

/** Rozkład wolnej długości na odcinki między urządzeniami: minimalna reszta, potem najmniej szafek i równy podział. */
function allocateSlots(freeMm, minSlotsMm) {
    const maxUnits = Math.floor(freeMm / STEP_MM), dp = packSingleSlots(maxUnits);
    const mins = minSlotsMm.map(m => m / STEP_MM), k = mins.length;
    const minSuffix = mins.map((_, i) => mins.slice(i).reduce((a, b) => a + b, 0));

    for (let target = maxUnits; target >= minSuffix[0]; target--) {
        if (freeMm - target * STEP_MM > MAX_FILLER_MM * 2) break;
        let best = null;
        const picked = new Array(k);
        const search = (idx, left, count, spread) => {
            if (best && count > best.count) return;
            if (idx === k - 1) {
                const slot = dp[left];
                if (!slot || left < mins[idx]) return;
                const totalCount = count + slot.count, totalSpread = spread + left * left * 1e8 + slot.sq;
                picked[idx] = left;
                const priority = k === 3 ? picked[1] * 1e4 + picked[2] : picked[k - 1];
                if (!best || totalCount < best.count
                    || (totalCount === best.count && (totalSpread < best.spread
                        || (totalSpread === best.spread && priority > best.priority)))) {
                    best = { count: totalCount, spread: totalSpread, priority, units: [...picked] };
                }
                return;
            }
            const maxHere = left - minSuffix[idx + 1];
            for (let u = mins[idx]; u <= maxHere; u++) {
                const slot = dp[u];
                if (!slot) continue;
                picked[idx] = u;
                search(idx + 1, left - u, count + slot.count, spread + u * u * 1e8 + slot.sq);
            }
        };
        search(0, target, 0, 0);
        if (best) return { slotMods: best.units.map(u => dp[u].mods), remMm: freeMm - target * STEP_MM };
    }
    return null;
}

/**
 * Planuje zabudowę kuchenną wzdłuż odcinka ściany o długości `length` (m).
 * Zwraca { base, tall, wall, fillers, worktop, error? } ze współrzędnymi zaokrąglonymi do 1 mm.
 */
export function planKitchen(length, options = {}) {
    const opts = options || {};
    const hasSink = opts.sink ?? true;
    const hasDishwasher = opts.dishwasher ?? true;
    const hasHob = opts.hob ?? true;
    const fridge = opts.fridge ?? 'NONE';
    const hasFridge = fridge === 'START' || fridge === 'END';
    const hasWallCabinets = opts.wallCabinets ?? true;
    const hasHood = opts.hood ?? true;
    const gaps = opts.gaps ?? [];

    const fail = error => ({ base: [], tall: [], wall: [], fillers: [], worktop: null, error });

    const wet = [
        ...(hasSink ? [{ kind: 'SINK', widthMm: SINK_MM }] : []),
        ...(hasDishwasher ? [{ kind: 'DISHWASHER', widthMm: DISHWASHER_MM }] : [])
    ];
    const minSlotsMm = wet.length && hasHob ? [0, BETWEEN_WET_HOB_MM, AFTER_HOB_MM]
        : wet.length ? [0, 0]
        : hasHob ? [0, AFTER_HOB_MM]
        : [MIN_CABINET_MM];

    const tallMm = hasFridge ? FRIDGE_MM : 0;
    const devicesMm = wet.reduce((s, d) => s + d.widthMm, 0) + (hasHob ? HOB_MM : 0);
    const minMm = tallMm + devicesMm + minSlotsMm.reduce((s, m) => s + m, 0);
    const totalMm = Number.isFinite(length) ? Math.round(length * 1000) : -1;

    if (totalMm < minMm) return fail(`Za krótka ściana: potrzeba co najmniej ${formatMin(minMm)} m.`);

    const packed = allocateSlots(totalMm - tallMm - devicesMm, minSlotsMm);
    if (!packed) return fail(`Za krótka ściana: potrzeba co najmniej ${formatMin(minMm)} m.`);

    const toCabinets = mods => mods.map(widthMm => ({ kind: 'CABINET', widthMm }));
    const { slotMods, remMm } = packed;
    const items = wet.length && hasHob
        ? [...toCabinets(slotMods[0]), ...wet, ...toCabinets(slotMods[1]), { kind: 'HOB', widthMm: HOB_MM }, ...toCabinets(slotMods[2])]
        : wet.length ? [...toCabinets(slotMods[0]), ...wet, ...toCabinets(slotMods[1])]
        : hasHob ? [...toCabinets(slotMods[0]), { kind: 'HOB', widthMm: HOB_MM }, ...toCabinets(slotMods[1])]
        : [...toCabinets(slotMods[0])];

    // Wybór projektowy: jeden wąski moduł (0,30–0,45 m) stojący tuż przy płycie zamieniamy na szafkę
    // z szufladami ('DRAWERS'); w pierwszej kolejności za płytą, a jeśli tam stoi szersza szafka — przed płytą.
    const hobIdx = items.findIndex(it => it.kind === 'HOB');
    if (hobIdx !== -1) {
        const drawerIdx = [hobIdx + 1, hobIdx - 1].find(i =>
            items[i]?.kind === 'CABINET' && items[i].widthMm >= 300 && items[i].widthMm <= 450);
        if (drawerIdx !== undefined) items[drawerIdx].kind = 'DRAWERS';
    }

    const tallCanon = hasFridge ? [{ kind: 'FRIDGE', u0Mm: 0, widthMm: FRIDGE_MM }] : [];
    const zoneStartMm = tallMm, zoneEndMm = totalMm;
    const firstFillerMm = Math.floor(remMm / 2), lastFillerMm = remMm - firstFillerMm;

    const baseFillersCanon = [];
    if (firstFillerMm > 0) baseFillersCanon.push({ u0Mm: zoneStartMm, widthMm: firstFillerMm });
    let cursorMm = zoneStartMm + firstFillerMm;
    const baseCanon = items.map(({ kind, widthMm }) => {
        const entry = { kind, u0Mm: cursorMm, widthMm };
        cursorMm += widthMm;
        return entry;
    });
    if (lastFillerMm > 0) baseFillersCanon.push({ u0Mm: cursorMm, widthMm: lastFillerMm });

    const place = ({ u0Mm, widthMm, ...rest }) => ({
        ...rest,
        u0: toM(fridge === 'END' ? totalMm - u0Mm - widthMm : u0Mm),
        width: toM(widthMm)
    });

    const base = baseCanon.map(place).sort((a, b) => a.u0 - b.u0);
    const tall = tallCanon.map(place).sort((a, b) => a.u0 - b.u0);
    const baseFillers = baseFillersCanon.map(place).sort((a, b) => a.u0 - b.u0);
    const worktop = fridge === 'END'
        ? { u0: toM(totalMm - zoneEndMm), u1: toM(totalMm - zoneStartMm) }
        : { u0: toM(zoneStartMm), u1: toM(zoneEndMm) };

    const normGaps = gaps
        .map(({ u0, u1 }) => [Math.min(u0, u1), Math.max(u0, u1)])
        .filter(([g0, g1]) => Number.isFinite(g0) && Number.isFinite(g1) && g1 - g0 > EPS);
    const hitsGap = (u0, width) => normGaps.some(([g0, g1]) => Math.min(u0 + width, g1) - Math.max(u0, g0) > EPS);

    const wall = [];
    for (const b of base) {
        const isHood = b.kind === 'HOB' && hasHood;
        if (!isHood && !hasWallCabinets) continue;
        if (hitsGap(b.u0, b.width)) continue;
        wall.push({ kind: isHood ? 'HOOD' : 'CABINET', u0: b.u0, width: b.width });
    }

    const fillers = [];
    for (const f of baseFillers) {
        fillers.push({ row: 'BASE', u0: f.u0, width: f.width });
        const touchesWall = wall.some(w => Math.abs(w.u0 - (f.u0 + f.width)) < 1e-4 || Math.abs(w.u0 + w.width - f.u0) < 1e-4);
        if (hasWallCabinets && !hitsGap(f.u0, f.width) && touchesWall) {
            fillers.push({ row: 'WALL', u0: f.u0, width: f.width });
        }
    }

    return { base, tall, wall, fillers, worktop };
}
