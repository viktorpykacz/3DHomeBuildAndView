// Instalacja całego domu: obwody z circuits.js z trasami z wiring.js, długości kabli i przewody niskoprądowe.
// Czyste funkcje bez DOM i Three.js (testy: tests/electrical.test.mjs).

import { planCircuits } from './circuits.js';
import { WIRING_RULES, routeCircuit } from './wiring.js';

/** Meble z katalogu, które mają zasilanie: assetId → rodzaj urządzenia w circuits.js. */
export const DEVICE_KINDS = {
    kitchen_hob: 'HOB', kitchen_dishwasher: 'DISHWASHER', appliance_dishwasher_60: 'DISHWASHER',
    kitchen_fridge: 'FRIDGE', appliance_fridge_60: 'FRIDGE', kitchen_hood: 'HOOD', washer: 'WASHER'
};

export const WIRING_VIA = { WALL: 'w ścianach', FLOOR: 'w posadzce', CEILING: 'w stropie' };

/** Ustawienia tras z projectData.wiring; `via` dotyczy gniazd, urządzeń i przewodów niskoprądowych. */
export const readWiring = wiring => ({ via: Object.hasOwn(WIRING_VIA, wiring?.via ?? '') ? wiring.via : 'WALL' });

const round = v => Math.round(v * 1000) / 1000 + 0;
const KITCHEN = /kuchni|aneks/i;

/** Ściana, przy której stoi pion (najbliższa oś w zasięgu pół metra), albo undefined. */
function wallAt(walls, x, z) {
    let best, gap = 0.5;
    for (const w of walls) {
        const dx = w.end.x - w.start.x, dz = w.end.z - w.start.z, l2 = dx * dx + dz * dz;
        const t = l2 ? Math.max(0, Math.min(1, ((x - w.start.x) * dx + (z - w.start.z) * dz) / l2)) : 0;
        const d = Math.hypot(x - w.start.x - dx * t, z - w.start.z - dz * t);
        if (d < gap) { gap = d; best = w.id; }
    }
    return best;
}

/**
 * Trasy od `origin` { floor, point } do punktów `ids` na wszystkich kondygnacjach. Na każdej innej kondygnacji
 * niż źródło przewód wychodzi z pionu w miejscu źródła. `star`: osobny przewód do każdego punktu.
 */
function route(floors, origin, ids, places, { via, zone, star }) {
    const out = { length: 0, cables: 0, extra: 0, paths: [], unrouted: [] };
    const byFloor = new Map();
    for (const id of ids) {
        const place = places.get(id);
        if (!byFloor.has(place.floor)) byFloor.set(place.floor, []);
        byFloor.get(place.floor).push(place.point);
    }
    const home = floors[origin.floor];
    for (const [index, points] of [...byFloor].sort((a, b) => a[0] - b[0])) {
        const floor = floors[index], { point } = origin;
        const source = index === origin.floor ? point : { id: point.id, x: point.x, y: point.y, z: point.z, wallId: wallAt(floor.walls, point.x, point.z) };
        // Punkt na terenie: w domu trasa kończy się na przejściu przez ścianę, dalej prosto po terenie
        const targets = points.map(p => p.exit ? { id: p.id, x: p.exit.x, y: WIRING_RULES.bottom, z: p.exit.z, wallId: p.exit.wallId ?? wallAt(floor.walls, p.exit.x, p.exit.z) } : p);
        const found = routeCircuit({ walls: floor.walls, height: floor.height, source, points: targets, via, zone, star });
        out.unrouted.push(...found.unreached);
        if (!found.routes.length) continue;
        const riser = index === origin.floor ? 0 : Math.abs(floor.elevation - home.elevation);
        // W łańcuchu pion jest jeden dla obwodu, w gwieździe każdy przewód ma własny
        out.length += found.length + riser * (star ? found.routes.length : 1);
        out.cables += found.routes.length;
        for (const r of found.routes) out.paths.push({ floor: index, to: r.to, path: r.path });
        for (const p of points.filter(p => p.exit && !found.unreached.includes(p.id))) {
            out.length += p.exit.length;
            out.paths.push({ floor: index, to: p.id, path: [[p.exit.x, WIRING_RULES.bottom, p.exit.z], [p.x, p.y, p.z]].map(q => q.map(round)) });
        }
    }
    return { ...out, length: round(out.length), cableLength: round(out.length + 2 * WIRING_RULES.endReserve * out.cables) };
}

const NONE = { length: 0, cableLength: 0, paths: [], unrouted: [] };

/**
 * floors: [{ elevation, height, walls, links, points: [{ id, category, x, y, z, wallId?, room, circuit?, exit? }],
 * devices: [{ id, kind, x, y, z, wallId?, room }] }]. Rozdzielnica to pierwsza SWITCHBOARD, a internet, TV
 * i kamery idą do pierwszej szafy RACK. Bez nich obwody są policzone, ale bez tras.
 * Wynik: { circuits, low, board, unassigned, totals: [{ cable, length }], missing: { board, rack } }.
 */
export function planElectrical({ floors = [], via = 'WALL' } = {}) {
    const places = new Map();
    floors.forEach((floor, index) => [...floor.points, ...floor.devices].forEach(point => places.set(point.id, { floor: index, point })));
    const find = category => [...places.values()].find(p => p.point.category === category) || null;
    const panel = find('SWITCHBOARD'), rack = find('RACK');

    const plan = planCircuits({
        points: floors.flatMap((f, floor) => f.points.map(p => ({ id: p.id, category: p.category, floor, room: p.room, circuit: p.circuit }))),
        links: floors.flatMap(f => f.links || []),
        devices: floors.flatMap((f, floor) => f.devices.map(d => ({ id: d.id, kind: d.kind, floor, room: d.room })))
    });

    const circuits = plan.circuits.map(c => {
        if (!panel) return { ...c, ...NONE };
        const zone = c.kind === 'LIGHT' ? 'TOP' : c.kind === 'SOCKET' && c.points.some(id => KITCHEN.test(places.get(id).point.room || '')) ? 'MIDDLE' : 'BOTTOM';
        return { ...c, ...route(floors, panel, c.points, places, { via: c.kind === 'LIGHT' ? 'WALL' : via, zone, star: false }) };
    });
    const low = plan.low.map(l => ({ ...l, ...(rack ? route(floors, rack, [l.pointId], places, { via, zone: 'BOTTOM', star: true }) : NONE) }));

    const totals = new Map();
    for (const item of [...circuits, ...low]) {
        if (item.cableLength) totals.set(item.cable, round((totals.get(item.cable) || 0) + item.cableLength));
    }
    return {
        circuits, low, board: plan.board, unassigned: plan.unassigned,
        totals: [...totals].map(([cable, length]) => ({ cable, length })),
        missing: { board: !panel, rack: !rack && low.length > 0 }
    };
}
