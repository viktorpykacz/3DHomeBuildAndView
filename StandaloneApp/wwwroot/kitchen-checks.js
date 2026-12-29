// Kontrola kuchni: ruch frontów i szuflad (także szaf i szafek łazienkowych), okap nad płytą, przejście przy otwartej zmywarce, gniazda i woda względem szafek.
// Czyste funkcje bez DOM i Three.js (testy: tests/kitchen-checks.test.mjs). Progi są tylko w KITCHEN_RULES.
import { rayToRect, rectsOverlap } from './checks.js';
import { cabinetDevices, cabinetModel, isCabinet } from './cabinet.js';
import { frontHandles, isWardrobe } from './furniture.js';
import { wardrobeModel } from './wardrobe.js';

/** Metry i stopnie: door – najmniejsze otwarcie drzwi, doorInner – gdy za nimi coś się wysuwa, hood / hoodGas – okap nad płytą,
 * dishwasher – przejście przed otwartą klapą, socket – gniazdo od zlewu i płyty, water – woda i odpływ od zlewu. */
export const KITCHEN_RULES = { door: 75, doorInner: 85, hood: 0.6, hoodGas: 0.65, dishwasher: 0.5, socket: 0.6, water: 0.6 };

const cm = v => Math.round(v * 100), STEP = 0.02;
const frameOf = u => { const s = Math.sin(u.angle || 0), c = Math.cos(u.angle || 0); return { at: (a, b) => ({ x: u.x + c * a + s * b, z: u.z - s * a + c * b }), local: (x, z) => [(x - u.x) * c - (z - u.z) * s, (x - u.x) * s + (z - u.z) * c], dir: { x: s, z: c } }; };
/** Prostokąt w układzie mebla: a0..a1 w prawo, b0..b1 od tyłu w stronę frontu. */
const rectIn = (u, a0, a1, b0, b1) => { const p = frameOf(u).at((a0 + a1) / 2, (b0 + b1) / 2); return { cx: p.x, cz: p.z, w: a1 - a0, d: b1 - b0, angle: u.angle || 0 }; };
const handleParts = u => frontHandles(u.assetId, u.size, u.handle, u.config).flat();

/** Szafki jako przeszkody: bryła i uchwyty. */
const solidsOf = u => [
    { key: u.key, name: u.name, rect: rectIn(u, -u.size.x / 2, u.size.x / 2, 0, u.size.z), y0: u.y, y1: u.y + u.size.y },
    ...handleParts(u).map(p => ({ key: u.key, name: `uchwyt (${u.name})`, rect: rectIn(u, p.x - p.w / 2, p.x + p.w / 2, p.z - p.d / 2, p.z + p.d / 2), y0: u.y + p.y, y1: u.y + p.y + p.h }))
];

/**
 * Czy fronty otworzą się do końca. units: [{ key, name, assetId, size, config, handle, x, y, z, angle }] (środek tylnej krawędzi),
 * obstacles: ściany i inne meble [{ key, name, rect, y0, y1 }]. Każdy front porusza się sam, pozostałe są zamknięte. Najgorszy przypadek na szafkę i przeszkodę.
 */
export function checkFrontMoves(units, obstacles) {
    const cabinets = units.filter(u => isCabinet(u.assetId) || isWardrobe(u.assetId)), solids = [...obstacles, ...cabinets.flatMap(solidsOf)], worst = new Map();
    for (const u of cabinets) {
        const others = solids.filter(o => o.key !== u.key && Math.hypot(o.rect.cx - u.x, o.rect.cz - u.z) < Math.hypot(o.rect.w, o.rect.d) / 2 + 2.5), isCloset = isWardrobe(u.assetId), { moving } = isCloset ? wardrobeModel(u.size, u.config) : cabinetModel(u.assetId, u.size, u.config);
        const reach = Math.max(0, ...handleParts(u).map(p => p.z + p.d / 2 - u.size.z)), handled = new Set(moving.filter(p => p.front.length).map(p => p.id));
        const inner = new Set(moving.filter(p => p.motion.kind === 'SLIDE').flatMap(p => p.behind));
        // W szafie zderzyć się może także to, co wysuwa się zza drzwi albo nie ma frontu
        for (const part of moving.filter(p => p.front.length || isCloset)) {
            const shape = part.front.length ? part.front : part.inside, x0 = Math.min(...shape.map(q => q.x - q.w / 2)), x1 = Math.max(...shape.map(q => q.x + q.w / 2)), y0 = u.y + Math.min(...shape.map(q => q.y)), y1 = u.y + Math.max(...shape.map(q => q.y + q.h)), d = u.size.z;
            const near = others.filter(o => o.y0 < y1 - 0.005 && o.y1 > y0 + 0.005), hit = rect => near.find(o => rectsOverlap(rect, o.rect, 0.005)), { kind, dist, angle } = part.motion;
            const own = reach && handled.has(part.id) ? reach : 0;
            let issue = null;
            if (isCloset && kind === 'LIFT') { // klapa na buty i drążek opuszczany: łuk do przodu
                const out = part.motion.z - d + (y1 - u.y - part.motion.y) * Math.sin(angle), o = out > 0.02 && hit(rectIn(u, x0, x1, d - 0.005, d + out));
                if (o) issue = { o, part: 0.5, text: part.name === 'drążek' ? 'drążek nie opuści się do końca' : 'klapa na buty nie otworzy się do końca' };
            } else if (kind === 'SLIDE' || (kind === 'LIFT' && angle > 0)) { // szuflada, cargo, klapa zmywarki albo piekarnika
                const full = kind === 'SLIDE' ? dist : y1 - y0;
                for (let s = STEP; s < full + STEP && !issue; s += STEP) {
                    const out = Math.min(s, full), o = hit(rectIn(u, x0, x1, d - 0.005, d + out + own));
                    if (o) issue = { o, part: out / full, text: kind === 'SLIDE' ? `${{ szufladę: 'szuflada wysunie się', kosz: 'kosz wysunie się', 'wieszak na spodnie': 'wieszak na spodnie wysunie się' }[part.name] || 'front wysunie się'} tylko na ${cm(Math.max(0, out - STEP))} cm (z ${cm(full)} cm)` : `nie ma miejsca na opuszczenie ${{ zmywarkę: 'klapy zmywarki', piekarnik: 'drzwi piekarnika', mikrofalówkę: 'drzwi mikrofalówki' }[part.name] || 'klapy'} (${cm(full)} cm)` };
                }
            } else if (kind === 'HINGE') {
                const isLeft = angle < 0, hinge = isLeft ? x0 : x1, length = x1 - x0, side = isLeft ? 1 : -1, need = inner.has(part.id) ? KITCHEN_RULES.doorInner : KITCHEN_RULES.door;
                for (let deg = 5; deg <= need && !issue; deg += 5) {
                    const r = deg * Math.PI / 180, dir = [side * Math.cos(r), Math.sin(r)], normal = [-side * Math.sin(r), Math.cos(r)], turn = (u.angle || 0) - side * r; // zewnętrzna strona skrzydła odwraca się od szafki
                    const leaf = (from, to, thick) => { const p = frameOf(u).at(hinge + dir[0] * (from + to) / 2 + normal[0] * thick / 2, d + dir[1] * (from + to) / 2 + normal[1] * thick / 2); return { cx: p.x, cz: p.z, w: to - from, d: thick, angle: turn }; };
                    const o = hit(leaf(0.02, length, 0.012)) || (own && hit(leaf(length - 0.06, length - 0.02, own)));
                    if (o) issue = { o, part: deg / 90, text: `drzwiczki otworzą się tylko do ok. ${deg - 5}°${inner.has(part.id) ? ', a za nimi jest coś wysuwanego' : ''}` };
                }
            }
            if (!issue) continue;
            const key = `${u.key}|${issue.o.key}`;
            if (issue.part < (worst.get(key)?.part ?? 2)) worst.set(key, { part: issue.part, u, issue });
        }
    }
    return [...worst.values()].map(({ u, issue }) => ({ kind: 'FRONT_MOVE', key: u.key, message: `${u.name}: ${issue.text}, przeszkadza ${issue.o.name}` }));
}

/** Okap nad płytą: hobs [{ key, x, z, top, isGas }], hoods [{ key, x, z, bottom }]. */
export function checkHoods(hobs, hoods) {
    return hobs.flatMap(h => {
        const own = hoods.filter(o => o.bottom > h.top && Math.hypot(o.x - h.x, o.z - h.z) < 0.45).sort((a, b) => a.bottom - b.bottom)[0], need = h.isGas ? KITCHEN_RULES.hoodGas : KITCHEN_RULES.hood;
        if (!own || own.bottom - h.top >= need - 0.005) return [];
        return [{ kind: 'HOOD', key: own.key, message: `Okap jest ${cm(own.bottom - h.top)} cm nad płytą${h.isGas ? ' gazową' : ''}, zwykle potrzeba co najmniej ${cm(need)} cm (sprawdź instrukcję okapu)` }];
    });
}

/** Miejsce za otwartą klapą zmywarki. Klapy, która w ogóle się nie otwiera, pilnuje checkFrontMoves. */
export function checkOpenDishwasher(units, obstacles) {
    return units.filter(u => u.assetId === 'kitchen_dishwasher').flatMap(u => {
        const flap = cabinetModel(u.assetId, u.size, u.config).moving.find(p => p.motion.kind === 'LIFT'), open = Math.max(...flap.front.map(p => p.y + p.h)) - flap.motion.y, f = frameOf(u);
        const free = [-0.4, 0, 0.4].map(k => { const p = f.at(k * u.size.x, u.size.z + open); return Math.min(...obstacles.filter(o => o.key !== u.key && o.y0 < 1.5).map(o => rayToRect(p, f.dir, o.rect))); }).sort((a, b) => a - b)[1];
        return free > 0.01 && free < KITCHEN_RULES.dishwasher - 0.005 ? [{ kind: 'DISHWASHER', key: u.key, message: `${u.name}: przy otwartej klapie zostaje ${cm(free)} cm przejścia, wygodnie jest od ${cm(KITCHEN_RULES.dishwasher)} cm` }] : [];
    });
}

const isDeviceUnit = u => ['kitchen_dishwasher', 'kitchen_fridge', 'kitchen_hood'].includes(u.assetId) || cabinetDevices(u.assetId, u.size, u.config).length > 0;
const isNearWall = b => b > -0.2 && b < 0.3; // punkt na ścianie za szafkami

/**
 * Gniazda, włączniki i woda względem szafek. units jak wyżej (hosts: true, gdy w szafce jest zlew albo płyta), points [{ id, name, category, x, y, z }],
 * tops: blaty z listwą [{ x, z, angle, w, d, y0, y1 }], sinks i hobs [{ key, name (dopełniacz), x, z, angle, w, y }] to urządzenia w blacie.
 */
export function checkKitchenPoints({ units = [], tops = [], sinks = [], hobs = [], points = [] }) {
    const out = [], add = (p, message) => out.push({ kind: 'KITCHEN_POINT', key: `mep:${p.id}`, message: `${p.name} ${message}` });
    for (const p of points) {
        const isSocket = /^SOCKET_(230|400|USB)/.test(p.category), isWater = /^WATER_(COLD|HOT)$/.test(p.category), isElectric = isSocket || /^(SWITCH_|LAN$|TV$|DIMMER$|BLIND_SWITCH$|MOTION_SENSOR$|THERMOSTAT$)/.test(p.category);
        if (!isSocket && !isWater && !isElectric) continue;
        const place = u => { const [a, b] = frameOf(u).local(p.x, p.z); return { a, b }; };
        const behind = units.find(u => { const { a, b } = place(u); return Math.abs(a) < u.size.x / 2 && isNearWall(b) && p.y > u.y && p.y < u.y + u.size.y; });
        const top = tops.find(t => { const { a, b } = place(t); return Math.abs(a) < t.w / 2 && isNearWall(b) && p.y > t.y0 - 0.04 && p.y < t.y1 + 0.04; });
        if (top && isElectric) { add(p, 'wypada na wysokości blatu albo listwy przyblatowej'); continue; }
        if (behind) {
            const { a } = place(behind), serves = u => u.hosts || (isSocket ? isDeviceUnit(u) : u.assetId === 'kitchen_dishwasher' || cabinetDevices(u.assetId, u.size, u.config).some(d => d.kind === 'WASHER'));
            // Sprzęt w tej samej albo sąsiedniej szafce korzysta z tego punktu
            const isServed = units.some(u => { if (!serves(u) || Math.cos((u.angle || 0) - (behind.angle || 0)) < 0.999) return false; const [m, b] = frameOf(behind).local(u.x, u.z); return Math.abs(b) < 0.3 && Math.abs(m - a) < u.size.x / 2 + 0.65; });
            if (!isServed) add(p, `(wys. ${cm(p.y)} cm) jest za: ${behind.name}, więc nie będzie do niego dostępu`);
            continue;
        }
        if (isSocket) for (const d of [...sinks, ...hobs]) {
            const { a, b } = place(d), gap = Math.abs(a) - d.w / 2;
            if (isNearWall(b) && p.y > d.y && p.y < d.y + 1 && gap < KITCHEN_RULES.socket - 0.005) { add(p, gap > 0 ? `jest ${cm(gap)} cm od ${d.name}, zaleca się co najmniej ${cm(KITCHEN_RULES.socket)} cm` : `jest nad ${hobs.includes(d) ? 'płytą' : 'zlewem'}, zaleca się co najmniej ${cm(KITCHEN_RULES.socket)} cm od krawędzi`); break; }
        }
    }
    const kinds = [['woda zimna', /^WATER_COLD$/], ['woda ciepła', /^WATER_HOT$/], ['odpływ', /^SEWAGE_/]];
    if (points.some(p => kinds.some(([, re]) => re.test(p.category)))) for (const s of sinks) {
        const missing = kinds.filter(([, re]) => !points.some(p => { const [a, b] = frameOf(s).local(p.x, p.z); return re.test(p.category) && Math.abs(a) < KITCHEN_RULES.water + 0.005 && b > -0.25 && b < 0.7 && p.y < s.y; })).map(([name]) => name);
        if (missing.length) out.push({ kind: 'KITCHEN_POINT', key: s.key, message: `Zlew: brak w zasięgu ${cm(KITCHEN_RULES.water)} cm: ${missing.join(', ')}` });
    }
    return out;
}
