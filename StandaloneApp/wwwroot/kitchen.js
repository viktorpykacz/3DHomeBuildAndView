// Układ zabudowy kuchennej (jednorzędowej, w kształcie L i U, wyspy): dobór modułów szafek, urządzeń, blend, blatu
// i rzędu wiszącego, a gdy ściana jest za krótka, najbliższy układ, który się mieści.
// Czyste funkcje bez DOM i Three.js (testy: tests/kitchen.test.mjs).

export const MODULES = [0.8, 0.6, 0.5, 0.45, 0.4, 0.3];

const STEP_MM = 50; // największy wspólny dzielnik szerokości z MODULES
const MODULES_MM = MODULES.map(m => Math.round(m * 1000));
const SINK_MM = 800, DISHWASHER_MM = 600, HOB_MM = 600, TALL_MM = 600;
const CORNER_MM = 900, CORNER_ZONE_B_MM = 600, CORNER_WALL_MM = 600, WALL_DEPTH_MM = 350;
const BETWEEN_WET_HOB_MM = 400, AFTER_HOB_MM = 300, AFTER_WET_CORNER_MM = 300;
const MIN_CABINET_MM = 300, MAX_FILLER_MM = 150;
const EPS = 1e-6;

const toM = mm => Math.round(mm) / 1000 || 0;
const formatMin = mm => (mm / 1000).toFixed(2).replace('.', ',');
/** Punkt na licu ściany: najbliższy znacznik { u, name } w zasięgu `reach` (m), a poza nimi co 1 cm. */
export function snapPoint(u, marks, reach) {
    const near = marks.filter(m => Math.abs(m.u - u) < reach).sort((a, b) => Math.abs(a.u - u) - Math.abs(b.u - u))[0];
    return near ? { u: near.u, name: near.name } : { u: Math.round(u * 100) / 100, name: '' };
}

/** Prosty odcinek lica wokół u: stykające się kawałki ścian (spans) do najbliższych ścian w poprzek (barriers) albo null. */
export function wallReach(u, spans, barriers) {
    let from = Infinity, to = -Infinity;
    for (const [a, b] of [...spans].sort((p, q) => p[0] - q[0])) {
        if (a > to + 0.02) { if (u >= from && u <= to) break; [from, to] = [a, b]; } else to = Math.max(to, b);
    }
    if (u < from - EPS || u > to + EPS) return null;
    const out = { from, to, fromCorner: false, toCorner: false };
    for (const [a, b] of barriers) {
        if ((a + b) / 2 < u) { if (b > out.from) { out.from = b; out.fromCorner = true; } } else if (a < out.to) { out.to = a; out.toCorner = true; }
    }
    return out;
}

const emptyRun = () => ({ base: [], tall: [], wall: [], fillers: [], worktop: null });
const toCabinets = mods => mods.map(widthMm => ({ kind: 'CABINET', widthMm }));
const toMetric = ({ u0Mm, widthMm, ...rest }) => ({ ...rest, u0: toM(u0Mm), width: toM(widthMm) });

/** Zmywarka: true to 60 cm, liczba to szerokość w metrach (0,45). */
const dishwasherMm = value => Number.isFinite(value) ? Math.round(value * 1000) : DISHWASHER_MM;
/** Słupki od wolnego końca ściany do blatu; samo `fridge` to sama lodówka. */
const tallUnits = opts => Array.isArray(opts.tall) ? opts.tall : ['FRIDGE'];
/** Blendy ostatniego ramienia [przy narożniku, na wolnym końcu]. */
const lastArmFillers = (opts, remMm) => opts.fillerAt === 'CORNER' ? [remMm, 0] : [0, remMm];
/** Rząd pod sufitem: szafka nad każdą wiszącą i nad każdym słupkiem (isDeep: na całą głębokość). */
const withTop = (run, isOn) => !isOn ? run : { ...run, top: [
    ...run.tall.map(t => ({ kind: 'CABINET', u0: t.u0, width: t.width, isDeep: true })),
    ...run.wall.map(w => ({ kind: w.kind === 'HOOD' ? 'CABINET' : w.kind, u0: w.u0, width: w.width })),
    ...run.fillers.filter(f => f.row === 'WALL').map(f => ({ kind: 'FILLER', u0: f.u0, width: f.width }))
].sort((a, b) => a.u0 - b.u0) };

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
function allocateSlots(freeMm, minSlotsMm, maxRemMm = MAX_FILLER_MM * 2) {
    const maxUnits = Math.floor(freeMm / STEP_MM), dp = packSingleSlots(maxUnits);
    const mins = minSlotsMm.map(m => m / STEP_MM), k = mins.length;
    const minSuffix = mins.map((_, i) => mins.slice(i).reduce((a, b) => a + b, 0));

    for (let target = maxUnits; target >= minSuffix[0]; target--) {
        if (freeMm - target * STEP_MM > maxRemMm) break;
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

/** Jeden wąski moduł (0,30–0,45 m) stojący tuż przy płycie zamieniamy na szafkę z szufladami ('DRAWERS'). */
function promoteDrawersNearHob(items) {
    const hobIdx = items.findIndex(it => it.kind === 'HOB');
    if (hobIdx === -1) return;
    const drawerIdx = [hobIdx + 1, hobIdx - 1].find(i =>
        items[i]?.kind === 'CABINET' && items[i].widthMm >= 300 && items[i].widthMm <= 450);
    if (drawerIdx !== undefined) items[drawerIdx].kind = 'DRAWERS';
}

/** Układa elementy dolne i blendy na krańcach strefy dolnej (w mm). */
function placeZoneItems(items, zoneStartMm, firstFillerMm, lastFillerMm) {
    const baseFillersMm = [];
    if (firstFillerMm > 0) baseFillersMm.push({ u0Mm: zoneStartMm, widthMm: firstFillerMm });
    let cursorMm = zoneStartMm + firstFillerMm;
    const baseMm = items.map(({ kind, widthMm }) => {
        const entry = { kind, u0Mm: cursorMm, widthMm };
        cursorMm += widthMm;
        return entry;
    });
    if (lastFillerMm > 0) baseFillersMm.push({ u0Mm: cursorMm, widthMm: lastFillerMm });
    return { baseMm, baseFillersMm, zoneEndMm: cursorMm + lastFillerMm };
}

/** Buduje rząd szafek wiszących oraz listę blend (dolnych i wiszących) z uwzględnieniem przerw (gaps). */
function buildWallAndFillers(base, baseFillers, { hasWallCabinets, hasHood, gaps, hasCorner = false, isAfterCorner = false }) {
    const normGaps = (gaps || [])
        .map(({ u0, u1 }) => [Math.min(u0, u1), Math.max(u0, u1)])
        .filter(([g0, g1]) => Number.isFinite(g0) && Number.isFinite(g1) && g1 - g0 > EPS);
    const hitsGap = (u0, width) => normGaps.some(([g0, g1]) => Math.min(u0 + width, g1) - Math.max(u0, g0) > EPS);

    const wall = [];
    for (const b of base) {
        const isCorner = b.kind === 'CORNER';
        const isWide = isCorner && hasCorner && !hitsGap(b.u0, b.width); // narożna wisząca nad całą dolną
        const width = isCorner && !isWide ? toM(CORNER_WALL_MM) : b.width;
        const u0 = isCorner && !isWide ? toM(Math.round((b.u0 + b.width) * 1000) - CORNER_WALL_MM) : b.u0;
        const isHood = !isCorner && b.kind === 'HOB' && hasHood;
        if (!isHood && !hasWallCabinets) continue;
        if (hitsGap(u0, width)) continue;
        wall.push({ kind: isHood ? 'HOOD' : isWide ? 'CORNER' : 'CABINET', u0, width });
    }
    // Za rogiem: półki od lica szafek sąsiedniej ściany do pierwszej wiszącej
    const first = toM(WALL_DEPTH_MM), space = toM(CORNER_ZONE_B_MM - WALL_DEPTH_MM);
    if (isAfterCorner && hasCorner && hasWallCabinets && wall.length && Math.abs(wall[0].u0 - toM(CORNER_ZONE_B_MM)) < 1e-4 && !hitsGap(first, space)) wall.unshift({ kind: 'SHELF', u0: first, width: space });

    const fillers = [];
    for (const f of baseFillers) {
        fillers.push({ row: 'BASE', u0: f.u0, width: f.width });
        const touchesWall = wall.some(w => Math.abs(w.u0 - (f.u0 + f.width)) < 1e-4 || Math.abs(w.u0 + w.width - f.u0) < 1e-4);
        // Nad blendą przy szafce narożnej wisi blenda tylko między dwiema szafkami
        const end = f.u0 + f.width, isLoose = base.some(b => b.kind === 'CORNER' && Math.abs(b.u0 - end) < 1e-4) && !wall.some(w => Math.abs(w.u0 - end) < 1e-4);
        if (hasWallCabinets && !hitsGap(f.u0, f.width) && touchesWall && !isLoose) {
            fillers.push({ row: 'WALL', u0: f.u0, width: f.width });
        }
    }
    return { wall, fillers };
}

/**
 * Planuje zabudowę kuchenną wzdłuż odcinka ściany o długości `length` (m).
 * `fillerAt`: 'START' albo 'END' oddaje całą resztę blendzie na tym końcu, żeby drugi stał dokładnie na swoim miejscu; bez niego po połowie.
 * Zwraca { base, tall, wall, fillers, worktop, error? } ze współrzędnymi zaokrąglonymi do 1 mm.
 */
export function planKitchen(length, options = {}) {
    const opts = options || {};
    const hasSink = opts.sink ?? true;
    const hasDishwasher = !!(opts.dishwasher ?? true);
    const hasHob = opts.hob ?? true;
    const fridge = opts.fridge ?? 'NONE';
    const hasFridge = fridge === 'START' || fridge === 'END';
    const hasWallCabinets = opts.wallCabinets ?? true;
    const hasHood = opts.hood ?? true;
    const gaps = opts.gaps ?? [];

    const fail = error => ({ ...emptyRun(), error });

    const wet = [
        ...(hasSink ? [{ kind: 'SINK', widthMm: SINK_MM }] : []),
        ...(hasDishwasher ? [{ kind: 'DISHWASHER', widthMm: dishwasherMm(opts.dishwasher) }] : [])
    ];
    const minSlotsMm = wet.length && hasHob ? [0, BETWEEN_WET_HOB_MM, AFTER_HOB_MM]
        : wet.length ? [0, 0]
        : hasHob ? [0, AFTER_HOB_MM]
        : [MIN_CABINET_MM];

    const units = hasFridge ? tallUnits(opts) : [], tallMm = units.length * TALL_MM;
    const devicesMm = wet.reduce((s, d) => s + d.widthMm, 0) + (hasHob ? HOB_MM : 0);
    const minMm = tallMm + devicesMm + minSlotsMm.reduce((s, m) => s + m, 0);
    const totalMm = Number.isFinite(length) ? Math.round(length * 1000) : -1;

    if (totalMm < minMm) return fail(`Za krótka ściana: potrzeba co najmniej ${formatMin(minMm)} m.`);

    const packed = allocateSlots(totalMm - tallMm - devicesMm, minSlotsMm, MAX_FILLER_MM * 2);
    if (!packed) return fail(`Za krótka ściana: potrzeba co najmniej ${formatMin(minMm)} m.`);

    const { slotMods, remMm } = packed;
    const items = wet.length && hasHob
        ? [...toCabinets(slotMods[0]), ...wet, ...toCabinets(slotMods[1]), { kind: 'HOB', widthMm: HOB_MM }, ...toCabinets(slotMods[2])]
        : wet.length ? [...toCabinets(slotMods[0]), ...wet, ...toCabinets(slotMods[1])]
        : hasHob ? [...toCabinets(slotMods[0]), { kind: 'HOB', widthMm: HOB_MM }, ...toCabinets(slotMods[1])]
        : [...toCabinets(slotMods[0])];

    promoteDrawersNearHob(items);

    const tallCanon = units.map((kind, i) => ({ kind, u0Mm: i * TALL_MM, widthMm: TALL_MM }));
    const zoneStartMm = tallMm, zoneEndMm = totalMm;
    const firstFillerMm = !opts.fillerAt ? Math.floor(remMm / 2) : (opts.fillerAt === 'START') !== (fridge === 'END') ? remMm : 0, lastFillerMm = remMm - firstFillerMm;
    const { baseMm: baseCanon, baseFillersMm: baseFillersCanon } = placeZoneItems(items, zoneStartMm, firstFillerMm, lastFillerMm);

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

    const { wall, fillers } = buildWallAndFillers(base, baseFillers, { hasWallCabinets, hasHood, gaps });
    return withTop({ base, tall, wall, fillers, worktop }, opts.topRow);
}

/**
 * Planuje zabudowę kuchenną w kształcie L na dwóch ścianach stykających się w narożniku wewnętrznym:
 * ramię A od wolnego końca (u = 0) do narożnika (u = lengthA), ramię B od narożnika (u = 0) do wolnego końca (u = lengthB).
 * `fillerAt`: 'CORNER' stawia blendę ostatniego ramienia przy narożniku zamiast na wolnym końcu.
 * Zwraca { a, b, error? }.
 */
export function planKitchenL(lengthA, lengthB, options = {}) {
    const opts = options || {};
    const hasSink = opts.sink ?? true;
    const hasDishwasher = !!(opts.dishwasher ?? true);
    const hasHob = opts.hob ?? true;
    const fridge = opts.fridge ?? 'NONE';
    const hasWallCabinets = opts.wallCabinets ?? true;
    const hasHood = opts.hood ?? true;
    const gapsA = opts.gapsA ?? [];
    const gapsB = opts.gapsB ?? [];

    const fail = error => ({ a: emptyRun(), b: emptyRun(), error });

    // Ramię A: słupek (opcjonalnie na u = 0), zmywarka + zlew, >= 0,30 m, blenda i szafka CORNER (0,90 m); na wolnym końcu jest wskazany początek
    const unitsA = fridge === 'A' ? tallUnits(opts) : [], tallAMm = unitsA.length * TALL_MM, hasCorner = !!opts.wallCorner;
    const wetA = [
        ...(hasDishwasher ? [{ kind: 'DISHWASHER', widthMm: dishwasherMm(opts.dishwasher) }] : []),
        ...(hasSink ? [{ kind: 'SINK', widthMm: SINK_MM }] : [])
    ];
    const minSlotsAMm = wetA.length ? [0, AFTER_WET_CORNER_MM] : [MIN_CABINET_MM];
    const devicesAMm = wetA.reduce((s, d) => s + d.widthMm, 0);
    const fixedAMm = tallAMm + devicesAMm + CORNER_MM;
    const minAMm = fixedAMm + minSlotsAMm.reduce((s, m) => s + m, 0);
    const totalAMm = Number.isFinite(lengthA) ? Math.round(lengthA * 1000) : -1;

    if (totalAMm < minAMm) return fail(`Za krótka ściana A: potrzeba co najmniej ${formatMin(minAMm)} m.`);

    // Ramię B: strefa narożna (0,60 m), >= 0,40 m do płyty, płyta, >= 0,30 m za płytą, blenda i słupek (opcjonalnie na końcu)
    const unitsB = fridge === 'B' ? [...tallUnits(opts)].reverse() : [], tallBMm = unitsB.length * TALL_MM;
    const devicesBMm = hasHob ? HOB_MM : 0;
    const minSlotsBMm = hasHob ? [BETWEEN_WET_HOB_MM, AFTER_HOB_MM] : [MIN_CABINET_MM];
    const fixedBMm = CORNER_ZONE_B_MM + tallBMm + devicesBMm;
    const minBMm = fixedBMm + minSlotsBMm.reduce((s, m) => s + m, 0);
    const totalBMm = Number.isFinite(lengthB) ? Math.round(lengthB * 1000) : -1;

    if (totalBMm < minBMm) return fail(`Za krótka ściana B: potrzeba co najmniej ${formatMin(minBMm)} m.`);

    const packedA = allocateSlots(totalAMm - fixedAMm, minSlotsAMm, MAX_FILLER_MM);
    if (!packedA) return fail(`Za krótka ściana A: potrzeba co najmniej ${formatMin(minAMm)} m.`);

    const packedB = allocateSlots(totalBMm - fixedBMm, minSlotsBMm, MAX_FILLER_MM);
    if (!packedB) return fail(`Za krótka ściana B: potrzeba co najmniej ${formatMin(minBMm)} m.`);

    const itemsA = wetA.length
        ? [...toCabinets(packedA.slotMods[0]), ...wetA, ...toCabinets(packedA.slotMods[1])]
        : toCabinets(packedA.slotMods[0]);

    const { baseMm: baseAMm, baseFillersMm: baseFillersAMm, zoneEndMm: cornerAMm } = placeZoneItems(itemsA, tallAMm, 0, packedA.remMm);
    const zoneEndAMm = cornerAMm + CORNER_MM, baseA = [...baseAMm, { kind: 'CORNER', u0Mm: cornerAMm, widthMm: CORNER_MM }].map(toMetric);
    const baseFillersA = baseFillersAMm.map(toMetric);
    const tallA = unitsA.map((kind, i) => ({ kind, u0: toM(i * TALL_MM), width: toM(TALL_MM) }));
    const worktopA = { u0: toM(tallAMm), u1: toM(zoneEndAMm) };
    const { wall: wallA, fillers: fillersA } = buildWallAndFillers(baseA, baseFillersA, { hasWallCabinets, hasHood, gaps: gapsA, hasCorner });

    const itemsB = hasHob
        ? [...toCabinets(packedB.slotMods[0]), { kind: 'HOB', widthMm: HOB_MM }, ...toCabinets(packedB.slotMods[1])]
        : [...toCabinets(packedB.slotMods[0])];
    promoteDrawersNearHob(itemsB);

    const { baseMm: baseBMm, baseFillersMm: baseFillersBMm, zoneEndMm: zoneEndBMm } = placeZoneItems(itemsB, CORNER_ZONE_B_MM, ...lastArmFillers(opts, packedB.remMm));
    const baseB = baseBMm.map(toMetric);
    const baseFillersB = baseFillersBMm.map(toMetric);
    const tallB = unitsB.map((kind, i) => ({ kind, u0: toM(zoneEndBMm + i * TALL_MM), width: toM(TALL_MM) }));
    const worktopB = { u0: toM(CORNER_ZONE_B_MM), u1: toM(zoneEndBMm) };
    const { wall: wallB, fillers: fillersB } = buildWallAndFillers(baseB, baseFillersB, { hasWallCabinets, hasHood, gaps: gapsB, hasCorner, isAfterCorner: true });

    return {
        a: withTop({ base: baseA, tall: tallA, wall: wallA, fillers: fillersA, worktop: worktopA }, opts.topRow),
        b: withTop({ base: baseB, tall: tallB, wall: wallB, fillers: fillersB, worktop: worktopB }, opts.topRow)
    };
}

/**
 * Planuje zabudowę w kształcie U na trzech ścianach: ramię A od wolnego końca (u = 0) do narożnika (u = lengthA),
 * ramię B od narożnika z A (u = 0) do narożnika z C (u = lengthB), ramię C od narożnika (u = 0) do wolnego końca.
 * A: zlew i zmywarka, szafka narożna na końcu. B: strefa narożna 0,60 m, płyta, szafka narożna 0,90 m w drugim narożniku.
 * C: strefa narożna 0,60 m, szafki, blenda i słupek z lodówką (opcjonalnie) na wolnym końcu.
 * `fridge`: 'NONE' | 'A' (początek A) | 'C' (koniec C). Zwraca { a, b, c, error? }.
 */
export function planKitchenU(lengthA, lengthB, lengthC, options = {}) {
    const opts = options || {};
    const fridge = opts.fridge ?? 'NONE';
    const hasHob = opts.hob ?? true;
    const hasWallCabinets = opts.wallCabinets ?? true;
    const hasHood = opts.hood ?? true;
    const fail = error => ({ a: emptyRun(), b: emptyRun(), c: emptyRun(), error });

    // Ramię A to ramię A kuchni L (bez lodówki na drugim ramieniu); B i C liczymy osobno.
    const l = planKitchenL(lengthA, 10, { ...opts, hob: false, fridge: fridge === 'A' ? 'A' : 'NONE', gapsB: [] });
    if (l.error) return fail(l.error);

    const totalBMm = Number.isFinite(lengthB) ? Math.round(lengthB * 1000) : -1;
    const minSlotsBMm = hasHob ? [BETWEEN_WET_HOB_MM, AFTER_HOB_MM] : [MIN_CABINET_MM];
    const fixedBMm = CORNER_ZONE_B_MM + (hasHob ? HOB_MM : 0) + CORNER_MM;
    const minBMm = fixedBMm + minSlotsBMm.reduce((s, m) => s + m, 0);
    if (totalBMm < minBMm) return fail(`Za krótka ściana B: potrzeba co najmniej ${formatMin(minBMm)} m.`);
    const packedB = allocateSlots(totalBMm - fixedBMm, minSlotsBMm, MAX_FILLER_MM);
    if (!packedB) return fail(`Za krótka ściana B: potrzeba co najmniej ${formatMin(minBMm)} m.`);
    const itemsB = hasHob
        ? [...toCabinets(packedB.slotMods[0]), { kind: 'HOB', widthMm: HOB_MM }, ...toCabinets(packedB.slotMods[1]), { kind: 'CORNER', widthMm: CORNER_MM }]
        : [...toCabinets(packedB.slotMods[0]), { kind: 'CORNER', widthMm: CORNER_MM }];
    promoteDrawersNearHob(itemsB);
    // Blenda przy strefie narożnej, żeby szuflady minęły uchwyty szafki narożnej z A.
    const zoneB = placeZoneItems(itemsB, CORNER_ZONE_B_MM, packedB.remMm, 0);
    const baseB = zoneB.baseMm.map(toMetric);
    const runB = buildWallAndFillers(baseB, zoneB.baseFillersMm.map(toMetric), { hasWallCabinets, hasHood, gaps: opts.gapsB, hasCorner: !!opts.wallCorner, isAfterCorner: true });
    const b = withTop({ base: baseB, tall: [], ...runB, worktop: { u0: toM(CORNER_ZONE_B_MM), u1: toM(zoneB.zoneEndMm) } }, opts.topRow);

    const unitsC = fridge === 'C' ? [...tallUnits(opts)].reverse() : [], tallCMm = unitsC.length * TALL_MM;
    const totalCMm = Number.isFinite(lengthC) ? Math.round(lengthC * 1000) : -1;
    const minCMm = CORNER_ZONE_B_MM + tallCMm + MIN_CABINET_MM;
    if (totalCMm < minCMm) return fail(`Za krótka ściana C: potrzeba co najmniej ${formatMin(minCMm)} m.`);
    const packedC = allocateSlots(totalCMm - CORNER_ZONE_B_MM - tallCMm, [MIN_CABINET_MM], MAX_FILLER_MM);
    if (!packedC) return fail(`Za krótka ściana C: potrzeba co najmniej ${formatMin(minCMm)} m.`);
    const zoneC = placeZoneItems(toCabinets(packedC.slotMods[0]), CORNER_ZONE_B_MM, ...lastArmFillers(opts, packedC.remMm));
    const baseC = zoneC.baseMm.map(toMetric);
    const runC = buildWallAndFillers(baseC, zoneC.baseFillersMm.map(toMetric), { hasWallCabinets, hasHood, gaps: opts.gapsC, hasCorner: !!opts.wallCorner, isAfterCorner: true });
    const c = withTop({
        base: baseC, tall: unitsC.map((kind, i) => ({ kind, u0: toM(zoneC.zoneEndMm + i * TALL_MM), width: toM(TALL_MM) })),
        ...runC, worktop: { u0: toM(CORNER_ZONE_B_MM), u1: toM(zoneC.zoneEndMm) }
    }, opts.topRow);
    return { a: l.a, b, c };
}

// Ustępstwa od najmniejszego: [opis, zmiana ustawień]; zmiana zwraca null, gdy nie ma czego zmniejszyć.
const CUTS = [
    ['zmywarka 45 cm', o => dishwasherMm(o.dishwasher ?? true) > 450 && (o.dishwasher ?? true) ? { dishwasher: 0.45 } : null],
    ['jeden słupek', o => hasTall(o) && tallUnits(o).length > 1 ? { tall: [tallUnits(o).includes('FRIDGE') ? 'FRIDGE' : tallUnits(o)[0]] } : null],
    ['bez zmywarki', o => o.dishwasher ?? true ? { dishwasher: 0 } : null],
    ['bez słupków', o => hasTall(o) ? { fridge: 'NONE' } : null],
    ['bez płyty', o => o.hob ?? true ? { hob: false } : null],
    ['bez zlewu', o => o.sink ?? true ? { sink: false } : null]
];
const hasTall = o => (o.fridge ?? 'NONE') !== 'NONE';

/** Układ na jednej, dwóch albo trzech ścianach: { legs: [ramię…], error? }; gaps: otwory każdej ściany. */
function planLegs(lengths, { gaps = [], names, ...options }) {
    if (lengths.length === 1) { const plan = planKitchen(lengths[0], gaps[0] ? { ...options, gaps: gaps[0] } : options); return { legs: [plan], error: plan.error }; }
    ['gapsA', 'gapsB', 'gapsC'].forEach((key, i) => { if (gaps[i]) options[key] = gaps[i]; });
    const { a, b, c, error } = lengths.length === 2 ? planKitchenL(...lengths, options) : planKitchenU(...lengths, options);
    return { legs: [a, b, c].filter(Boolean), error };
}

/**
 * Układ dla ścian o podanych długościach. Gdy żądany się nie mieści, próbuje kolejnych ustępstw i zwraca najbliższy, który się mieści:
 * { legs, options, changes: [opis ustępstwa], reason } albo { error }. `names`: nazwy ścian do komunikatów, w kolejności `lengths`.
 */
export function fitKitchen(lengths, options = {}) {
    const names = options.names || ['Ściana 1', 'Ściana 2', 'Ściana 3'];
    const say = error => error.replace(/^Za krótka ściana( [ABC])?:/, (_, arm) => `${names['ABC'.indexOf((arm || ' A')[1])]} jest za krótka:`);
    const wanted = planLegs(lengths, options);
    if (!wanted.error) return { legs: wanted.legs, options, changes: [] };
    let last = wanted.error;
    const reasons = new Map([[last.split(':')[0], last]]); // pierwszy komunikat każdej za krótkiej ściany
    const tries = Array.from({ length: 2 ** CUTS.length - 1 }, (_, i) => CUTS.filter((_, k) => (i + 1) >> k & 1)); // kolejność: każde ustępstwo waży więcej niż wszystkie przed nim
    for (const cuts of tries) {
        let next = { ...options };
        for (const [, cut] of cuts) { const change = next && cut(next); next = change && { ...next, ...change }; }
        if (!next) continue;
        const plan = planLegs(lengths, next);
        if (!plan.error) return { legs: plan.legs, options: next, changes: cuts.map(c => c[0]), reason: [...reasons.values()].map(say).sort().join(' ') };
        last = plan.error;
        if (!reasons.has(last.split(':')[0])) reasons.set(last.split(':')[0], last);
    }
    return { error: say(last) };
}

/**
 * Wyspa: rząd szafek dolnych (opcjonalnie z płytą `hob` albo zlewem `sink` w środku) pod blatem głębszym o miejsca siedzące.
 * Zwraca { base, tall: [], wall: [], fillers, worktop, error? } jak `planKitchen`.
 */
export function planIsland(length, options = {}) {
    const kind = options?.hob ? 'HOB' : options?.sink ? 'SINK' : null, deviceMm = { HOB: HOB_MM, SINK: SINK_MM }[kind] || 0;
    const totalMm = Number.isFinite(length) ? Math.round(length * 1000) : -1;
    const minSlotsMm = kind ? [AFTER_HOB_MM, AFTER_HOB_MM] : [MIN_CABINET_MM];
    const minMm = deviceMm + minSlotsMm.reduce((s, m) => s + m, 0);
    if (totalMm < minMm) return { ...emptyRun(), error: `Za krótka wyspa: potrzeba co najmniej ${formatMin(minMm)} m.` };
    const packed = allocateSlots(totalMm - deviceMm, minSlotsMm, MAX_FILLER_MM * 2);
    if (!packed) return { ...emptyRun(), error: `Za krótka wyspa: potrzeba co najmniej ${formatMin(minMm)} m.` };
    const items = kind
        ? [...toCabinets(packed.slotMods[0]), { kind, widthMm: deviceMm }, ...toCabinets(packed.slotMods[1])]
        : toCabinets(packed.slotMods[0]);
    promoteDrawersNearHob(items);
    const first = Math.floor(packed.remMm / 2);
    const zone = placeZoneItems(items, 0, first, packed.remMm - first);
    return {
        base: zone.baseMm.map(toMetric), tall: [], wall: [],
        fillers: zone.baseFillersMm.map(f => ({ row: 'BASE', ...toMetric(f) })), worktop: { u0: 0, u1: toM(totalMm) }
    };
}

/**
 * Miejsce wyspy na linii v, od u0 do u1. Przeszkody `boxes` ({ u0, u1, v0, v1, isKitchen }) są w układzie wyspy. Bez podanej strony `dir`
 * linia jest krawędzią od strony kuchni (do 3 m), a bez kuchni od strony najbliższej przeszkody; wyspa rośnie w przeciwną stronę (dir).
 * Zwraca { dir, v, gap: wolne przejście przed krawędzią (null: nic tam nie stoi, 0 także wtedy, gdy linia przechodzi przez przeszkodę), isKitchen, name, hits: przeszkody w obrysie }.
 */
export function islandSpot(boxes, { u0, u1, v, depth, dir = 0, step = 0 }) {
    const from = Math.min(u0, u1), to = Math.max(u0, u1), beside = boxes.filter(b => b.u1 > from + 0.01 && b.u0 < to - 0.01);
    const seen = beside.map(b => (b.v0 + b.v1) / 2 < v ? { box: b, dir: 1, edge: b.v1, gap: v - b.v1 } : { box: b, dir: -1, edge: b.v0, gap: b.v0 - v }).sort((a, b) => a.gap - b.gap);
    const side = dir || (seen.find(s => s.box.isKitchen && s.gap < 3) || seen[0])?.dir || 1, near = seen.find(s => s.dir === side);
    const gap = near ? Math.max(0, step ? Math.round(near.gap / step) * step : near.gap) : null, line = near && near.gap > -step / 2 - EPS ? near.edge + side * gap : v; // z wnętrza przeszkody linia się nie przesuwa
    const [v0, v1] = side > 0 ? [line, line + depth] : [line - depth, line];
    return { dir: side, v: line, gap, isKitchen: !!near?.box.isKitchen, name: near?.box.name || '', hits: beside.filter(b => b.v1 > v0 + 0.01 && b.v0 < v1 - 0.01) };
}
