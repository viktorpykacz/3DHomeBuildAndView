// Zmiany w gotowym rzędzie szafek kuchennych na jednej ścianie: szerokość, dodawanie, usuwanie, zamiana, podział, łączenie.
// Czyste funkcje bez DOM i Three.js (testy: tests/kitchen-wall.test.mjs).
//
// Ściana: { items: [{ id, row: 'LOWER'|'UPPER'|'TOP' (pod sufitem), kind, u0, width, from? }], tops: [{ id, type, u0, u1 }], range: [u0, u1], blocked: { LOWER: [[u0, u1]], UPPER } },
// wymiary w metrach wzdłuż ściany. Działania zwracają nową ścianę (z note, gdy coś trzeba powiedzieć) albo { error }.
// Nowy element ma id null i from: id szafki, z której powstał.

export const WIDTHS = [0.3, 0.4, 0.45, 0.5, 0.6, 0.8];
export const MAX_FILLER = 0.15;
const LIMITS = { CABINET: [0.15, 1.2], DRAWERS: [0.3, 1.2], SINK: [0.5, 1.2], HOB: [0.5, 1.2], DISHWASHER: [0.45, 0.6], TALL: [0.3, 1.2], FRIDGE: [0.55, 0.9], CORNER: [0.8, 1.2], OVEN_BASE: [0.6, 0.9], WASHER: [0.6, 0.9], HOOD: [0.5, 1.2], HOOD_BOX: [0.5, 1.2], FILLER: [0.01, 0.6] };
export const widthLimits = kind => LIMITS[kind] || LIMITS.CABINET;
const CORNER_WIDTH = 0.9, TOUCH = 0.012, OPEN_END = 0.15, EPS = 1e-6;

const mm = v => Math.round(v * 1000) / 1000;
const cm = v => `${(Math.round(v * 1000) / 10).toLocaleString('pl-PL')} cm`;
const end = i => i.u0 + i.width;
const isPlain = i => i.kind === 'CABINET' || i.kind === 'DRAWERS';
export const isTall = kind => kind === 'TALL' || kind === 'FRIDGE';
const byPlace = (a, b) => a.u0 - b.u0;
const rowOf = (wall, row) => wall.items.filter(i => i.row === row).sort(byPlace);

/** Stojące obok siebie szafki rzędu; przerwa rozdziela rząd na osobne odcinki. */
function segments(list) {
    const out = [];
    for (const item of list) {
        const last = out.at(-1);
        if (last && item.u0 - end(last.at(-1)) < TOUCH) last.push(item); else out.push([item]);
    }
    return out;
}

/** Miejsce, które może zająć odcinek [s0, s1]: do końca ściany, przeszkody albo następnego odcinka. */
function freeRange(wall, row, segment, s0, s1) {
    const others = [...rowOf(wall, row).filter(i => !segment.includes(i)), ...(row === 'UPPER' ? wall.items.filter(i => i.row === 'LOWER' && isTall(i.kind)) : [])].map(i => [i.u0, end(i)]);
    let [low, high] = [Math.min(wall.range[0], s0), Math.max(wall.range[1], s1)];
    for (const [b0, b1] of [...(wall.blocked[row] || []), ...others]) {
        if (b1 <= s0 + TOUCH) low = Math.max(low, Math.min(b1, s0));
        else if (b0 >= s1 - TOUCH) high = Math.min(high, Math.max(b0, s1));
    }
    return [low, high];
}

/**
 * Ustawia szafki odcinka jedna przy drugiej. Brakujące miejsce daje kolejno: blenda, wolna ściana przy końcu, najbliższe zwykłe szafki.
 * Zwolnione: przy wolnym końcu rząd się skraca, przy ścianie rośnie najbliższa szafka, a resztę bierze blenda.
 */
function settle(list, [s0, s1], [low, high], centre) {
    const items = list.map(i => ({ ...i })), solid = () => items.filter(i => i.kind !== 'FILLER'), sum = l => l.reduce((s, i) => s + i.width, 0);
    const isFixedLeft = items[0].kind === 'CORNER', isFixedRight = items.at(-1).kind === 'CORNER';
    const near = () => items.filter(i => isPlain(i) && i.row && !i.isKept).sort((a, b) => Math.abs(items.indexOf(a) - centre) - Math.abs(items.indexOf(b) - centre) || items.indexOf(b) - items.indexOf(a));
    let rest = s1 - s0 - sum(solid()), note = '';
    if (rest < -EPS) {
        const right = isFixedRight ? 0 : Math.min(-rest, high - s1);
        s1 += right; rest += right;
        const left = isFixedLeft ? 0 : Math.min(-rest, s0 - low);
        s0 -= left; rest += left;
        for (const i of near()) {
            if (rest >= -EPS) break;
            const wanted = i.width + rest, width = [...WIDTHS].reverse().find(w => w <= wanted + EPS) ?? Math.min(i.width, WIDTHS[0]);
            rest += i.width - width;
            i.width = width;
        }
        if (rest < -EPS) return { error: `Brakuje ${cm(-rest)}: zwęź albo usuń inną szafkę w tym rzędzie.` };
    } else {
        const freed = rest - sum(items.filter(i => i.kind === 'FILLER'));
        if (freed > EPS && !isFixedRight && high - s1 > OPEN_END) { s1 -= freed; rest -= freed; }
        else if (freed > EPS && !isFixedLeft && s0 - low > OPEN_END) { s0 += freed; rest -= freed; }
        else if (freed > EPS) for (const i of near()) {
            if (rest <= MAX_FILLER + EPS) break;
            const width = [...WIDTHS].reverse().find(w => w <= i.width + rest + EPS);
            if (width > i.width) { rest -= width - i.width; i.width = width; }
        }
    }
    // Blendy: zmiana trafia do ostatniej, a gdy trzeba ich mniej, znikają od końca
    let diff = rest - sum(items.filter(i => i.kind === 'FILLER'));
    for (const f of items.filter(i => i.kind === 'FILLER').reverse()) {
        const width = Math.max(0, f.width + diff);
        diff -= width - f.width;
        f.width = width;
        if (Math.abs(diff) < EPS) break;
    }
    if (diff > 0.004) {
        const filler = { id: null, row: items[0].row, kind: 'FILLER', width: diff, from: null };
        if (isFixedRight || (!isFixedLeft && s0 - low < TOUCH && high - s1 > TOUCH)) items.unshift(filler); else items.push(filler);
    }
    const widest = Math.max(0, ...items.filter(i => i.kind === 'FILLER').map(i => i.width));
    if (widest > MAX_FILLER + EPS) note = `Zostało ${cm(widest)} wolnego miejsca (blenda): dodaj szafkę albo poszerz którąś.`;
    let u = s0;
    const placed = items.filter(i => i.kind !== 'FILLER' || i.width > 0.004).map(({ isKept, ...i }) => { const next = { ...i, u0: mm(u), width: mm(i.width) }; u += i.width; return next; });
    return { placed, note };
}

/** Zmienia odcinek z szafką `id`: edit dostaje listę i indeks, zwraca nową listę albo { error }. */
function change(wall, id, edit, isLinked) {
    const item = wall.items.find(i => i.id === id);
    if (!item) return { error: 'Nie ma takiej szafki.' };
    const segment = segments(rowOf(wall, item.row)).find(s => s.includes(item)), index = segment.indexOf(item);
    const next = edit(segment.map(i => ({ ...i })), index);
    if (next.error) return next;
    const span = [segment[0].u0, end(segment.at(-1))], rest = wall.items.filter(i => !segment.includes(i));
    const done = next.some(i => i.kind !== 'FILLER') ? settle(next, span, freeRange(wall, item.row, segment, ...span), index) : { placed: [], note: '' };
    if (done.error) return done;
    let items = [...rest, ...done.placed], note = done.note;
    if (isLinked && item.row === 'LOWER') {
        const upper = follow(wall, items, 'LOWER', 'UPPER'), top = upper && follow(wall, items, 'LOWER', 'TOP');
        if (top) items = [...items.filter(i => i.row === 'LOWER'), ...upper, ...top];
        else note = [note, 'Szafki wiszące zostały na swoich miejscach, bo po przesunięciu weszłyby na okno albo na siebie.'].filter(Boolean).join(' ');
    }
    if (item.row === 'UPPER') { // szafka pod sufitem idzie za wiszącą, nad którą stoi
        const top = follow(wall, items, 'UPPER', 'TOP');
        if (top) items = [...items.filter(i => i.row !== 'TOP'), ...top];
    }
    return { ...wall, items, tops: followTops(wall, items), note };
}

/** Szafki rzędu `row` stojące równo nad szafkami rzędu `lead` zmieniają się razem z nimi; null, gdy się nie da. */
function follow(wall, items, lead, row) {
    const lowers = rowOf(wall, lead), uppers = rowOf(wall, row), isStopped = kind => row === 'UPPER' && isTall(kind); // nad słupkiem nie ma wiszącej
    const above = l => uppers.find(u => Math.abs(u.u0 - l.u0) < TOUCH && Math.abs(end(u) - end(l)) < TOUCH);
    const partner = new Map(lowers.map(l => [l.id, above(l)]).filter(([, u]) => u)), moved = new Set([...partner.values()].map(u => u.id));
    const next = items.filter(i => i.row === lead).sort(byPlace), out = uppers.filter(u => !moved.has(u.id)).map(u => ({ ...u }));
    const isAbove = l => l && !isStopped(l.kind) && partner.has(l.id ?? l.from);
    next.forEach((l, i) => {
        const own = partner.get(l.id ?? l.from), place = { u0: l.u0, width: l.width };
        if (isStopped(l.kind)) return;
        if (l.id !== null && own) out.push({ ...own, ...place });
        else if (l.id === null && l.kind === 'FILLER' && (isAbove(next[i - 1]) || isAbove(next[i + 1]))) out.push({ id: null, row, kind: 'FILLER', from: null, ...place });
        else if (l.id === null && own && isPlain(l)) out.push({ id: null, row, kind: 'CABINET', from: own.kind.startsWith('HOOD') ? null : own.id, ...place });
    });
    out.sort(byPlace);
    const overlaps = (a0, a1, b0, b1) => Math.min(a1, b1) - Math.max(a0, b0) > 0.005;
    const isBad = u => (wall.blocked[row] || []).some(([b0, b1]) => overlaps(u.u0, end(u), b0, b1) && !uppers.some(o => overlaps(o.u0, end(o), b0, b1)));
    return out.some((u, i) => isBad(u) || next.some(l => isStopped(l.kind) && overlaps(u.u0, end(u), l.u0, end(l))) || (i && out[i - 1] && end(out[i - 1]) - u.u0 > 0.005)) ? null : out;
}

/** Odcinki pod blatem: dolne szafki bez słupków. */
const topRuns = items => segments(items.filter(i => i.row === 'LOWER' && !isTall(i.kind)).sort(byPlace)).map(s => [s[0].u0, end(s.at(-1))]);

/** Blaty, listwy i fartuchy zachowują odstępy od końców swojego odcinka; nowy odcinek dostaje nowy blat. */
function followTops(wall, items) {
    const before = topRuns(wall.items), after = topRuns(items), overlap = (a, b) => Math.min(a[1], b[1]) - Math.max(a[0], b[0]);
    const best = (list, span) => list.map(r => [overlap(r, span), r]).sort((a, b) => b[0] - a[0])[0];
    const out = [];
    for (const type of new Set(wall.tops.map(t => t.type))) {
        const taken = new Set(), own = wall.tops.filter(t => t.type === type);
        for (const top of own) {
            const old = best(before, [top.u0, top.u1]);
            if (!old || old[0] <= 0) { out.push({ ...top }); continue; } // nie leży nad szafkami tej ściany
            const now = best(after.filter(r => !taken.has(r)), old[1]);
            if (!now || now[0] <= 0) continue;
            taken.add(now[1]);
            const isWhole = Math.abs(now[1][0] - old[1][0]) < Math.abs(top.u1 - top.u0);
            out.push({ ...top, u0: mm(now[1][0] + (isWhole ? top.u0 - old[1][0] : 0)), u1: mm(now[1][1] + (before.length === after.length ? top.u1 - old[1][1] : 0)) });
        }
        if (own.length >= before.length && before.length) for (const r of after) if (!taken.has(r)) out.push({ id: null, type, from: own[0].id, u0: mm(r[0]), u1: mm(r[1]) });
    }
    return out;
}

const LINKED = { isLinked: true };

export function setWidth(wall, id, width, { isLinked } = LINKED) {
    return change(wall, id, (list, i) => {
        const [low, max] = widthLimits(list[i].kind), min = Math.max(low, list[i].min || 0); // min: sprzęt w środku
        if (!(width >= min - EPS && width <= max + EPS)) return { error: `Szerokość tej szafki: od ${cm(min)} do ${cm(max)}.` };
        Object.assign(list[i], { width, isKept: true });
        return list;
    }, isLinked);
}

/** Nowa szafka za podaną (przed narożną); bez szerokości wypełnia blendę albo ma 60 cm. */
export function addItem(wall, id, width = 0.6, { isLinked } = LINKED) {
    return change(wall, id, (list, i) => {
        const at = list[i].kind === 'CORNER' && i ? i : i + 1;
        list.splice(at, 0, { id: null, row: list[i].row, kind: 'CABINET', width, from: list[i].id, isKept: true });
        return list;
    }, isLinked);
}

export const removeItem = (wall, id, { isLinked } = LINKED) => change(wall, id, (list, i) => { list.splice(i, 1); return list; }, isLinked);

/** Zamiana miejscami z sąsiednią szafką (blendy się nie liczą). */
export function moveItem(wall, id, step, { isLinked } = LINKED) {
    return change(wall, id, (list, i) => {
        let k = i + step;
        while (list[k]?.kind === 'FILLER') k += step;
        if (!list[k]) return { error: 'Szafka stoi już na końcu rzędu.' };
        if (list[i].kind === 'CORNER' || list[k].kind === 'CORNER') return { error: 'Szafka narożna musi zostać w narożniku.' };
        [list[i], list[k]] = [list[k], list[i]];
        return list;
    }, isLinked);
}

export function splitItem(wall, id, { isLinked } = LINKED) {
    return change(wall, id, (list, i) => {
        const item = list[i];
        if (!isPlain(item)) return { error: 'Podzielić można tylko zwykłą szafkę.' };
        if (item.width < 0.6 - EPS) return { error: 'Szafka musi mieć co najmniej 60 cm, żeby powstały dwie po 30 cm.' };
        const width = mm(item.width / 2);
        list.splice(i, 1, { ...item, width, isKept: true }, { ...item, id: null, from: item.id, width: mm(item.width - width), isKept: true });
        return list;
    }, isLinked);
}

/** Łączy szafkę z następną po prawej. */
export function mergeItem(wall, id, { isLinked } = LINKED) {
    return change(wall, id, (list, i) => {
        const other = list[i + 1];
        if (!other || !isPlain(list[i]) || !isPlain(other)) return { error: 'Połączyć można dwie zwykłe szafki stojące obok siebie.' };
        const width = mm(list[i].width + other.width);
        if (width > 1.2 + EPS) return { error: `Razem miałyby ${cm(width)}, a szafka może mieć najwyżej 120 cm.` };
        list.splice(i, 2, { ...list[i], width, isKept: true });
        return list;
    }, isLinked);
}

/** Zmiana rodzaju szafki (zwykła, pod zlew, pod płytę, zmywarka, słupek) z szerokością dozwoloną dla nowego rodzaju. */
export function setKind(wall, id, kind, width = null, { isLinked } = LINKED) {
    return change(wall, id, (list, i) => {
        const [min, max] = widthLimits(kind);
        Object.assign(list[i], { kind, width: Math.min(max, Math.max(min, width ?? list[i].width)), isKept: true });
        return list;
    }, isLinked);
}

/** Rozkład mebla „Blat z szafkami” na osobne szafki; fixtures: zlew i płyty z położeniem środka u od lewej krawędzi. corners: końce zasłonięte bocznym ciągiem. */
export function splitWorktop(width, fixtures = [], corners = {}) {
    const own = [], isFree = (u0, u1) => width >= CORNER_WIDTH + 0.5 && !fixtures.some(f => f.u + f.width / 2 > u0 + 0.05 && f.u - f.width / 2 < u1 - 0.05);
    const left = corners.left && isFree(0, CORNER_WIDTH), right = corners.right && isFree(width - CORNER_WIDTH, width);
    if (left) own.push({ kind: 'CORNER', u0: 0, u1: CORNER_WIDTH });
    for (const f of [...fixtures].sort((a, b) => a.u - b.u)) {
        const half = Math.max(f.width, 0.6) / 2, u0 = Math.max(own.at(-1)?.u1 ?? 0, f.u - half), u1 = Math.min(width - (right ? CORNER_WIDTH : 0), Math.max(f.u + half, u0 + 0.3));
        if (u1 - u0 > 0.29) own.push({ kind: f.kind, u0, u1 });
    }
    if (right) own.push({ kind: 'CORNER', u0: width - CORNER_WIDTH, u1: width });
    // Wąski pasek obok zlewu lub płyty dołącza do jej szafki
    own.forEach((o, i) => {
        if (o.kind === 'CORNER') return;
        const low = own[i - 1]?.u1 ?? 0, high = own[i + 1]?.u0 ?? width;
        if (o.u0 - low < 0.3) o.u0 = low;
        if (high - o.u1 < 0.3) o.u1 = high;
    });
    const out = [], fill = (from, to) => {
        const n = Math.max(1, Math.round((to - from) / 0.6)), step = (to - from) / n;
        if (to - from > 0.01) for (let i = 0; i < n; i++) out.push({ kind: 'CABINET', u0: from + i * step, width: step });
    };
    let u = 0;
    for (const o of own) { fill(u, o.u0); out.push({ kind: o.kind, u0: o.u0, width: o.u1 - o.u0 }); u = o.u1; }
    fill(u, width);
    return out.map(p => ({ ...p, u0: mm(p.u0), width: mm(p.u0 + p.width) - mm(p.u0) })).map(p => ({ ...p, width: mm(p.width) }));
}

// ---- Blat, zlew i boki: liczone z mebli { id, assetId, rotY, pos, size } przy każdej przebudowie ----

const frameOf = f => { const n = { x: Math.sin(f.rotY || 0), z: Math.cos(f.rotY || 0) }, a = { x: n.z, z: -n.x }, u = f.pos.x * a.x + f.pos.z * a.z; return { n, a, u, u0: u - f.size.x / 2, u1: u + f.size.x / 2, v: f.pos.x * n.x + f.pos.z * n.z }; };
const isInLine = (a, b) => a.n.x * b.n.x + a.n.z * b.n.z > 0.999 && Math.abs(a.v - b.v) < 0.03;

/** Misa zlewu podwieszanego w układzie zlewu: x od środka, z od tyłu. */
export const sinkBowl = ({ x: w, z: d }) => { const half = Math.min(w - 0.1, Math.max(0.3, w * 0.7)) / 2; return { x0: -half, x1: half, z0: d * 0.2, z1: d * 0.9 }; };

/** Blat jako bryły dookoła otworów [{ x0, x1, z0, z1 }]. */
export function topParts({ x: w, y: h, z: d }, holes = []) {
    const part = (x0, x1, z0, z1) => ({ mat: 'wood', x: (x0 + x1) / 2, y: 0, z: (z0 + z1) / 2, w: x1 - x0, h, d: z1 - z0 }), out = [];
    let x = -w / 2;
    for (const o of [...holes].sort((a, b) => a.x0 - b.x0)) {
        out.push(part(x, o.x0, 0, d), part(o.x0, o.x1, 0, o.z0), part(o.x0, o.x1, o.z1, d));
        x = o.x1;
    }
    return [...out, part(x, w / 2, 0, d)].filter(p => p.w > 0.0005 && p.d > 0.0005);
}

/** Wygląd zależny od sąsiadów: odsłonięte boki szafek, otwory blatów (id → prostokąty) i grubość blatu przy zlewach podwieszanych. */
export function kitchenLook(pieces) {
    const holes = new Map(), depths = new Map(), tops = pieces.filter(f => f.assetId === 'kitchen_countertop').map(f => ({ f, ...frameOf(f) }));
    for (const sink of pieces.filter(f => f.assetId === 'kitchen_sink' && f.under)) {
        const s = frameOf(sink), bowl = sinkBowl(sink.size);
        const top = tops.find(t => t.n.x * s.n.x + t.n.z * s.n.z > 0.999 && Math.abs(t.f.pos.y + t.f.size.y - sink.pos.y) < 0.02 && s.u + bowl.x0 > t.u0 && s.u + bowl.x1 < t.u1 && s.v + bowl.z0 > t.v && s.v + bowl.z1 < t.v + t.f.size.z);
        if (!top) continue;
        const hole = { x0: s.u - top.u + bowl.x0, x1: s.u - top.u + bowl.x1, z0: s.v - top.v + bowl.z0, z1: s.v - top.v + bowl.z1 }, own = holes.get(top.f.id) || [];
        if (own.some(o => o.x0 < hole.x1 && o.x1 > hole.x0)) continue;
        holes.set(top.f.id, [...own, hole]);
        depths.set(sink.id, top.f.size.y);
    }
    return { sides: exposedSides(pieces.filter(f => f.isCabinet)), holes, depths };
}

/** Boki, których nie zasłania sąsiednia szafka: Map id -> '' | 'L' | 'R' | 'LR' (patrząc na fronty). */
export function exposedSides(pieces) {
    const list = pieces.map(f => ({ f, ...frameOf(f) }));
    const isCovered = (p, u) => list.some(q => q !== p && isInLine(p, q) && Math.abs((u === p.u0 ? q.u1 : q.u0) - u) < TOUCH && q.f.size.z > p.f.size.z - 0.03 && q.f.pos.y < p.f.pos.y + 0.01 && q.f.pos.y + q.f.size.y > p.f.pos.y + p.f.size.y - 0.01);
    return new Map(list.map(p => [p.f.id, (isCovered(p, p.u0) ? '' : 'L') + (isCovered(p, p.u1) ? '' : 'R')]));
}
