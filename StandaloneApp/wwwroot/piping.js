// Rury i kanały domu z punktów instalacji: kto kogo zasila, piony, spadki kanalizacji i zestawienie.
// Trasy liczy pipes.js. Czyste funkcje bez DOM i Three.js (testy: tests/piping.test.mjs).
import { PIPE_KINDS, applySlope, penetrations, pipeSchedule, routeStar, routeTree } from './pipes.js';
import { keepInside, planSewerOut, planWater } from './plumbing.js';
import { planVent } from './ventilation.js';
import { planAircon } from './aircon.js';
import { planAudio } from './audio.js';
import { levelAt, lowerPath, lowerRuns } from './floor-levels.js';

export const PIPE_SYSTEMS = {
    WATER: { name: 'Woda', layer: 'WATER', missing: 'Wstaw rozdzielacz wody, aby poprowadzić rury do punktów poboru.' },
    SEWAGE: { name: 'Kanalizacja', layer: 'SEWAGE', missing: 'Wstaw pion kanalizacyjny, aby poprowadzić podejścia.' },
    HEATING: { name: 'Ogrzewanie', layer: 'HEATING', missing: 'Wstaw rozdzielacz albo źródło ciepła, aby poprowadzić rury do grzejników.' },
    VENT: { name: 'Wentylacja', layer: 'VENT', missing: 'Wstaw rekuperator, aby poprowadzić kanały.' },
    // Przyłącza liczy supply.js; tu są ich nazwy, warstwy i podpowiedzi
    AIRCON: { name: 'Klimatyzacja', layer: 'AIRCON', missing: 'Wstaw jednostkę zewnętrzną klimatyzacji, aby poprowadzić rury.' },
    AUDIO: { name: 'Kino i dźwięk', layer: 'AUDIO', missing: 'Wstaw amplituner albo szafę rack, aby poprowadzić przewody.' },
    GAS: { name: 'Gaz', layer: 'GAS', missing: 'Wstaw skrzynkę gazową, aby poprowadzić gaz do kotła i płyty.' },
    POWER: { name: 'Zasilanie domu', layer: 'POWER', missing: 'Wstaw rozdzielnicę elektryczną, aby poprowadzić kabel od złącza.' }
};

export const SEWAGE_RULES = {
    slope: 0.02,      // spadek przewodu, m na m
    outlet: -0.35     // rzędna przy pionie względem posadzki
};

// Gwiazdy: źródło (pierwszy z rodzajów, jaki jest w domu) → punkty z `targets`, po jednej rurze każdego rodzaju z `kinds`
const STARS = [
    { system: 'HEATING', sources: ['MANIFOLD', 'HEAT_SOURCE', 'GAS_BOILER'], targets: ['RADIATOR'], kinds: ['HEATING_SUPPLY', 'HEATING_RETURN'], via: 'FLOOR' },
    { system: 'HEATING', sources: ['HEAT_SOURCE', 'GAS_BOILER'], targets: ['MANIFOLD'], kinds: ['HEATING_SUPPLY', 'HEATING_RETURN'], via: 'FLOOR' }
];
const DRAINS = ['SEWAGE_50', 'SEWAGE_110', 'FLOOR_DRAIN'];

const round = v => Math.round(v * 1000) / 1000 + 0;

/** Rury od źródła do punktów; kondygnacje bez źródła zasila pion w tym samym miejscu rzutu. */
function starRuns(floors, rule, via, missing, edges) {
    const points = floors.map(f => f.points.filter(p => p.mount !== 'GROUND'));
    const targets = points.map(list => list.filter(p => rule.targets.includes(p.category)));
    if (!targets.some(t => t.length)) return [];
    let home = -1, source = null;
    for (const category of rule.sources) {
        home = points.findIndex(list => list.some(p => p.category === category));
        if (home >= 0) { source = points[home].find(p => p.category === category); break; }
    }
    if (!source) { missing.add(rule.system); return []; }

    const runs = [];
    floors.forEach((floor, index) => {
        if (!targets[index].length) return;
        const level = rule.via === 'CEILING' ? floor.height : 0;
        const from = index === home ? source : { ...source, y: level, wallId: undefined };
        const routed = routeStar({ walls: floor.walls, height: floor.height, source: from, targets: targets[index], via: rule.via, waypoints: keepInside(from, targets[index], edges, via) });
        for (const run of routed.runs) for (const kind of rule.kinds) {
            runs.push({ id: run.to, kind, system: rule.system, floor: index, from: source.id, path: run.path, length: run.length });
        }
    });

    // Pion: od kondygnacji ze źródłem do najdalszej zasilanej, po jednym odcinku na kondygnację
    const served = targets.map((t, i) => t.length ? i : -1).filter(i => i >= 0);
    const low = Math.min(home, ...served), high = Math.max(home, ...served);
    for (let i = low; i < high; i++) {
        const rise = round(floors[i + 1].elevation - floors[i].elevation);
        for (const kind of rule.kinds) {
            runs.push({
                id: source.id, kind, system: rule.system, floor: i, from: source.id, riser: true,
                path: [[round(source.x), 0, round(source.z)], [round(source.x), rise, round(source.z)]], length: rise
            });
        }
    }
    return runs;
}

/** Podejścia kanalizacyjne kondygnacji: drzewo do najbliższego pionu, ze spadkiem. */
function sewageRuns(floors, via, missing, tees, steep, outlets) {
    const runs = [], all = floors.flatMap((floor, index) => floor.points.filter(p => p.category === 'STACK').map(p => ({ ...p, floor: index })));
    const used = new Map(); // pion → kondygnacje, które z niego korzystają
    floors.forEach((floor, index) => {
        const drains = floor.points.filter(p => DRAINS.includes(p.category));
        if (!drains.length) return;
        // Piętro bez własnego pionu korzysta z pionu innej kondygnacji: pion biegnie przez cały dom
        const own = all.filter(p => p.floor === index), stacks = own.length ? own : all;
        if (!stacks.length) { missing.add('SEWAGE'); return; }
        const gap = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.z - b.z);
        for (const stack of stacks) {
            const mine = drains.filter(d => stacks.reduce((best, s) => gap(d, s) < gap(d, best) ? s : best) === stack);
            if (!mine.length) continue;
            if (stack.floor !== index) used.set(stack, [...(used.get(stack) || []), index]);
            // Pod niższą podłogą całe podejście leży głębiej, żeby nigdzie nie wyszło nad posadzkę
            const spaces = floor.lowered || [], route = level => routeTree({ outlet: stack, targets: mine, level, waypoints: via });
            const drop = spaces.length ? Math.min(0, ...route(0).runs.flatMap(r => lowerPath(r.path.map(p => [p[0], 0, p[2]]), spaces).map(p => p[1]))) : 0;
            const outlet = round(SEWAGE_RULES.outlet + drop), tree = route(outlet);
            if (drop) outlets[stack.id] = Math.min(outlet, outlets[stack.id] ?? 0);
            const sloped = applySlope(tree.runs, { slope: SEWAGE_RULES.slope, outletY: outlet });
            // Przewód, do którego dołącza podejście 110, sam musi mieć 110
            const wide = new Set(mine.filter(d => d.category === 'SEWAGE_110').map(d => d.id));
            for (let pass = 0; pass < sloped.length; pass++) for (const r of sloped) if (wide.has(r.from)) wide.add(r.to);
            for (const run of sloped) {
                // Pion przy przyborze jest pierwszym odcinkiem; reszta ma leżeć pod posadzką
                if (run.path.slice(1).some(p => p[1] > levelAt(spaces, p[0], p[2]) + 1e-6)) steep.push(run.from);
                runs.push({
                    id: run.from, kind: wide.has(run.from) ? 'SEWAGE_110' : 'SEWAGE_50', system: 'SEWAGE', floor: index, from: stack.id,
                    path: run.path, length: run.length
                });
            }
            tees.push(...tree.tees.map(at => ({ floor: index, at })));
        }
    });
    for (const [stack, served] of used) {
        for (let i = Math.min(stack.floor, ...served); i < Math.max(stack.floor, ...served); i++) {
            const rise = round(floors[i + 1].elevation - floors[i].elevation);
            runs.push({
                id: stack.id, kind: 'SEWAGE_110', system: 'SEWAGE', floor: i, from: stack.id, riser: true,
                path: [[round(stack.x), 0, round(stack.z)], [round(stack.x), rise, round(stack.z)]], length: rise
            });
        }
    }
    return runs;
}

/**
 * floors: [{ elevation, height, walls, lowered?, points: [{ id, category, mount, x, y, z, wallId? }] }] od dołu; y nad podłogą kondygnacji,
 * lowered: niższe pokoje z loweredSpaces (floor-levels.js).
 * via: { idPunktu: [{ x, z }] } punkty pośrednie trasy.
 * Wynik: { runs: [{ id, kind, system, floor, from, path, length, riser? }], tees, steep: [id], missing: [system], sleeves: [...] }.
 */
export function planPiping({ floors = [], via = {}, ground = 0, edges = [], groundAt = () => 0, rooms = [] } = {}) {
    const missing = new Set(), tees = [], steep = [], outlets = {};
    const water = planWater({ floors, ground, edges, via, groundAt });
    for (const system of water.missing) missing.add(system);
    const sewage = sewageRuns(floors, via, missing, tees, steep, outlets);
    const sewer = planSewerOut({ floors, ground, edges, via, groundAt, outlets });
    const vent = planVent({ floors, rooms, edges, via });
    vent.runs = lowerRuns(vent.runs, floors);
    for (const system of vent.missing) missing.add(system);
    const aircon = planAircon({ floors, rooms, ground, edges, via });
    aircon.runs = lowerRuns(aircon.runs, floors);
    for (const system of aircon.missing) missing.add(system);
    const audio = planAudio({ floors, rooms, edges });
    audio.runs = lowerRuns(audio.runs, floors);
    for (const system of audio.missing) missing.add(system);
    const runs = [
        ...vent.runs,
        ...aircon.runs,
        ...audio.runs,
        ...lowerRuns([...water.runs, ...STARS.flatMap(rule => starRuns(floors, rule, via, missing, edges)), ...sewage], floors),
        ...lowerRuns(sewer.runs, floors)
    ];
    const sleeves = wallSleeves(runs, floors);
    return { runs, vent, aircon, audio, tees: [...tees, ...sewer.tees], steep, sleeves, levels: sewer.levels, missing: Object.keys(PIPE_SYSTEMS).filter(s => missing.has(s)) };
}

/** Przejścia rur przez ściany. */
export const wallSleeves = (runs, floors) => runs.flatMap(run => penetrations(run.path, floors[run.floor].walls, floors[run.floor].height,
    run.system === 'SEWAGE' ? 0 : Math.min(0, ...(floors[run.floor].lowered || []).map(s => s.level)))
    .filter(p => p.kind === 'WALL').map(p => ({ ...p, floor: run.floor, kind: run.kind, system: run.system })));

/** Zestawienie rur: rodzaj, średnica, długość z zapasem, kolana, trójniki i przejścia przez ściany. */
export function pipeRows({ runs, tees = [], sleeves = [] }) {
    const sizes = Object.keys(PIPE_KINDS).flatMap(kind => [...new Set(runs.filter(r => r.kind === kind).map(r => r.diameter))].map(diameter => ({ kind, diameter })));
    const items = sizes.map(({ kind, diameter }) => {
        const own = runs.filter(r => r.kind === kind && r.diameter === diameter);
        // Trójniki są tylko w drzewie kanalizacji; liczone raz, przy większej z użytych średnic
        const isTrunk = kind === (runs.some(r => r.kind === 'SEWAGE_110') ? 'SEWAGE_110' : 'SEWAGE_50');
        return { kind, diameter, runs: own, tees: isTrunk ? tees.length : 0 };
    });
    return pipeSchedule(items).map((row, i, rows) => ({
        kind: row.kind, system: PIPE_KINDS[row.kind].system, name: row.name, material: row.material, diameter: row.diameter,
        length: row.length, elbows: row.elbows, tees: row.tees, sleeves: rows.findIndex(r => r.kind === row.kind) === i ? sleeves.filter(s => s.kind === row.kind).length : 0
    }));
}
