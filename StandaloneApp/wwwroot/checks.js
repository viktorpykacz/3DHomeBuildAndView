// Kontrola projektu: reguły na danych (doświetlenie, wysokość, drzwi, meble w polu otwierania drzwi).
// Czyste funkcje bez DOM i Three.js (tests/checks.test.mjs). Progi są tylko w CHECK_RULES.

/** Progi: doświetlenie jako stosunek podłogi do szyb (1:8), wysokość pomieszczeń na pobyt ludzi, szerokości drzwi. */
export const CHECK_RULES = { daylight: 8, height: 2.5, door: 0.8, wetDoor: 0.7, entrance: 0.9, front: 0.6, window: 0.3, legMin: 1.2, legMax: 2.7, triangleMin: 4.0, triangleMax: 7.9 };

const NOT_HABITABLE = /łaz|wc\b|toalet|korytarz|\bhol\b|komunik|schow|spiżar|garderob|kotłown|techn|gospod|pralni|garaż|wiatroł|przedpok|klatk|schod|pustk|antresol|strych/i;
const WET = /łaz|wc\b|toalet|natrysk|prysznic/i;

/** Pomieszczenie na pobyt ludzi (pokój, salon, sypialnia, kuchnia, gabinet). */
export const isHabitable = name => !NOT_HABITABLE.test(name || '');
export const isWet = name => WET.test(name || '');

const fmt = (v, d = 2) => v.toFixed(d).replace('.', ',');

/** rooms: [{ key, name, area, glass, height }] → problemy { kind, key, message }. height: wysokość w świetle (bez skosów). */
export function checkRooms(rooms) {
    const out = [];
    for (const r of rooms) {
        if (!isHabitable(r.name) || r.area < 4) continue;
        const label = r.name || 'pomieszczenie';
        if (!r.glass) out.push({ kind: 'DAYLIGHT', key: r.key, message: `${label}: brak okien` });
        else if (r.area / r.glass > CHECK_RULES.daylight + 1e-9) out.push({ kind: 'DAYLIGHT', key: r.key, message: `${label}: szyby ${fmt(r.glass)} m² na ${fmt(r.area)} m² podłogi to 1:${fmt(r.area / r.glass, 1)}, potrzeba co najmniej 1:${CHECK_RULES.daylight}` });
        if (r.height != null && r.height < CHECK_RULES.height - 1e-9) out.push({ kind: 'HEIGHT', key: r.key, message: `${label}: wysokość ${fmt(r.height)} m, w domu jednorodzinnym co najmniej ${fmt(CHECK_RULES.height)} m` });
    }
    return out;
}

/** doors: [{ key, width, isEntrance, rooms: [nazwy po obu stronach] }] → problemy z szerokością. */
export function checkDoors(doors) {
    const out = [];
    for (const d of doors) {
        const need = d.isEntrance ? CHECK_RULES.entrance : (d.rooms || []).some(isWet) && !(d.rooms || []).some(n => isHabitable(n) && !isWet(n)) ? CHECK_RULES.wetDoor : CHECK_RULES.door;
        if (d.width < need - 1e-9) out.push({ kind: 'DOOR', key: d.key, message: `${d.isEntrance ? 'Drzwi wejściowe' : `Drzwi (${(d.rooms || []).filter(Boolean).join(' – ') || 'wewnętrzne'})`}: ${Math.round(d.width * 100)} cm, potrzeba co najmniej ${Math.round(need * 100)} cm` });
    }
    return out;
}

/** Narożniki obróconego prostokąta { cx, cz, w, d, angle } (angle jak rotY: lokalne z w stronę (sin, cos)). */
export function rectCorners({ cx, cz, w, d, angle = 0 }) {
    const s = Math.sin(angle), c = Math.cos(angle), ux = [c, -s], uz = [s, c];
    return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [cx + ux[0] * a * w / 2 + uz[0] * b * d / 2, cz + ux[1] * a * w / 2 + uz[1] * b * d / 2]);
}

/** Czy dwa obrócone prostokąty zachodzą na siebie (twierdzenie o osi rozdzielającej); styk nie liczy się. */
export function rectsOverlap(a, b, margin = 0.01) {
    const pa = rectCorners(a), pb = rectCorners(b);
    for (const poly of [pa, pb]) {
        for (let i = 0; i < 4; i++) {
            const [x1, z1] = poly[i], [x2, z2] = poly[(i + 1) % 4], axis = [z1 - z2, x2 - x1];
            const proj = p => p.map(([x, z]) => x * axis[0] + z * axis[1]);
            const ra = proj(pa), rb = proj(pb), len = Math.hypot(...axis) || 1;
            if (Math.max(...ra) <= Math.min(...rb) + margin * len || Math.max(...rb) <= Math.min(...ra) + margin * len) return false;
        }
    }
    return true;
}

/** swings: [{ key, rect }] pola otwierania skrzydeł; furniture: [{ key, name, rect }] → meble stojące w polu otwierania. */
export function checkSwings(swings, furniture) {
    const out = [];
    for (const s of swings) for (const f of furniture) {
        if (rectsOverlap(s.rect, f.rect)) out.push({ kind: 'SWING', key: f.key, door: s.key, message: `${f.name} stoi w polu otwierania drzwi` });
    }
    return out;
}

/** Odległość wzdłuż półprostej z punktu p w kierunku dir do obróconego prostokąta albo Infinity. */
function rayToRect(p, dir, r) {
    const s = Math.sin(r.angle || 0), c = Math.cos(r.angle || 0), ux = [c, -s], uz = [s, c];
    const local = (x, z) => [x * ux[0] + z * ux[1], x * uz[0] + z * uz[1]];
    const [px, pz] = local(p.x - r.cx, p.z - r.cz), [dx, dz] = local(dir.x, dir.z);
    let t0 = 0, t1 = Infinity;
    for (const [o, d, h] of [[px, dx, r.w / 2], [pz, dz, r.d / 2]]) {
        if (Math.abs(d) < 1e-12) { if (o < -h || o > h) return Infinity; continue; }
        let a = (-h - o) / d, b = (h - o) / d;
        if (a > b) [a, b] = [b, a];
        t0 = Math.max(t0, a); t1 = Math.min(t1, b);
        if (t0 > t1) return Infinity;
    }
    return t0;
}

/**
 * Miejsce przed frontem mebli (szafy, szafki, łazienka): pieces [{ key, name, rect }] mają front od strony lokalnego +z.
 * obstacles [{ key, rect }] to inne meble i ściany. Wolne miejsce mierzone środkiem i bokami frontu; liczy się środkowa z trzech wartości.
 */
export function checkFronts(pieces, obstacles) {
    const out = [];
    for (const piece of pieces) {
        const { cx, cz, w, d, angle = 0 } = piece.rect, dir = { x: Math.sin(angle), z: Math.cos(angle) }, side = { x: Math.cos(angle), z: -Math.sin(angle) };
        const others = obstacles.filter(o => o.key !== piece.key);
        const free = [-0.4, 0, 0.4].map(k => {
            const p = { x: cx + dir.x * (d / 2 + 0.005) + side.x * k * w, z: cz + dir.z * (d / 2 + 0.005) + side.z * k * w };
            return Math.min(...others.map(o => rayToRect(p, dir, o.rect)));
        }).sort((a, b) => a - b)[1];
        if (free < CHECK_RULES.front - 1e-9 && free > 0.02) out.push({ kind: 'FRONT', key: piece.key, message: `${piece.name}: przed frontem ${Math.round(free * 100)} cm wolnego miejsca, potrzeba co najmniej ${Math.round(CHECK_RULES.front * 100)} cm` });
    }
    return out;
}

/** Odległość punktu od odcinka. */
const pointSegment = (p, a, b) => {
    const dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(p.x - a.x - t * dx, p.z - a.z - t * dz);
};

/**
 * Meble zasłaniające okna: windows [{ key, a, b, sill, top, reach }] (odcinek okna na osi ściany, reach = pół grubości ściany + odstęp),
 * furniture [{ key, name, rect, y0, y1 }]. Mebel stoi przy oknie, gdy jego obrys jest bliżej odcinka niż reach i sięga wyżej niż parapet.
 */
export function checkWindows(windows, furniture) {
    const out = [];
    for (const win of windows) for (const f of furniture) {
        if (f.y1 < win.sill + 0.05 || f.y0 > win.top) continue;
        const corners = rectCorners(f.rect).map(([x, z]) => ({ x, z }));
        const near = corners.some(p => pointSegment(p, win.a, win.b) < win.reach) || [win.a, win.b, { x: (win.a.x + win.b.x) / 2, z: (win.a.z + win.b.z) / 2 }].some(p => pointSegment(p, corners[0], corners[1]) < win.reach || pointSegment(p, corners[1], corners[2]) < win.reach || pointSegment(p, corners[2], corners[3]) < win.reach || pointSegment(p, corners[3], corners[0]) < win.reach);
        if (near) out.push({ kind: 'WINDOW', key: f.key, window: win.key, message: `${f.name} zasłania okno (sięga ${Math.round(f.y1 * 100)} cm, parapet na ${Math.round(win.sill * 100)} cm)` });
    }
    return out;
}

/** Trójkąt roboczy kuchni: kitchens [{ key, name, sink, hob, fridge }] (punkty przed frontami). Boki 1,2–2,7 m, razem 4–7,9 m. */
export function checkKitchens(kitchens) {
    const out = [], m = v => fmt(v, 2);
    for (const k of kitchens) {
        const legs = [['zlew–płyta', k.sink, k.hob], ['płyta–lodówka', k.hob, k.fridge], ['lodówka–zlew', k.fridge, k.sink]].map(([label, a, b]) => ({ label, length: Math.hypot(a.x - b.x, a.z - b.z) }));
        const total = legs.reduce((s, l) => s + l.length, 0), bad = legs.filter(l => l.length < CHECK_RULES.legMin || l.length > CHECK_RULES.legMax);
        const problems = [
            ...bad.map(l => `${l.label} ${m(l.length)} m`),
            ...(total < CHECK_RULES.triangleMin || total > CHECK_RULES.triangleMax ? [`razem ${m(total)} m`] : [])
        ];
        if (problems.length) out.push({ kind: 'KITCHEN', key: k.key, message: `${k.name}: trójkąt roboczy ${problems.join(', ')} (boki ${m(CHECK_RULES.legMin)}–${m(CHECK_RULES.legMax)} m, razem ${m(CHECK_RULES.triangleMin)}–${m(CHECK_RULES.triangleMax)} m)` });
    }
    return out;
}
