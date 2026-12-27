// Rozpoznawanie mebli i wyposażenia na rzucie architekta.
// Moduł bez DOM i Three.js, testy: node --test "tests/*.test.mjs"
//
// Symbole na rzucie to gołe kreski bez nazw, dlatego o rodzaju decyduje kształt i otoczenie:
//  - prostokąt z przekątnymi = szafa, regał albo wysoka szafka; kreskowany = szafka wisząca,
//  - prostokąt z poduszką = łóżko, z krzesłami = stół, z fotelem = biurko, z hokerami = wyspa,
//  - obrys ze zlewem albo płytą = blat kuchenny,
//  - drobne krzywe z otworem odpływu = WC, umywalka, zlew, wanna.
// Opis na rysunku (LODÓWKA, PRALKA, KOMINEK) ma pierwszeństwo przed kształtem.
// Czego nie da się nazwać, trafia na listę jako "UNKNOWN" i nie jest wstawiane bez decyzji użytkownika.
//
// Jednostki: metry, x w prawo, z w dół rysunku (jak w projekcie). Wysokości nie ma na rzucie: są typowe dla rodzaju.

import { readSegments, orient, collectLines, subtractIntervals, drawnRows, findDrawnWord } from './bim-recognition.js';
import { FURNITURE } from './furniture.js';

const FURNITURE_LAYER = /(mebl|mebel|furn|technolog|wyposa|m[oö]bel|equip|sanit|bia[lł]y.?monta|interior|aran[zż])/i;

/** Słowo na rysunku → rodzaj mebla. null: sprzęt bez modelu, zostaje na liście z tą nazwą. */
const WORDS = {
    LODOWKA: 'appliance_fridge_60', PRALKA: 'washer', SUSZARKA: 'washer', KOMINEK: 'fireplace', SZAFA: 'wardrobe', REGAŁ: 'shelf_unit', POŁKA: 'shelf_unit',
    CARGO: 'kitchen_tall', KAWIARKA: 'kitchen_tall', PIEKARNIK: 'kitchen_tall',
    PIEC: null, KOCIOŁ: null, ZASOBNIK: null, ROZDZIELACZ: null, ZMYWARKA: null
};

const SIDES = [{ nx: 0, nz: 1 }, { nx: 0, nz: -1 }, { nx: 1, nz: 0 }, { nx: -1, nz: 0 }]; // kierunek przodu mebla

const boxOfSegs = segs => ({
    x1: Math.min(...segs.map(s => Math.min(s.x1, s.x2))), x2: Math.max(...segs.map(s => Math.max(s.x1, s.x2))),
    z1: Math.min(...segs.map(s => Math.min(s.z1, s.z2))), z2: Math.max(...segs.map(s => Math.max(s.z1, s.z2)))
});
const unite = (a, b) => ({ x1: Math.min(a.x1, b.x1), x2: Math.max(a.x2, b.x2), z1: Math.min(a.z1, b.z1), z2: Math.max(a.z2, b.z2) });
const long = b => Math.max(b.x2 - b.x1, b.z2 - b.z1);
const short = b => Math.min(b.x2 - b.x1, b.z2 - b.z1);
const area = b => Math.max(0, b.x2 - b.x1) * Math.max(0, b.z2 - b.z1);
const common = (a, b) => ({ x1: Math.max(a.x1, b.x1), x2: Math.min(a.x2, b.x2), z1: Math.max(a.z1, b.z1), z2: Math.min(a.z2, b.z2) });
const shared = (a, b) => { const c = common(a, b); return c.x2 > c.x1 && c.z2 > c.z1 ? area(c) : 0; };
const isInside = (a, b, tol = 0.02) => a.x1 >= b.x1 - tol && a.x2 <= b.x2 + tol && a.z1 >= b.z1 - tol && a.z2 <= b.z2 + tol;
const gapBetween = (a, b) => Math.max(a.x1 - b.x2, b.x1 - a.x2, a.z1 - b.z2, b.z1 - a.z2);
const centre = b => ({ x: (b.x1 + b.x2) / 2, z: (b.z1 + b.z2) / 2 });
const holds = (b, p) => p.x > b.x1 && p.x < b.x2 && p.z > b.z1 && p.z < b.z2;
const smallest = list => list.reduce((m, b) => !m || area(b) < area(m) ? b : m, null);

const lengthOf = s => Math.hypot(s.x2 - s.x1, s.z2 - s.z1);
const isSkew = s => Math.min(Math.abs(s.x2 - s.x1), Math.abs(s.z2 - s.z1)) > 0.03 * lengthOf(s) + 0.001;

/** Kreski jako { x1, z1, x2, z2 }, bez powtórzeń i bez kresek liter. */
function readLines(segs, rows) {
    const seen = new Set(), out = [];
    const boxes = rows.filter(r => r.glyphs.length >= 3 && r.h < 0.3)
        .map(r => ({ x1: r.box.x1 - 0.02, x2: r.box.x2 + 0.02, z1: -r.box.y2 - 0.02, z2: -r.box.y1 + 0.02, h: r.h }));
    for (const s of segs) {
        const line = { x1: s.x1, z1: -s.y1, x2: s.x2, z2: -s.y2 };
        const a = `${Math.round(line.x1 * 1000)},${Math.round(line.z1 * 1000)}`, b = `${Math.round(line.x2 * 1000)},${Math.round(line.z2 * 1000)}`;
        const key = a < b ? `${a};${b}` : `${b};${a}`;
        if (a === b || seen.has(key)) continue;
        seen.add(key);
        const len = lengthOf(line);
        if (len > 0.4 || !boxes.some(t => len < t.h * 1.3 && Math.min(line.x1, line.x2) >= t.x1 && Math.max(line.x1, line.x2) <= t.x2 &&
            Math.min(line.z1, line.z2) >= t.z1 && Math.max(line.z1, line.z2) <= t.z2)) out.push(line);
    }
    return out;
}

/** Grupy kresek połączonych końcami. */
function connect(lines, tol = 0.004) {
    const parent = lines.map((_, i) => i);
    const find = i => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
    const grid = new Map(), cell = v => Math.floor(v / tol);
    lines.forEach((s, i) => {
        for (const [x, z] of [[s.x1, s.z1], [s.x2, s.z2]]) {
            for (let dx = -1; dx <= 1; dx++) {
                for (let dz = -1; dz <= 1; dz++) {
                    for (const o of grid.get(`${cell(x) + dx},${cell(z) + dz}`) || []) {
                        if (Math.hypot(o.x - x, o.z - z) <= tol) parent[find(i)] = find(o.i);
                    }
                }
            }
            const key = `${cell(x)},${cell(z)}`;
            if (!grid.has(key)) grid.set(key, []);
            grid.get(key).push({ x, z, i });
        }
    });
    const groups = new Map();
    lines.forEach((s, i) => { const root = find(i); if (!groups.has(root)) groups.set(root, []); groups.get(root).push(s); });
    return [...groups.values()].map(segs => ({ segs, ...boxOfSegs(segs) }));
}

/** Kreski leżące na jednej prostej i oddzielone krótkimi przerwami: [{ x1, z1, x2, z2, segs, isDashed }]. */
function joinCollinear(lines, maxGap) {
    const groups = [];
    const dirOf = (x1, z1, x2, z2) => {
        const len = Math.hypot(x2 - x1, z2 - z1), ux = (x2 - x1) / len, uz = (z2 - z1) / len;
        return ux < -1e-6 || (Math.abs(ux) <= 1e-6 && uz < 0) ? { ux: -ux, uz: -uz } : { ux, uz };
    };
    // Najpierw najdłuższe: ich kierunek jest najpewniejszy. Z każdą dołączoną kreską prosta jest wyznaczana dokładniej
    for (const s of lines.slice().sort((p, q) => lengthOf(q) - lengthOf(p))) {
        const { ux, uz } = dirOf(s.x1, s.z1, s.x2, s.z2), mx = (s.x1 + s.x2) / 2, mz = (s.z1 + s.z2) / 2, turn = lengthOf(s) < 0.2 ? 0.05 : 0.02;
        const fits = g => Math.abs(g.ux * uz - g.uz * ux) < turn && Math.abs(g.ux * mz - g.uz * mx - g.off) < 0.018;
        const isNear = g => g.parts.some(({ s: o }) => Math.hypot((o.x1 + o.x2) / 2 - mx, (o.z1 + o.z2) / 2 - mz) < (lengthOf(o) + lengthOf(s)) / 2 + maxGap * 3);
        let g = groups.find(o => fits(o) && isNear(o));
        if (!g) groups.push(g = { ux, uz, off: ux * mz - uz * mx, parts: [] });
        g.parts.push({ s });
        const points = g.parts.flatMap(({ s: p }) => [[p.x1, p.z1], [p.x2, p.z2]]).sort((p, q) => p[0] * g.ux + p[1] * g.uz - q[0] * g.ux - q[1] * g.uz);
        const [first, last] = [points[0], points[points.length - 1]];
        Object.assign(g, dirOf(...first, ...last));
        g.off = g.ux * (first[1] + last[1]) / 2 - g.uz * (first[0] + last[0]) / 2;
        for (const p of g.parts) [p.a, p.b] = [p.s.x1 * g.ux + p.s.z1 * g.uz, p.s.x2 * g.ux + p.s.z2 * g.uz].sort((x, y) => x - y);
    }
    return groups.flatMap(g => {
        const runs = [];
        for (const p of g.parts.sort((p, q) => p.a - q.a)) {
            const last = runs[runs.length - 1];
            if (last && p.a - last.b <= maxGap) {
                if (p.a - last.b > 0.01) last.breaks++;
                last.b = Math.max(last.b, p.b);
                last.segs.push(p.s);
            } else {
                runs.push({ a: p.a, b: p.b, breaks: 0, segs: [p.s] });
            }
        }
        const at = t => [t * g.ux - g.off * g.uz, t * g.uz + g.off * g.ux];
        return runs.map(r => { const [x1, z1] = at(r.a), [x2, z2] = at(r.b); return { x1, z1, x2, z2, segs: r.segs, isDashed: r.breaks >= 2 }; });
    });
}

/** Pary przekątnych o wspólnym prostokącie, czyli szafy i regały. */
function findCrossed(lines) {
    const skew = lines.filter(s => isSkew(s) && lengthOf(s) > 0.02);
    const solid = skew.filter(s => lengthOf(s) > 0.35);
    const rest = skew.filter(s => lengthOf(s) > 0.05 && lengthOf(s) <= 0.35);
    // Odcinek krzywej przechodzi łagodnie w następny, a kreska linii przerywanej nie
    const ends = new Map(), at = (x, z) => `${Math.round(x * 250)},${Math.round(z * 250)}`;
    for (const s of skew) for (const k of [at(s.x1, s.z1), at(s.x2, s.z2)]) { if (!ends.has(k)) ends.set(k, []); ends.get(k).push(s); }
    const bendsInto = (s, o) => {
        const sin = Math.abs((s.x2 - s.x1) * (o.z2 - o.z1) - (s.z2 - s.z1) * (o.x2 - o.x1)) / (lengthOf(s) * lengthOf(o));
        return o !== s && lengthOf(o) > lengthOf(s) / 3 && sin > 0.001 && sin < 0.5;
    };
    const dashes = rest.filter(s => ![at(s.x1, s.z1), at(s.x2, s.z2)].some(k => ends.get(k).some(o => bendsInto(s, o))));
    const runs = [...joinCollinear(solid, 0.005), ...joinCollinear(dashes, 0.27).filter(r => r.isDashed)]
        .filter(r => lengthOf(r) > 0.35).map(r => ({ ...r, box: boxOfSegs([r]), rises: (r.x2 - r.x1) * (r.z2 - r.z1) > 0 }));
    const found = [];
    for (const p of runs.filter(r => r.rises)) {
        const tol = p.isDashed ? 0.07 : 0.015;
        const q = runs.find(o => !o.rises && !o.used && o.isDashed === p.isDashed &&
            ['x1', 'x2', 'z1', 'z2'].every(k => Math.abs(o.box[k] - p.box[k]) < tol));
        if (!q || short(p.box) < 0.2) continue;
        q.used = true;
        found.push({ ...unite(p.box, q.box), isDashed: p.isDashed, segs: [...p.segs, ...q.segs] });
    }
    return found;
}

const distanceTo = (x, z, s) => {
    const dx = s.x2 - s.x1, dz = s.z2 - s.z1, t = Math.max(0, Math.min(1, ((x - s.x1) * dx + (z - s.z1) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(x - s.x1 - dx * t, z - s.z1 - dz * t);
};
const touches = (a, b, tol) => gapBetween(a, b) <= tol && (
    a.segs.some(s => b.segs.some(t => distanceTo(s.x1, s.z1, t) <= tol || distanceTo(s.x2, s.z2, t) <= tol)) ||
    b.segs.some(s => a.segs.some(t => distanceTo(s.x1, s.z1, t) <= tol || distanceTo(s.x2, s.z2, t) <= tol)));

const mergeGroups = (a, b) => ({ segs: [...a.segs, ...b.segs], parts: [...(a.parts || [a]), ...(b.parts || [b])], ...unite(a, b) });

/** Krzywoliniowe symbole: sanitariaty, krzesła, poduszki, narożnik, samochody. Zwraca też grupy kresek, które zostały. */
function findSymbols(groups) {
    const isCurved = g => g.segs.filter(s => isSkew(s) && lengthOf(s) < 0.6).length >= 3;
    let symbols = groups.filter(isCurved), rest = groups.filter(g => !isCurved(g));
    const mergeAll = (list, test) => {
        const out = [];
        for (let g of list) {
            for (let i = out.length - 1; i >= 0; i--) if (test(g, out[i])) { g = mergeGroups(g, out[i]); out.splice(i, 1); i = out.length; }
            out.push(g);
        }
        return out;
    };
    const near = (a, b) => long(a) > 1.2 && long(b) > 1.2 ? touches(a, b, 0.03) : gapBetween(a, b) <= 0.04;
    symbols = mergeAll(symbols, near);
    // Ramka płyty albo zlewu spina okręgi, które się nie stykają
    for (const frame of rest.filter(g => long(g) < 0.95)) {
        const inner = symbols.filter(s => isInside(s, frame, 0.01) && circlesOf(s).length > 0);
        if (inner.length < 2) continue;
        symbols = [...symbols.filter(s => !inner.includes(s)), inner.reduce(mergeGroups, frame)];
        rest = rest.filter(g => g !== frame);
    }
    for (let changed = true; changed;) {
        changed = false;
        const left = [];
        for (const g of rest) {
            const owner = symbols.find(s => long(s) <= 1.2
                ? (long(g) < 0.95 && (isInside(g, s, 0.02) || (long(unite(g, s)) < 1.05 && touches(g, s, 0.015))))
                : (long(g) < 1.5 && long(s) > 1.8 && touches(g, s, 0.015)));
            if (!owner) { left.push(g); continue; }
            symbols[symbols.indexOf(owner)] = mergeGroups(owner, g);
            changed = true;
        }
        rest = left;
        if (changed) symbols = mergeAll(symbols, near);
    }
    return { symbols, rest };
}

/** Średnice okręgów w symbolu. Okrąg bywa zbiorem łuków, dlatego sprawdzany jest obrys połączonej grupy. */
function circlesOf(symbol) {
    return (symbol.parts || [symbol]).filter(p => {
        const w = p.x2 - p.x1, d = p.z2 - p.z1, c = centre(p), r = (w + d) / 4;
        return p.segs.length >= 6 && Math.abs(w - d) < 0.08 * r * 2 + 0.003 &&
            p.segs.every(s => Math.abs(Math.hypot(s.x1 - c.x, s.z1 - c.z) - r) < 0.12 * r + 0.002);
    }).map(p => long(p));
}

function nameSymbol(symbol) {
    const a = long(symbol), b = short(symbol), circles = circlesOf(symbol), n = symbol.segs.length;
    const skew = symbol.segs.filter(isSkew).length;
    if (a > 2.2 && b > 1.2) return n > 250 ? 'VEHICLE' : 'SOFA';
    if (a >= 1.2 && a <= 2.2 && b >= 0.35 && b <= 1 && n > 30) return 'TUB';
    if (a >= 0.8 && a <= 2.2 && b < 0.15) return 'TV';
    if (a > 1.2 || a < 0.3) return null;
    if (circles.filter(d => d > 0.1 && d < 0.3).length >= 2) return 'HOB';
    const hasDrain = circles.some(d => d < 0.1);
    if (hasDrain && a >= 0.65 && b >= 0.35 && skew < n * 0.75 && symbol.segs.filter(s => !isSkew(s) && lengthOf(s) > 0.2).length >= 6) return 'SINK';
    if (hasDrain && a >= 0.55 && a <= 0.85 && b >= 0.3 && b <= 0.48) return 'TOILET';
    if (hasDrain && a <= 0.75 && b >= 0.25) return 'BASIN';
    if (circles.some(d => d >= 0.28 && d <= 0.55) && a <= 0.65) return 'STOOL';
    if (skew === n && n <= 24 && b >= 0.3 && a <= 0.85) return 'PILLOW';
    if (a <= 0.7 && b >= 0.35 && !circles.some(d => d > a * 0.9)) return 'CHAIR'; // sam okrąg to zbiornik albo lampa
    return null;
}

/** Linie proste (bez symboli, przekątnych i opisów) jako poziome i pionowe. */
function straightLines(groups) {
    const segs = groups.flatMap(g => g.segs).map(s => ({ x1: s.x1, y1: s.z1, x2: s.x2, y2: s.z2 }));
    const clean = dir => collectLines(orient(segs, dir)).map(l => ({ v: l.v, ints: l.ints.filter(([a, b]) => b - a > 0.12) })).filter(l => l.ints.length);
    return { h: clean('H'), v: clean('V') };
}
const covers = (line, a, b) => line.ints.some(([p, q]) => p <= a + 0.02 && q >= b - 0.02);

/** Wszystkie prostokąty, których cztery boki są narysowane. */
function findRectangles({ h, v }) {
    const out = [];
    for (let i = 0; i < v.length; i++) {
        for (let j = i + 1; j < v.length; j++) {
            const x1 = v[i].v, x2 = v[j].v;
            if (x2 - x1 < 0.15 || x2 - x1 > 6) continue;
            const across = h.filter(l => covers(l, x1, x2));
            for (let m = 0; m < across.length; m++) {
                for (let n = m + 1; n < across.length; n++) {
                    const z1 = across[m].v, z2 = across[n].v;
                    if (z2 - z1 >= 0.15 && z2 - z1 <= 6 && covers(v[i], z1, z2) && covers(v[j], z1, z2)) out.push({ x1, x2, z1, z2 });
                }
            }
        }
    }
    return out;
}

/** Zamknięte pola między liniami, każde jako lista komórek siatki. Pole otwarte na zewnątrz jest pomijane. */
function findFields({ h, v }) {
    const xs = [...new Set(v.map(l => l.v))].sort((a, b) => a - b), zs = [...new Set(h.map(l => l.v))].sort((a, b) => a - b);
    const nx = xs.length - 1, nz = zs.length - 1, fields = [];
    if (nx < 1 || nz < 1) return fields;
    const isWall = (line, a, b) => line.ints.some(([p, q]) => p < (a + b) / 2 && q > (a + b) / 2);
    const vAt = new Map(v.map(l => [l.v, l])), hAt = new Map(h.map(l => [l.v, l])), seen = new Set();
    for (let start = 0; start < nx * nz; start++) {
        if (seen.has(start)) continue;
        const stack = [start], cells = [];
        let isOpen = false;
        seen.add(start);
        while (stack.length) {
            const c = stack.pop(), i = c % nx, j = (c / nx) | 0;
            cells.push({ x1: xs[i], x2: xs[i + 1], z1: zs[j], z2: zs[j + 1] });
            for (const [line, a, b, ni, nj] of [
                [vAt.get(xs[i]), zs[j], zs[j + 1], i - 1, j], [vAt.get(xs[i + 1]), zs[j], zs[j + 1], i + 1, j],
                [hAt.get(zs[j]), xs[i], xs[i + 1], i, j - 1], [hAt.get(zs[j + 1]), xs[i], xs[i + 1], i, j + 1]
            ]) {
                if (isWall(line, a, b)) continue;
                if (ni < 0 || nj < 0 || ni >= nx || nj >= nz) { isOpen = true; continue; }
                const next = nj * nx + ni;
                if (!seen.has(next)) { seen.add(next); stack.push(next); }
            }
        }
        if (!isOpen) fields.push({ cells, area: cells.reduce((sum, c) => sum + area(c), 0), ...cells.reduce(unite) });
    }
    return fields;
}

/** Pole w kształcie L albo U podzielone na prostokątne odcinki blatu, najdłuższe najpierw. */
function splitField(field) {
    let cells = field.cells.slice();
    const strips = [];
    while (cells.length) {
        const xs = [...new Set(cells.flatMap(c => [c.x1, c.x2]))], zs = [...new Set(cells.flatMap(c => [c.z1, c.z2]))];
        let best = null;
        for (const x1 of xs) for (const x2 of xs) for (const z1 of zs) for (const z2 of zs) {
            const b = { x1, x2, z1, z2 };
            if (x2 <= x1 || z2 <= z1 || short(b) > 1.05 || short(b) < 0.25) continue;
            if (Math.abs(cells.reduce((sum, c) => sum + shared(c, b), 0) - area(b)) > 1e-6) continue;
            if (!best || long(b) > long(best) + 0.01 || (long(b) > long(best) - 0.01 && area(b) > area(best))) best = b;
        }
        if (!best) break;
        strips.push(best);
        cells = cells.filter(c => shared(c, best) < area(c) * 0.5);
    }
    return strips;
}

const wallBox = w => {
    const half = (w.thickness || 0.1) / 2, isH = Math.abs(w.z1 - w.z2) < 1e-6;
    return {
        x1: Math.min(w.x1, w.x2) - (isH ? 0 : half), x2: Math.max(w.x1, w.x2) + (isH ? 0 : half),
        z1: Math.min(w.z1, w.z2) - (isH ? half : 0), z2: Math.max(w.z1, w.z2) + (isH ? half : 0)
    };
};

/** Czy do boku przeciwnego niż przód (nx, nz) przylega ściana. */
function hasWallBehind(box, { nx, nz }, walls) {
    const strip = nx
        ? { x1: nx > 0 ? box.x1 - 0.12 : box.x2, x2: nx > 0 ? box.x1 : box.x2 + 0.12, z1: box.z1, z2: box.z2 }
        : { z1: nz > 0 ? box.z1 - 0.12 : box.z2, z2: nz > 0 ? box.z1 : box.z2 + 0.12, x1: box.x1, x2: box.x2 };
    const width = nx ? box.z2 - box.z1 : box.x2 - box.x1;
    const held = walls.reduce((sum, w) => { const c = common(strip, w); return c.x2 >= c.x1 && c.z2 >= c.z1 ? sum + (nx ? c.z2 - c.z1 : c.x2 - c.x1) : sum; }, 0);
    return held > width * 0.4;
}

const opposite = ({ nx, nz }) => ({ nx: 0 - nx, nz: 0 - nz });

/** Przód mebla: tyłem do ściany, w miarę możliwości dłuższym bokiem. byWidth = false: dla symboli o dowolnym boku przy ścianie. */
function faceFromWall(box, walls, byWidth = true) {
    const ranked = SIDES.map(side => {
        const w = side.nx ? box.z2 - box.z1 : box.x2 - box.x1, d = side.nx ? box.x2 - box.x1 : box.z2 - box.z1;
        const back = hasWallBehind(box, side, walls), front = hasWallBehind(box, opposite(side), walls);
        return { ...side, back, score: (back ? 4 : 0) - (front ? 2 : 0) + (byWidth && w >= d - 0.02 ? 3 : 0) };
    }).sort((p, q) => q.score - p.score);
    return { nx: ranked[0].nx, nz: ranked[0].nz, isSure: ranked[0].back && ranked[0].score > ranked[1].score };
}

const faceTowards = (box, target) => {
    const a = centre(box), p = { x: Math.max(target.x1, Math.min(target.x2, a.x)), z: Math.max(target.z1, Math.min(target.z2, a.z)) };
    let dx = p.x - a.x, dz = p.z - a.z;
    if (Math.abs(dx) + Math.abs(dz) < 0.02) { // środek krzesła nad blatem: najbliższa krawędź wskazuje, skąd zostało wsunięte
        const c = centre(target);
        dx = (c.x - a.x) / (target.x2 - target.x1); dz = (c.z - a.z) / (target.z2 - target.z1);
    }
    return Math.abs(dx) > Math.abs(dz) ? { nx: Math.sign(dx), nz: 0 } : { nx: 0, nz: Math.sign(dz) || 1 };
};

export const findFurnitureLayer = layers => layers.find(l => FURNITURE_LAYER.test(l.name || l.Name || '') && (l.segments || l.Segments || []).length > 0) || null;

/**
 * Meble z warstwy rysunku. walls to ściany z recognizePlan (osie w metrach i grubość).
 * Zwraca [{ kind, x, z, width, depth, height, mountY, nx, nz, label, uncertain, box }], gdzie kind to klucz katalogu mebli
 * albo 'UNKNOWN', (x, z) to środek tylnej krawędzi, a (nx, nz) kierunek przodu.
 */
export function recognizeFurniture({ layer, scale, cx, cy, walls = [], turned = 0 }) {
    if (!layer) return [];
    // Litery bywają wstawione po kilka razy w to samo miejsce, stąd odsiew powtórzeń
    const seen = new Set(), raw = readSegments(layer, scale, cx, cy).filter(s => {
        const key = `${s.x1.toFixed(4)},${s.y1.toFixed(4)},${s.x2.toFixed(4)},${s.y2.toFixed(4)}`;
        return !seen.has(key) && seen.add(key);
    });
    const rows = drawnRows(raw, turned);
    const labels = rows.filter(r => r.glyphs.length >= 3 && r.h < 0.3)
        .map(r => ({ word: findDrawnWord(r, Object.keys(WORDS)), x: r.x, z: -r.y })).filter(l => l.word);
    const wallBoxes = walls.map(wallBox);
    const items = [];
    const add = (kind, box, face, extra = {}) => {
        const { nx, nz } = face, c = centre(box), entry = FURNITURE[kind];
        const depth = nx ? box.x2 - box.x1 : box.z2 - box.z1, width = nx ? box.z2 - box.z1 : box.x2 - box.x1;
        items.push({
            kind, width, depth, height: kind === 'appliance_fridge_60' ? 2 : entry?.size.y ?? 0.85, mountY: entry?.mountY ?? 0, label: null, uncertain: false,
            x: c.x - nx * depth / 2, z: c.z - nz * depth / 2, nx, nz, box: { x1: box.x1, x2: box.x2, z1: box.z1, z2: box.z2 }, ...extra
        });
    };
    const isTaken = (box, part = 0.3, kinds = null) => items.some(i => (!kinds || kinds.includes(i.kind)) && shared(i.box, box) > part * Math.min(area(box), area(i.box)));
    const labelIn = box => labels.find(l => holds(box, l))?.word ?? null;

    let lines = readLines(raw, rows);
    const crossed = findCrossed(lines);
    const drop = new Set(crossed.flatMap(c => c.segs));
    lines = lines.filter(s => !drop.has(s));

    // Linie kreskowane to krawędzie tego, co nad albo pod blatem
    const lonely = connect(lines).filter(g => g.segs.length <= 2 && long(g) < 0.35 && short(g) < 0.12).flatMap(g => g.segs);
    const dashes = new Set(joinCollinear(lonely.filter(s => !isSkew(s)), 0.15).filter(r => r.isDashed && lengthOf(r) > 0.35).flatMap(r => r.segs));
    lines = lines.filter(s => !dashes.has(s) && !crossed.some(c => c.isDashed && lengthOf(s) < 0.3 && !isSkew(s) &&
        isInside(boxOfSegs([s]), c, 0.03) && ['x1', 'x2'].some(k => Math.abs(s.x1 - c[k]) < 0.03 && Math.abs(s.x2 - c[k]) < 0.03 || Math.abs(s.z1 - c[k.replace('x', 'z')]) < 0.03 && Math.abs(s.z2 - c[k.replace('x', 'z')]) < 0.03)));

    const { symbols, rest } = findSymbols(connect(lines));
    const named = {};
    for (const s of symbols) { const name = nameSymbol(s); if (name) (named[name] ??= []).push(s); }
    const of = name => named[name] || [];
    const isInVehicle = box => of('VEHICLE').some(v => shared(v, box) > 0.2 * area(box));

    const straight = straightLines(rest), rects = findRectangles(straight).filter(r => !isInVehicle(r));
    const around = (box, test) => smallest(rects.filter(r => isInside(box, r, 0.03) && test(r)));

    // Łóżka: poduszka w prostokącie wielkości materaca
    for (const pillow of of('PILLOW')) {
        if (isTaken(pillow)) continue;
        const bed = around(pillow, r => short(r) >= 0.7 && short(r) <= 2.1 && long(r) >= 1.7 && long(r) <= 2.4);
        if (!bed) continue;
        const pillows = of('PILLOW').filter(p => isInside(p, bed, 0.03)).map(p => ({ ...p })).reduce(unite);
        const c = centre(bed), p = centre(pillows), isAlongX = Math.abs(p.x - c.x) > Math.abs(p.z - c.z);
        const face = isAlongX ? { nx: Math.sign(c.x - p.x), nz: 0 } : { nx: 0, nz: Math.sign(c.z - p.z) };
        add((face.nx ? bed.z2 - bed.z1 : bed.x2 - bed.x1) < 1.25 ? 'bed_single' : 'bed_double', bed, face);
    }

    // Łazienka
    for (const tub of of('TUB')) {
        if (isTaken(tub)) continue;
        const box = around(tub, r => short(r) >= 0.6 && short(r) <= 1 && long(r) <= 2.1) || tub;
        add('bathtub', box, faceFromWall(box, wallBoxes));
    }
    const slopes = rest.flatMap(g => g.segs).filter(s => isSkew(s) && lengthOf(s) > 0.5 && Math.min(Math.abs(s.x2 - s.x1), Math.abs(s.z2 - s.z1)) < 0.3 * lengthOf(s));
    for (const slope of slopes) {
        const box = around(boxOfSegs([slope]), r => short(r) >= 0.65 && long(r) <= 1.9 && slopes.filter(s => isInside(boxOfSegs([s]), r, 0.03)).length === 2);
        if (box && !isTaken(box)) add('shower', box, faceFromWall(box, wallBoxes));
    }
    for (const symbol of of('TOILET')) {
        const isAlongX = symbol.x2 - symbol.x1 > symbol.z2 - symbol.z1, sides = SIDES.filter(s => !!s.nx === isAlongX);
        const face = sides.find(s => hasWallBehind(symbol, s, wallBoxes)) || sides.find(s => rects.some(r => hasWallBehind(symbol, s, [r])));
        add('toilet', symbol, face || sides[0], { uncertain: !face });
    }
    for (const symbol of of('BASIN')) {
        const cabinet = around(symbol, r => short(r) >= 0.35 && short(r) <= 0.75 && long(r) <= 2);
        const box = cabinet || symbol;
        if (!cabinet && !SIDES.some(s => hasWallBehind(symbol, s, wallBoxes))) continue; // np. kratka ściekowa
        add(cabinet ? 'vanity' : 'washbasin', box, faceFromWall(box, wallBoxes, !!cabinet));
    }

    // Opisane sprzęty
    for (const label of labels) {
        const kind = WORDS[label.word];
        if (!kind || crossed.some(c => holds(c, label))) continue;
        const around = rects.filter(r => holds(r, label) && short(r) >= 0.3 && short(r) <= 1 && long(r) <= 2.2);
        const box = kind === 'fireplace' ? around.reduce((m, r) => !m || area(r) > area(m) ? r : m, null) : smallest(around);
        if (!box || isTaken(box)) continue;
        const face = faceFromWall(box, wallBoxes), [from, to] = face.nx ? ['z1', 'z2'] : ['x1', 'x2'];
        const count = kind === 'fireplace' ? 1 : Math.max(1, Math.round((box[to] - box[from]) / 0.62)), step = (box[to] - box[from]) / count;
        for (let i = 0; i < count; i++) add(kind, { ...box, [from]: box[from] + i * step, [to]: box[from] + (i + 1) * step }, face, { label: label.word });
    }

    // Stół, wyspa i biurko wraz z krzesłami
    const seats = of('CHAIR').filter(c => !isInVehicle(c)), stools = of('STOOL');
    const fitsTable = r => short(r) >= 0.5 && short(r) <= 1.5 && long(r) >= 0.6 && long(r) <= 4;
    const table = (kind, seatKind, list, need, test) => {
        const options = rects.filter(r => test(r) && !isTaken(r)).map(r => ({ r, list: list.filter(c => gapBetween(c, r) < 0.12 && shared(c, r) < 0.75 * area(c)) }))
            .filter(o => o.list.length >= need).sort((p, q) => q.list.length - p.list.length || area(p.r) - area(q.r));
        for (const { r, list: own } of options) {
            const free = own.filter(c => !c.isPlaced);
            if (isTaken(r, 0.3, ['dining_table', 'kitchen_island', 'desk']) || free.length < need) continue;
            const face = kind === 'desk' ? faceTowards(r, free[0]) : faceFromWall(r, wallBoxes);
            if (kind === 'desk' || kind === 'kitchen_island') Object.assign(face, opposite(faceTowards(free[0], r)));
            // Przód wyspy z szafkami jest po stronie kuchni, hokery stoją za nią
            add(kind, r, kind === 'kitchen_island' ? opposite(face) : face);
            for (const c of free) { c.isPlaced = true; add(seatKind, c, faceTowards(c, r)); }
        }
    };
    table('dining_table', 'dining_chair', seats, 2, r => fitsTable(r) && seats.filter(c => gapBetween(c, r) < 0.12 && gapBetween(c, r) > -0.1).length >= 2);
    table('kitchen_island', 'bar_stool', stools, 2, r => fitsTable(r) && long(r) >= 1);
    table('desk', 'office_chair', seats.filter(c => !c.isPlaced), 1, r => short(r) >= 0.4 && short(r) <= 0.95 && long(r) >= 0.7 && long(r) <= 2.6);
    for (const c of seats.filter(c => !c.isPlaced)) add('dining_chair', c, faceFromWall(c, wallBoxes, false), { uncertain: true });
    for (const c of stools.filter(c => !c.isPlaced)) add('bar_stool', c, SIDES[0], { uncertain: true });

    // Salon
    for (const symbol of of('SOFA')) {
        const at = (x, z) => symbol.segs.some(s => distanceTo(x, z, s) < 0.45);
        const c = centre(symbol), open = SIDES.map(s => ({
            ...s, free: [-0.25, 0, 0.25].filter(t => !at(
                s.nx ? (s.nx > 0 ? symbol.x2 : symbol.x1) : c.x + t * (symbol.x2 - symbol.x1),
                s.nz ? (s.nz > 0 ? symbol.z2 : symbol.z1) : c.z + t * (symbol.z2 - symbol.z1))).length
        })).sort((p, q) => q.free - p.free)[0];
        add('sofa_u', symbol, open, { uncertain: open.free === 0 });
        const coffee = smallest(rects.filter(r => holds(symbol, centre(r)) && long(r) >= 0.5 && long(r) <= 1.6 && short(r) >= 0.3 && short(r) <= 1 && gapBetween(r, symbol) < 0 &&
            !symbol.segs.some(s => holds(r, { x: (s.x1 + s.x2) / 2, z: (s.z1 + s.z2) / 2 }))));
        if (coffee) add('coffee_table', coffee, { nx: 0, nz: 1 });
    }
    for (const tv of of('TV')) {
        const box = around(tv, r => short(r) >= 0.3 && short(r) <= 0.8 && long(r) <= 4);
        if (box && !isTaken(box)) add('tv_unit', box, faceFromWall(box, wallBoxes));
    }

    // Blaty: pole ze zlewem, płytą albo pralką
    const fields = findFields(straight).filter(f => f.area < 8 && !isInVehicle(f));
    const inField = (f, p) => f.cells.some(c => holds(c, p));
    const strips = [], addCounter = field => { field.isCounter = true; strips.push(...splitField(field)); };
    const isEmpty = f => !symbols.some(s => inField(f, centre(s))) && !labels.some(l => inField(f, l) && l.word !== 'ZMYWARKA');
    for (const symbol of [...of('HOB'), ...of('SINK')]) {
        const field = fields.find(f => inField(f, centre(symbol)));
        if (field && !field.isCounter) addCounter(field);
    }
    // Ramka płyty przecina blat na kawałki; następny ma tę samą głębokość i wspólną krawędź
    const continues = (a, b) => [['x1', 'x2', 'z1', 'z2'], ['z1', 'z2', 'x1', 'x2']].some(([p, q, r, s]) =>
        Math.abs(a[p] - b[p]) < 0.05 && Math.abs(a[q] - b[q]) < 0.05 && Math.min(Math.abs(a[r] - b[s]), Math.abs(a[s] - b[r])) < 0.03);
    for (let changed = true; changed;) {
        changed = false;
        for (const f of fields.filter(o => !o.isCounter && isEmpty(o))) {
            if (!splitField(f).some(s => short(s) < 0.8 && strips.some(o => continues(s, o)))) continue;
            addCounter(f);
            changed = true;
        }
    }
    for (let i = 0; i < strips.length; i++) {
        for (let j = i + 1; j < strips.length; j++) {
            if (!continues(strips[i], strips[j])) continue;
            strips[i] = unite(strips[i], strips.splice(j, 1)[0]);
            j = i;
        }
    }
    for (const washer of items.filter(i => i.kind === 'washer')) {
        const box = smallest(rects.filter(r => isInside(washer.box, r, 0.03) && area(r) > area(washer.box) * 1.3 && short(r) <= 0.8 && long(r) <= 4));
        if (box) strips.push(box);
    }
    for (const strip of strips) {
        const face = faceFromWall(strip, wallBoxes), k = face.nx ? ['z1', 'z2'] : ['x1', 'x2'];
        const blockers = items.filter(i => ['appliance_fridge_60', 'washer'].includes(i.kind) && shared(i.box, strip) > 0.4 * area(i.box));
        for (const [a, b] of subtractIntervals([strip[k[0]], strip[k[1]]], blockers.map(i => [i.box[k[0]], i.box[k[1]]]))) {
            if (b - a >= 0.1) add('kitchen_worktop', { ...strip, [k[0]]: a, [k[1]]: b }, face);
        }
    }
    const counters = items.filter(i => i.kind === 'kitchen_worktop');
    for (const [kind, name] of [['kitchen_hob', 'HOB'], ['kitchen_sink', 'SINK']]) {
        for (const symbol of of(name)) {
            const under = counters.find(c => holds(c.box, centre(symbol)));
            add(kind, symbol, under || faceFromWall(symbol, wallBoxes), { uncertain: !under });
        }
    }

    // Prostokąty z przekątnymi; sąsiednie o tej samej głębokości i opisie to jeden mebel
    const isKitchen = box => counters.some(c => gapBetween(c.box, box) < 0.05 && Math.abs(short(c.box) - short(box)) < 0.08);
    let units = crossed.filter(c => !isInVehicle(c)).map(c => {
        const word = labelIn(c), face = faceFromWall(c, wallBoxes);
        const kind = c.isDashed ? 'kitchen_wall' : WORDS[word] || (short(c) < 0.42 ? 'shelf_unit' : 'wardrobe');
        return { ...c, kind, word, face };
    });
    for (let changed = true; changed;) {
        changed = false;
        for (const u of units) if (u.kind === 'wardrobe' && (isKitchen(u) || units.some(o => o.kind === 'kitchen_tall' && gapBetween(o, u) < 0.03))) { u.kind = 'kitchen_tall'; changed = true; }
    }
    for (let i = 0; i < units.length; i++) {
        for (let j = i + 1; j < units.length; j++) {
            const a = units[i], b = units[j], sameRow = (p, q) => Math.abs(a[p] - b[p]) < 0.02 && Math.abs(a[q] - b[q]) < 0.02;
            if (a.kind !== b.kind || (a.word && b.word && a.word !== b.word) || gapBetween(a, b) > 0.02 || !(sameRow('x1', 'x2') || sameRow('z1', 'z2'))) continue;
            const box = unite(a, b), face = faceFromWall(box, wallBoxes);
            units[i] = { ...a, ...box, word: a.word || b.word, face };
            units.splice(j, 1);
            j = i;
        }
    }
    for (const u of units) if (u.isDashed || !isTaken(u, 0.4)) add(u.kind, u, u.face, { label: u.word, uncertain: !u.face.isSure && !u.word });

    // Pozostałe zamknięte prostokąty: przedłużenie biurka lub szafy albo bryła, której rodzaju nie da się ustalić
    for (const f of fields) {
        if (f.isCounter || f.area < 0.92 * area(f) || short(f) < 0.3 || long(f) > 4 || isTaken(f) || of('SOFA').some(s => shared(s, f) > 0)) continue;
        const row = isEmpty(f) && items.find(i => ['desk', 'wardrobe', 'shelf_unit'].includes(i.kind) && continues(i.box, f) && (i.nx ? i.box.x1 < f.x2 && i.box.x2 > f.x1 : i.box.z1 < f.z2 && i.box.z2 > f.z1));
        if (row) { items.splice(items.indexOf(row), 1); add(row.kind, unite(row.box, f), row, { label: row.label }); continue; }
        const word = labelIn(f), face = faceFromWall(f, wallBoxes);
        if (!wallBoxes.some(w => shared(w, f) > 0.3 * area(f))) add('UNKNOWN', f, face, { label: word, uncertain: true });
    }
    return items;
}
