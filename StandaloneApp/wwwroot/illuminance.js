// Szacunek natężenia światła w pokoju metodą strumienia: ile luksów dają lampy i ile lumenów brakuje.
// Czysty moduł bez DOM i importów (testy: tests/illuminance.test.mjs). Długości w metrach, strumień w lumenach.

/** Jedyne miejsce z progami. match porównuje nazwę małymi literami bez polskich znaków; liczy się pierwszy pasujący wiersz. */
export const LUX_RULES = {
    rooms: [
        { match: /kuchn|aneks/, name: 'kuchnia', lux: 200, task: { name: 'blat', lux: 500 } },
        { match: /lazien|kapiel|\bwc\b|toalet|ubikac/, name: 'łazienka', lux: 200, task: { name: 'lustro', lux: 300 } },
        { match: /garder/, name: 'garderoba', lux: 150 },
        { match: /pralni|kotlown/, name: 'pralnia i kotłownia', lux: 200 },
        { match: /garaz/, name: 'garaż', lux: 100 },
        { match: /koryt|przedpok|wiatrol|\bhol\b|\bhall\b|^schod|klatka/, name: 'korytarz, hol i schody', lux: 100 },
        { match: /dzieck|dziec/, name: 'pokój dziecka', lux: 200 },
        { match: /gabinet|biur|pracown/, name: 'gabinet', lux: 300, task: { name: 'biurko', lux: 500 } },
        { match: /salon|dzienn/, name: 'salon', lux: 150 },
        { match: /jadal/, name: 'jadalnia', lux: 200 },
        { match: /sypial/, name: 'sypialnia', lux: 100 }
    ],
    other: { name: 'inne', lux: 150 },
    maintenance: 0.8, // spadek strumienia z czasem i kurzem
    low: 0.7, high: 2.5, // udział wartości zwykłej, poniżej którego jest za ciemno i powyżej którego bardzo jasno
    plane: 0.75, // wysokość płaszczyzny pracy nad podłogą
    strip: 800 // lumeny z metra taśmy LED przy suficie
};

export const LUX_NOTE = 'To szacunek z typowych wartości, który nie zastępuje projektu oświetlenia.';

const STATE_NAMES = { NONE: 'brak lamp', LOW: 'za mało', OK: 'dobrze', HIGH: 'bardzo jasno' };
const positive = v => (Number.isFinite(v) && v > 0 ? v : 0);
const plain = s => String(s ?? '').toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const listOf = v => (Array.isArray(v) ? v.filter(x => x && typeof x === 'object') : []);
const number = (v, digits = 0) => v.toFixed(digits).replace('.', ',');

/** Zwykłe natężenie dla pokoju o tej nazwie: { name, lux, task }; task to miejsce pracy { name, lux } albo null. */
export function roomTarget(name) {
    const text = plain(name).trim(), rule = LUX_RULES.rooms.find(r => r.match.test(text)) || LUX_RULES.other;
    return { name: rule.name, lux: rule.lux, task: rule.task ? { ...rule.task } : null };
}

/** Jaka część strumienia lamp dochodzi do płaszczyzny pracy (0,1–0,9). direct: światło w dół, inaczej odbite od sufitu. */
export function utilisation({ area, perimeter, height, direct = true, reflectance = 0.6 } = {}) {
    const a = positive(area), p = positive(perimeter), shine = Number.isFinite(reflectance) ? Math.min(1, Math.max(0, reflectance)) : 0.6;
    const k = a && p ? 2 * a / (p * Math.max(0.5, positive(height) - LUX_RULES.plane)) : 0;
    const value = (0.25 + 0.45 * k / (k + 1)) * (direct === false ? 0.7 : 1) * (0.7 + 0.5 * shine);
    return Math.min(0.9, Math.max(0.1, value));
}

/** Jaką część światła odbija kolor #rrggbb (0–1). */
function lightness(color) {
    const hex = /^#([0-9a-f]{6})$/i.exec(color || '')?.[1];
    if (!hex) return 0.5;
    const [r, g, b] = [0, 2, 4].map(i => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Średnie odbicie światła w pokoju ze ścianami [{ color, area }], przy jasnym suficie i podłodze średniej jasności. */
export function roomReflectance(walls) {
    const list = listOf(walls).filter(w => positive(w.area)), area = list.reduce((s, w) => s + w.area, 0);
    return 0.3 * 0.8 + 0.2 * 0.25 + 0.5 * (area ? list.reduce((s, w) => s + lightness(w.color) * w.area, 0) / area : 0.6);
}

/**
 * Szacunek dla pokoju z lampami [{ lumen, direct, isOn }]: { lux, target, ratio, state, missing }. Liczą się zapalone lampy (brak isOn = zapalona).
 * missing to lumeny brakujące do zwykłej wartości, przy takim samym świetle jak obecne; bez lamp przy świetle w dół.
 */
export function roomLux({ name, area, perimeter, height, lamps, reflectance } = {}) {
    const target = roomTarget(name).lux, all = listOf(lamps), size = positive(area);
    if (!size) return { lux: 0, target, ratio: 0, state: all.length ? 'LOW' : 'NONE', missing: 0 };
    const share = direct => utilisation({ area, perimeter, height, direct, reflectance });
    const lit = all.filter(l => l.isOn !== false && positive(l.lumen)), flux = lit.reduce((s, l) => s + l.lumen, 0);
    const useful = lit.reduce((s, l) => s + l.lumen * share(l.direct), 0), exact = useful * LUX_RULES.maintenance / size, ratio = exact / target;
    const lack = Math.max(0, target - exact) * size / LUX_RULES.maintenance / (flux ? useful / flux : share(true));
    return {
        lux: Math.round(exact / 5) * 5, target, ratio: Math.round(ratio * 100) / 100,
        state: !all.length ? 'NONE' : ratio < LUX_RULES.low - 1e-9 ? 'LOW' : ratio > LUX_RULES.high + 1e-9 ? 'HIGH' : 'OK',
        missing: Math.ceil(lack / 100 - 1e-9) * 100 + 0
    };
}

const isRoom = r => positive(r.area) >= 1;

/** Uwagi do pokoi bez lamp i zbyt ciemnych: [{ room, kind, text }]. Miejsca mniejsze niż 1 m² są pomijane. */
export const luxIssues = rooms => listOf(rooms).filter(isRoom).flatMap(r => {
    const { lux, target, state, missing } = roomLux(r), room = String(r.name || 'Pomieszczenie');
    if (state === 'NONE') return [{ room, kind: state, text: `${room}: brak lamp, zwykle ${target} lx. Potrzeba ok. ${missing} lm.` }];
    return state === 'LOW' ? [{ room, kind: state, text: `${room}: ok. ${lux} lx, zwykle ${target} lx. Brakuje ok. ${missing} lm.` }] : [];
});

export const LUX_COLUMNS = ['Pomieszczenie', 'Podłoga (m²)', 'Lampy (szt.)', 'Światło (lm)', 'Szacunek (lx)', 'Zwykle (lx)', 'Ocena', 'Brakuje (lm)'];
/** Wiersze tabeli z tych samych danych pokoi, które bierze roomLux. */
export const luxCells = rows => listOf(rows).map(r => {
    const { lux, target, state, missing } = roomLux(r), { task } = roomTarget(r.name), lamps = listOf(r.lamps);
    return [
        String(r.name || 'Pomieszczenie'), number(positive(r.area), 1), String(lamps.length), number(lamps.reduce((s, l) => s + (l.isOn !== false ? positive(l.lumen) : 0), 0)),
        String(lux), `${target}${task ? ` (${task.name} ${task.lux})` : ''}`, STATE_NAMES[state], missing ? String(missing) : ''
    ];
});
