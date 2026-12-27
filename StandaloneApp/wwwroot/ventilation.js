// Rekuperacja: bilans powietrza z pokoi, anemostaty, skrzynki rozdzielcze, kanały, czerpnia i wyrzutnia,
// dobór centrali, skropliny, kontrole, zestawienie i schemat.
// Czyste funkcje bez DOM i Three.js (testy: tests/ventilation.test.mjs). Przypomnienia, nie projekt wentylacji.
import { routeStar } from './pipes.js';
import { keepInside } from './plumbing.js';
import { labelPlace, polygonContains } from './rooms.js';

export const VENT_RULES = {
    minSupply: 30,          // m³/h na pokój z nawiewem
    perTerminal: 50,        // m³/h na anemostat
    velocity: 3,            // m/s w kanałach do anemostatów
    mainVelocity: 5,        // m/s w kanałach głównych
    inner: { 75: 0.063, 90: 0.075 },
    mains: [125, 160, 200, 250],
    units: [200, 300, 350, 400, 500, 600, 800],
    reserve: 1.2,           // zapas wydajności centrali
    intakeHeight: 2,        // czerpnia nad terenem
    apart: 1.5,             // czerpnia od wyrzutni
    longDuct: 20
};

// Kolejność ma znaczenie: „Kuchnia/hol” to kuchnia, „Łazienka dziecka” to łazienka
const ROOM_ROLES = [
    { match: /kuchn|aneks/, kind: 'EXHAUST', flow: 70 },
    { match: /łazien|lazien|pralni|kąpiel/, kind: 'EXHAUST', flow: 50 },
    { match: /\bwc\b|toalet|ubikac/, kind: 'EXHAUST', flow: 30 },
    { match: /garder|spiż|spiz|schow|pom\.? ?gosp/, kind: 'EXHAUST', flow: 15 },
    { match: /salon|sypial|pok[oó]j|gabinet|jadal|dzieck|dzienn|biur|kino/, kind: 'SUPPLY' }
];
const TERMINALS = { SUPPLY: 'VENT_SUPPLY', EXHAUST: 'VENT_EXHAUST' };
const BOXES = { SUPPLY: 'VENT_BOX_SUPPLY', EXHAUST: 'VENT_BOX_EXHAUST' };
const STREAMS = ['SUPPLY', 'EXHAUST'];

const round = v => Math.round(v * 1000) / 1000 + 0;
const number = v => String(Math.round(v * 10) / 10 + 0).replace('.', ',');
const total = list => list.reduce((s, v) => s + v, 0);
const areaOf = outline => Math.abs(outline.reduce((s, [x, z], i) => { const [nx, nz] = outline[(i + 1) % outline.length]; return s + x * nz - nx * z; }, 0)) / 2;

export const roomVent = name => {
    const role = ROOM_ROLES.find(r => r.match.test(String(name || '').toLowerCase()));
    return { kind: role?.kind || null, flow: role?.flow };
};

/** Dzieli `amount` proporcjonalnie do wag, po 5 m³/h, z minimum na pozycję; resztę dostaje największa. */
function share(amount, weights, minimum) {
    const sum = total(weights);
    const out = weights.map(w => Math.max(minimum, Math.round(amount * w / sum / 5) * 5));
    const biggest = weights.indexOf(Math.max(...weights));
    out[biggest] += amount - total(out);
    return out;
}

/** rooms: [{ floor, name, outline }]. Wynik: { rooms: [{ …, area, kind, flow }], supply, exhaust }. */
export function airBalance(rooms = []) {
    const list = rooms.map(r => ({ ...r, area: areaOf(r.outline), ...roomVent(r.name) }));
    const wet = list.filter(r => r.kind === 'EXHAUST'), dry = list.filter(r => r.kind === 'SUPPLY');
    const wanted = total(wet.map(r => r.flow));
    const amount = wet.length && dry.length ? Math.max(wanted, dry.length * VENT_RULES.minSupply) : wanted;
    if (amount > wanted) share(amount, wet.map(r => r.flow), 0).forEach((flow, i) => { wet[i].flow = flow; });
    if (dry.length && amount) share(amount, dry.map(r => r.area), VENT_RULES.minSupply).forEach((flow, i) => { dry[i].flow = flow; });
    else dry.forEach(r => { r.flow = VENT_RULES.minSupply; });
    return { rooms: list, supply: total(dry.map(r => r.flow)), exhaust: total(wet.map(r => r.flow)) };
}

const capacityOf = (diameter, velocity) => velocity * Math.PI / 4 * diameter * diameter * 3600;

/** Kanały do jednego anemostatu: { diameter, count, velocity }. */
export function ductSize(flow = 0) {
    const R = VENT_RULES, small = capacityOf(R.inner[75], R.velocity), big = capacityOf(R.inner[90], R.velocity);
    const diameter = flow <= small ? 75 : 90, count = Math.max(1, Math.ceil(flow / (diameter === 75 ? small : big)));
    return { diameter, count, velocity: round(flow / count / capacityOf(R.inner[diameter], 1)) };
}

const mainSize = flow => VENT_RULES.mains.find(d => flow <= capacityOf(d / 1000, VENT_RULES.mainVelocity)) || VENT_RULES.mains.at(-1);
export const unitSize = flow => VENT_RULES.units.find(u => u >= flow * VENT_RULES.reserve) || VENT_RULES.units.at(-1);

/** Miejsca dla `count` anemostatów wzdłuż dłuższego boku pokoju, wewnątrz jego obrysu. */
function places(outline, count) {
    const xs = outline.map(p => p[0]), zs = outline.map(p => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), along = x1 - x0 >= z1 - z0;
    const spare = labelPlace(outline) || { x: xs[0], z: zs[0] };
    return Array.from({ length: count }, (_, i) => {
        const t = (i + 0.5) / count;
        const x = round(along ? x0 + (x1 - x0) * t : (x0 + x1) / 2), z = round(along ? (z0 + z1) / 2 : z0 + (z1 - z0) * t);
        return polygonContains(outline, x, z) ? { x, z } : { x: round(spare.x), z: round(spare.z) };
    });
}

const allPoints = floors => floors.flatMap((f, floor) => f.points.filter(p => p.mount !== 'GROUND').map(p => ({ ...p, floor })));

/** Anemostaty z ich pokojami i strumieniami oraz propozycje dla pokoi, które ich nie mają. */
function terminals(floors, balance) {
    const list = allPoints(floors).filter(p => Object.values(TERMINALS).includes(p.category)).map(p => {
        const room = balance.rooms.find(r => r.floor === p.floor && polygonContains(r.outline, p.x, p.z));
        const stream = p.category === TERMINALS.SUPPLY ? 'SUPPLY' : 'EXHAUST';
        return { ...p, stream, room: room?.name, roomRef: room, flow: 0 };
    });
    const proposals = [];
    for (const room of balance.rooms) {
        if (!room.kind) continue;
        const own = list.filter(t => t.roomRef === room && t.stream === room.kind);
        for (const t of own) t.flow = round(room.flow / own.length);
        if (own.length) continue;
        const count = Math.max(1, Math.ceil(room.flow / VENT_RULES.perTerminal));
        for (const at of places(room.outline, count)) proposals.push({ category: TERMINALS[room.kind], floor: room.floor, room: room.name, ...at });
    }
    return { list, proposals };
}

/**
 * floors jak w piping.js; rooms: [{ floor, name, outline }].
 * Wynik: { runs, balance, terminals, proposals, unit: { total, capacity, chosen? }, missing: [] | ['VENT'] }.
 */
export function planVent({ floors = [], rooms = [], edges = [], via = {} } = {}) {
    const balance = airBalance(rooms), { list, proposals } = terminals(floors, balance), points = allPoints(floors);
    const unit = points.find(p => p.category === 'RECUPERATOR');
    const flow = Math.max(balance.supply, balance.exhaust);
    const chosen = Number(unit?.capacity) || undefined;
    const result = { runs: [], balance, terminals: list, proposals, unit: { total: flow, capacity: chosen || unitSize(flow), chosen }, missing: [] };
    if (!unit) {
        if (list.length || points.some(p => Object.values(BOXES).includes(p.category))) result.missing.push('VENT');
        return result;
    }

    const risers = new Set();
    const riser = (kind, from, low, high, diameter) => {
        for (let i = low; i < high; i++) {
            const key = `${i}|${kind}|${round(from.x)}|${round(from.z)}`;
            if (risers.has(key)) continue;
            risers.add(key);
            const rise = round(floors[i + 1].elevation - floors[i].elevation);
            result.runs.push({ id: from.id, kind, system: 'VENT', floor: i, from: from.id, riser: true, path: [[round(from.x), 0, round(from.z)], [round(from.x), rise, round(from.z)]], length: rise, ...(diameter && { diameter }) });
        }
    };
    // `count` kanałów od `from` do `target`; z innej kondygnacji najpierw pion w miejscu `from`
    const duct = (kind, from, target, { diameter, count = 1, level = 'CEILING', id = target.id } = {}) => {
        const { walls, height } = floors[target.floor];
        riser(kind, from, Math.min(from.floor, target.floor), Math.max(from.floor, target.floor), diameter);
        const source = from.floor === target.floor ? from : { ...from, y: level === 'CEILING' ? height : 0, wallId: undefined };
        const [run] = routeStar({ walls, height, source, targets: [target], via: level, waypoints: keepInside(source, [target], edges, via) }).runs;
        for (let i = 0; i < count && run; i++) result.runs.push({ id, kind, system: 'VENT', floor: target.floor, from: from.id, path: run.path, length: run.length, ...(diameter && { diameter }) });
    };

    const boxes = stream => points.filter(p => p.category === BOXES[stream]);
    const served = new Map();
    for (const terminal of list) {
        const own = boxes(terminal.stream), box = own.find(b => b.floor === terminal.floor) || own[0];
        const source = box || unit, size = ductSize(terminal.flow);
        served.set(source.id, (served.get(source.id) || 0) + terminal.flow);
        duct(`DUCT_${terminal.stream}`, source, terminal, { diameter: size.diameter, count: size.count });
    }
    for (const stream of STREAMS) {
        for (const box of boxes(stream)) duct(`DUCT_MAIN_${stream}`, unit, box, { diameter: mainSize(served.get(box.id) || flow) });
    }
    for (const [category, kind] of [['VENT_INTAKE', 'DUCT_INTAKE'], ['VENT_OUTLET', 'DUCT_OUTLET']]) {
        const end = points.find(p => p.category === category);
        if (end) duct(kind, unit, end, { diameter: mainSize(flow) });
    }
    const gap = p => Math.abs(p.x - unit.x) + Math.abs(p.z - unit.z) + 10 * Math.abs(p.floor - unit.floor);
    const stack = points.filter(p => p.category === 'STACK').sort((a, b) => gap(a) - gap(b))[0];
    if (stack) duct('CONDENSATE', unit, { ...stack, floor: unit.floor, y: 0 }, { level: 'FLOOR', id: unit.id });
    return result;
}

const WORD = { SUPPLY: 'nawiewu', EXHAUST: 'wywiewu' };

/** Wynik: [{ system: 'VENT', floor, id, text }]. */
export function ventChecks({ floors = [], plan, groundAt = () => 0 } = {}) {
    const out = [], R = VENT_RULES, points = allPoints(floors);
    const unit = points.find(p => p.category === 'RECUPERATOR');
    if (!plan || (!unit && !plan.terminals.length)) return out;
    const add = (floor, id, text) => out.push({ system: 'VENT', floor, id, text });

    for (const room of plan.balance.rooms) {
        if (room.kind && !plan.terminals.some(t => t.roomRef === room && t.stream === room.kind)) add(room.floor, unit?.id, `${room.name}: brak ${WORD[room.kind]} (${room.flow} m³/h).`);
    }
    for (const t of plan.terminals) {
        const kind = t.roomRef?.kind;
        if (kind && kind !== t.stream) add(t.floor, t.id, `${t.stream === 'SUPPLY' ? 'Nawiew' : 'Wywiew'} w pomieszczeniu ${t.room}: tu powinien być ${kind === 'SUPPLY' ? 'nawiew' : 'wywiew'}.`);
    }
    for (const t of plan.terminals) {
        if (t.roomRef?.kind) continue;
        add(t.floor, t.id, t.room ? `Anemostat w pomieszczeniu ${t.room} nie ma strumienia: to pomieszczenie nie liczy się w bilansie.` : 'Anemostat poza pomieszczeniami nie ma strumienia.');
    }
    if (!unit) return out;

    const intake = points.find(p => p.category === 'VENT_INTAKE'), outlet = points.find(p => p.category === 'VENT_OUTLET');
    if (!intake) add(unit.floor, unit.id, 'Brak czerpni: centrala nie ma skąd brać świeżego powietrza.');
    if (!outlet) add(unit.floor, unit.id, 'Brak wyrzutni: zużyte powietrze nie ma wyjścia z domu.');
    if (intake) {
        const height = floors[intake.floor].elevation + intake.y - groundAt(intake.x, intake.z);
        if (height < R.intakeHeight - 1e-6) add(intake.floor, intake.id, `Czerpnia jest ${number(height)} m nad terenem; co najmniej ${R.intakeHeight} m.`);
        if (outlet) {
            const rise = (floors[intake.floor].elevation + intake.y) - (floors[outlet.floor].elevation + outlet.y);
            const apart = Math.hypot(intake.x - outlet.x, intake.z - outlet.z, rise);
            if (apart < R.apart) add(intake.floor, intake.id, `Czerpnia jest ${number(apart)} m od wyrzutni; na jednej ścianie co najmniej ${number(R.apart)} m.`);
        }
    }
    if (plan.unit.chosen && plan.unit.chosen < plan.unit.total) add(unit.floor, unit.id, `Centrala ma wydajność ${plan.unit.chosen} m³/h, a bilans wymaga ${plan.unit.total} m³/h.`);
    if (!plan.runs.some(r => r.kind === 'CONDENSATE')) add(unit.floor, unit.id, 'Odpływ skroplin z centrali nie ma dokąd iść: dodaj pion kanalizacyjny.');
    for (const t of plan.terminals) {
        const run = plan.runs.find(r => r.id === t.id && !r.riser);
        if (run && run.length > R.longDuct) add(t.floor, t.id, `Kanał do anemostatu (${t.room || 'poza pokojem'}) ma ${number(run.length)} m; powyżej ${R.longDuct} m rosną opory, przenieś skrzynkę bliżej.`);
    }
    return out;
}

/** Elementy poza kanałami: [{ name, count }]. */
export function ventFittings({ floors = [], plan } = {}) {
    const points = allPoints(floors), count = category => points.filter(p => p.category === category).length;
    if (!count('RECUPERATOR')) return [];
    return [
        { name: `Centrala wentylacyjna ${plan.unit.capacity} m³/h`, count: 1 },
        { name: 'Anemostat nawiewny', count: count('VENT_SUPPLY') },
        { name: 'Anemostat wywiewny', count: count('VENT_EXHAUST') },
        { name: 'Skrzynka rozdzielcza', count: count('VENT_BOX_SUPPLY') + count('VENT_BOX_EXHAUST') },
        { name: 'Tłumik na kanale głównym (nawiew i wywiew)', count: 2 },
        { name: 'Czerpnia', count: count('VENT_INTAKE') },
        { name: 'Wyrzutnia', count: count('VENT_OUTLET') },
        { name: 'Syfon skroplin', count: 1 }
    ].filter(f => f.count);
}

const escape = text => String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** Schemat: czerpnia i wyrzutnia → centrala → skrzynki → anemostaty. `area` w mm kartki. */
export function ventSchemeSvg(area, plan) {
    const text = (x, y, value, size = 3, anchor = 'start') => `<text x="${round(x)}" y="${round(y)}" font-size="${size}" text-anchor="${anchor}" font-family="Segoe UI, Arial, sans-serif" fill="#1b1f27">${escape(value)}</text>`;
    const line = (points, color, width = 0.6) => `<polyline points="${points.map(p => p.map(round).join(',')).join(' ')}" fill="none" stroke="${color}" stroke-width="${width}"/>`;
    const block = (x, y, w, h, rows) => `<rect x="${round(x)}" y="${round(y)}" width="${w}" height="${h}" fill="#fff" stroke="#1b1f27" stroke-width="0.35"/>`
        + rows.map((row, i) => text(x + w / 2, y + h / 2 + (i - (rows.length - 1) / 2) * 4 + 1, row, i ? 2.6 : 3.2, 'middle')).join('');

    const cx = area.x + area.w / 2, top = area.y + 8;
    let svg = block(cx - 25, top, 50, 16, [`Centrala ${plan.unit.capacity} m³/h`, `bilans ${plan.unit.total} m³/h`]);
    svg += block(area.x + 10, top + 2, 40, 12, ['Czerpnia']) + line([[area.x + 50, top + 8], [cx - 25, top + 8]], '#1971c2', 1);
    svg += block(area.x + area.w - 50, top + 2, 40, 12, ['Wyrzutnia']) + line([[cx + 25, top + 8], [area.x + area.w - 50, top + 8]], '#495057', 1);

    [['SUPPLY', 'Nawiew', '#0c8599', 0], ['EXHAUST', 'Wywiew', '#099268', 1]].forEach(([stream, title, color, column]) => {
        const own = plan.terminals.filter(t => t.stream === stream);
        const x = area.x + 10 + column * area.w / 2, boxY = top + 30, first = boxY + 22;
        const step = Math.min(11, (area.y + area.h - first - 4) / Math.max(1, own.length));
        svg += line([[cx + (column ? 12 : -12), top + 16], [cx + (column ? 12 : -12), top + 23], [x + 20, top + 23], [x + 20, boxY]], color, 1);
        svg += block(x, boxY, 40, 12, [title, `${round(total(own.map(t => t.flow)))} m³/h`]);
        own.forEach((t, i) => {
            const y = first + i * step, size = ductSize(t.flow);
            svg += line([[x + 6, boxY + 12], [x + 6, y], [x + 22, y]], color)
                + `<circle cx="${round(x + 24)}" cy="${round(y)}" r="2" fill="#fff" stroke="${color}" stroke-width="0.5"/>`
                + text(x + 29, y + 1, `${t.room || 'poza pokojem'}: ${number(t.flow)} m³/h, ${size.count}×Ø${size.diameter}`, Math.min(3, step * 0.5));
        });
    });
    return svg;
}
