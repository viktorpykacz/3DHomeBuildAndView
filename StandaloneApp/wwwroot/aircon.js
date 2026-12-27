// Klimatyzacja: moc pokoju, jednostki, rury czynnika, przewód komunikacyjny, skropliny, kontrole i schemat.
// Czyste funkcje bez DOM i Three.js (testy: tests/aircon.test.mjs). Przypomnienia, nie dobór projektowy.
import { behindWall, nearestOnEdges } from './supply.js';
import { keepInside } from './plumbing.js';
import { routeStar } from './pipes.js';
import { polygonContains } from './rooms.js';

export const AC_RULES = {
    perArea: 0.08,          // kW na m² podłogi
    perGlass: 0.15,         // kW na m² szyb
    indoor: [2, 2.5, 3.5, 5, 7],
    multi: [4, 5, 7, 8, 10, 12, 14],
    diversity: 0.8,         // nie wszystkie pokoje chłodzą naraz
    maxUnits: 5,
    maxLength: 20,          // m na jednostkę, gdy karta urządzenia nie mówi inaczej
    maxRise: 10,
    minLength: 3,
    fall: 0.01,             // spadek skroplin
    hours: 350,             // godzin chłodzenia pełną mocą w roku
    seer: 6
};

const INDOOR = ['AC_WALL', 'AC_CASSETTE'];
const round = v => Math.round(v * 1000) / 1000 + 0;
const number = v => String(Math.round(v * 100) / 100 + 0).replace('.', ',');
const lengthOf = path => round(path.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - path[i][0], p[1] - path[i][1], p[2] - path[i][2]), 0));
const gap = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.z - b.z);

export const roomCooling = (area, glass = 0) => area * AC_RULES.perArea + glass * AC_RULES.perGlass;
export const indoorSize = kw => AC_RULES.indoor.find(s => s >= kw - 1e-9) || AC_RULES.indoor.at(-1);
export const outdoorSize = sizes => sizes.length === 1 ? sizes[0]
    : AC_RULES.multi.find(s => s >= sizes.reduce((a, b) => a + b, 0) * AC_RULES.diversity - 1e-9) || AC_RULES.multi.at(-1);
export const pipeSizes = kw => kw <= 3.5 ? { liquid: 6.35, gas: 9.52 } : kw <= 7 ? { liquid: 6.35, gas: 12.7 } : { liquid: 9.52, gas: 15.88 };

/**
 * floors jak w piping.js; rooms: [{ floor, name, outline, area, glass }]; ground: kondygnacja na terenie.
 * Wynik: { runs, units: [{ id, floor, room, need, size, outdoor, length, rise }], outdoors: [{ id, floor, count, size, maxLength, maxRise }], totalKw, missing }.
 */
export function planAircon({ floors = [], rooms = [], ground = 0, edges = [], via = {} } = {}) {
    const all = floors.flatMap((f, floor) => f.points.map(p => ({ ...p, floor })));
    const indoor = all.filter(p => INDOOR.includes(p.category)), outside = all.filter(p => p.category === 'AC_OUTDOOR');
    const result = { runs: [], units: [], outdoors: [], totalKw: 0, missing: [] };
    if (!indoor.length) return result;

    const roomOf = p => rooms.find(r => r.floor === p.floor && polygonContains(r.outline, p.x, p.z));
    const inRoom = new Map();
    for (const unit of indoor) { const room = roomOf(unit); if (room) inRoom.set(room, (inRoom.get(room) || 0) + 1); }
    const height = p => floors[p.floor].elevation + p.y;

    for (const unit of indoor) {
        const room = roomOf(unit), need = room ? roomCooling(room.area, room.glass) / inRoom.get(room) : 0;
        const size = Number(unit.cooling) || indoorSize(need);
        const out = [...outside].sort((a, b) => gap(a, unit) - gap(b, unit))[0];
        const entry = { id: unit.id, floor: unit.floor, room: room?.name, need: round(need), size, outdoor: out?.id, length: 0, rise: 0 };
        result.units.push(entry);
        result.totalKw += size;
    }
    result.totalKw = round(result.totalKw);
    if (!outside.length) { result.missing.push('AIRCON'); return result; }

    for (const entry of result.units) {
        const unit = indoor.find(u => u.id === entry.id), out = outside.find(o => o.id === entry.outdoor), floor = floors[unit.floor];
        // Od jednostki pod sufitem do miejsca w ścianie naprzeciw jednostki zewnętrznej i w dół do niej
        const wall = edges.length ? nearestOnEdges(out.x, out.z, edges) : { x: out.x, z: out.z };
        const inner = edges.length ? behindWall(wall, edges) : wall;
        const target = { id: unit.id, x: inner.x, y: floor.height, z: inner.z };
        const [inside] = routeStar({ walls: floor.walls, height: floor.height, source: unit, targets: [target], via: 'CEILING', waypoints: keepInside(unit, [target], edges, via) }).runs;
        const below = round(height(out) - floor.elevation);
        const path = [...inside.path, [round(wall.x), floor.height, round(wall.z)], [round(wall.x), below, round(wall.z)], [round(out.x), below, round(wall.z)], [round(out.x), below, round(out.z)]]
            .filter((p, i, list) => !i || Math.hypot(p[0] - list[i - 1][0], p[1] - list[i - 1][1], p[2] - list[i - 1][2]) > 1e-6);
        entry.length = lengthOf(path);
        entry.rise = round(Math.abs(height(unit) - height(out)));
        const sizes = pipeSizes(entry.size), base = { id: unit.id, system: 'AIRCON', floor: unit.floor, from: out.id, path, length: entry.length };
        result.runs.push({ ...base, kind: 'REFRIGERANT_LIQUID', diameter: sizes.liquid }, { ...base, kind: 'REFRIGERANT_GAS', diameter: sizes.gas }, { ...base, kind: 'AC_CABLE' });

        // Skropliny: poziomo do najbliższego pionu, coraz niżej
        const stack = all.filter(p => p.category === 'STACK').sort((a, b) => (gap(a, unit) + 10 * Math.abs(a.floor - unit.floor)) - (gap(b, unit) + 10 * Math.abs(b.floor - unit.floor)))[0];
        if (stack) {
            const corner = (keepInside(unit, [{ ...stack, id: 'c' }], edges).c || [{ x: stack.x, z: unit.z }])[0];
            const first = gap(unit, corner), total = first + gap(corner, stack);
            const at = (x, z, gone) => [round(x), round(unit.y - AC_RULES.fall * gone - (gone ? 0.05 : 0)), round(z)];
            const drain = [[round(unit.x), round(unit.y), round(unit.z)], at(corner.x, corner.z, first), at(stack.x, stack.z, total)]
                .filter((p, i, list) => !i || Math.hypot(p[0] - list[i - 1][0], p[2] - list[i - 1][2]) > 1e-6);
            result.runs.push({ id: unit.id, kind: 'CONDENSATE', system: 'AIRCON', floor: unit.floor, from: unit.id, path: drain, length: lengthOf(drain) });
        }
    }
    for (const out of outside) {
        const served = result.units.filter(u => u.outdoor === out.id);
        if (served.length) result.outdoors.push({ id: out.id, floor: out.floor, count: served.length, size: outdoorSize(served.map(u => u.size)), maxLength: Number(out.maxLength) || AC_RULES.maxLength, maxRise: Number(out.maxRise) || AC_RULES.maxRise });
    }
    return result;
}

/** Wynik: [{ system: 'AIRCON', floor, id, text }]. */
export function acChecks({ plan, floors = [], edges = [] } = {}) {
    const out = [];
    if (!plan?.units.length) return out;
    const add = (floor, id, text) => out.push({ system: 'AIRCON', floor, id, text });
    for (const u of plan.units) {
        const name = u.room || 'Poza pomieszczeniami';
        if (u.need > u.size + 1e-9) add(u.floor, u.id, `${name}: jednostka ${number(u.size)} kW to za mało, pokój potrzebuje ok. ${number(u.need)} kW.`);
        const outdoor = plan.outdoors.find(o => o.id === u.outdoor);
        if (!outdoor) continue;
        if (u.length > outdoor.maxLength) add(u.floor, u.id, `${name}: rury mają ${number(u.length)} m, powyżej ${number(outdoor.maxLength)} m z karty urządzenia.`);
        if (u.length < AC_RULES.minLength) add(u.floor, u.id, `${name}: rury mają tylko ${number(u.length)} m; zwykle wymagane są co najmniej ${AC_RULES.minLength} m.`);
        if (u.rise > outdoor.maxRise) add(u.floor, u.id, `${name}: różnica wysokości ${number(u.rise)} m, powyżej ${number(outdoor.maxRise)} m z karty urządzenia.`);
        const drain = plan.runs.find(r => r.id === u.id && r.kind === 'CONDENSATE');
        if (!drain) add(u.floor, u.id, `${name}: odpływ skroplin nie ma dokąd iść, dodaj pion kanalizacyjny.`);
        else if (drain.path.at(-1)[1] < 0) add(u.floor, u.id, `${name}: skropliny nie zejdą ze spadkiem do pionu, potrzebna pompka.`);
    }
    for (const o of plan.outdoors) {
        if (o.count > AC_RULES.maxUnits) add(o.floor, o.id, `Jednostka zewnętrzna ma ${o.count} wewnętrznych; typowy multisplit obsługuje do ${AC_RULES.maxUnits}.`);
        const point = floors[o.floor]?.points.find(p => p.id === o.id);
        if (point?.mount === 'GROUND' && edges.length) {
            const wall = nearestOnEdges(point.x, point.z, edges), away = Math.hypot(point.x - wall.x, point.z - wall.z);
            if (away < 0.3) add(o.floor, o.id, `Jednostka zewnętrzna stoi ${number(away)} m od osi ściany: zostaw miejsce na przepływ powietrza i serwis.`);
        }
    }
    return out;
}

/** Urządzenia i drobiazgi poza rurami: [{ name, count }]. */
export function acFittings({ plan } = {}) {
    if (!plan?.units.length) return [];
    return [
        { name: 'Jednostka zewnętrzna klimatyzacji', count: plan.outdoors.length },
        ...[...new Set(plan.units.map(u => u.size))].sort((a, b) => a - b).map(size => ({ name: `Jednostka wewnętrzna ${number(size)} kW`, count: plan.units.filter(u => u.size === size).length })),
        { name: 'Syfon skroplin', count: plan.runs.filter(r => r.kind === 'CONDENSATE').length }
    ].filter(f => f.count);
}

const escape = text => String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** Schemat połączeń: jednostka zewnętrzna i jej wewnętrzne. `area` w mm kartki. */
export function acSchemeSvg(area, plan) {
    const text = (x, y, value, size = 3, anchor = 'start') => `<text x="${round(x)}" y="${round(y)}" font-size="${size}" text-anchor="${anchor}" font-family="Segoe UI, Arial, sans-serif" fill="#1b1f27">${escape(value)}</text>`;
    const block = (x, y, w, h, rows) => `<rect x="${round(x)}" y="${round(y)}" width="${w}" height="${h}" fill="#fff" stroke="#1b1f27" stroke-width="0.35"/>`
        + rows.map((row, i) => text(x + w / 2, y + h / 2 + (i - (rows.length - 1) / 2) * 4 + 1, row, i ? 2.6 : 3.2, 'middle')).join('');
    const step = Math.min(18, (area.h - 16) / Math.max(1, plan.units.length + plan.outdoors.length));
    let svg = '', y = area.y + 8;
    for (const out of plan.outdoors) {
        const served = plan.units.filter(u => u.outdoor === out.id);
        svg += block(area.x + 8, y, 46, 14, [`Zewnętrzna ${number(out.size)} kW`, `zasilanie 230 V, osobny obwód`]);
        served.forEach((u, i) => {
            const row = y + 7 + i * step, sizes = pipeSizes(u.size);
            svg += `<polyline points="${round(area.x + 54)},${round(y + 7)} ${round(area.x + 64)},${round(y + 7)} ${round(area.x + 64)},${round(row)} ${round(area.x + 190)},${round(row)}" fill="none" stroke="#1098ad" stroke-width="0.6"/>`
                + text(area.x + 68, row - 1.2, `Ø${number(sizes.liquid)} / Ø${number(sizes.gas)}, przewód 4×1,5, ${number(u.length)} m, przewyższenie ${number(u.rise)} m`, 2.4)
                + block(area.x + 190, row - 5, 70, 10, [`${u.room || 'poza pokojem'}: ${number(u.size)} kW`])
                + text(area.x + 264, row + 1, `potrzeba ok. ${number(u.need)} kW, skropliny Ø32`, 2.6);
        });
        y += Math.max(1, served.length) * step + 8;
    }
    return svg;
}
