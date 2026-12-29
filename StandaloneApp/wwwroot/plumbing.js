// Woda i kanalizacja: przyłącza w ziemi, wodomierz, rozdzielacze pięter, zasobnik i cyrkulacja,
// poziom pod posadzką do studzienki, kontrole, armatura i rozwinięcia.
// Czyste funkcje bez DOM i Three.js (testy: tests/plumbing.test.mjs).
import { PIPE_KINDS, applySlope, routeStar, routeTree } from './pipes.js';
import { levelAt } from './floor-levels.js';
import { behindWall, inHouse, nearestOnEdges, trench } from './supply.js';

export const PLUMBING_RULES = {
    WATER: { depth: 1.4, main: 25, feed: 20, tap: 20, litres: 3, perMetre: { 16: 0.113, 20: 0.201, 25: 0.314 } },
    SEWAGE: { slope: 0.02, under: -0.35, exit: -0.8, cover: 0.8, approach: 4 },
    spacing: 1.5 // zalecany odstęp wodociągu od kanalizacji w ziemi
};

const BRANCHES = [
    { kind: 'WATER_COLD', targets: ['WATER_COLD', 'GARDEN_TAP'] },
    { kind: 'WATER_HOT', targets: ['WATER_HOT'] }
];

const round = v => Math.round(v * 1000) / 1000 + 0;
const number = v => String(Math.round(v * 100) / 100 + 0).replace('.', ',');
const lengthOf = path => round(path.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - path[i][0], p[1] - path[i][1], p[2] - path[i][2]), 0));
const gap = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.z - b.z);

/** Czy łamana na planie mieści się w domu (próbki co ok. 0,25 m). */
function staysInside(points, edges) {
    return points.slice(1).every((b, i) => {
        const a = points[i], n = Math.ceil(gap(a, b) / 0.25);
        return Array.from({ length: n }, (_, k) => (k + 0.5) / n).every(t => inHouse(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t, edges));
    });
}

/**
 * Punkty pośrednie tras z `source`: gdy domyślna łamana (najpierw X) wychodzi poza dom, a druga (najpierw Z) nie,
 * dostaje punkt w narożniku drugiej. Trasy z punktami użytkownika zostają.
 */
export function keepInside(source, targets, edges, via = {}) {
    if (!edges?.length) return via;
    const out = { ...via };
    for (const target of targets) {
        if (out[target.id]?.length) continue;
        const first = { x: target.x, z: source.z }, second = { x: source.x, z: target.z };
        if (!staysInside([source, first, target], edges) && staysInside([source, second, target], edges)) out[target.id] = [second];
    }
    return out;
}

const first = (floors, category) => {
    for (let floor = 0; floor < floors.length; floor++) {
        const point = floors[floor].points.find(p => p.category === category && p.mount !== 'GROUND');
        if (point) return { ...point, floor };
    }
    return null;
};

/** Czy zasobnik ma cyrkulację (domyślnie tak). */
export const readTank = (point = {}) => ({ circulation: String(point.circulation ?? '1') !== '0' });

/** Wynik: { runs: [{ id, kind, system: 'WATER', floor, from, path, length, diameter?, riser? }], missing: [] | ['WATER'] }. */
export function planWater({ floors = [], ground = 0, edges = [], via = {}, groundAt = () => 0 } = {}) {
    const R = PLUMBING_RULES.WATER, runs = [], missing = [];
    const inside = floors.map(f => f.points.filter(p => p.mount !== 'GROUND'));
    const manifolds = floors.map((f, floor) => { const m = inside[floor].find(p => p.category === 'WATER_MANIFOLD'); return m ? { ...m, floor } : null; });
    const home = manifolds.find(Boolean), tank = first(floors, 'DHW_TANK'), meter = first(floors, 'WATER_METER');
    const boiler = tank ? null : first(floors, 'GAS_BOILER'), combi = Number(boiler?.functions) === 2 ? boiler : null; // grzeje wodę w przepływie
    const connection = floors[ground]?.points.find(p => p.category === 'WATER_CONNECTION');
    const risers = new Set();

    const riser = (kind, from, low, high, diameter) => {
        for (let i = low; i < high; i++) {
            const key = `${i}|${kind}|${round(from.x)}|${round(from.z)}`;
            if (risers.has(key)) continue;
            risers.add(key);
            const rise = round(floors[i + 1].elevation - floors[i].elevation);
            runs.push({
                id: from.id, kind, system: 'WATER', floor: i, from: from.id, riser: true,
                path: [[round(from.x), 0, round(from.z)], [round(from.x), rise, round(from.z)]], length: rise, ...(diameter && { diameter })
            });
        }
    };
    // Rura od `from` do punktów jednej kondygnacji; z innej kondygnacji najpierw pion w miejscu `from`
    const feed = (kind, from, targets, floor, { diameter, id } = {}) => {
        riser(kind, from, Math.min(from.floor, floor), Math.max(from.floor, floor), diameter);
        const source = from.floor === floor ? from : { ...from, y: 0, wallId: undefined };
        const { walls, height } = floors[floor];
        for (const run of routeStar({ walls, height, source, targets, via: 'FLOOR', waypoints: keepInside(source, targets, edges, via) }).runs) {
            const target = targets.find(t => t.id === run.to), size = diameter || (target.category === 'GARDEN_TAP' ? R.tap : undefined);
            runs.push({ id: id || run.to, kind, system: 'WATER', floor, from: from.id, path: run.path, length: run.length, ...(size && { diameter: size }) });
        }
    };

    // Skąd zimna woda: wodomierz, a bez niego wejście przyłącza do domu, a bez obu pierwszy rozdzielacz
    let origin = meter;
    if (connection) {
        let source = { id: connection.id, x: connection.x, y: connection.y, z: connection.z, floor: ground };
        if (edges.length) {
            const { entry, path } = trench(connection, via[connection.id] || [], edges, floors[ground].elevation, groundAt, R.depth, 0);
            runs.push({ id: connection.id, kind: 'WATER_BURIED', system: 'WATER', floor: ground, from: connection.id, path, length: lengthOf(path) });
            source = { ...source, y: 0, ...behindWall(entry, edges) };
            source.wallPoint = [entry.x, 0, entry.z];
        }
        if (meter) {
            const before = runs.length;
            feed('WATER_COLD', source, [meter], meter.floor, { diameter: R.main });
            const run = runs.slice(before).find(r => !r.riser);
            if (run && source.wallPoint && meter.floor === ground) { run.path = [source.wallPoint, ...run.path]; run.length = lengthOf(run.path); }
        } else origin = source;
    }
    origin ||= home;

    if (origin) {
        const main = origin === meter || origin === home ? R.feed : R.main;
        for (const m of manifolds) if (m && m.id !== origin.id) feed('WATER_COLD', origin, [m], m.floor, { diameter: main });
        if (tank || combi) feed('WATER_COLD', origin, [tank || combi], (tank || combi).floor, { diameter: R.feed });
    }
    const hotSource = tank || combi || home;
    for (const m of manifolds) {
        if (m && hotSource && m.id !== hotSource.id && (tank || inside[m.floor].some(p => p.category === 'WATER_HOT'))) feed('WATER_HOT', hotSource, [m], m.floor, { diameter: R.feed });
    }

    // Od rozdzielacza (swojego piętra albo pierwszego) osobna rura do każdego punktu
    floors.forEach((f, floor) => {
        for (const branch of BRANCHES) {
            const targets = inside[floor].filter(p => branch.targets.includes(p.category));
            if (!targets.length) continue;
            const source = manifolds[floor] || home || (branch.kind === 'WATER_HOT' ? tank || combi : null);
            if (!source) { if (!missing.includes('WATER')) missing.push('WATER'); continue; }
            feed(branch.kind, source, targets, floor);
        }
    });

    if (tank && readTank(tank).circulation) {
        const hot = inside.flatMap((list, floor) => list.filter(p => p.category === 'WATER_HOT').map(p => ({ ...p, floor })));
        const far = hot.sort((a, b) => (gap(b, tank) + 3 * Math.abs(b.floor - tank.floor)) - (gap(a, tank) + 3 * Math.abs(a.floor - tank.floor)))[0];
        if (far) {
            riser('WATER_CIRC', tank, Math.min(far.floor, tank.floor), Math.max(far.floor, tank.floor));
            const { walls, height } = floors[far.floor], end = { ...tank, y: far.floor === tank.floor ? tank.y : 0, wallId: far.floor === tank.floor ? tank.wallId : undefined };
            const [run] = routeStar({ walls, height, source: far, targets: [end], via: 'FLOOR', waypoints: keepInside(far, [end], edges) }).runs;
            if (run) runs.push({ id: tank.id, kind: 'WATER_CIRC', system: 'WATER', floor: far.floor, from: far.id, path: run.path, length: run.length });
        }
    }
    return { runs, missing };
}

/** Pozycje pionów w rzucie: piony jeden nad drugim to jeden pion. `low` to najniższa kondygnacja, na której stoi. */
function stackPlaces(floors) {
    const places = [];
    floors.forEach((f, floor) => f.points.filter(p => p.category === 'STACK').forEach(p => {
        if (!places.some(s => gap(s, p) < 0.3)) places.push({ id: p.id, x: p.x, z: p.z, low: floor });
    }));
    return places;
}

/**
 * Poziom pod posadzką parteru zbierający piony i przykanalik do studzienki, ze spadkiem.
 * outlets: rzędne podejść przy pionach stojących w niższych pokojach (id → y).
 * Wynik: { runs, tees, levels: { exit, well } | null } — rzędne dna względem posadzki parteru.
 */
export function planSewerOut({ floors = [], ground = 0, edges = [], via = {}, groundAt = () => 0, outlets = {} } = {}) {
    const R = PLUMBING_RULES.SEWAGE, home = floors[ground];
    const well = home?.points.find(p => p.category === 'SEWER_WELL'), stacks = stackPlaces(floors);
    if (!well || !stacks.length || !edges.length) return { runs: [], tees: [], levels: null };

    const { entry, path: planar } = trench(well, via[well.id] || [], edges, home.elevation, groundAt, 0, 0);
    const inner = behindWall(entry, edges), under = s => outlets[s.id] ?? round(R.under + levelAt(home.lowered || [], s.x, s.z));
    // Wyjście musi być niżej niż podejścia pod pionami i mieć przykrycie pod terenem przy ścianie
    const exit = round(Math.min(R.exit, Math.min(...stacks.map(s => under(s) - R.slope * gap(s, inner))) - 0.05, groundAt(entry.x, entry.z) - home.elevation - R.cover));
    const tree = routeTree({ outlet: { id: well.id, ...inner }, targets: stacks.map(s => ({ id: s.id, x: s.x, y: under(s), z: s.z })), level: exit, waypoints: via });
    const runs = applySlope(tree.runs, { slope: R.slope, outletY: exit }).map(run => {
        const path = run.to === well.id ? [...run.path, [entry.x, exit, entry.z]] : run.path;
        return { id: run.from, kind: 'SEWAGE_UNDER', system: 'SEWAGE', floor: ground, from: well.id, path, length: lengthOf(path) };
    });
    for (const stack of stacks) {
        for (let i = ground; i < stack.low; i++) {
            const rise = round(floors[i + 1].elevation - floors[i].elevation);
            runs.push({ id: stack.id, kind: 'SEWAGE_110', system: 'SEWAGE', floor: i, from: stack.id, riser: true, path: [[round(stack.x), 0, round(stack.z)], [round(stack.x), rise, round(stack.z)]], length: rise });
        }
    }

    // Na zewnątrz: od ściany do studzienki, coraz niżej
    const line = [];
    for (const [x, , z] of planar.slice(1, -1).reverse()) {
        const last = line.at(-1);
        if (!last || Math.hypot(x - last[0], z - last[2]) > 1e-6) {
            const gone = last ? last[3] + Math.hypot(x - last[0], z - last[2]) : 0;
            line.push([x, round(exit - R.slope * gone), z, gone]);
        }
    }
    const out = line.map(([x, y, z]) => [x, y, z]);
    runs.push({ id: well.id, kind: 'SEWAGE_BURIED', system: 'SEWAGE', floor: ground, from: well.id, path: out, length: lengthOf(out) });
    return { runs, tees: tree.tees.map(at => ({ floor: ground, at })), levels: { exit, well: out.at(-1)[1] } };
}

const waterPoints = floors => floors.flatMap((f, floor) => f.points.map(p => ({ ...p, floor })));

/** floors i plan jak w planPiping. Wynik: [{ system, floor, id, text }]. Przypomnienia, nie obliczenia projektowe. */
export function plumbingChecks({ floors = [], ground = 0, plan = { runs: [] }, groundAt = () => 0 } = {}) {
    const out = [], W = PLUMBING_RULES.WATER, S = PLUMBING_RULES.SEWAGE;
    const add = (system, floor, id, text) => out.push({ system, floor, id, text });
    const points = waterPoints(floors), has = category => points.find(p => p.category === category);
    const hot = points.filter(p => p.category === 'WATER_HOT'), tank = has('DHW_TANK');

    const combi = points.some(p => p.category === 'GAS_BOILER' && Number(p.functions) === 2);
    if (hot.length && !tank && !combi) add('WATER', hot[0].floor, hot[0].id, 'Brak zasobnika c.w.u.: ciepła woda nie ma skąd płynąć.');
    if (has('WATER_CONNECTION') && !has('WATER_METER')) add('WATER', ground, has('WATER_CONNECTION').id, 'Przyłącze wody bez wodomierza: dodaj wodomierz za wejściem do domu.');
    if (tank && !readTank(tank).circulation) {
        const litres = run => (run.length || 0) * W.perMetre[run.diameter || PIPE_KINDS[run.kind].diameter];
        const hotRuns = plan.runs.filter(r => r.kind === 'WATER_HOT');
        for (const point of hot) {
            const branch = hotRuns.find(r => r.id === point.id && !r.riser);
            if (!branch) continue;
            const feed = hotRuns.filter(r => r.id === branch.from && !r.riser);
            // Pion od zasobnika na piętro rozdzielacza liczy się razem z zasilaniem
            const rise = tank ? Math.abs(floors[branch.floor].elevation - floors[tank.floor].elevation) : 0;
            const volume = litres(branch) + feed.reduce((s, r) => s + litres(r), 0) + rise * W.perMetre[W.feed];
            if (volume > W.litres) add('WATER', point.floor, point.id, `Od zasobnika do punktu ciepłej wody jest ${number(volume)} l w rurze; powyżej ${W.litres} l potrzebna jest cyrkulacja.`);
        }
    }

    const drains = points.filter(p => ['SEWAGE_50', 'SEWAGE_110', 'FLOOR_DRAIN'].includes(p.category));
    if (has('STACK') && drains.length && !has('SEWER_WELL')) add('SEWAGE', ground, has('STACK').id, 'Brak studzienki kanalizacyjnej: ścieki nie mają wyjścia z budynku.');
    for (const point of drains) {
        const run = plan.runs.find(r => r.id === point.id && r.system === 'SEWAGE' && !r.riser);
        if (!run) continue;
        const flat = run.path.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - run.path[i][0], p[2] - run.path[i][2]), 0);
        if (flat > S.approach) add('SEWAGE', point.floor, point.id, `Podejście kanalizacyjne ma ${number(flat)} m; powyżej ${S.approach} m zwykle potrzebne jest osobne napowietrzenie albo pion bliżej.`);
    }

    const outside = plan.runs.find(r => r.kind === 'SEWAGE_BURIED');
    if (outside) {
        // Najpłytsze miejsce na całej trasie, bo teren może opadać ku studzience
        const cover = Math.min(...outside.path.map(([x, y, z]) => groundAt(x, z) - floors[ground].elevation - y));
        if (cover < S.cover - 1e-6) add('SEWAGE', ground, outside.id, `Przykanalik ma miejscami tylko ${number(cover)} m przykrycia; poniżej ${number(S.cover)} m grozi mu mróz (zależy od strefy).`);
        const water = plan.runs.find(r => r.kind === 'WATER_BURIED');
        const sample = run => run.path.slice(1, -1);
        const closest = water ? Math.min(...sample(water).flatMap(a => sample(outside).map(b => Math.hypot(a[0] - b[0], a[2] - b[2]))), Infinity) : Infinity;
        if (closest < PLUMBING_RULES.spacing) add('WATER', ground, water.id, `Przyłącze wody i przykanalik są ${number(closest)} m od siebie; zalecane co najmniej ${number(PLUMBING_RULES.spacing)} m.`);
    }
    return out;
}

/** Armatura i elementy poza rurami: [{ name, count }]. */
export function plumbingFittings({ floors = [], plan = { runs: [] } } = {}) {
    const points = waterPoints(floors), count = category => points.filter(p => p.category === category).length;
    const stacks = plan.runs.some(r => r.system === 'SEWAGE') ? stackPlaces(floors).length : 0;
    const circulation = plan.runs.some(r => r.kind === 'WATER_CIRC');
    return [
        { name: 'Wodomierz z zaworami', count: count('WATER_METER') },
        { name: 'Rozdzielacz wody', count: count('WATER_MANIFOLD') },
        { name: 'Zasobnik c.w.u.', count: count('DHW_TANK') },
        { name: 'Pompa cyrkulacyjna', count: circulation ? 1 : 0 },
        { name: 'Zawór odcinający przy punkcie', count: count('WATER_COLD') + count('WATER_HOT') + count('GARDEN_TAP') },
        { name: 'Rewizja na pionie', count: stacks },
        { name: 'Wywiewka kanalizacyjna na dachu', count: stacks },
        { name: 'Studzienka kanalizacyjna', count: count('SEWER_WELL') }
    ].filter(f => f.count);
}

const escape = text => String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const hex = kind => `#${PIPE_KINDS[kind].color.toString(16).padStart(6, '0')}`;
const level = v => Math.abs(v) < 0.005 ? '±0,00' : `${v > 0 ? '+' : '−'}${Math.abs(v).toFixed(2).replace('.', ',')}`;

/**
 * Rozwinięcie: każdy przewód w osobnej kolumnie, wysokości w skali, odcinki poziome schematycznie.
 * names: { idPunktu: podpis }, levels[floor]: rzędna posadzki. `area` w mm kartki.
 */
export function developmentSvg(area, runs, names = {}, levels = []) {
    const own = runs.filter(r => !r.riser);
    if (!own.length) return '';
    const elevation = (run, y) => y + (levels[run.floor] || 0);
    const all = own.flatMap(r => r.path.map(p => elevation(r, p[1])));
    const low = Math.min(...all, 0), high = Math.max(...all, 0), span = high - low || 1;
    const columns = Math.min(7, own.length), rows = Math.ceil(own.length / columns);
    const colW = (area.w - 16) / columns, rowH = area.h / rows, plot = rowH - 20;
    const text = (x, y, value, size = 2.6, anchor = 'start') => `<text x="${round(x)}" y="${round(y)}" font-size="${size}" text-anchor="${anchor}" font-family="Segoe UI, Arial, sans-serif" fill="#1b1f27">${escape(value)}</text>`;
    const atY = (row, value) => area.y + row * rowH + 8 + (high - value) / span * plot;

    let svg = '';
    for (let row = 0; row < rows; row++) {
        const y = round(atY(row, 0));
        svg += `<line x1="${area.x}" y1="${y}" x2="${area.x + area.w}" y2="${y}" stroke="#adb5bd" stroke-width="0.2" stroke-dasharray="2,1"/>` + text(area.x + 1, y - 1, '±0,00', 2.4);
    }
    own.forEach((run, i) => {
        const row = Math.floor(i / columns), x0 = area.x + 14 + (i % columns) * colW;
        let gone = 0;
        const flat = run.path.map((p, k) => { if (k) gone += Math.hypot(p[0] - run.path[k - 1][0], p[2] - run.path[k - 1][2]); return [gone, elevation(run, p[1])]; });
        const points = flat.map(([s, y]) => [round(x0 + 2 + (gone ? s / gone : 0) * colW * 0.6), round(atY(row, y))]);
        const [sx, sy] = points[0], [ex, ey] = points.at(-1), diameter = run.diameter || PIPE_KINDS[run.kind].diameter;
        const name = names[run.id] || PIPE_KINDS[run.kind].name, base = area.y + row * rowH + rowH - 6;
        svg += `<polyline points="${points.map(p => p.join(',')).join(' ')}" fill="none" stroke="${hex(run.kind)}" stroke-width="0.6" stroke-linejoin="round"/>`
            + `<circle cx="${sx}" cy="${sy}" r="0.9" fill="${hex(run.kind)}"/><circle cx="${ex}" cy="${ey}" r="0.9" fill="${hex(run.kind)}"/>`
            + text(sx + 1.2, sy - 1.2, level(flat[0][1]), 2.2) + text(ex + 1.2, ey + 3, level(flat.at(-1)[1]), 2.2)
            + text(x0, base, name, 2.6) + text(x0, base + 3.5, `${PIPE_KINDS[run.kind].name}, Ø${diameter}, ${number(run.length)} m`, 2.2);
    });
    return svg;
}
