// Przegrody warstwowe: materiały warstw, typy przegród, współczynnik U i orientacyjne straty ciepła.
// Czyste funkcje bez DOM i Three.js (tests/assemblies.test.mjs). Grubości w metrach, λ w W/(m·K), U w W/(m²·K).

/** Materiały warstw: λ obliczeniowe (typowe wartości z kart producentów i norm), kolor do kreskowania. */
export const LAYERS = {
    gypsumPlaster: { name: 'Tynk gipsowy', lambda: 0.4, color: '#e9e4da' },
    limePlaster: { name: 'Tynk cementowo-wapienny', lambda: 0.82, color: '#ddd6c8' },
    thinRender: { name: 'Tynk cienkowarstwowy', lambda: 0.7, color: '#efe9dd' },
    ceramic: { name: 'Pustak ceramiczny', lambda: 0.3, color: '#c4704f' },
    ceramicWarm: { name: 'Pustak ceramiczny ciepły (szlifowany)', lambda: 0.12, color: '#b7613f' },
    aac: { name: 'Beton komórkowy 600', lambda: 0.16, color: '#d8d8d2' },
    silicate: { name: 'Bloczek silikatowy', lambda: 0.56, color: '#e3e1db' },
    brick: { name: 'Cegła pełna', lambda: 0.77, color: '#a4523a' },
    concrete: { name: 'Beton / żelbet', lambda: 1.7, color: '#9a9a96' },
    screed: { name: 'Wylewka cementowa', lambda: 1.0, color: '#b8b5ae' },
    eps: { name: 'Styropian EPS 040', lambda: 0.04, color: '#f4f1e6' },
    epsGraphite: { name: 'Styropian grafitowy 031', lambda: 0.031, color: '#c3c8d0' },
    xps: { name: 'Polistyren XPS', lambda: 0.035, color: '#9cc3dd' },
    wool: { name: 'Wełna mineralna 035', lambda: 0.035, color: '#e8d27c' },
    pur: { name: 'Pianka PUR', lambda: 0.024, color: '#f0e2a8' },
    plasterboard: { name: 'Płyta gipsowo-kartonowa', lambda: 0.25, color: '#eeeeea' },
    wood: { name: 'Drewno', lambda: 0.13, color: '#b08250' },
    floorFinish: { name: 'Posadzka (panele, płytki)', lambda: 0.2, color: '#c9a77a' }
};

/** Opory przejmowania ciepła [m²K/W] zależnie od kierunku strumienia (PN-EN ISO 6946). */
const SURFACE = { WALL: [0.13, 0.04], INNER: [0.13, 0.13], ROOF: [0.1, 0.04], GROUND: [0.17, 0] };

/** Najwyższe dopuszczalne U wg warunków technicznych od 2021 r. (pomieszczenia ogrzewane do 16 °C i więcej). */
export const RULES = { WALL: 0.2, ROOF: 0.15, GROUND: 0.3, WINDOW: 0.9, ROOF_WINDOW: 1.1, DOOR: 1.3 };

/** Typy przegród: kind WALL (zewnętrzna), INNER (wewnętrzna), ROOF (dach lub strop pod nieogrzewanym), GROUND (podłoga na gruncie). Warstwy od wewnątrz. */
export const ASSEMBLIES = {
    wallCeramicEps: { kind: 'WALL', name: 'Pustak ceramiczny 25 + styropian grafitowy 15', layers: [['gypsumPlaster', 0.015], ['ceramic', 0.25], ['epsGraphite', 0.15], ['thinRender', 0.005]] },
    wallCeramicEps20: { kind: 'WALL', name: 'Pustak ceramiczny 25 + styropian grafitowy 20', layers: [['gypsumPlaster', 0.015], ['ceramic', 0.25], ['epsGraphite', 0.2], ['thinRender', 0.005]] },
    wallAacEps: { kind: 'WALL', name: 'Beton komórkowy 24 + styropian 15', layers: [['gypsumPlaster', 0.015], ['aac', 0.24], ['eps', 0.15], ['thinRender', 0.005]] },
    wallSilicateWool: { kind: 'WALL', name: 'Silikat 18 + wełna 20', layers: [['gypsumPlaster', 0.015], ['silicate', 0.18], ['wool', 0.2], ['thinRender', 0.005]] },
    wallCeramicSingle: { kind: 'WALL', name: 'Pustak ciepły 44 bez docieplenia', layers: [['gypsumPlaster', 0.015], ['ceramicWarm', 0.44], ['limePlaster', 0.015]] },
    roofWool30: { kind: 'ROOF', name: 'Wełna 30 cm + płyta g-k', layers: [['plasterboard', 0.0125], ['wool', 0.3]] },
    roofWool35: { kind: 'ROOF', name: 'Wełna 35 cm + płyta g-k', layers: [['plasterboard', 0.0125], ['wool', 0.35]] },
    roofPur: { kind: 'ROOF', name: 'Pianka PUR 20 cm + płyta g-k', layers: [['plasterboard', 0.0125], ['pur', 0.2]] },
    // Ściany wewnętrzne (kind INNER): tylko grubość i warstwy na rzucie, bez strat ciepła
    innerCeramic25: { kind: 'INNER', name: 'Wewnętrzna nośna: pustak ceramiczny 25 z tynkiem', layers: [['gypsumPlaster', 0.015], ['ceramic', 0.25], ['gypsumPlaster', 0.015]] },
    innerSilicate18: { kind: 'INNER', name: 'Wewnętrzna nośna: silikat 18 z tynkiem', layers: [['gypsumPlaster', 0.015], ['silicate', 0.18], ['gypsumPlaster', 0.015]] },
    innerAac24: { kind: 'INNER', name: 'Wewnętrzna nośna: beton komórkowy 24 z tynkiem', layers: [['gypsumPlaster', 0.015], ['aac', 0.24], ['gypsumPlaster', 0.015]] },
    partitionCeramic12: { kind: 'INNER', name: 'Działowa: pustak ceramiczny 11,5 z tynkiem', layers: [['gypsumPlaster', 0.015], ['ceramic', 0.115], ['gypsumPlaster', 0.015]] },
    partitionAac12: { kind: 'INNER', name: 'Działowa: beton komórkowy 12 z tynkiem', layers: [['gypsumPlaster', 0.015], ['aac', 0.12], ['gypsumPlaster', 0.015]] },
    partitionDrywall: { kind: 'INNER', name: 'Działowa: płyta g-k na profilu 75 z wełną', layers: [['plasterboard', 0.0125], ['wool', 0.075], ['plasterboard', 0.0125]] },
    groundEps15: { kind: 'GROUND', name: 'Posadzka, wylewka 6, styropian 15, beton 10', layers: [['floorFinish', 0.015], ['screed', 0.06], ['eps', 0.15], ['concrete', 0.1]] },
    groundXps20: { kind: 'GROUND', name: 'Posadzka, wylewka 6, XPS 20, beton 10', layers: [['floorFinish', 0.015], ['screed', 0.06], ['xps', 0.2], ['concrete', 0.1]] }
};

export const DEFAULT_ENVELOPE = { wall: 'wallCeramicEps', roof: 'roofWool30', ground: 'groundEps15', windowU: 0.9, doorU: 1.3, outside: -20 };

/** Ustawienia przegród domu z wartościami domyślnymi; nieznane typy wracają do domyślnych. */
export function readEnvelope(stored = {}) {
    const out = { ...DEFAULT_ENVELOPE, ...(stored || {}) };
    for (const [key, kind] of [['wall', 'WALL'], ['roof', 'ROOF'], ['ground', 'GROUND']]) if (ASSEMBLIES[out[key]]?.kind !== kind) out[key] = DEFAULT_ENVELOPE[key];
    for (const key of ['windowU', 'doorU', 'outside']) if (!Number.isFinite(Number(out[key]))) out[key] = DEFAULT_ENVELOPE[key];
    out.windowU = Math.max(0.4, Math.min(6, Number(out.windowU)));
    out.doorU = Math.max(0.4, Math.min(6, Number(out.doorU)));
    out.outside = Math.max(-30, Math.min(0, Number(out.outside)));
    return out;
}

export const assemblyThickness = id => (ASSEMBLIES[id]?.layers || []).reduce((s, [, d]) => s + d, 0);

/** Współczynnik U przegrody (bez mostków cieplnych). */
export function uValue(id) {
    const a = ASSEMBLIES[id];
    if (!a) return null;
    const [rsi, rse] = SURFACE[a.kind];
    return 1 / (rsi + rse + a.layers.reduce((s, [layer, d]) => s + d / LAYERS[layer].lambda, 0));
}

/** Temperatura w pomieszczeniu [°C] wg nazwy: łazienka 24, komunikacja i schowki 16, reszta 20. */
export function roomTemperature(name = '') {
    if (/łaz|łazien|wc\b|toalet|natrysk|prysznic/i.test(name)) return 24;
    if (/korytarz|hol\b|komunik|schow|spiżar|garderob|kotłown|techn|pom\. gosp|gospodarcz/i.test(name)) return 16;
    return 20;
}

/** Gruntu nie liczy się wprost: podłoga na gruncie traci mniej niż przegroda do powietrza (uproszczony współczynnik). */
export const GROUND_FACTOR = 0.6;

/**
 * Orientacyjna strata ciepła pomieszczenia [W]: przenikanie przez przegrody i wentylacja.
 * parts: [{ area, u, factor? }], volume w m³, inside i outside w °C, ach: wymiany powietrza na godzinę.
 */
export function roomHeatLoss({ parts, volume, inside = 20, outside = -20, ach = 0.5 }) {
    const dt = Math.max(0, inside - outside);
    const transmission = parts.reduce((s, p) => s + Math.max(0, p.area) * p.u * (p.factor ?? 1), 0) * dt;
    const ventilation = 0.34 * ach * Math.max(0, volume) * dt;
    return { transmission, ventilation, total: transmission + ventilation };
}
