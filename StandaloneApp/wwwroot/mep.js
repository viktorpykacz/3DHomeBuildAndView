// Punkty instalacji: rodzaje, warstwy, symbole na plan, położenie na ścianie i zestawienie. Bez DOM i Three.js.
import { FACADE_LIGHTS, facadeLightSize, readFacadeLight } from './facade-lights.js';
import { polygonArea, polygonContains } from './rooms.js';
import { EQUIPMENT_SYMBOLS, EQUIPMENT_TYPES, RACK_ITEMS, batteryLayout, rackLayout, viewCone } from './equipment.js';

export const MEP_LAYERS = {
    POWER: { name: 'Prąd', color: 0xd9730d, icon: 'zap' },
    DATA: { name: 'Internet', color: 0x7048e8, icon: 'wifi' },
    WATER: { name: 'Woda', color: 0x1c7ed6, icon: 'droplet' },
    SEWAGE: { name: 'Kanalizacja', color: 0x7f5539, icon: 'arrow-down-to-line' },
    HEATING: { name: 'Ogrzewanie', color: 0xc2255c, icon: 'thermometer' },
    VENT: { name: 'Wentylacja', color: 0x0c8599, icon: 'x-fan' },
    GAS: { name: 'Gaz', color: 0xb08900, icon: 'flame' },
    AIRCON: { name: 'Klimatyzacja', color: 0x1098ad, icon: 'x-frost' },
    AUDIO: { name: 'Kino i dźwięk', color: 0xa61e4d, icon: 'x-speaker' }
};

export const MOUNTS = { WALL: 'ściana', CEILING: 'sufit', FLOOR: 'podłoga', GROUND: 'teren', SOFFIT: 'podbitka okapu' };

const small = { w: 0.082, h: 0.082, d: 0.02 }, pipe = { w: 0.06, h: 0.06, d: 0.04 };
/**
 * mounts: gdzie można postawić, pierwsze jest domyślne. elev: wysokość na ścianie (m), środek punktu,
 * a przy fromBottom dolna krawędź. size: szerokość, wysokość i grubość na ścianie;
 * na podłodze, suficie i terenie h to głębokość, a d wysokość. Element z resizable ma wymiary ustawiane przez użytkownika.
 */
export const MEP_TYPES = {
    SOCKET_230: { name: 'Gniazdo 230 V', layer: 'POWER', mounts: ['WALL'], elev: 0.3, size: small },
    SOCKET_230_DOUBLE: { name: 'Gniazdo podwójne 230 V', layer: 'POWER', mounts: ['WALL'], elev: 0.3, size: { w: 0.153, h: 0.082, d: 0.02 } },
    SOCKET_USB: { name: 'Gniazdo 230 V z USB', layer: 'POWER', mounts: ['WALL'], elev: 0.3, size: small },
    SOCKET_OUTDOOR: { name: 'Gniazdo zewnętrzne', layer: 'POWER', mounts: ['WALL'], elev: 0.5, size: { w: 0.09, h: 0.1, d: 0.06 }, outdoor: true },
    SOCKET_FLOOR: { name: 'Gniazdo podłogowe', layer: 'POWER', mounts: ['FLOOR'], size: { w: 0.12, h: 0.12, d: 0.008 } },
    SOCKET_400: { name: 'Gniazdo siłowe 400 V', layer: 'POWER', mounts: ['WALL'], elev: 0.3, size: { w: 0.095, h: 0.095, d: 0.04 }, color: 0xe03131 },
    SWITCH_SINGLE: { name: 'Włącznik', layer: 'POWER', mounts: ['WALL'], elev: 1.1, size: small, keys: 1 },
    SWITCH_DOUBLE: { name: 'Włącznik podwójny', layer: 'POWER', mounts: ['WALL'], elev: 1.1, size: small, keys: 2 },
    SWITCH_STAIR: { name: 'Włącznik schodowy', layer: 'POWER', mounts: ['WALL'], elev: 1.1, size: small, keys: 1 },
    SWITCH_CROSS: { name: 'Włącznik krzyżowy', layer: 'POWER', mounts: ['WALL'], elev: 1.1, size: small, keys: 1 },
    DIMMER: { name: 'Ściemniacz', layer: 'POWER', mounts: ['WALL'], elev: 1.1, size: small, keys: 1 },
    BLIND_SWITCH: { name: 'Sterownik rolet', layer: 'POWER', mounts: ['WALL'], elev: 1.1, size: small },
    MOTION_SENSOR: { name: 'Czujnik ruchu', layer: 'POWER', mounts: ['WALL'], elev: 1.1, size: small, keys: 1, isSensor: true },
    THERMOSTAT: { name: 'Termostat', layer: 'POWER', mounts: ['WALL'], elev: 1.4, size: small },
    CEILING_LIGHT: { name: 'Lampa sufitowa', layer: 'POWER', mounts: ['CEILING'], size: { w: 0.28, h: 0.28, d: 0.04 }, isLamp: true },
    WALL_LIGHT: { name: 'Kinkiet', layer: 'POWER', mounts: ['WALL'], elev: 1.8, size: { w: 0.12, h: 0.2, d: 0.1 }, isLamp: true },
    SWITCHBOARD: { name: 'Rozdzielnica elektryczna', layer: 'POWER', mounts: ['WALL'], elev: 1.2, fromBottom: true, size: { w: 0.45, h: 0.6, d: 0.1 }, resizable: true },
    INVERTER: EQUIPMENT_TYPES.INVERTER,
    BATTERY: EQUIPMENT_TYPES.BATTERY,
    SUBBOARD: EQUIPMENT_TYPES.SUBBOARD,
    LAN: { name: 'Gniazdo sieciowe', layer: 'DATA', mounts: ['WALL'], elev: 0.3, size: small },
    TV: { name: 'Gniazdo antenowe', layer: 'DATA', mounts: ['WALL'], elev: 0.3, size: small },
    WIFI: { name: 'Punkt Wi-Fi', layer: 'DATA', mounts: ['CEILING', 'WALL'], elev: 2.2, size: { w: 0.18, h: 0.18, d: 0.035 } },
    RACK: EQUIPMENT_TYPES.RACK,
    CAMERA: EQUIPMENT_TYPES.CAMERA,
    WATER_COLD: { name: 'Woda zimna', layer: 'WATER', mounts: ['WALL', 'FLOOR'], elev: 0.55, size: pipe },
    WATER_HOT: { name: 'Woda ciepła', layer: 'WATER', mounts: ['WALL', 'FLOOR'], elev: 0.55, size: pipe, color: 0xe03131 },
    WATER_MANIFOLD: { name: 'Rozdzielacz wody', layer: 'WATER', mounts: ['WALL'], elev: 0.3, fromBottom: true, size: { w: 0.6, h: 0.5, d: 0.1 }, resizable: true },
    WATER_METER: { name: 'Wodomierz z zaworem głównym', layer: 'WATER', mounts: ['WALL', 'FLOOR'], elev: 0.4, size: { w: 0.35, h: 0.2, d: 0.12 } },
    DHW_TANK: { name: 'Zasobnik c.w.u.', layer: 'WATER', mounts: ['FLOOR', 'WALL'], elev: 1.0, fromBottom: true, size: { w: 0.6, h: 0.6, d: 1.6 }, wallSize: { w: 0.45, h: 0.9, d: 0.45 }, resizable: true, round: true },
    SEWAGE_50: { name: 'Odpływ 50 mm', layer: 'SEWAGE', mounts: ['WALL', 'FLOOR'], elev: 0.42, size: { w: 0.05, h: 0.05, d: 0.05 }, round: true },
    SEWAGE_110: { name: 'Odpływ 110 mm', layer: 'SEWAGE', mounts: ['FLOOR', 'WALL'], elev: 0.2, size: { w: 0.11, h: 0.11, d: 0.05 }, round: true },
    FLOOR_DRAIN: { name: 'Odpływ w podłodze', layer: 'SEWAGE', mounts: ['FLOOR'], size: { w: 0.15, h: 0.15, d: 0.006 } },
    STACK: { name: 'Pion kanalizacyjny', layer: 'SEWAGE', mounts: ['FLOOR'], size: { w: 0.11, h: 0.11, d: 2.75 }, round: true, fullHeight: true },
    BUFFER: { name: 'Bufor ciepła', layer: 'HEATING', mounts: ['FLOOR'], size: { w: 0.5, h: 0.5, d: 1.1 }, resizable: true, round: true },
    RADIATOR: { name: 'Grzejnik', layer: 'HEATING', mounts: ['WALL'], elev: 0.12, fromBottom: true, size: { w: 1, h: 0.6, d: 0.1 }, resizable: true },
    FLOOR_HEATING: { name: 'Ogrzewanie podłogowe', layer: 'HEATING', mounts: ['FLOOR'], isField: true },
    MANIFOLD: { name: 'Rozdzielacz ogrzewania', layer: 'HEATING', mounts: ['WALL'], elev: 0.3, fromBottom: true, size: { w: 0.8, h: 0.6, d: 0.11 }, resizable: true },
    HEAT_SOURCE: { name: 'Pompa ciepła lub kocioł', layer: 'HEATING', mounts: ['FLOOR', 'WALL'], elev: 1.1, fromBottom: true, size: { w: 0.6, h: 0.65, d: 1.8 }, wallSize: { w: 0.45, h: 0.75, d: 0.35 }, resizable: true },
    VENT_SUPPLY: { name: 'Nawiew', layer: 'VENT', mounts: ['CEILING', 'WALL', 'FLOOR'], elev: 2.4, size: { w: 0.16, h: 0.16, d: 0.03 }, round: true },
    VENT_EXHAUST: { name: 'Wywiew', layer: 'VENT', mounts: ['CEILING', 'WALL'], elev: 2.4, size: { w: 0.16, h: 0.16, d: 0.03 }, round: true },
    RECUPERATOR: { name: 'Rekuperator', layer: 'VENT', mounts: ['WALL', 'FLOOR', 'CEILING'], elev: 1.3, fromBottom: true, size: { w: 0.75, h: 0.85, d: 0.55 }, resizable: true },
    VENT_BOX_SUPPLY: { name: 'Skrzynka rozdzielcza nawiewu', layer: 'VENT', mounts: ['CEILING', 'WALL', 'FLOOR'], elev: 2.4, size: { w: 0.6, h: 0.3, d: 0.22 }, resizable: true },
    VENT_BOX_EXHAUST: { name: 'Skrzynka rozdzielcza wywiewu', layer: 'VENT', mounts: ['CEILING', 'WALL', 'FLOOR'], elev: 2.4, size: { w: 0.6, h: 0.3, d: 0.22 }, resizable: true },
    VENT_INTAKE: { name: 'Czerpnia powietrza', layer: 'VENT', mounts: ['WALL'], elev: 2.4, size: { w: 0.25, h: 0.25, d: 0.06 } },
    VENT_OUTLET: { name: 'Wyrzutnia powietrza', layer: 'VENT', mounts: ['WALL'], elev: 2.4, size: { w: 0.25, h: 0.25, d: 0.06 } },
    AC_WALL: { name: 'Klimatyzator ścienny', layer: 'AIRCON', mounts: ['WALL'], elev: 2.3, size: { w: 0.85, h: 0.3, d: 0.22 }, resizable: true },
    AC_CASSETTE: { name: 'Klimatyzator kasetonowy', layer: 'AIRCON', mounts: ['CEILING'], elev: 2.5, size: { w: 0.6, h: 0.6, d: 0.06 } },
    AV_SEAT: { name: 'Miejsce widza', layer: 'AUDIO', mounts: ['FLOOR'], size: { w: 0.6, h: 0.6, d: 0.45 } },
    AV_SCREEN: { name: 'Ekran / telewizor', layer: 'AUDIO', mounts: ['WALL'], elev: 1.2, size: { w: 1.66, h: 0.93, d: 0.05 } },
    AV_PROJECTOR: { name: 'Projektor', layer: 'AUDIO', mounts: ['CEILING'], size: { w: 0.35, h: 0.3, d: 0.15 } },
    AV_RECEIVER: { name: 'Amplituner / wzmacniacz', layer: 'AUDIO', mounts: ['FLOOR', 'WALL'], stand: 0.4, elev: 0.5, size: { w: 0.44, h: 0.35, d: 0.17 }, wallSize: { w: 0.44, h: 0.17, d: 0.35 } },
    SPEAKER: { name: 'Głośnik', layer: 'AUDIO', mounts: ['FLOOR', 'WALL'], stand: 0.94, elev: 1.1, size: { w: 0.2, h: 0.22, d: 0.32 }, wallSize: { w: 0.2, h: 0.32, d: 0.22 } },
    SPEAKER_CEILING: { name: 'Głośnik sufitowy', layer: 'AUDIO', mounts: ['CEILING'], size: { w: 0.22, h: 0.22, d: 0.02 }, round: true },
    SUBWOOFER: { name: 'Subwoofer', layer: 'AUDIO', mounts: ['FLOOR'], size: { w: 0.38, h: 0.4, d: 0.42 } },
    AUDIO_PANEL: { name: 'Panel nagłośnienia', layer: 'AUDIO', mounts: ['WALL'], elev: 1.1, size: { w: 0.12, h: 0.09, d: 0.02 } },
    GAS_BOILER: { name: 'Kocioł gazowy (zamknięta komora)', layer: 'GAS', mounts: ['WALL', 'FLOOR'], elev: 1.1, fromBottom: true, size: { w: 0.45, h: 0.75, d: 0.35 }, resizable: true },
    GAS_DETECTOR: { name: 'Czujnik gazu', layer: 'GAS', mounts: ['WALL', 'CEILING'], elev: 2.3, size: { w: 0.1, h: 0.1, d: 0.04 } },
    FACADE_LIGHT: { name: 'Oświetlenie elewacji', layer: 'POWER', mounts: ['WALL', 'GROUND', 'SOFFIT'], elev: 2.1, size: { w: 0.09, h: 0.16, d: 0.11 }, isLamp: true, outdoor: true },
    DUSK_SENSOR: { name: 'Czujnik zmierzchu', layer: 'POWER', mounts: ['WALL'], elev: 2.4, size: { w: 0.06, h: 0.08, d: 0.05 }, outdoor: true },
    GARDEN_LIGHT: { name: 'Lampa ogrodowa', layer: 'POWER', mounts: ['GROUND'], size: { w: 0.15, h: 0.15, d: 0.6 }, isLamp: true, outdoor: true },
    DRIVE_LIGHT: { name: 'Oprawa najazdowa', layer: 'POWER', mounts: ['GROUND'], size: { w: 0.12, h: 0.12, d: 0.02 }, isLamp: true, outdoor: true },
    SOCKET_POST: { name: 'Słupek z gniazdem', layer: 'POWER', mounts: ['GROUND'], size: { w: 0.12, h: 0.12, d: 0.5 }, outdoor: true },
    GARDEN_TAP: { name: 'Kran ogrodowy', layer: 'WATER', mounts: ['GROUND', 'WALL'], elev: 0.5, size: { w: 0.12, h: 0.12, d: 0.7 }, wallSize: { w: 0.08, h: 0.1, d: 0.12 }, outdoor: true },
    HOT_TUB_SUPPLY: { name: 'Zasilanie jacuzzi', layer: 'POWER', mounts: ['GROUND'], size: { w: 0.2, h: 0.12, d: 0.4 }, color: 0xe03131, outdoor: true },
    SAUNA_SUPPLY: { name: 'Zasilanie sauny 400 V', layer: 'POWER', mounts: ['GROUND'], size: { w: 0.2, h: 0.12, d: 0.4 }, color: 0xe03131, outdoor: true },
    GATE_SUPPLY: { name: 'Zasilanie napędu bramy', layer: 'POWER', mounts: ['GROUND'], size: { w: 0.2, h: 0.12, d: 0.4 }, outdoor: true },
    EV_CHARGER: { name: 'Ładowarka samochodu', layer: 'POWER', mounts: ['WALL', 'GROUND'], elev: 1.0, fromBottom: true, size: { w: 0.3, h: 0.4, d: 0.15 }, groundSize: { w: 0.3, h: 0.25, d: 1.4 }, outdoor: true },
    // Skrzynki przyłączy przy ogrodzeniu albo na ścianie; `supply` to źródło, nie odbiornik z kablem od domu
    METER_BOX: { name: 'Złącze kablowo-pomiarowe (ZK-P)', layer: 'POWER', mounts: ['GROUND', 'WALL'], elev: 1.0, fromBottom: true, size: { w: 0.4, h: 0.6, d: 0.22 }, groundSize: { w: 0.4, h: 0.25, d: 1.2 }, outdoor: true, supply: true },
    GAS_BOX: { name: 'Skrzynka gazowa', layer: 'GAS', mounts: ['GROUND', 'WALL'], elev: 0.6, fromBottom: true, size: { w: 0.6, h: 0.6, d: 0.25 }, groundSize: { w: 0.6, h: 0.25, d: 1.1 }, color: 0xb08900, outdoor: true, supply: true },
    WATER_CONNECTION: { name: 'Przyłącze wody (studzienka)', layer: 'WATER', mounts: ['GROUND'], size: { w: 0.6, h: 0.6, d: 0.08 }, outdoor: true, supply: true },
    SEWER_WELL: { name: 'Studzienka kanalizacyjna', layer: 'SEWAGE', mounts: ['GROUND'], size: { w: 0.6, h: 0.6, d: 0.08 }, outdoor: true, supply: true },
    AC_OUTDOOR: { name: 'Jednostka zewnętrzna klimatyzacji', layer: 'AIRCON', mounts: ['GROUND', 'WALL'], elev: 0.5, size: { w: 0.85, h: 0.6, d: 0.32 }, groundSize: { w: 0.85, h: 0.32, d: 0.65 }, outdoor: true }
};

export const typeOf = category => MEP_TYPES[category] || { name: category, layer: 'POWER', mounts: ['WALL'], elev: 0.3, size: small };
export const colorOf = category => typeOf(category).color ?? MEP_LAYERS[typeOf(category).layer].color;
export const defaultSize = (category, mount) => {
    const t = typeOf(category);
    return { ...((mount === 'WALL' && t.wallSize) || (mount === 'GROUND' && t.groundSize) || t.size) };
};

// ---- Ustawienia urządzeń ----

/** Pola punktu inne niż położenie. Zostają przy nim po przesunięciu. */
export const POINT_SETTINGS = ['name', 'style', 'modules', 'units', 'items', 'angle', 'fov', 'range', 'fixture', 'kelvin', 'lumen', 'length', 'turn', 'finish', 'drop', 'beam', 'heads', 'dim', 'text', 'circuit', 'power', 'section', 'circulation', 'capacity', 'cooling', 'maxLength', 'maxRise', 'layout', 'diagonal', 'screen', 'channel', 'cable', 'kw', 'minKw', 'functions', 'dhwFlow', 'efficiency', 'heatKind', 'coldKw', 'cop', 'scop', 'heaterKw', 'volume'];
export const pointSettings = mep => Object.fromEntries(POINT_SETTINGS.filter(k => mep?.[k] !== undefined).map(k => [k, mep[k]]));
export const BOARDS = ['SWITCHBOARD', 'SUBBOARD'];
/** Rodzaje z oknem ustawień w pasku opcji. */
export const CONFIGURABLE = [...BOARDS, 'BATTERY', 'RACK', 'CAMERA', 'METER_BOX', 'DHW_TANK', 'GAS_BOILER', 'HEAT_SOURCE', 'BUFFER', 'RECUPERATOR', 'AC_WALL', 'AC_CASSETTE', 'AC_OUTDOOR', 'AV_SEAT', 'AV_SCREEN', 'SPEAKER', 'SPEAKER_CEILING'];

const RACK_U = 0.04445, RACK_FRAME = 0.133;

export function readRack(mep = {}) {
    const units = Number(mep.units);
    return {
        units: Number.isFinite(units) ? Math.max(6, Math.min(42, Math.round(units))) : mep.mount === 'WALL' ? 9 : 15,
        items: Array.isArray(mep.items) ? mep.items.filter(id => Object.hasOwn(RACK_ITEMS, id)) : Object.keys(RACK_ITEMS)
    };
}

export function readCamera(mep = {}) {
    const clamp = (v, min, max, fallback) => Number.isFinite(Number(v ?? NaN)) ? Math.max(min, Math.min(max, Number(v))) : fallback;
    return { angle: clamp(mep.angle, -180, 360, 0), fov: clamp(mep.fov, 20, 360, 90), range: clamp(mep.range, 1, 60, 10) };
}

/** Wymiary punktu: u magazynu energii wynikają z liczby modułów, u szafy rack z wysokości w U. */
export function pointSize(mep) {
    if (mep.category === 'FACADE_LIGHT') return facadeLightSize(mep, mep.mount);
    if (mep.category === 'BATTERY') return batteryLayout(mep.modules).size;
    if (mep.category === 'AV_SCREEN') {
        const inch = (Number(mep.diagonal) || 75) * 0.0254 / Math.hypot(16, 9); // ekran 16:9 z przekątnej w calach
        return { w: Math.round(16 * inch * 100) / 100, h: Math.round(9 * inch * 100) / 100, d: 0.05 };
    }
    if (mep.category === 'RACK') {
        const height = Math.round((readRack(mep).units * RACK_U + RACK_FRAME) * 100) / 100, base = defaultSize('RACK', mep.mount);
        return mep.mount === 'WALL' ? { ...base, h: height } : { ...base, d: height };
    }
    return mep.size || defaultSize(mep.category, mep.mount);
}

/** Czy punkt można obrócić (klawisz R): kamera zawsze, magazyn, szafa rack i audio na podłodze, skrzynki przyłączy w gruncie. */
export const canRotatePoint = (category, mount) => category === 'CAMERA' || (['SPEAKER', 'SUBWOOFER', 'AV_RECEIVER', 'AV_SEAT'].includes(category) && mount === 'FLOOR') || ((category === 'BATTERY' || category === 'RACK') && mount === 'FLOOR') || (['METER_BOX', 'GAS_BOX'].includes(category) && mount === 'GROUND');

/** Kierunek przodu punktu na planie { x, z } albo null, gdy rodzaj go nie ma. `angle` w stopniach jak rotation.y. */
export function facingOf(mep) {
    const base = mep.mount === 'WALL' ? mep.normal : canRotatePoint(mep.category, mep.mount) ? { x: 0, z: 1 } : null;
    if (!base) return null;
    const a = (canRotatePoint(mep.category, mep.mount) ? Number(mep.angle) || 0 : 0) * Math.PI / 180;
    return { x: base.x * Math.cos(a) + base.z * Math.sin(a), z: -base.x * Math.sin(a) + base.z * Math.cos(a) };
}

/** Pole widzenia kamery na planie: wielokąt [[x, z], ...] obcięty na ścianach. */
export function cameraCone(mep, walls = []) {
    const { fov, range } = readCamera(mep);
    return viewCone(mep.worldPos, facingOf(mep), { fov, range, walls: walls.map(w => [[w.start.x, w.start.z], [w.end.x, w.end.z]]) });
}

const decimal = v => String(Math.round(v * 100) / 100).replace('.', ',');

/** Parametry urządzenia do zestawienia albo ''. */
export function pointDetail(mep) {
    if (mep.category === 'BATTERY') {
        const { modules, kwh } = batteryLayout(mep.modules);
        return `${modules} mod., ${decimal(kwh)} kWh`;
    }
    if (mep.category === 'RACK') {
        const { units, items } = readRack(mep), { rows, fits, powerW } = rackLayout(units, items);
        const names = [...new Set(rows.map(r => r.name))].map(name => { const n = rows.filter(r => r.name === name).length; return n > 1 ? `${n}× ${name}` : name; });
        return `${units}U${names.length ? `: ${names.join(', ')}` : ''}, ok. ${powerW} W${fits ? '' : ' (nie mieści się)'}`;
    }
    if (mep.category === 'CAMERA') {
        const { fov, range } = readCamera(mep);
        return `kąt ${decimal(fov)}°, zasięg ${decimal(range)} m`;
    }
    return '';
}

/** Nazwa punktu: rodzaj i własna nazwa rozdzielnicy. */
export const pointName = mep => mep.category === 'FACADE_LIGHT' ? `${typeOf(mep.category).name}: ${FACADE_LIGHTS[readFacadeLight(mep).fixture].name.replace(/^(?!LED)./, c => c.toLowerCase())}` : mep.name ? `${typeOf(mep.category).name} „${mep.name}”` : typeOf(mep.category).name;

// ---- Położenie na ścianie ----

const axisOf = wall => {
    const dx = wall.end.x - wall.start.x, dz = wall.end.z - wall.start.z, length = Math.hypot(dx, dz) || 1;
    return { length, x: dx / length, z: dz / length };
};

/** Punkt na licu ściany najbliższy `p`, po stronie wskazanej przez `side` (wektor) albo przez samo `p`. */
export function facePosition(wall, p, side = null) {
    const axis = axisOf(wall), px = p.x - wall.start.x, pz = p.z - wall.start.z;
    const along = Math.max(0, Math.min(axis.length, px * axis.x + pz * axis.z));
    const n = { x: -axis.z, z: axis.x };
    const sign = (side ? side.x * n.x + side.z * n.z : px * n.x + pz * n.z) >= 0 ? 1 : -1;
    const normal = { x: n.x * sign, z: n.z * sign }, off = wall.thickness / 2 + 0.005;
    return {
        wall, along, normal,
        x: wall.start.x + axis.x * along + normal.x * off, z: wall.start.z + axis.z * along + normal.z * off
    };
}

/** Lico ściany najbliższe kursorowi na planie albo null, gdy żadna ściana nie jest w zasięgu. */
export function nearestFace(walls, p, reach = 0.4) {
    let best = null, gap = Infinity;
    for (const wall of walls) {
        const face = facePosition(wall, p), d = Math.hypot(face.x - p.x, face.z - p.z);
        const axis = axisOf(wall), beyond = Math.abs((p.x - wall.start.x) * axis.x + (p.z - wall.start.z) * axis.z - axis.length / 2) - axis.length / 2;
        if (beyond > wall.thickness / 2 || d >= gap || d > reach) continue;
        best = face;
        gap = d;
    }
    return best;
}

/** Otwór, w którego świetle wypadłby element o podanych wymiarach. */
export function openingUnder(wall, along, elev, { w = 0, h = 0 } = {}, fromBottom = false) {
    const low = fromBottom ? elev : elev - h / 2, high = low + h;
    return (wall.openings || []).find(o => Math.abs(along - o.dist) < (o.width + w) / 2 - 1e-6 && high > o.sill + 1e-6 && low < o.sill + o.height - 1e-6) || null;
}

/**
 * Przenosi punkty ze starych ścian na nowe (ponowny import rzutu). Punkt, przy którym nie ma już ściany,
 * trafia do zwróconej listy z mount 'WALL' i zostaje w swoim miejscu, żeby nic nie znikło bez wiedzy użytkownika.
 */
export function reattachPoints(oldWalls, newWalls, reach = 0.4) {
    const loose = [];
    for (const wall of oldWalls) for (const mep of wall.mep || []) {
        const at = facePosition(wall, mep.worldPos, mep.normal);
        const matching = newWalls.filter(w => { const a = axisOf(w); return Math.abs(a.x * at.normal.x + a.z * at.normal.z) < 0.1; });
        let best = null, gap = reach;
        for (const w of matching) {
            const face = facePosition(w, at, at.normal), d = Math.hypot(face.x - at.x, face.z - at.z);
            if (d < gap) { best = face; gap = d; }
        }
        const moved = { ...mep, worldPos: { x: (best || at).x, y: mep.worldPos.y, z: (best || at).z }, normal: { x: at.normal.x, y: 0, z: at.normal.z } };
        if (best) (best.wall.mep ||= []).push(moved);
        else loose.push({ ...moved, mount: 'WALL' });
    }
    return loose;
}

// ---- Symbole na plan ----

const arc = (cx, cy, r, from = 0, to = 360, steps = 20) => Array.from({ length: steps + 1 }, (_, i) => {
    const a = (from + (to - from) * i / steps) * Math.PI / 180;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
});
const box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];
const cross = (cx, cy, r) => { const k = r * Math.SQRT1_2; return [[[cx - k, cy - k], [cx + k, cy + k]], [[cx - k, cy + k], [cx + k, cy - k]]]; };
const cup = (cy, r = 0.1) => arc(0, cy, r, 180, 360);
const stem = [[0, 0], [0, 0.06]];
const arm = (s, cy, dir = 1) => [[s * 0.025, cy + dir * 0.035], [s * 0.09, cy + dir * 0.16], [s * 0.15, cy + dir * 0.13]];
const arrow = (x, y, dx, dy) => {
    const [ex, ey] = [x + dx, y + dy], l = Math.hypot(dx, dy), [ux, uy] = [dx / l * 0.04, dy / l * 0.04];
    return [[[x, y], [ex, ey]], [[ex - ux - uy, ey - uy + ux], [ex, ey], [ex - ux + uy, ey - uy - ux]]];
};

const SYMBOLS = {
    INVERTER: EQUIPMENT_SYMBOLS.INVERTER,
    BATTERY: EQUIPMENT_SYMBOLS.BATTERY,
    SUBBOARD: EQUIPMENT_SYMBOLS.SUBBOARD,
    RACK: EQUIPMENT_SYMBOLS.RACK,
    CAMERA: EQUIPMENT_SYMBOLS.CAMERA,
    SOCKET_230: () => [stem, cup(0.16), [[-0.1, 0.06], [0.1, 0.06]]],
    SOCKET_230_DOUBLE: () => [stem, cup(0.16), cup(0.24), [[-0.1, 0.06], [0.1, 0.06]]],
    SOCKET_USB: () => [stem, cup(0.16), [[-0.1, 0.06], [0.1, 0.06]], box(-0.05, 0.19, 0.05, 0.25)],
    SOCKET_OUTDOOR: () => [stem, cup(0.16), [[-0.1, 0.06], [0.1, 0.06]], [[-0.1, 0.16], [0.1, 0.16]]],
    SOCKET_FLOOR: () => [box(-0.13, -0.13, 0.13, 0.13), arc(0, 0.04, 0.08, 180, 360), [[-0.08, -0.04], [0.08, -0.04]]],
    SOCKET_400: () => [stem, cup(0.18, 0.12), [[0, 0.06], [0, 0.18]], [[-0.06, 0.08], [-0.06, 0.18]], [[0.06, 0.08], [0.06, 0.18]]],
    SWITCH_SINGLE: () => [arc(0, 0.06, 0.04), arm(1, 0.06)],
    SWITCH_DOUBLE: () => [arc(0, 0.06, 0.04), arm(1, 0.06), arm(-1, 0.06)],
    SWITCH_STAIR: () => [arc(0, 0.17, 0.04), arm(1, 0.17), arm(-1, 0.17, -1)],
    SWITCH_CROSS: () => [arc(0, 0.17, 0.04), arm(1, 0.17), arm(-1, 0.17), arm(1, 0.17, -1), arm(-1, 0.17, -1)],
    DIMMER: () => [arc(0, 0.06, 0.04), arm(1, 0.06), [[-0.15, 0.06], [-0.06, 0.06], [-0.06, 0.15], [-0.15, 0.06]]],
    BLIND_SWITCH: () => [stem, box(-0.09, 0.06, 0.09, 0.26), ...arrow(0, 0.17, 0, 0.06), ...arrow(0, 0.15, 0, -0.06)],
    MOTION_SENSOR: () => [stem, arc(0, 0.11, 0.05), ...[-0.08, 0, 0.08].map(u => [[u * 0.7, 0.19], [u * 1.3, 0.26]])],
    THERMOSTAT: () => [stem, arc(0, 0.15, 0.09), [[0, 0.1], [0, 0.19]], [[-0.04, 0.19], [0.04, 0.19]]],
    CEILING_LIGHT: () => [arc(0, 0, 0.13), ...cross(0, 0, 0.13)],
    WALL_LIGHT: () => [[[-0.1, 0], [0.1, 0]], [[0, 0], [0, 0.05]], arc(0, 0.15, 0.1), ...cross(0, 0.15, 0.1)],
    SWITCHBOARD: ({ w }) => [box(-w / 2, 0, w / 2, 0.14), [[-w / 2, 0], [w / 2, 0.14]], [[-w / 2, 0.07], [0, 0.07]]],
    LAN: () => [stem, [[0, 0.06], [-0.1, 0.2], [0.1, 0.2], [0, 0.06]]],
    TV: () => [[[0, 0], [0, 0.2]], [[-0.1, 0.22], [0, 0.1], [0.1, 0.22]]],
    WIFI: () => [arc(0, -0.08, 0.015), arc(0, -0.08, 0.08, 40, 140), arc(0, -0.08, 0.14, 40, 140), arc(0, -0.08, 0.2, 40, 140)],
    WATER_COLD: () => [arc(0, 0, 0.07), [[-0.07, 0], [0.07, 0]]],
    WATER_HOT: () => [arc(0, 0, 0.07), [[-0.07, 0], [0.07, 0]], [[0, -0.07], [0, 0.07]]],
    WATER_MANIFOLD: ({ w }) => [box(-w / 2, 0, w / 2, 0.14), [[-w / 2 + 0.05, 0.05], [w / 2 - 0.05, 0.05]], [[-w / 2 + 0.05, 0.1], [w / 2 - 0.05, 0.1]]],
    GAS_BOILER: ({ w }) => [box(-w / 2, 0, w / 2, 0.3), arc(0, 0.15, 0.09), [[-0.04, 0.12], [0, 0.22], [0.04, 0.12], [-0.04, 0.12]]],
    GAS_DETECTOR: () => [stem, box(-0.08, 0.06, 0.08, 0.22), arc(0, 0.14, 0.03)],
    METER_BOX: () => [box(-0.2, -0.12, 0.2, 0.12), [[-0.2, -0.12], [0.2, 0.12]], [[-0.2, 0.12], [0.2, -0.12]]],
    GAS_BOX: () => [box(-0.2, -0.12, 0.2, 0.12), [[-0.05, -0.06], [0, 0.08], [0.05, -0.06], [-0.05, -0.06]]],
    WATER_METER: () => [box(-0.18, 0, 0.18, 0.16), arc(0, 0.08, 0.05), [[0, 0.08], [0.03, 0.11]]],
    DHW_TANK: ({ w }) => [arc(0, w / 2, w / 2), arc(0, w / 2, w / 4)],
    BUFFER: ({ w }) => [arc(0, w / 2, w / 2), [[-w / 3, w / 2], [w / 3, w / 2]]],
    WATER_CONNECTION: () => [arc(0, 0, 0.2), [[-0.09, -0.08], [-0.05, 0.08], [0, -0.02], [0.05, 0.08], [0.09, -0.08]]],
    SEWER_WELL: () => [arc(0, 0, 0.2), arc(0, 0, 0.13), ...cross(0, 0, 0.13)],
    SEWAGE_50: () => [arc(0, 0, 0.07), ...arrow(0, 0.04, 0, -0.08)],
    SEWAGE_110: () => [arc(0, 0, 0.11), ...arrow(0, 0.07, 0, -0.14)],
    FLOOR_DRAIN: () => [box(-0.12, -0.12, 0.12, 0.12), arc(0, 0, 0.07), ...cross(0, 0, 0.07)],
    STACK: () => [arc(0, 0, 0.12), arc(0, 0, 0.06), [[-0.12, 0], [-0.06, 0]], [[0.06, 0], [0.12, 0]]],
    RADIATOR: ({ w }) => [box(-w / 2, 0, w / 2, 0.1), ...Array.from({ length: Math.max(1, Math.round(w / 0.1) - 1) }, (_, i, n = Math.max(2, Math.round(w / 0.1))) => [[-w / 2 + w * (i + 1) / n, 0], [-w / 2 + w * (i + 1) / n, 0.1]])],
    FLOOR_HEATING: () => [[[-0.14, 0.1], [0.12, 0.1], [0.12, 0.03], [-0.12, 0.03], [-0.12, -0.04], [0.12, -0.04], [0.12, -0.11], [-0.14, -0.11]]],
    MANIFOLD: ({ w }) => [box(-w / 2, 0, w / 2, 0.14), [[-w / 2 + 0.05, 0.07], [w / 2 - 0.05, 0.07]], ...[-0.3, -0.1, 0.1, 0.3].map(k => [[w * k, 0.07], [w * k, 0.2]])],
    HEAT_SOURCE: ({ w, h }) => [box(-w / 2, -h / 2, w / 2, h / 2), arc(0, 0, Math.min(w, h) * 0.32), [[-w * 0.12, -h * 0.12], [0, h * 0.18], [w * 0.12, -h * 0.12], [-w * 0.12, -h * 0.12]]],
    VENT_SUPPLY: () => [arc(0, 0, 0.12), ...arrow(0, 0, 0.1, 0), ...arrow(0, 0, -0.1, 0), ...arrow(0, 0, 0, 0.1), ...arrow(0, 0, 0, -0.1)],
    VENT_EXHAUST: () => [arc(0, 0, 0.12), ...arrow(0.12, 0, -0.1, 0), ...arrow(-0.12, 0, 0.1, 0), [[0, 0.12], [0, -0.12]]],
    VENT_BOX_SUPPLY: () => [box(-0.3, -0.15, 0.3, 0.15), ...arrow(-0.18, 0, 0.14, 0), ...arrow(0.04, 0, 0.14, 0)],
    VENT_BOX_EXHAUST: () => [box(-0.3, -0.15, 0.3, 0.15), ...arrow(-0.04, 0, -0.14, 0), ...arrow(0.18, 0, -0.14, 0)],
    VENT_INTAKE: () => [box(-0.13, 0, 0.13, 0.08), ...arrow(0, 0.3, 0, -0.18)],
    VENT_OUTLET: () => [box(-0.13, 0, 0.13, 0.08), ...arrow(0, 0.12, 0, 0.18)],
    AC_WALL: ({ w }) => [box(-w / 2, 0, w / 2, 0.22), [[-w / 2 + 0.06, 0.16], [w / 2 - 0.06, 0.16]]],
    AV_SEAT: () => [box(-0.25, -0.25, 0.25, 0.25), [[-0.25, -0.17], [0.25, -0.17]]],
    AV_SCREEN: ({ w }) => [box(-w / 2, 0, w / 2, 0.08)],
    AV_PROJECTOR: () => [box(-0.17, -0.15, 0.17, 0.15), arc(0, 0.05, 0.05)],
    AV_RECEIVER: ({ w, h }) => [box(-w / 2, 0, w / 2, h), arc(w / 4, h / 2, 0.04)],
    SPEAKER: ({ w, h }) => [box(-w / 2, 0, w / 2, h), arc(0, h / 2, 0.05)],
    SPEAKER_CEILING: () => [arc(0, 0, 0.11), arc(0, 0, 0.04)],
    SUBWOOFER: () => [box(-0.19, 0, 0.19, 0.38), arc(0, 0.19, 0.12)],
    AUDIO_PANEL: () => [box(-0.07, 0, 0.07, 0.1), arc(0, 0.05, 0.025)],
    AC_CASSETTE: () => [box(-0.3, -0.3, 0.3, 0.3), box(-0.18, -0.18, 0.18, 0.18), [[-0.3, -0.3], [-0.18, -0.18]], [[0.3, 0.3], [0.18, 0.18]], [[-0.3, 0.3], [-0.18, 0.18]], [[0.3, -0.3], [0.18, -0.18]]],
    AC_OUTDOOR: () => [box(-0.2, -0.1, 0.2, 0.1), arc(-0.05, 0, 0.08), ...cross(-0.05, 0, 0.055)],
    RECUPERATOR: ({ w, h }) => [box(-w / 2, -h / 2, w / 2, h / 2), [[-w / 2, -h / 2], [w / 2, h / 2]], [[-w / 2, h / 2], [w / 2, -h / 2]]],
    FACADE_LIGHT: () => [arc(0, 0, 0.07), [[-0.06, 0.09], [-0.12, 0.19]], [[0, 0.1], [0, 0.2]], [[0.06, 0.09], [0.12, 0.19]]],
    DUSK_SENSOR: () => [box(-0.09, -0.09, 0.09, 0.09), arc(0, 0, 0.055), [[-0.055, 0], [0.055, 0]]],
    GARDEN_LIGHT: () => [arc(0, 0, 0.11), ...cross(0, 0, 0.11), [[0, -0.11], [0, -0.18]]],
    DRIVE_LIGHT: () => [box(-0.13, -0.13, 0.13, 0.13), arc(0, 0, 0.09), ...cross(0, 0, 0.09)],
    SOCKET_POST: () => [box(-0.13, -0.13, 0.13, 0.13), arc(0, 0.05, 0.08, 180, 360), [[0, -0.13], [0, -0.03]]],
    GARDEN_TAP: () => [arc(0, -0.03, 0.08), [[0, 0.05], [0, 0.11]], [[-0.045, 0.11], [0.045, 0.11], [0, 0.17], [-0.045, 0.11]]],
    HOT_TUB_SUPPLY: () => [box(-0.16, -0.12, 0.16, 0.12), [[-0.05, 0.08], [-0.11, 0.01], [-0.04, 0.01], [-0.1, -0.08]], [[0.01, -0.02], [0.04, 0.03], [0.07, -0.02], [0.1, 0.03], [0.13, -0.02]]],
    SAUNA_SUPPLY: () => [box(-0.16, -0.12, 0.16, 0.12), [[-0.05, 0.08], [-0.11, 0.01], [-0.04, 0.01], [-0.1, -0.08]], ...[0.03, 0.07, 0.11].map(x => [[x, -0.06], [x, 0.06]])],
    GATE_SUPPLY: () => [box(-0.16, -0.12, 0.16, 0.12), [[-0.05, 0.08], [-0.11, 0.01], [-0.04, 0.01], [-0.1, -0.08]], ...[-0.035, 0.035].map(y => [[0.02, y], [0.12, y]])],
    EV_CHARGER: () => [box(-0.13, -0.14, 0.13, 0.14), [[-0.03, 0.05], [-0.03, 0.1]], [[0.03, 0.05], [0.03, 0.1]], [[-0.06, 0.05], [0.06, 0.05]], [[0, 0.05], [0, -0.03], [0.06, -0.09], [-0.05, -0.09]]]
};
const CENTRED = ['FACADE_LIGHT', 'DUSK_SENSOR', 'METER_BOX', 'GAS_BOX', 'WIFI', 'WATER_COLD', 'WATER_HOT', 'SEWAGE_50', 'SEWAGE_110', 'VENT_SUPPLY', 'VENT_EXHAUST', 'VENT_BOX_SUPPLY', 'VENT_BOX_EXHAUST', 'AC_CASSETTE', 'AC_OUTDOOR', 'AV_SEAT', 'AV_PROJECTOR', 'SPEAKER_CEILING', 'GARDEN_TAP', 'EV_CHARGER'];

/**
 * Symbol jako łamane [[u, v], ...] w metrach: u wzdłuż ściany, v od niej w głąb pokoju.
 * Na podłodze, suficie i terenie środek symbolu leży w punkcie.
 */
export function symbolLines(category, mount = 'WALL', size = defaultSize(category, mount)) {
    const depth = mount === 'WALL' ? size.d : size.h;
    const lines = (SYMBOLS[category] || SYMBOLS.SOCKET_230)({ w: size?.w ?? 0.3, h: depth ?? 0.3 });
    if (mount !== 'WALL') return lines;
    const lift = CENTRED.includes(category) ? 0.16 : ['HEAT_SOURCE', 'RECUPERATOR', 'RACK'].includes(category) ? depth / 2 : 0;
    if (!lift) return lines;
    const moved = lines.map(l => l.map(([u, v]) => [u, v + lift]));
    return lift === 0.16 ? [[[0, 0], [0, Math.min(...moved.flat().map(p => p[1]))]], ...moved] : moved;
}

export function symbolBox(lines) {
    const us = lines.flat().map(p => p[0]), vs = lines.flat().map(p => p[1]);
    return { u0: Math.min(...us), u1: Math.max(...us), v0: Math.min(...vs), v1: Math.max(...vs) };
}

/**
 * Odsunięcia symboli od ściany, gdy punkty stoją jeden nad drugim albo tuż obok (np. włącznik nad gniazdem).
 * points: { x, z, normal, box }, wynik w tej samej kolejności. Punkty bez normalnej (podłoga, sufit) zostają.
 */
export function symbolShifts(points) {
    const placed = [];
    return points.map(({ x, z, normal, box: b }) => {
        if (!normal) return 0;
        const u = normal.z * x - normal.x * z, v = normal.x * x + normal.z * z;
        let shift = 0;
        for (let guard = 0; guard < 12; guard++) {
            const hit = placed.find(p => p.nx * normal.x + p.nz * normal.z > 0.99 && Math.abs(p.v - v) < 0.05
                && u + b.u0 < p.u1 - 0.01 && u + b.u1 > p.u0 + 0.01 && shift + b.v0 < p.v1 && shift + b.v1 > p.v0);
            if (!hit) break;
            shift = hit.v1 - b.v0 + 0.03;
        }
        placed.push({ nx: normal.x, nz: normal.z, v, u0: u + b.u0, u1: u + b.u1, v0: shift + b.v0, v1: shift + b.v1 });
        return shift;
    });
}

// ---- Bryły punktów na terenie ----

const partBox = (mat, x, y, z, w, h, d) => ({ shape: 'box', mat, x, y, z, w, h, d });
const partTube = (mat, x, y, z, w, h, d = w) => ({ shape: 'tube', mat, x, y, z, w, h, d });

const supplyParts = (sx, sy, sz, labelMat) => [
    partBox('metal', 0, 0, 0, sx * 0.45, sy * 0.25, sz * 0.45),
    partBox('body', 0, sy * 0.25, -sz * 0.03, sx, sy * 0.75, sz * 0.88),
    partBox(labelMat, 0, sy * 0.52, sz * 0.43, sx * 0.42, sy * 0.24, sz * 0.04)
];

// Szafka na słupku: cokół w ziemi, korpus, daszek i drzwiczki z tabliczką
const boxParts = (sx, sy, sz, body, label) => [
    partBox('metal', 0, 0, 0, sx * 0.7, sy * 0.4, sz * 0.7),
    partBox(body, 0, sy * 0.4, 0, sx * 0.96, sy * 0.56, sz * 0.9),
    partBox('metal', 0, sy * 0.96, 0, sx, sy * 0.04, sz),
    partBox(label, 0, sy * 0.66, sz * 0.46, sx * 0.3, sy * 0.1, sz * 0.04)
];

const lidParts = (sx, sy, sz) => [partTube('metal', 0, 0, 0, sx, sy * 0.6, sz), partTube('body', 0, sy * 0.6, 0, sx * 0.8, sy * 0.4, sz * 0.8)];

const GROUND_MODELS = {
    WATER_CONNECTION: lidParts,
    SEWER_WELL: lidParts,
    AC_OUTDOOR: (sx, sy, sz) => boxParts(sx, sy, sz, 'white', 'body'),
    METER_BOX: (sx, sy, sz) => boxParts(sx, sy, sz, 'white', 'red'),
    GAS_BOX: (sx, sy, sz) => boxParts(sx, sy, sz, 'body', 'glow'),
    GARDEN_LIGHT: (sx, sy, sz) => [
        partTube('body', 0, 0, 0, sx, sy * 0.04, sz),
        partTube('body', 0, sy * 0.04, 0, sx * 0.55, sy * 0.72, sz * 0.55),
        partTube('glow', 0, sy * 0.76, 0, sx * 0.85, sy * 0.19, sz * 0.85),
        partTube('body', 0, sy * 0.95, 0, sx * 0.92, sy * 0.05, sz * 0.92)
    ],
    DRIVE_LIGHT: (sx, sy, sz) => [
        partTube('metal', 0, 0, 0, sx, sy * 0.8, sz),
        partTube('glow', 0, sy * 0.8, 0, sx * 0.72, sy * 0.2, sz * 0.72)
    ],
    SOCKET_POST: (sx, sy, sz) => [
        partBox('body', 0, 0, 0, sx, sy * 0.05, sz),
        partBox('body', 0, sy * 0.05, -sz * 0.04, sx * 0.85, sy * 0.95, sz * 0.84),
        partBox('white', 0, sy * 0.55, sz * 0.42, sx * 0.58, sy * 0.2, sz * 0.08)
    ],
    GARDEN_TAP: (sx, sy, sz) => [
        partTube('metal', 0, 0, -sz * 0.15, sx * 0.65, sy * 0.04, sz * 0.65),
        partTube('metal', 0, sy * 0.04, -sz * 0.15, sx * 0.34, sy * 0.96, sz * 0.34),
        partBox('metal', 0, sy * 0.76, sz * 0.16, sx * 0.18, sy * 0.045, sz * 0.46),
        partTube('metal', 0, sy * 0.69, sz * 0.34, sx * 0.16, sy * 0.07, sz * 0.16),
        partBox('metal', 0, sy * 0.805, sz * 0.12, sx * 0.46, sy * 0.03, sz * 0.12)
    ],
    HOT_TUB_SUPPLY: (sx, sy, sz) => supplyParts(sx, sy, sz, 'red'),
    SAUNA_SUPPLY: (sx, sy, sz) => supplyParts(sx, sy, sz, 'red'),
    GATE_SUPPLY: (sx, sy, sz) => supplyParts(sx, sy, sz, 'white'),
    EV_CHARGER: (sx, sy, sz) => [
        partBox('metal', 0, 0, -sz * 0.05, sx * 0.9, sy * 0.03, sz * 0.85),
        partBox('body', 0, sy * 0.03, -sz * 0.08, sx * 0.82, sy * 0.97, sz * 0.64),
        partBox('white', 0, sy * 0.62, sz * 0.27, sx * 0.62, sy * 0.28, sz * 0.06),
        partBox('metal', 0, sy * 0.44, sz * 0.32, sx * 0.24, sy * 0.06, sz * 0.16),
        partBox('body', 0, sy * 0.42, sz * 0.43, sx * 0.32, sy * 0.12, sz * 0.06)
    ]
};

/** Bryły punktu na terenie w układzie lokalnym (x wzdłuż w, z wzdłuż h, y od 0 do d) albo null. */
export function groundParts(category, size = defaultSize(category, 'GROUND')) {
    if (!Object.hasOwn(GROUND_MODELS, category)) return null;
    const { w: sx, h: sz, d: sy } = size || defaultSize(category, 'GROUND');
    return GROUND_MODELS[category](sx, sy, sz);
}

/** Wysokość źródła światła nad terenem dla lamp ogrodowych albo null. */
export function lightHeight(category, size = defaultSize(category, 'GROUND')) {
    if (category === 'GARDEN_LIGHT') return size.d - 0.05;
    if (category === 'DRIVE_LIGHT') return size.d + 0.05;
    return null;
}

// ---- Ogrzewanie podłogowe ----

/** Część wielokąta wewnątrz prostokąta. */
function clipToRect(points, { x0, z0, x1, z1 }) {
    const sides = [[0, x0, 1], [0, x1, -1], [1, z0, 1], [1, z1, -1]];
    return sides.reduce((out, [k, limit, sign]) => out.flatMap((p, i) => {
        const q = out[(i + 1) % out.length], dp = (p[k] - limit) * sign, dq = (q[k] - limit) * sign;
        const cut = () => { const t = dp / (dp - dq); return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; };
        return [...(dp >= 0 ? [p] : []), ...((dp > 0 && dq < 0) || (dp < 0 && dq > 0) ? [cut()] : [])];
    }), points);
}

/** Pole ogrzewania ograniczone do pokoju, który zajmuje w największej części: { room, outline, area } albo null. */
export function heatingField(rect, rooms) {
    let best = null;
    for (const room of rooms) {
        const outline = clipToRect(room.outline, rect), area = outline.length >= 3 ? polygonArea(outline) : 0;
        if (area > (best?.area ?? 0.2)) best = { room, outline, area };
    }
    return best;
}

/** Odcinki wypełniające pole co `step` wzdłuż jego dłuższego boku: [[x0, z0], [x1, z1]]. */
export function hatch(outline, step = 0.25) {
    const span = k => { const v = outline.map(p => p[k]); return [Math.min(...v), Math.max(...v)]; };
    const [x0, x1] = span(0), [z0, z1] = span(1), k = x1 - x0 >= z1 - z0 ? 1 : 0, [from, to] = k ? [z0, z1] : [x0, x1];
    const out = [];
    for (let at = from + step / 2; at < to; at += step) {
        const cuts = outline.flatMap((p, i) => {
            const q = outline[(i + 1) % outline.length];
            return (p[k] > at) === (q[k] > at) ? [] : [p[1 - k] + (q[1 - k] - p[1 - k]) * (at - p[k]) / (q[k] - p[k])];
        }).sort((a, b) => a - b);
        for (let i = 0; i + 1 < cuts.length; i += 2) if (cuts[i + 1] - cuts[i] > 0.05) out.push(k ? [[cuts[i], at], [cuts[i + 1], at]] : [[at, cuts[i]], [at, cuts[i + 1]]]);
    }
    return out;
}

// ---- Zestawienie ----

/** Boki obrysu bez punktów leżących w środku prostego odcinka. */
function edgesOf(outline) {
    const corners = outline.filter((p, i) => {
        const a = outline.at(i - 1), b = outline[(i + 1) % outline.length];
        const cut = (p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0]);
        return Math.abs(cut) > 1e-3 * Math.hypot(p[0] - a[0], p[1] - a[1]) * Math.hypot(b[0] - p[0], b[1] - p[1]);
    });
    return corners.map((p, i) => [p, corners[(i + 1) % corners.length]]);
}

/** Odległość punktu od bliższego narożnika pokoju, patrząc na ścianę: { side: 'lewego' | 'prawego', distance }. */
export function cornerDistance({ x, z, normal, wall }, outline = null) {
    const right = { x: normal.z, z: -normal.x }, u = (px, pz) => (px - x) * right.x + (pz - z) * right.z;
    const off = (px, pz) => (px - x) * normal.x + (pz - z) * normal.z;
    const edge = outline && edgesOf(outline).find(([p, q]) => Math.abs(off(...p)) < 0.06 && Math.abs(off(...q)) < 0.06 && Math.min(u(...p), u(...q)) < 0.01 && Math.max(u(...p), u(...q)) > -0.01);
    const ends = edge || (wall && [[wall.start.x, wall.start.z], [wall.end.x, wall.end.z]]);
    if (!ends) return null;
    const left = -Math.min(...ends.map(p => u(...p))), rest = Math.max(...ends.map(p => u(...p)));
    return left <= rest ? { side: 'lewego', distance: Math.max(0, left) } : { side: 'prawego', distance: Math.max(0, rest) };
}

/** Odległość w poziomie i w pionie planu do najbliższych ścian pokoju. */
function wallDistances({ x, z }, outline) {
    const reach = k => {
        const at = k ? x : z, from = k ? z : x;
        const cuts = edgesOf(outline).filter(([p, q]) => (p[1 - k] > at) !== (q[1 - k] > at)).map(([p, q]) => p[k] + (q[k] - p[k]) * (at - p[1 - k]) / (q[1 - k] - p[1 - k]));
        return cuts.length ? Math.min(...cuts.map(c => Math.abs(c - from))) : null;
    };
    return [reach(0), reach(1)];
}

const cm = v => `${Math.round(v * 100)} cm`;

/** Odległość punktu od najbliższej krawędzi obrysów pokoi kondygnacji albo null, gdy brak pokoi. */
function houseDistance({ x, z }, rooms = []) {
    let best = Infinity;
    for (const { outline = [] } of rooms) {
        for (let i = 0; i < outline.length; i++) {
            const [ax, az] = outline[i], [bx, bz] = outline[(i + 1) % outline.length];
            const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
            const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)) : 0;
            best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
        }
    }
    return Number.isFinite(best) ? best : null;
}

/**
 * floors: { name, rooms: [{ name, outline }], voids, points: [{ id, category, mount, x, z, elev, normal, size, wall }], fields: [{ room, area }] }.
 * Wynik: { counts: [{ category, name, perFloor, total, unit }], rooms: [{ floorIdx, floor, room, outdoor?, items: [{ name, height, place }] }] }.
 */
export function mepReport(floors) {
    const roomAt = (i, x, z) => {
        const floor = floors[i];
        if (!floor) return null;
        const room = floor.rooms.find(r => polygonContains(r.outline, x, z));
        const isVoid = (floor.voids || []).some(v => x > v.x0 && x < v.x1 && z > v.z0 && z < v.z1);
        return isVoid ? roomAt(i - 1, x, z) || room : room;
    };
    const counts = new Map(), rooms = new Map();
    const add = (i, category, room, item, amount, unit, outdoor = false) => {
        if (!counts.has(category)) counts.set(category, { category, name: typeOf(category).name, perFloor: floors.map(() => 0), total: 0, unit });
        const row = counts.get(category);
        row.perFloor[i] += amount;
        row.total += amount;
        const key = outdoor ? `${i}|out` : room ? `${i}|room:${room.name}:${room.outline[0]}` : `${i}|none`;
        if (!rooms.has(key)) {
            const group = { floorIdx: i, floor: floors[i].name, room: outdoor ? 'Na zewnątrz' : room?.name || 'Poza pokojami', items: [] };
            if (outdoor) group.outdoor = true;
            rooms.set(key, group);
        }
        rooms.get(key).items.push({ category, name: typeOf(category).name, ...item });
    };
    floors.forEach((floor, i) => {
        for (const p of floor.points) {
            const onGround = p.mount === 'GROUND', isOutside = onGround || p.mount === 'SOFFIT';
            const n = p.mount === 'WALL' && p.normal ? p.normal : { x: 0, z: 0 };
            const room = isOutside ? null : roomAt(i, p.x + n.x * 0.1, p.z + n.z * 0.1);
            const { resizable, fromBottom, outdoor: isOutdoorType, elev: defElev } = typeOf(p.category);
            const outdoor = isOutside || (p.mount === 'WALL' && Boolean(isOutdoorType) && !room);
            let place = MOUNTS[p.mount];
            if (onGround) {
                const dist = houseDistance(p, floor.rooms);
                if (dist !== null) place = `teren, ${cm(dist)} od domu`;
            } else if (p.mount === 'WALL') {
                const corner = p.normal && cornerDistance(p, room?.outline);
                if (corner) place = `${cm(corner.distance)} od ${corner.side} narożnika`;
            } else if (room) {
                const [a, b] = wallDistances(p, room.outline);
                if (a !== null && b !== null) place += `, ${cm(a)} i ${cm(b)} od ścian`;
            }
            const height = p.mount === 'FLOOR' || onGround ? '0 cm' : `${cm(p.elev ?? defElev ?? 0)}${fromBottom && p.mount === 'WALL' ? ' (dół)' : ''}`;
            const size = pointDetail(p) || (resizable && p.size ? `${Math.round(p.size.w * 100)} × ${Math.round(p.size.h * 100)} cm` : '');
            add(i, p.category, room, { name: pointName(p), height, place, size }, 1, 'szt.', outdoor);
        }
        for (const f of floor.fields || []) add(i, 'FLOOR_HEATING', f.room, { height: '0 cm', place: 'podłoga', size: `${f.area.toFixed(2).replace('.', ',')} m²` }, f.area, 'm²');
    });
    const order = Object.keys(MEP_TYPES), rank = x => { const i = order.indexOf(x.category); return i < 0 ? order.length : i; };
    const groupRank = r => r.outdoor ? 2 : r.room === 'Poza pokojami' ? 1 : 0;
    return {
        counts: [...counts.values()].sort((a, b) => rank(a) - rank(b)),
        rooms: [...rooms.values()].map(r => ({ ...r, items: r.items.sort((a, b) => rank(a) - rank(b)) }))
            .sort((a, b) => a.floorIdx - b.floorIdx || groupRank(a) - groupRank(b) || a.room.localeCompare(b.room, 'pl', { numeric: true }))
    };
}

export const MEP_ITEM_COLUMNS = ['Punkt', 'Wysokość', 'Położenie', 'Wymiary'];
export const mepItemCells = item => [item.name, item.height, item.place, item.size || ''];
export const formatAmount = (value, unit) => unit === 'szt.' ? String(value) : value.toFixed(2).replace('.', ',');
