// Oprawy oświetleniowe: rodzaje lamp sufitowych i ściennych, barwa światła i jasność, bryły oprawy.
// Czyste funkcje bez DOM i Three.js (tests/luminaires.test.mjs).
// Układ oprawy jak punktu instalacji: z wychodzi z sufitu (w dół) albo ze ściany, x w prawo, y w górę ściany.

/** Rodzaje opraw: miejsce montażu, domyślny strumień w lumenach. */
export const FIXTURES = {
    PLAFOND: { name: 'Plafon', mount: 'CEILING', lumen: 1600 },
    PENDANT: { name: 'Lampa wisząca', mount: 'CEILING', lumen: 1200 },
    LED_LINE: { name: 'Profil LED', mount: 'CEILING', lumen: 1800, linear: true },
    SPOT: { name: 'Oczko wpuszczane', mount: 'CEILING', lumen: 450 },
    SCONCE: { name: 'Kinkiet', mount: 'WALL', lumen: 500 },
    UPDOWN: { name: 'Kinkiet góra-dół', mount: 'WALL', lumen: 700 },
    LED_STRIP: { name: 'Taśma LED (np. pod szafkami)', mount: 'WALL', lumen: 800, linear: true }
};

export const KELVINS = { 2700: 'ciepła 2700 K', 3000: 'ciepła 3000 K', 4000: 'neutralna 4000 K', 5000: 'chłodna 5000 K' };

/** Zwis lampy wiszącej od sufitu do spodu klosza [m]. */
export const PENDANT_DROP = 0.7;

/** Długość profilu albo taśmy LED [m]. */
export const LED_LENGTH = { min: 0.2, max: 6, typical: 1.2 };

/** Ustawienia lampy z wartościami domyślnymi dla jej miejsca montażu. */
export function readLamp(mep = {}) {
    const mount = mep.mount === 'WALL' ? 'WALL' : 'CEILING';
    const fixture = FIXTURES[mep.fixture]?.mount === mount ? mep.fixture : mount === 'WALL' ? 'SCONCE' : 'PLAFOND';
    const kelvin = KELVINS[mep.kelvin] ? Number(mep.kelvin) : 3000;
    const lumen = Number.isFinite(Number(mep.lumen)) && Number(mep.lumen) > 0 ? Math.max(100, Math.min(5000, Number(mep.lumen))) : FIXTURES[fixture].lumen;
    if (!FIXTURES[fixture].linear) return { fixture, kelvin, lumen };
    const length = Number(mep.length) > 0 ? Math.max(LED_LENGTH.min, Math.min(LED_LENGTH.max, Number(mep.length))) : LED_LENGTH.typical;
    return { fixture, kelvin, lumen, length, turn: mep.turn === 'Z' ? 'Z' : 'X' };
}

/** Kolor światła o temperaturze barwowej k (przybliżenie krzywej ciała doskonale czarnego) jako liczba 0xRRGGBB. */
export function kelvinColor(k) {
    const t = k / 100;
    const r = t <= 66 ? 255 : 329.7 * Math.pow(t - 60, -0.1332);
    const g = t <= 66 ? 99.47 * Math.log(t) - 161.12 : 288.12 * Math.pow(t - 60, -0.0755);
    const b = t >= 66 ? 255 : t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04;
    const c = v => Math.round(Math.max(0, Math.min(255, v)));
    return (c(r) << 16) | (c(g) << 8) | c(b);
}

/** Natężenie światła punktowego w scenie dla strumienia w lumenach (plafon 1600 lm świeci jak dotąd: 7,5). */
export const lampPower = lumen => lumen / 213;

/**
 * Bryły oprawy: [{ shape: 'box' | 'tube', mat: 'body' | 'glow' | 'cord', x, y, z, w, h, d }] (środek elementu, rura wzdłuż z)
 * oraz miejsce źródła światła lightZ. size to wymiary punktu { w, h, d }, a length i turn (X albo Z planu) dotyczą opraw liniowych.
 */
export function fixtureParts(fixture, size = { w: 0.28, h: 0.28, d: 0.04 }, { length = LED_LENGTH.typical, turn = 'X' } = {}) {
    const { w, h, d } = size;
    if (FIXTURES[fixture]?.linear) {
        const onWall = fixture === 'LED_STRIP', wide = onWall ? 0.016 : 0.05, deep = onWall ? 0.012 : 0.03;
        const bar = (mat, z, along, across, depth) => ({ shape: 'box', mat, x: 0, y: 0, z, ...(turn === 'Z' && !onWall ? { w: across, h: along } : { w: along, h: across }), d: depth });
        return { lightZ: 0.12, parts: [bar('body', deep / 2, length, wide, deep), bar('glow', deep + 0.001, length - 0.01, wide * 0.7, 0.004)] };
    }
    if (fixture === 'PENDANT') {
        const shade = Math.max(0.2, w), bottom = PENDANT_DROP;
        return { lightZ: bottom + 0.05, parts: [
            { shape: 'tube', mat: 'body', x: 0, y: 0, z: 0.01, w: 0.1, h: 0.1, d: 0.02 }, // rozeta
            { shape: 'tube', mat: 'cord', x: 0, y: 0, z: (bottom - 0.22) / 2, w: 0.008, h: 0.008, d: bottom - 0.22 },
            { shape: 'tube', mat: 'body', x: 0, y: 0, z: bottom - 0.11, w: shade, h: shade, d: 0.22 }, // klosz
            { shape: 'tube', mat: 'glow', x: 0, y: 0, z: bottom + 0.002, w: shade * 0.8, h: shade * 0.8, d: 0.004 }
        ] };
    }
    if (fixture === 'SPOT') return { lightZ: 0.12, parts: [
        { shape: 'tube', mat: 'body', x: 0, y: 0, z: 0.004, w: 0.09, h: 0.09, d: 0.008 },
        { shape: 'tube', mat: 'glow', x: 0, y: 0, z: 0.009, w: 0.05, h: 0.05, d: 0.003 }
    ] };
    if (fixture === 'UPDOWN') return { lightZ: 0.12, parts: [
        { shape: 'box', mat: 'body', x: 0, y: 0, z: 0.05, w: 0.08, h: 0.16, d: 0.1 },
        { shape: 'box', mat: 'glow', x: 0, y: 0.081, z: 0.05, w: 0.06, h: 0.003, d: 0.08 },
        { shape: 'box', mat: 'glow', x: 0, y: -0.081, z: 0.05, w: 0.06, h: 0.003, d: 0.08 }
    ] };
    if (fixture === 'SCONCE') return { lightZ: d + 0.11, parts: [
        { shape: 'box', mat: 'body', x: 0, y: 0, z: 0.01, w: w * 0.7, h: h * 0.5, d: 0.02 },
        { shape: 'box', mat: 'glow', x: 0, y: 0, z: 0.02 + (d - 0.02) / 2, w, h, d: d - 0.02 }
    ] };
    return { lightZ: d + 0.11, parts: [ // plafon
        { shape: 'box', mat: 'body', x: 0, y: 0, z: d / 2, w, h, d },
        { shape: 'box', mat: 'glow', x: 0, y: 0, z: d + 0.002, w: w - 0.06, h: h - 0.06, d: 0.01 }
    ] };
}

/** Scena światła: zapalone lampy z listy ids; lampy spoza zakresu sceny (inne pokoje) zostają bez zmian. */
export function applyScene(scene, lampIds) {
    const scope = new Set(scene.scope || lampIds), on = new Set(scene.on || []);
    return lampIds.filter(id => scope.has(id)).map(id => ({ id, on: on.has(id) }));
}
