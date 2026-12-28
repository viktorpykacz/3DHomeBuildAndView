// Przyłącza prądu i gazu: kabel i rura w ziemi od skrzynki, rury gazowe w domu, kontrole i aksonometria.
// Trasy liczy pipes.js. Czyste funkcje bez DOM i Three.js (testy: tests/supply.test.mjs).
import { lowerRuns } from './floor-levels.js';
import { PIPE_KINDS, routeStar, trenchRun } from './pipes.js';
import { polygonContains } from './rooms.js';

export const SUPPLY_RULES = {
    GAS: { depth: 0.8, entry: 0.3, boiler: 22, hob: 18, opening: 0.5, boxLow: 0.5, far: 10, hobVolume: 8, boilerVolume: 6.5, height: 2.2, exhaust: 70 },
    POWER: { depth: 0.7, entry: 0.3, section: 10, power: 17, drop: 0.5, conductivity: 56, voltage: 400 },
    spacing: 0.4 // zalecany odstęp kabla od rury gazowej w ziemi
};

const SYSTEMS = [
    { system: 'GAS', box: 'GAS_BOX', targets: ['GAS_BOILER', 'GAS_HOB'], kind: 'GAS', buried: 'GAS_BURIED', via: 'CEILING' },
    { system: 'POWER', box: 'METER_BOX', targets: ['SWITCHBOARD'], kind: 'POWER_BURIED', buried: 'POWER_BURIED', via: 'FLOOR' }
];

const round = v => Math.round(v * 1000) / 1000 + 0;
const number = v => String(round(Math.round(v * 100) / 100)).replace('.', ',');
const lengthOf = path => round(path.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - path[i][0], p[1] - path[i][1], p[2] - path[i][2]), 0));

export function nearestOnEdges(x, z, edges) {
    let best = null;
    for (const e of edges) {
        const dx = e.x1 - e.x0, dz = e.z1 - e.z0, l2 = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((x - e.x0) * dx + (z - e.z0) * dz) / l2));
        const px = e.x0 + dx * t, pz = e.z0 + dz * t, d = Math.hypot(x - px, z - pz);
        if (!best || d < best.d) best = { x: round(px), z: round(pz), d, alongX: Math.abs(dx) >= Math.abs(dz) };
    }
    return best;
}

const INWARD = 0.5; // m od lica zewnętrznego, żeby rura weszła za ścianę

/** Parzystość przecięć z krawędziami obrysu: nie wymaga ich kolejności. */
export const inHouse = (x, z, edges) => edges.reduce((hit, e) => (e.z0 > z) !== (e.z1 > z) && x < (e.x1 - e.x0) * (z - e.z0) / (e.z1 - e.z0) + e.x0 ? !hit : hit, false);

/** Punkt za ścianą, naprzeciw wejścia. */
export function behindWall(entry, edges) {
    const [dx, dz] = entry.alongX ? [0, INWARD] : [INWARD, 0];
    for (const s of [1, -1]) {
        const x = round(entry.x + dx * s), z = round(entry.z + dz * s);
        if (inHouse(x, z, edges)) return { x, z };
    }
    return entry;
}

/** Wykop od skrzynki na terenie do ściany domu, pod kątem prostym, przez punkty trasy. */
export function trench(box, via, edges, elevation, groundAt, depth, entryY) {
    const last = via.at(-1) || box, entry = nearestOnEdges(last.x, last.z, edges);
    const stops = [box, ...via, entry], points = [stops[0]];
    stops.slice(1).forEach((stop, i) => {
        const from = stops[i], final = i === stops.length - 2;
        // Ostatni odcinek dochodzi do ściany prostopadle
        points.push(final && !entry.alongX ? { x: from.x, z: stop.z } : { x: stop.x, z: from.z }, stop);
    });
    const run = trenchRun({ points, depth, groundAt: (x, z) => groundAt(x, z) - elevation });
    const path = [[round(box.x), round(groundAt(box.x, box.z) - elevation), round(box.z)], ...run.path, [entry.x, entryY, entry.z]];
    return { entry, path };
}

/**
 * floors jak w piping.js; ground: kondygnacja na terenie; edges: obrys domu; groundAt(x, z): rzędna terenu.
 * Wynik: { runs: [{ id, kind, system, floor, from, path, length, diameter?, riser? }], missing: ['GAS' | 'POWER'] }.
 */
export function planSupply({ floors = [], ground = 0, edges = [], via = {}, groundAt = () => 0 } = {}) {
    const runs = [], missing = [];
    for (const rule of SYSTEMS) {
        const R = SUPPLY_RULES[rule.system];
        const home = floors[ground], box = home?.points.find(p => p.category === rule.box);
        const targets = floors.map(f => f.points.filter(p => rule.targets.includes(p.category) && p.mount !== 'GROUND'));
        const has = targets.some(t => t.length);
        if (!box) { if (has && rule.system === 'GAS') missing.push(rule.system); continue; }
        if (!has) { if (rule.system === 'POWER') missing.push(rule.system); continue; }

        let source = { id: box.id, x: box.x, y: box.y, z: box.z };
        if (box.mount === 'GROUND' && edges.length) {
            const { entry, path } = trench(box, via[box.id] || [], edges, home.elevation, groundAt, R.depth, R.entry);
            runs.push({ id: box.id, kind: rule.buried, system: rule.system, floor: ground, from: box.id, path, length: lengthOf(path) });
            source = { id: box.id, x: entry.x, y: R.entry, z: entry.z };
        }
        // Najpierw przejście przez ścianę, dopiero potem po domu
        const wallPoint = [round(source.x), round(source.y), round(source.z)];
        if (edges.length) source = { ...source, ...behindWall(nearestOnEdges(source.x, source.z, edges), edges) };
        floors.forEach((floor, index) => {
            if (!targets[index].length) return;
            const level = rule.via === 'CEILING' ? floor.height : 0;
            const from = index === ground ? source : { ...source, y: level };
            for (const run of routeStar({ walls: floor.walls, height: floor.height, source: from, targets: targets[index], via: rule.via, waypoints: via }).runs) {
                const target = targets[index].find(t => t.id === run.to);
                const path = index === ground && edges.length ? [wallPoint, ...run.path] : run.path;
                runs.push({
                    id: run.to, kind: rule.kind, system: rule.system, floor: index, from: box.id, path, length: lengthOf(path),
                    ...(rule.system === 'GAS' && { diameter: target.category === 'GAS_HOB' ? R.hob : R.boiler })
                });
            }
        });
        const served = targets.map((t, i) => t.length ? i : -1).filter(i => i >= 0);
        for (let i = Math.min(ground, ...served); i < Math.max(ground, ...served); i++) {
            const rise = round(floors[i + 1].elevation - floors[i].elevation);
            runs.push({
                id: box.id, kind: rule.kind, system: rule.system, floor: i, from: box.id, riser: true,
                path: [[round(source.x), 0, round(source.z)], [round(source.x), rise, round(source.z)]], length: rise,
                ...(rule.system === 'GAS' && { diameter: R.boiler })
            });
        }
    }
    return { runs: lowerRuns(runs, floors), missing };
}

/** Spadek napięcia w procentach: moc [W], długość [m], przekrój [mm²], trzy fazy, miedź. */
export const voltageDrop = (power, length, section) => 100 * power * length / (SUPPLY_RULES.POWER.conductivity * section * SUPPLY_RULES.POWER.voltage ** 2);

export function readMeterBox(point = {}) {
    const power = Number(point.power), section = Number(point.section);
    return {
        power: power > 0 ? Math.min(200, power) : SUPPLY_RULES.POWER.power,
        section: section > 0 ? Math.min(240, section) : SUPPLY_RULES.POWER.section
    };
}

/** Długość kabla od złącza do rozdzielnicy. */
export const cableLength = plan => round(plan.runs.filter(r => r.system === 'POWER').reduce((s, r) => s + r.length, 0));

/**
 * rooms: [{ floor, name, outline, area, height }]. Wynik: [{ system, floor, id, text }].
 * To przypomnienia przy planowaniu, nie sprawdzenie projektu.
 */
export function supplyChecks({ floors = [], ground = 0, edges = [], plan = { runs: [] }, rooms = [], groundAt = () => 0 } = {}) {
    const out = [], G = SUPPLY_RULES.GAS;
    const add = (system, floor, id, text) => out.push({ system, floor, id, text });
    const home = floors[ground];
    if (!home) return out;

    for (const box of home.points.filter(p => p.category === 'GAS_BOX')) {
        const gaps = home.walls.flatMap(w => (w.openings || []).map(o => {
            const dx = w.end.x - w.start.x, dz = w.end.z - w.start.z, len = Math.hypot(dx, dz) || 1;
            const along = Math.max(o.dist - o.width / 2, Math.min(o.dist + o.width / 2, ((box.x - w.start.x) * dx + (box.z - w.start.z) * dz) / len));
            const d = Math.hypot(box.x - (w.start.x + dx / len * along), box.z - (w.start.z + dz / len * along)) - (w.thickness || 0) / 2;
            return { type: o.type, d };
        })).filter(g => g.d < G.opening);
        if (gaps.length) add('GAS', ground, box.id, `Skrzynka gazowa stoi ${number(Math.max(0, gaps[0].d))} m od ${gaps[0].type === 'WINDOW' ? 'okna' : 'drzwi'}; zachowaj co najmniej ${number(G.opening)} m.`);
        if (box.mount === 'WALL' && home.elevation + box.y - groundAt(box.x, box.z) - 0.3 < G.boxLow) add('GAS', ground, box.id, `Spód skrzynki gazowej powinien być co najmniej ${number(G.boxLow)} m nad terenem.`);
        const far = edges.length ? nearestOnEdges(box.x, box.z, edges).d : 0;
        if (box.mount === 'GROUND' && far > G.far) add('GAS', ground, box.id, `Skrzynka gazowa jest ${number(far)} m od domu; powyżej ${G.far} m dodaj zawór odcinający na ścianie budynku.`);
    }

    floors.forEach((floor, index) => {
        const points = floor.points;
        for (const device of points.filter(p => p.category === 'GAS_BOILER' || p.category === 'GAS_HOB')) {
            const hob = device.category === 'GAS_HOB', what = hob ? 'płytą gazową' : 'kotłem gazowym';
            const room = rooms.find(r => r.floor === index && polygonContains(r.outline, device.x, device.z));
            if (!room) continue;
            const volume = room.area * room.height, min = hob ? G.hobVolume : G.boilerVolume;
            if (volume < min) add('GAS', index, device.id, `${room.name}: pomieszczenie z ${what} ma ${number(volume)} m³, potrzeba co najmniej ${number(min)} m³.`);
            if (room.height < G.height) add('GAS', index, device.id, `${room.name}: pomieszczenie z ${what} ma ${number(room.height)} m wysokości, potrzeba ${number(G.height)} m.`);
            const here = category => points.some(p => p.category === category && polygonContains(room.outline, p.x, p.z));
            if (!here('GAS_DETECTOR')) add('GAS', index, device.id, `${room.name}: brak czujnika gazu przy urządzeniu (zalecany).`);
            if (!here('VENT_EXHAUST')) add('GAS', index, device.id, `${room.name}: brak wywiewu${hob ? ` (kuchnia z płytą gazową: ${G.exhaust} m³/h)` : ''}.`);
        }
    });

    const sample = system => plan.runs.filter(r => r.kind === `${system}_BURIED` && r.path.some(p => p[1] < -0.3)).flatMap(r => r.path.slice(1, -1));
    const cable = sample('POWER'), pipe = sample('GAS');
    const closest = Math.min(...cable.flatMap(a => pipe.map(b => Math.hypot(a[0] - b[0], a[2] - b[2]))), Infinity);
    if (closest < SUPPLY_RULES.spacing) add('GAS', ground, null, `Kabel i rura gazowa biegną w ziemi ${number(closest)} m od siebie; zalecane co najmniej ${number(SUPPLY_RULES.spacing)} m.`);

    const meter = home.points.find(p => p.category === 'METER_BOX'), length = cableLength(plan);
    if (meter && length) {
        const { power, section } = readMeterBox(meter), drop = voltageDrop(power * 1000, length, section);
        if (drop > SUPPLY_RULES.POWER.drop) add('POWER', ground, meter.id, `Spadek napięcia na kablu zasilającym ${number(drop)}% (${number(length)} m, ${number(section)} mm², ${number(power)} kW) przekracza ${number(SUPPLY_RULES.POWER.drop)}%; zwiększ przekrój.`);
    }
    return out;
}

const escape = text => String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const color = kind => `#${PIPE_KINDS[kind].color.toString(16).padStart(6, '0')}`;

/**
 * Aksonometria instalacji (izometria, bez skali) wpisana w `area` { x, y, w, h } w mm kartki.
 * names: { idPunktu: podpis przy końcu rury }. Wysokości kondygnacji: `levels[floor]`.
 */
export function axonometrySvg(area, runs, names = {}, levels = []) {
    if (!runs.length) return '';
    const flat = runs.map(run => run.path.map(([x, y, z]) => [(x - z) * Math.cos(Math.PI / 6), (x + z) / 2 - (y + (levels[run.floor] || 0))]));
    const all = flat.flat(), xs = all.map(p => p[0]), ys = all.map(p => p[1]);
    const x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0 || 1, h = Math.max(...ys) - y0 || 1;
    const scale = Math.min((area.w - 30) / w, (area.h - 20) / h);
    const at = ([x, y]) => [round(area.x + (area.w - w * scale) / 2 + (x - x0) * scale), round(area.y + (area.h - h * scale) / 2 + (y - y0) * scale)];
    const text = (x, y, value, size = 2.8) => `<text x="${x}" y="${y}" font-size="${size}" font-family="Segoe UI, Arial, sans-serif" fill="#1b1f27">${escape(value)}</text>`;

    return runs.map((run, i) => {
        const points = flat[i].map(at), diameter = run.diameter || PIPE_KINDS[run.kind].diameter;
        // Opis pośrodku najdłuższego odcinka rury
        const long = points.slice(1).map((p, k) => [points[k], p]).sort((a, b) => Math.hypot(b[1][0] - b[0][0], b[1][1] - b[0][1]) - Math.hypot(a[1][0] - a[0][0], a[1][1] - a[0][1]))[0];
        const name = names[run.id] && !run.riser ? names[run.id] : '';
        // Wykop podpisany przy skrzynce, rura w domu przy urządzeniu
        const end = run.kind.endsWith('_BURIED') && run.id === run.from ? points[0] : points.at(-1);
        return `<polyline points="${points.map(p => p.join(',')).join(' ')}" fill="none" stroke="${color(run.kind)}" stroke-width="0.6" stroke-linejoin="round"/>`
            + `<circle cx="${end[0]}" cy="${end[1]}" r="0.9" fill="${color(run.kind)}"/>`
            + (name ? text(end[0] + 1.5, end[1] - 1.5, name, 3.2) : '')
            + (long ? text(round((long[0][0] + long[1][0]) / 2 + 1), round((long[0][1] + long[1][1]) / 2 - 1), `Ø${diameter}, ${number(run.length)} m`) : '');
    }).join('');
}
