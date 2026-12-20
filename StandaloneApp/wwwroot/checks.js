// Kontrola projektu: reguły na danych (doświetlenie, wysokość, drzwi, meble w polu otwierania drzwi).
// Czyste funkcje bez DOM i Three.js (tests/checks.test.mjs). Progi są tylko w CHECK_RULES.

/** Progi: doświetlenie jako stosunek podłogi do szyb (1:8), wysokość pomieszczeń na pobyt ludzi, szerokości drzwi. */
export const CHECK_RULES = { daylight: 8, height: 2.5, door: 0.8, wetDoor: 0.7, entrance: 0.9 };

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
