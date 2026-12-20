// Zestawienia z danych projektu: stolarka (oznaczenia O1, D1, B1 i tabela). Czyste funkcje bez DOM i Three.js (tests/schedules.test.mjs).

const PREFIX = { WINDOW: 'O', DOOR: 'D', GARAGE_DOOR: 'B' };
const ORDER = ['WINDOW', 'DOOR', 'GARAGE_DOOR'];
const cm = v => Math.round(v * 100);

/** Rodzaj stolarki do tabeli. */
export function joineryKind(o) {
    if (o.type === 'GARAGE_DOOR') return 'brama garażowa';
    if (o.type === 'DOOR') return 'drzwi';
    if (o.balconyDoor) return 'drzwi balkonowe';
    if (o.knee) return 'okno kolankowe';
    return 'okno';
}

/**
 * Stolarka zgrupowana po rodzaju i wymiarach (cm). openings: [{ id, type, width, height, sill, floor, balconyDoor?, knee? }].
 * Zwraca { rows: [{ mark, kind, width, height, sill, count, floors }], marks: Map(id → oznaczenie) }.
 * Okna różnią się też parapetem; kolejność: okna, drzwi, bramy, w każdej grupie od najszerszych.
 */
export function joinerySchedule(openings) {
    const groups = new Map();
    for (const o of openings) {
        if (!PREFIX[o.type]) continue;
        const kind = joineryKind(o), w = cm(o.width), h = cm(o.height), sill = o.type === 'WINDOW' ? cm(o.sill || 0) : null;
        const key = [o.type, kind, w, h, sill].join('|');
        const g = groups.get(key) || { type: o.type, kind, width: w, height: h, sill, count: 0, floors: [], ids: [] };
        g.count++;
        g.ids.push(o.id);
        if (o.floor && !g.floors.includes(o.floor)) g.floors.push(o.floor);
        groups.set(key, g);
    }
    const sorted = [...groups.values()].sort((a, b) => ORDER.indexOf(a.type) - ORDER.indexOf(b.type) || a.kind.localeCompare(b.kind, 'pl') || b.width - a.width || b.height - a.height || (a.sill ?? 0) - (b.sill ?? 0));
    const counters = {}, marks = new Map();
    const rows = sorted.map(({ ids, type, ...g }) => {
        const mark = `${PREFIX[type]}${counters[type] = (counters[type] || 0) + 1}`;
        ids.forEach(id => marks.set(id, mark));
        return { mark, ...g };
    });
    return { rows, marks };
}

/** Wiersze tabeli stolarki do wydruku (teksty). */
export function joineryTableRows(rows) {
    return rows.map(r => [r.mark, r.kind, `${r.width}×${r.height}`, r.sill === null ? '–' : String(r.sill), String(r.count), r.floors.join(', ')]);
}

export const JOINERY_COLUMNS = [
    { name: 'Symbol', width: 1 }, { name: 'Rodzaj', width: 2.4 }, { name: 'Wymiar [cm]', width: 1.6 },
    { name: 'Parapet [cm]', width: 1.4 }, { name: 'Szt.', width: 0.8 }, { name: 'Kondygnacje', width: 3 }
];
