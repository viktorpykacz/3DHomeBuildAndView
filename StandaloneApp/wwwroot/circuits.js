// Obwody elektryczne, przewody niskoprądowe i wyposażenie rozdzielnicy.
// Czyste funkcje bez DOM i Three.js (testy: tests/circuits.test.mjs).

import { MEP_TYPES } from './mep.js';

export const CIRCUIT_RULES = {
    maxLights: 12,
    maxSockets: 10,
    maxKitchenSockets: 6,
    maxRcdCircuits: 6,
    rowModules: 18,
    reserve: 0.2,
    rcd: 30,
    lightCable: '3×1,5',
    lightSection: 1.5,
    lightBreaker: 'B10',
    lightPower: 50,
    socketCable: '3×2,5',
    socketSection: 2.5,
    socketBreaker: 'B16',
    socketPower: 200,
    kitchenSocketPower: 350,
    wetSocketPower: 350,
    mainSwitchModules: 3,
    spdModules: 4,
    rcdModules: 4
};

const KITCHEN_RE = /kuchni|aneks/i;
const WET_RE = /[łl]az|\bwc\b|toalet|natrysk|prysznic|ubikacj/i;

const HOME_LIGHTS = new Set(['CEILING_LIGHT', 'WALL_LIGHT']);
const OUTDOOR_LIGHTS = new Set(['GARDEN_LIGHT', 'DRIVE_LIGHT', 'FACADE_LIGHT']);
const SWITCHES = new Set(['SWITCH_SINGLE', 'SWITCH_DOUBLE', 'SWITCH_STAIR', 'SWITCH_CROSS', 'DIMMER', 'MOTION_SENSOR', 'BLIND_SWITCH', 'THERMOSTAT']); // sterowniki i czujniki zasila obwód oświetlenia
const HOME_SOCKETS = new Set(['SOCKET_230', 'SOCKET_230_DOUBLE', 'SOCKET_USB', 'SOCKET_FLOOR']);
const OUTDOOR_SOCKETS = new Set(['SOCKET_OUTDOOR', 'SOCKET_POST']);
const IGNORED_POINTS = new Set(['SWITCHBOARD', 'SUBBOARD', 'BATTERY']);
const SKIPPED_LAYERS = new Set(['WATER', 'SEWAGE', 'HEATING', 'VENT', 'AIRCON', 'AUDIO']); // jednostki wewnętrzne zasila zewnętrzna, głośniki amplituner

const LOW_CABLES = {
    LAN: { cable: 'U/UTP kat. 6', label: 'Gniazdo sieciowe' },
    WIFI: { cable: 'U/UTP kat. 6', label: 'Punkt Wi-Fi' },
    CAMERA: { cable: 'U/UTP kat. 6', label: 'Kamera IP' },
    TV: { cable: 'RG-6', label: 'Gniazdo antenowe' }
};

const OWN_POINT_SPECS = {
    AV_RECEIVER: { label: 'Sprzęt audio-wideo', phases: 1, cable: '3×2,5', section: 2.5, breaker: 'B16', power: 1000 },
    AC_OUTDOOR: { label: 'Klimatyzacja', phases: 1, cable: '3×2,5', section: 2.5, breaker: 'B16', power: 2500 },
    SOCKET_400: { label: 'Gniazdo siłowe 400 V', phases: 3, cable: '5×2,5', section: 2.5, breaker: 'B16', power: 4000 },
    SAUNA_SUPPLY: { label: 'Zasilanie sauny 400 V', phases: 3, cable: '5×2,5', section: 2.5, breaker: 'B16', power: 6000 },
    HOT_TUB_SUPPLY: { label: 'Zasilanie jacuzzi', phases: 1, cable: '3×4', section: 4, breaker: 'B20', power: 3000 },
    EV_CHARGER: { label: 'Ładowarka samochodu', phases: 3, cable: '5×4', section: 4, breaker: 'B20', power: 11000 },
    HEAT_SOURCE: { label: 'Pompa ciepła lub kocioł', phases: 3, cable: '5×2,5', section: 2.5, breaker: 'B16', power: 4000 },
    INVERTER: { label: 'Falownik', phases: 3, cable: '5×4', section: 4, breaker: 'B25', power: 10000 },
    RACK: { label: 'Szafa rack', phases: 1, cable: '3×2,5', section: 2.5, breaker: 'B16', power: 300 },
    RECUPERATOR: { label: 'Rekuperator', phases: 1, cable: '3×1,5', section: 1.5, breaker: 'B10', power: 200 },
    GATE_SUPPLY: { label: 'Zasilanie napędu bramy', phases: 1, cable: '3×1,5', section: 1.5, breaker: 'B10', power: 300 }
};

const DEVICE_SPECS = {
    HOB: { label: 'Płyta grzewcza', phases: 3, cable: '5×2,5', section: 2.5, breaker: 'B16', power: 7000 },
    OVEN: { label: 'Piekarnik', phases: 1, cable: '3×2,5', section: 2.5, breaker: 'B16', power: 2500 },
    MICROWAVE: { label: 'Mikrofalówka', phases: 1, cable: '3×2,5', section: 2.5, breaker: 'B16', power: 1200 },
    DISHWASHER: { label: 'Zmywarka', phases: 1, cable: '3×2,5', section: 2.5, breaker: 'B16', power: 2000 },
    WASHER: { label: 'Pralka', phases: 1, cable: '3×2,5', section: 2.5, breaker: 'B16', power: 2000 },
    DRYER: { label: 'Suszarka', phases: 1, cable: '3×2,5', section: 2.5, breaker: 'B16', power: 1500 },
    FRIDGE: { label: 'Lodówka', phases: 1, cable: '3×2,5', section: 2.5, breaker: 'B16', power: 200 }
};

const HOOD_POWER = 200;
const KIND_ORDER = ['LIGHT', 'SOCKET', 'DEVICE'];
const KIND_PREFIX = { LIGHT: 'O', SOCKET: 'G', DEVICE: 'U' };

const cmpStr = (a, b) => a.localeCompare(b, 'pl', { numeric: true }) || (a < b ? -1 : a > b ? 1 : 0);

const cmpItems = (a, b) =>
    a.floor - b.floor
    || (a.room ? 0 : 1) - (b.room ? 0 : 1)
    || cmpStr(a.room, b.room)
    || cmpStr(a.id, b.id);

const breakerAmps = breaker => Number(/\d+/.exec(String(breaker))?.[0] || 0);

const withRoom = (label, rooms) => {
    const named = [...new Set(rooms.filter(Boolean))];
    if (!named.length) return label;
    const shown = named.length <= 3 ? named.join(', ') : `${named.slice(0, 3).join(', ')} (+${named.length - 3})`;
    return `${label} – ${shown}`;
};

/**
 * Grupuje punkty z jednej kondygnacji i strefy w obwody o pojemności `limit`.
 * Pokoju mieszczącego się w limicie nie dzieli; większy pokój dzieli równomiernie.
 */
function packByRoom(items, limit) {
    const cap = Math.max(1, Math.floor(Number(limit) || 1));
    const byRoom = new Map();
    for (const item of items) {
        const key = item.room;
        if (!byRoom.has(key)) byRoom.set(key, []);
        byRoom.get(key).push(item);
    }
    const bins = [];
    for (const roomItems of byRoom.values()) {
        if (roomItems.length > cap) {
            const chunks = Math.ceil(roomItems.length / cap);
            let offset = 0;
            for (let i = 0; i < chunks; i++) {
                const size = Math.ceil((roomItems.length - offset) / (chunks - i));
                bins.push(roomItems.slice(offset, offset + size));
                offset += size;
            }
            continue;
        }
        const fit = bins.find(b => b.length + roomItems.length <= cap);
        if (fit) fit.push(...roomItems);
        else bins.push([...roomItems]);
    }
    return bins.sort((a, b) => cmpItems(a[0], b[0]));
}

function socketZoneOf(item) {
    if (item.outdoor) return 'OUTDOOR';
    if (item.isHood || KITCHEN_RE.test(item.room)) return 'KITCHEN';
    if (WET_RE.test(item.room)) return 'WET';
    return 'HOME';
}

function itemPower(item, rules) {
    if (Number.isFinite(item.explicitPower) && item.explicitPower >= 0) return item.explicitPower;
    if (item.role === 'SWITCH') return 0;
    if (item.role === 'LIGHT') return rules.lightPower;
    if (item.role === 'DEVICE') return item.spec.power;
    if (item.isHood) return HOOD_POWER;
    const zone = socketZoneOf(item);
    if (zone === 'KITCHEN') return rules.kitchenSocketPower;
    if (zone === 'WET') return rules.wetSocketPower;
    return rules.socketPower;
}

function groupLabel(kind, zone, items) {
    const rooms = items.map(it => it.room);
    if (kind === 'LIGHT') return zone === 'OUTDOOR' ? 'Oświetlenie zewnętrzne' : withRoom('Oświetlenie', rooms);
    if (zone === 'OUTDOOR') return 'Gniazda zewnętrzne';
    if (zone === 'KITCHEN') return withRoom(rooms.some(Boolean) ? 'Gniazda' : 'Gniazda kuchenne', rooms);
    if (zone === 'WET') return withRoom(rooms.some(Boolean) ? 'Gniazda' : 'Gniazda łazienkowe', rooms);
    return withRoom('Gniazda', rooms);
}

/** Rozkłada fazy L1/L2/L3 dla obwodów 1F zachłannie od największej mocy (LPT). */
function assignPhases(circuits) {
    const loads = { L1: 0, L2: 0, L3: 0 }, counts = { L1: 0, L2: 0, L3: 0 };
    const phases = ['L1', 'L2', 'L3'];
    for (const c of circuits) {
        if (c.phases === 3) c.phase = '3F';
    }
    const single = circuits.filter(c => c.phases === 1)
        .sort((a, b) => b.power - a.power || cmpStr(a.id, b.id));
    for (const c of single) {
        const best = phases.reduce((p, q) =>
            loads[q] < loads[p] || (loads[q] === loads[p] && counts[q] < counts[p]) ? q : p
        );
        c.phase = best;
        loads[best] += c.power;
        counts[best]++;
    }
}

/** Zestawienie aparatów i rzędów rozdzielnicy dla listy obwodów. */
function buildBoard(circuits, rules) {
    if (!circuits.length) return { items: [], modules: 0, rows: 0 };
    const items = [
        { name: 'Wyłącznik główny 3P', modules: rules.mainSwitchModules, count: 1 },
        { name: 'Ogranicznik przepięć 4P', modules: rules.spdModules, count: 1 }
    ];
    const rcdProtected = circuits.filter(c => (c.rcd ?? 0) > 0).length;
    if (rcdProtected > 0) {
        const perRcd = Math.max(1, Math.floor(Number(rules.maxRcdCircuits) || 6));
        items.push({
            name: 'Wyłącznik różnicowoprądowy 4P',
            modules: rules.rcdModules,
            count: Math.ceil(rcdProtected / perRcd)
        });
    }
    const breakers = new Map();
    for (const c of circuits) {
        const poles = c.phases === 3 ? 3 : 1;
        const key = `${poles}|${c.breaker}`;
        const entry = breakers.get(key) || {
            poles,
            breaker: c.breaker,
            name: `Wyłącznik nadprądowy ${c.breaker} ${poles}P`,
            modules: poles,
            count: 0
        };
        entry.count++;
        breakers.set(key, entry);
    }
    const sortedBreakers = [...breakers.values()].sort((a, b) =>
        a.poles - b.poles || breakerAmps(a.breaker) - breakerAmps(b.breaker) || cmpStr(a.breaker, b.breaker)
    );
    for (const { name, modules, count } of sortedBreakers) items.push({ name, modules, count });

    const modules = items.reduce((sum, it) => sum + it.modules * it.count, 0);
    const reserve = rules.reserve > 1 ? rules.reserve / 100 : Math.max(0, Number(rules.reserve) || 0);
    const rowModules = Math.max(1, Math.floor(Number(rules.rowModules) || 18));
    const rows = Math.ceil((modules * (1 + reserve)) / rowModules - 1e-9);
    return { items, modules, rows };
}

/**
 * Planuje obwody elektryczne, przewody niskoprądowe i rozdzielnicę.
 * Nie modyfikuje argumentów wejściowych; wynik nie zależy od kolejności elementów na wejściu.
 */
export function planCircuits({ points = [], links = [], devices = [], options = {} } = {}) {
    const rules = { ...CIRCUIT_RULES, ...(options || {}) };

    const normPoints = points.map((p, idx) => ({
        id: String(p.id ?? idx),
        category: String(p.category ?? ''),
        layer: p.layer,
        floor: Number.isFinite(Number(p.floor)) ? Number(p.floor) : 0,
        room: typeof p.room === 'string' ? p.room.trim() : '',
        manualCircuit: typeof p.circuit === 'string' && p.circuit.trim() ? p.circuit.trim() : null,
        explicitPower: Number.isFinite(p.power) ? p.power : null
    })).sort(cmpItems);

    const kitchenRoomByFloor = new Map();
    for (const p of normPoints) {
        if (!kitchenRoomByFloor.has(p.floor) && KITCHEN_RE.test(p.room)) {
            kitchenRoomByFloor.set(p.floor, p.room);
        }
    }

    const normDevices = devices.map((d, idx) => {
        const floor = Number.isFinite(Number(d.floor)) ? Number(d.floor) : 0;
        const rawRoom = typeof d.room === 'string' ? d.room.trim() : '';
        return {
            id: String(d.id ?? `dev_${idx}`),
            kind: String(d.kind ?? ''),
            floor,
            room: rawRoom || (d.kind === 'HOOD' ? kitchenRoomByFloor.get(floor) || '' : ''),
            manualCircuit: typeof d.circuit === 'string' && d.circuit.trim() ? d.circuit.trim() : null,
            explicitPower: Number.isFinite(d.power) ? d.power : null
        };
    }).sort(cmpItems);

    const normLinks = links
        .filter(l => l && l.switchId != null && l.lightId != null)
        .map(l => ({ switchId: String(l.switchId), lightId: String(l.lightId) }))
        .sort((a, b) => cmpStr(a.switchId, b.switchId) || cmpStr(a.lightId, b.lightId));

    const low = [];
    const unassigned = [];
    const lights = [];
    const switches = [];
    const sensors = []; // czujniki zmierzchu: załączają oświetlenie zewnętrzne
    const sockets = [];
    const dedicated = [];
    const manualItems = [];
    const itemOrder = new Map();
    let rankCounter = 0;

    const registerItem = item => {
        if (!itemOrder.has(item.id)) itemOrder.set(item.id, rankCounter++);
        return item;
    };

    for (const p of normPoints) {
        const cat = p.category;
        if (IGNORED_POINTS.has(cat)) continue;

        if (Object.hasOwn(LOW_CABLES, cat)) {
            const spec = LOW_CABLES[cat];
            low.push({
                id: `N${low.length + 1}`,
                pointId: p.id,
                cable: spec.cable,
                name: p.room ? `${spec.label} – ${p.room}` : spec.label
            });
            continue;
        }

        if (Object.hasOwn(OWN_POINT_SPECS, cat)) {
            const item = registerItem({ ...p, role: 'DEVICE', spec: OWN_POINT_SPECS[cat] });
            if (item.manualCircuit) manualItems.push(item);
            else dedicated.push(item);
            continue;
        }

        if (HOME_LIGHTS.has(cat) || OUTDOOR_LIGHTS.has(cat)) {
            const item = registerItem({ ...p, role: 'LIGHT', outdoor: OUTDOOR_LIGHTS.has(cat) });
            lights.push(item);
            if (item.manualCircuit) manualItems.push(item);
            continue;
        }

        if (cat === 'DUSK_SENSOR') {
            const item = registerItem({ ...p, role: 'SWITCH', outdoor: true });
            sensors.push(item);
            if (item.manualCircuit) manualItems.push(item);
            continue;
        }

        if (SWITCHES.has(cat)) {
            const item = registerItem({ ...p, role: 'SWITCH', outdoor: false });
            switches.push(item);
            if (item.manualCircuit) manualItems.push(item);
            continue;
        }

        if (HOME_SOCKETS.has(cat) || OUTDOOR_SOCKETS.has(cat)) {
            const item = registerItem({ ...p, role: 'SOCKET', outdoor: OUTDOOR_SOCKETS.has(cat), isHood: false });
            if (item.manualCircuit) manualItems.push(item);
            else sockets.push(item);
            continue;
        }

        const layer = p.layer ?? MEP_TYPES[cat]?.layer ?? 'POWER';
        if (SKIPPED_LAYERS.has(layer)) continue;

        if (p.manualCircuit) {
            manualItems.push(registerItem({ ...p, role: 'SOCKET', outdoor: false, isHood: false }));
        } else {
            unassigned.push(p.id);
        }
    }

    for (const d of normDevices) {
        if (d.kind === 'HOOD') {
            const item = registerItem({ ...d, role: 'SOCKET', outdoor: false, isHood: true });
            if (item.manualCircuit) manualItems.push(item);
            else sockets.push(item);
            continue;
        }
        if (Object.hasOwn(DEVICE_SPECS, d.kind)) {
            const item = registerItem({ ...d, role: 'DEVICE', spec: DEVICE_SPECS[d.kind] });
            if (item.manualCircuit) manualItems.push(item);
            else dedicated.push(item);
            continue;
        }
        if (d.manualCircuit) {
            manualItems.push(registerItem({ ...d, role: 'DEVICE', spec: { label: d.kind || 'Urządzenie', phases: 1, cable: rules.socketCable, section: rules.socketSection, breaker: rules.socketBreaker, power: rules.socketPower } }));
        } else {
            unassigned.push(d.id);
        }
    }

    // Kolejność w itemOrder po wspólnym posortowaniu wszystkich punktów i urządzeń
    const allRegistered = [...lights, ...switches, ...sensors, ...sockets, ...dedicated, ...manualItems].sort(cmpItems);
    itemOrder.clear();
    allRegistered.forEach((it, idx) => {
        if (!itemOrder.has(it.id)) itemOrder.set(it.id, idx);
    });

    const lightById = new Map(lights.map(l => [l.id, l]));
    const linkedLampForSwitch = new Map();
    for (const sw of switches) {
        if (sw.manualCircuit) continue;
        const targets = normLinks
            .filter(l => l.switchId === sw.id && lightById.has(l.lightId))
            .map(l => lightById.get(l.lightId))
            .sort(cmpItems);
        if (targets.length) linkedLampForSwitch.set(sw.id, targets[0].id);
    }

    const unlinkedSwitches = switches.filter(sw => !sw.manualCircuit && !linkedLampForSwitch.has(sw.id));

    const circuitsById = new Map();
    const counters = { LIGHT: 0, SOCKET: 0, DEVICE: 0 };
    const manualIds = new Set(manualItems.map(it => it.manualCircuit));
    /** Kolejny wolny numer; numer nieistniejącego jeszcze obwodu wpisanego ręcznie nie może zostać nadpisany. */
    const nextId = (kind, skipManual = false) => {
        let id;
        do id = `${KIND_PREFIX[kind]}${++counters[kind]}`;
        while (circuitsById.has(id) || (skipManual && manualIds.has(id)));
        return id;
    };

    // 1. Automatyczne obwody oświetlenia
    const autoLights = lights.filter(l => !l.manualCircuit);
    const lightFloors = [...new Set([...autoLights.map(l => l.floor), ...unlinkedSwitches.map(s => s.floor)])].sort((a, b) => a - b);

    for (const floor of lightFloors) {
        for (const outdoor of [false, true]) {
            const group = autoLights.filter(l => l.floor === floor && l.outdoor === outdoor);
            const bins = packByRoom(group, rules.maxLights);
            for (const bin of bins) {
                const id = nextId('LIGHT');
                circuitsById.set(id, {
                    id,
                    kind: 'LIGHT',
                    zone: outdoor ? 'OUTDOOR' : 'HOME',
                    name: groupLabel('LIGHT', outdoor ? 'OUTDOOR' : 'HOME', bin),
                    floor,
                    phases: 1,
                    phase: 'L1',
                    cable: rules.lightCable,
                    section: rules.lightSection,
                    breaker: rules.lightBreaker,
                    rcd: rules.rcd,
                    items: [...bin]
                });
            }
            // Gdy na kondygnacji nie ma żadnej lampy domowej (ani auto, ani ręcznej), a są niepowiązane włączniki
            if (!outdoor && !bins.length) {
                const hasManualHomeLight = lights.some(l => l.floor === floor && !l.outdoor && l.manualCircuit);
                const floorOrphanSwitches = unlinkedSwitches.filter(s => s.floor === floor);
                if (!hasManualHomeLight && floorOrphanSwitches.length) {
                    const id = nextId('LIGHT');
                    circuitsById.set(id, {
                        id,
                        kind: 'LIGHT',
                        zone: 'HOME',
                        name: groupLabel('LIGHT', 'HOME', floorOrphanSwitches),
                        floor,
                        phases: 1,
                        phase: 'L1',
                        cable: rules.lightCable,
                        section: rules.lightSection,
                        breaker: rules.lightBreaker,
                        rcd: rules.rcd,
                        items: []
                    });
                }
            }
        }
    }

    // 2. Automatyczne obwody gniazd
    const socketFloors = [...new Set(sockets.map(s => s.floor))].sort((a, b) => a - b);
    for (const floor of socketFloors) {
        const floorSockets = sockets.filter(s => s.floor === floor);
        const rawBins = [];
        for (const zone of ['KITCHEN', 'WET', 'HOME', 'OUTDOOR']) {
            const zoneItems = floorSockets.filter(s => socketZoneOf(s) === zone);
            if (!zoneItems.length) continue;
            const limit = zone === 'KITCHEN' ? rules.maxKitchenSockets : rules.maxSockets;
            for (const bin of packByRoom(zoneItems, limit)) rawBins.push({ zone, bin });
        }
        rawBins.sort((a, b) =>
            (a.zone === 'OUTDOOR' ? 1 : 0) - (b.zone === 'OUTDOOR' ? 1 : 0)
            || cmpItems(a.bin[0], b.bin[0])
        );
        for (const { zone, bin } of rawBins) {
            const id = nextId('SOCKET');
            circuitsById.set(id, {
                id,
                kind: 'SOCKET',
                zone,
                name: groupLabel('SOCKET', zone, bin),
                floor,
                phases: 1,
                phase: 'L1',
                cable: rules.socketCable,
                section: rules.socketSection,
                breaker: rules.socketBreaker,
                rcd: rules.rcd,
                items: [...bin]
            });
        }
    }

    // 3. Automatyczne własne obwody urządzeń
    dedicated.sort(cmpItems);
    for (const item of dedicated) {
        const id = nextId('DEVICE');
        const { spec } = item;
        circuitsById.set(id, {
            id,
            kind: 'DEVICE',
            zone: 'DEVICE',
            name: item.room ? `${spec.label} – ${item.room}` : spec.label,
            floor: item.floor,
            phases: spec.phases,
            phase: spec.phases === 3 ? '3F' : 'L1',
            cable: spec.cable,
            section: spec.section,
            breaker: spec.breaker,
            rcd: rules.rcd,
            items: [item]
        });
    }

    // 4. Ręcznie wybrane obwody (point.circuit)
    const manualGroups = new Map();
    for (const item of manualItems) {
        const cid = item.manualCircuit;
        if (!manualGroups.has(cid)) manualGroups.set(cid, []);
        manualGroups.get(cid).push(item);
    }
    for (const [cid, group] of [...manualGroups.entries()].sort((a, b) => cmpStr(a[0], b[0]))) {
        group.sort(cmpItems);
        const existing = circuitsById.get(cid);
        if (existing) {
            existing.items.push(...group);
            continue;
        }
        const deviceItem = group.find(it => it.role === 'DEVICE' && it.spec);
        const allLight = group.every(it => it.role === 'LIGHT' || it.role === 'SWITCH');
        if (deviceItem) {
            const { spec } = deviceItem;
            circuitsById.set(cid, {
                id: cid,
                kind: 'DEVICE',
                zone: 'DEVICE',
                name: withRoom(spec.label, group.map(it => it.room)),
                floor: group[0].floor,
                phases: spec.phases,
                phase: spec.phases === 3 ? '3F' : 'L1',
                cable: spec.cable,
                section: spec.section,
                breaker: spec.breaker,
                rcd: rules.rcd,
                items: [...group]
            });
        } else if (allLight) {
            const outdoor = group.every(it => it.outdoor);
            circuitsById.set(cid, {
                id: cid,
                kind: 'LIGHT',
                zone: outdoor ? 'OUTDOOR' : 'HOME',
                name: groupLabel('LIGHT', outdoor ? 'OUTDOOR' : 'HOME', group),
                floor: group[0].floor,
                phases: 1,
                phase: 'L1',
                cable: rules.lightCable,
                section: rules.lightSection,
                breaker: rules.lightBreaker,
                rcd: rules.rcd,
                items: [...group]
            });
        } else {
            const zone = socketZoneOf(group[0]);
            circuitsById.set(cid, {
                id: cid,
                kind: 'SOCKET',
                zone,
                name: groupLabel('SOCKET', zone, group),
                floor: group[0].floor,
                phases: 1,
                phase: 'L1',
                cable: rules.socketCable,
                section: rules.socketSection,
                breaker: rules.socketBreaker,
                rcd: rules.rcd,
                items: [...group]
            });
        }
    }

    // 5. Przypisanie włączników (powiązanych do obwodu swojej lampy, niepowiązanych do oświetlenia pokoju)
    const circuitOfLamp = new Map();
    for (const c of circuitsById.values()) {
        for (const it of c.items) {
            if (it.role === 'LIGHT') circuitOfLamp.set(it.id, c);
        }
    }

    for (const sw of switches) {
        if (sw.manualCircuit) continue;
        const lampId = linkedLampForSwitch.get(sw.id);
        let target = lampId ? circuitOfLamp.get(lampId) : null;
        if (!target && sw.room) {
            target = [...circuitsById.values()].find(c =>
                c.kind === 'LIGHT' && c.floor === sw.floor && c.items.some(it => it.role === 'LIGHT' && it.room === sw.room)
            );
        }
        if (!target) {
            target = [...circuitsById.values()].find(c =>
                c.kind === 'LIGHT' && c.floor === sw.floor && c.zone !== 'OUTDOOR'
            );
        }
        if (!target) {
            const id = nextId('LIGHT', true);
            target = {
                id,
                kind: 'LIGHT',
                zone: 'HOME',
                name: groupLabel('LIGHT', 'HOME', [sw]),
                floor: sw.floor,
                phases: 1,
                phase: 'L1',
                cable: rules.lightCable,
                section: rules.lightSection,
                breaker: rules.lightBreaker,
                rcd: rules.rcd,
                items: []
            };
            circuitsById.set(id, target);
        }
        target.items.push(sw);
    }

    // Czujnik zmierzchu należy do oświetlenia zewnętrznego swojej kondygnacji, a bez niego do pierwszego takiego obwodu
    for (const sensor of sensors.filter(s => !s.manualCircuit)) {
        const outside = [...circuitsById.values()].filter(c => c.kind === 'LIGHT' && c.zone === 'OUTDOOR');
        let target = outside.find(c => c.floor === sensor.floor) || outside[0];
        if (!target) {
            const id = nextId('LIGHT', true);
            target = {
                id, kind: 'LIGHT', zone: 'OUTDOOR', name: groupLabel('LIGHT', 'OUTDOOR', [sensor]), floor: sensor.floor, phases: 1, phase: 'L1',
                cable: rules.lightCable, section: rules.lightSection, breaker: rules.lightBreaker, rcd: rules.rcd, items: []
            };
            circuitsById.set(id, target);
        }
        target.items.push(sensor);
    }
    if (sensors.length) for (const c of circuitsById.values()) if (c.kind === 'LIGHT' && c.zone === 'OUTDOOR') c.name += ' (czujnik zmierzchu)';

    // 6. Finalizacja listy punktów, mocy, kolejności i faz
    const circuits = [...circuitsById.values()].map(c => {
        const seen = new Set();
        const uniqueItems = [];
        const sorted = [...c.items].sort((a, b) => (itemOrder.get(a.id) ?? 0) - (itemOrder.get(b.id) ?? 0) || cmpItems(a, b));
        for (const it of sorted) {
            if (seen.has(it.id)) continue;
            seen.add(it.id);
            uniqueItems.push(it);
        }
        const sumPower = uniqueItems.reduce((s, it) => s + itemPower(it, rules), 0);
        const power = c.kind === 'LIGHT' && sumPower === 0 && uniqueItems.length > 0 ? rules.lightPower : sumPower;
        return {
            id: c.id,
            kind: c.kind,
            name: c.name,
            floor: c.floor,
            phases: c.phases,
            phase: c.phase,
            cable: c.cable,
            section: c.section,
            breaker: c.breaker,
            rcd: c.rcd,
            power,
            points: uniqueItems.map(it => it.id)
        };
    }).sort((a, b) =>
        KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind)
        || cmpStr(a.id, b.id)
    );

    assignPhases(circuits);
    const board = buildBoard(circuits, rules);

    return { circuits, low, board, unassigned };
}

export const CIRCUIT_COLUMNS = ['Obwód', 'Nazwa', 'Faza', 'Przewód (mm²)', 'Zabezpieczenie', 'RCD', 'Moc (W)', 'Punkty'];

export const circuitCells = circuit => [
    String(circuit.id ?? ''),
    String(circuit.name ?? ''),
    String(circuit.phase ?? ''),
    String(circuit.cable ?? ''),
    String(circuit.breaker ?? ''),
    circuit.rcd ? `${circuit.rcd} mA` : '–',
    String(Math.round(circuit.power || 0)),
    String(circuit.points?.length ?? 0)
];
