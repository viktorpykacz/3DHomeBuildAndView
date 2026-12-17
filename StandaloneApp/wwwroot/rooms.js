// Pomieszczenia: odczyt z rzutu (obrys + wiersz zestawienia) i z zamkniętych układów ścian.
// Czyste funkcje bez DOM i Three.js (testy: tests/rooms.test.mjs).
//
// Pokój z rzutu zapisuje w projekcie swój obrys. Pokój wynikający ze ścian liczy się od nowa po każdej zmianie,
// a w projekcie zostaje tylko nadana mu nazwa razem z punktem, który leżał w środku pokoju.

import { ROOM_LAYER, readSegments } from './bim-recognition.js';
import { wallGrid } from './floors.js';

const JOIN_TOL = 0.005;       // m, końce odcinków obrysu
const ROW_TOL = 0.05;         // m, teksty jednego wiersza zestawienia
const MIN_ROOM = 1.0;         // m², mniejsze to szachty i wnęki
const TIE = 0.03;             // m², pola bliższe niż tyle nie rozróżniają pokoi

const round = (v, n) => Math.round(v * 10 ** n) / 10 ** n;
const areaTolerance = area => Math.max(0.1, area * 0.01);

// ---------------------------------------------------------------------------
// Wielokąty: lista punktów [x, z]
// ---------------------------------------------------------------------------

export function polygonArea(points) {
    let sum = 0;
    points.forEach(([x, z], i) => { const [nx, nz] = points[(i + 1) % points.length]; sum += x * nz - nx * z; });
    return Math.abs(sum) / 2;
}

export function polygonContains(points, x, z) {
    let inside = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const [xi, zi] = points[i], [xj, zj] = points[j];
        if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) inside = !inside;
    }
    return inside;
}

/** Usuwa punkty leżące na prostej między sąsiadami. */
function corners(points) {
    return points.filter(([x, z], i) => {
        const [ax, az] = points[(i + points.length - 1) % points.length], [bx, bz] = points[(i + 1) % points.length];
        return Math.abs((x - ax) * (bz - az) - (z - az) * (bx - ax)) > 1e-6;
    });
}

/** Odcinki [x1, x2], na których pozioma linia z przechodzi przez wnętrze wielokąta. */
function spansAt(points, z) {
    const hits = [];
    points.forEach(([x1, z1], i) => {
        const [x2, z2] = points[(i + 1) % points.length];
        if ((z1 > z) !== (z2 > z)) hits.push(x1 + (z - z1) * (x2 - x1) / (z2 - z1));
    });
    hits.sort((a, b) => a - b);
    const spans = [];
    for (let i = 0; i + 1 < hits.length; i += 2) spans.push([hits[i], hits[i + 1]]);
    return spans;
}

/** Miejsce na podpis o wysokości `height`: najszerszy pas w obrysie, a z równie szerokich ten najbliżej środka. */
export function labelPlace(points, height = 0.6) {
    const zs = points.map(p => p[1]), z0 = Math.min(...zs), z1 = Math.max(...zs), middle = (z0 + z1) / 2;
    const half = Math.min(height, (z1 - z0) * 0.9) / 2, steps = 24;
    let best = null;
    for (let i = 0; i <= steps; i++) {
        const z = z0 + half + 1e-4 + (z1 - z0 - 2 * half - 2e-4) * i / steps;
        let spans = spansAt(points, z - half);
        for (const line of [z, z + half]) {
            const other = spansAt(points, line);
            spans = spans.flatMap(([a, b]) => other.map(([c, d]) => [Math.max(a, c), Math.min(b, d)])).filter(([a, b]) => b > a);
        }
        for (const [a, b] of spans) {
            const score = Math.min(b - a, 4) - Math.abs(z - middle) * 0.2;
            if (!best || score > best.score + 1e-9) best = { x: (a + b) / 2, z, width: b - a, score };
        }
    }
    return best && { x: best.x, z: best.z, width: best.width };
}

// ---------------------------------------------------------------------------
// Odczyt z rzutu
// ---------------------------------------------------------------------------

/** Zamknięte obrysy z odcinków warstwy; niedomknięte są pomijane. Punkty w układzie aplikacji (z = -y). */
export function traceOutlines(segs) {
    const rest = segs.filter(s => Math.hypot(s.x2 - s.x1, s.y2 - s.y1) > JOIN_TOL);
    const near = (p, x, y) => Math.hypot(p[0] - x, p[1] - y) <= JOIN_TOL;
    const out = [];
    while (rest.length) {
        const first = rest.shift(), points = [[first.x1, first.y1], [first.x2, first.y2]];
        while (points.length < 4 || !near(points[0], ...points[points.length - 1])) {
            // Kolejny odcinek z pliku jest na początku listy, więc przy styku obrysów wygrywa własny
            const end = points[points.length - 1], i = rest.findIndex(s => near(end, s.x1, s.y1) || near(end, s.x2, s.y2));
            if (i < 0) break;
            const [s] = rest.splice(i, 1);
            points.push(near(end, s.x1, s.y1) ? [s.x2, s.y2] : [s.x1, s.y1]);
        }
        if (points.length >= 4 && near(points[0], ...points.pop())) {
            const outline = corners(points.map(([x, y]) => [round(x, 3), round(-y, 3)]));
            if (outline.length >= 3 && polygonArea(outline) >= MIN_ROOM) out.push(outline);
        }
    }
    return out;
}

const parseArea = text => {
    const m = /^(\d{1,3}[.,]\d{1,2})\s*(?:m2|m²|m\^2)?$/i.exec(text);
    return m ? Number(m[1].replace(',', '.')) : null;
};
const isNumber = text => /^\d{1,3}([.\/-]\d{1,3})?[a-z]?$/i.test(text);
const isName = text => (text.match(/\p{L}/gu) || []).length >= 2 && !/^m2$/i.test(text);

/** "KUCHNIA/HOL" → "Kuchnia/hol"; nazwy pisane małymi literami zostają bez zmian. */
export function readableName(text) {
    const name = text.replace(/\s+/g, ' ').trim();
    return name === name.toUpperCase() ? name.charAt(0) + name.slice(1).toLowerCase() : name;
}

/** Możliwe odczytania zestawienia: wiersze wzdłuż x albo y, czytane w obie strony. */
function tableReadings(texts) {
    return [['y', 'x'], ['x', 'y']].flatMap(([across, along]) => {
        const rows = [];
        for (const t of texts.slice().sort((a, b) => a[across] - b[across])) {
            const row = rows[rows.length - 1];
            if (row && t[across] - row[0][across] <= ROW_TOL) row.push(t);
            else rows.push([t]);
        }
        return [1, -1].map(side => rows.map(row => {
            const cells = row.slice().sort((a, b) => (a[along] - b[along]) * side);
            const at = cells.findIndex((c, i) => isNumber(c.text) && cells[i + 1] && isName(cells[i + 1].text));
            const area = at < 0 ? null : cells.slice(at + 2).map(c => parseArea(c.text)).find(a => a !== null);
            return area ? { number: cells[at].text, name: readableName(cells[at + 1].text), area } : null;
        }).filter(Boolean));
    });
}

/** Opis wpisany w sam pokój. Liczy się tylko razem z powierzchnią zgodną z obrysem. */
function labelInside(outline, area, texts) {
    const own = texts.filter(t => polygonContains(outline, t.x, -t.y));
    const found = own.map(t => parseArea(t.text)).find(a => a !== null && Math.abs(a - area) <= areaTolerance(area));
    const name = own.find(t => isName(t.text));
    if (!found || !name) return null;
    return { number: own.find(t => isNumber(t.text) && parseArea(t.text) !== found)?.text || '', name: readableName(name.text), area: found };
}

/** Łączy obrysy z wierszami: każdy najwyżej raz, od najlepszej zgodności pola. */
function matchRows(areas, rows) {
    const pairs = areas.flatMap((area, o) => rows.map((row, r) => ({ o, r, diff: Math.abs(area - row.area) })))
        .filter(p => p.diff <= areaTolerance(areas[p.o])).sort((a, b) => a.diff - b.diff || a.o - b.o || a.r - b.r);
    const byOutline = new Map(), taken = new Set();
    for (const { o, r } of pairs) {
        if (byOutline.has(o) || taken.has(r)) continue;
        byOutline.set(o, r);
        taken.add(r);
    }
    return byOutline;
}

/**
 * Pomieszczenia z rzutu. Pokój dostaje nazwę tylko wtedy, gdy powierzchnia z opisu zgadza się z polem obrysu.
 * Bez warstwy z obrysami używa zamkniętych układów ścian (walls: { start, end, thickness }).
 * @returns {{ rooms: Array, warnings: string[] }} outline to punkty [x, z] w metrach
 */
export function recognizeRooms({ layers = [], walls = [], scale, cx, cy }) {
    const traced = layers.filter(l => ROOM_LAYER.test(l.name || l.Name || ''))
        .map(l => traceOutlines(readSegments(l, scale, cx, cy))).find(list => list.length);
    const outlines = traced || enclosedAreas(walls).map(a => a.outline);
    const areas = outlines.map(polygonArea);
    const texts = layers.flatMap(l => (l.textItems || l.TextItems || []).map(t => ({
        text: (t.text ?? t.Text).trim(), x: ((t.x ?? t.X) - cx) * scale, y: ((t.y ?? t.Y) - cy) * scale
    })));

    let rows = [], matched = new Map();
    for (const reading of tableReadings(texts)) {
        const found = matchRows(areas, reading);
        if (found.size > matched.size) { rows = reading; matched = found; }
    }

    const warnings = [];
    const rooms = outlines.map((outline, i) => {
        const inside = labelInside(outline, areas[i], texts), row = inside || rows[matched.get(i)];
        if (!row) return { number: '', name: '', area: round(areas[i], 2), outline, uncertain: true, note: 'Na rzucie nie ma opisu o tej powierzchni' };
        const diff = Math.abs(row.area - areas[i]);
        const similar = inside ? [] : rows.filter(r => r !== row && Math.abs(r.area - areas[i]) <= diff + TIE);
        const uncertain = similar.some(r => r.name !== row.name);
        const note = uncertain ? `Podobną powierzchnię ma też: ${similar.filter(r => r.name !== row.name).map(r => r.name).join(', ')}`
            : similar.length ? `Taki sam pokój ma numer ${similar.map(r => r.number).join(', ')}; numery mogą być zamienione` : '';
        return { number: row.number, name: row.name, area: row.area, outline, uncertain, note };
    });
    const used = new Set(matched.values());
    rows.filter((_, r) => !used.has(r)).forEach(r => warnings.push(`Pomieszczenie ${r.number} ${r.name} (${r.area} m²) nie ma zamkniętego obrysu o tej powierzchni.`));
    rooms.sort((a, b) => (a.number ? 0 : 1) - (b.number ? 0 : 1) || a.number.localeCompare(b.number, 'pl', { numeric: true }));
    // Bez obrysów na rzucie pokój bez opisu wynika wprost ze ścian, więc nie ma czego zapisywać
    return { rooms: traced ? rooms : rooms.filter(r => r.name), warnings };
}

/** Nazwy zmienione przez użytkownika przechodzą na pokoje z ponownego importu. */
export function keepRenamed(rooms, previous = []) {
    const renamed = previous.filter(r => r.fromPlan && r.renamed);
    return rooms.map(room => {
        const place = labelPlace(room.outline);
        const old = renamed.find(r => room.number ? r.number === room.number : polygonContains(r.outline, place.x, place.z));
        return old ? { ...room, name: old.name, renamed: true } : room;
    });
}

// ---------------------------------------------------------------------------
// Pokoje ze ścian
// ---------------------------------------------------------------------------

/** Zamknięte przestrzenie między ścianami: [{ outline, area }]. Otwory w stropie nie należą do pokoju. */
export function enclosedAreas(walls, holes = []) {
    if (!walls.length) return [];
    const { gx, gz, nx, nz, cells, isCut } = wallGrid(walls, holes);
    const at = (i, j) => j * nx + i, group = new Int32Array(nx * nz).fill(-1);
    const isFree = (i, j) => i >= 0 && j >= 0 && i < nx && j < nz && cells[at(i, j)] === 0 &&
        !isCut((gx[i] + gx[i + 1]) / 2, (gz[j] + gz[j + 1]) / 2);
    const out = [];
    let count = 0;
    for (let start = 0; start < nx * nz; start++) {
        if (group[start] >= 0 || !isFree(start % nx, Math.floor(start / nx))) continue;
        const id = count++, stack = [start], own = [];
        group[start] = id;
        while (stack.length) {
            const c = stack.pop(), i = c % nx, j = Math.floor(c / nx);
            own.push([i, j]);
            for (const [ni, nj] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
                if (isFree(ni, nj) && group[at(ni, nj)] < 0) { group[at(ni, nj)] = id; stack.push(at(ni, nj)); }
            }
        }
        const area = own.reduce((sum, [i, j]) => sum + (gx[i + 1] - gx[i]) * (gz[j + 1] - gz[j]), 0);
        if (area < MIN_ROOM) continue;

        // Krawędzie skierowane tak, że wnętrze leży zawsze po tej samej stronie, składają się w pętle
        const next = new Map(), inGroup = (i, j) => isFree(i, j) && group[at(i, j)] === id;
        const edge = (a, b, c, d) => { const key = `${a}:${b}`; next.set(key, [...(next.get(key) || []), [c, d]]); };
        for (const [i, j] of own) {
            if (!inGroup(i, j - 1)) edge(i, j, i + 1, j);
            if (!inGroup(i + 1, j)) edge(i + 1, j, i + 1, j + 1);
            if (!inGroup(i, j + 1)) edge(i + 1, j + 1, i, j + 1);
            if (!inGroup(i - 1, j)) edge(i, j + 1, i, j);
        }
        let outline = [];
        for (const key of [...next.keys()]) {
            while (next.get(key)?.length) {
                const loop = [];
                let here = key;
                while (next.get(here)?.length) {
                    const [i, j] = here.split(':').map(Number), to = next.get(here).pop();
                    loop.push([round(gx[i], 3), round(gz[j], 3)]);
                    here = to.join(':');
                }
                if (!outline.length || polygonArea(loop) > polygonArea(outline)) outline = loop; // wewnętrzne pętle to słupy i wolne ścianki
            }
        }
        out.push({ outline: corners(outline), area: round(area, 2) });
    }
    return out;
}

/** Jaka część obrysu leży w którymś z pokoi. */
function coveredShare(outline, rooms) {
    const xs = outline.map(p => p[0]), zs = outline.map(p => p[1]), n = 20;
    const x0 = Math.min(...xs), z0 = Math.min(...zs), dx = (Math.max(...xs) - x0) / n, dz = (Math.max(...zs) - z0) / n;
    let all = 0, covered = 0;
    for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
            const x = x0 + (i + 0.5) * dx, z = z0 + (j + 0.5) * dz;
            if (!polygonContains(outline, x, z)) continue;
            all++;
            if (rooms.some(r => polygonContains(r.outline, x, z))) covered++;
        }
    }
    return all ? covered / all : 1;
}

/** Czy ściana wchodzi w obrys pokoju z rzutu, na przykład po dorysowaniu albo przesunięciu. */
function wallInside(outline, walls) {
    return walls.some(w => {
        const dx = w.end.x - w.start.x, dz = w.end.z - w.start.z, len = Math.hypot(dx, dz), steps = Math.ceil(len / 0.1);
        let inside = 0;
        for (let i = 0; i <= steps; i++) if (polygonContains(outline, w.start.x + dx * i / steps, w.start.z + dz * i / steps)) inside++;
        return steps > 0 && inside / steps * len > 0.3;
    });
}

/**
 * Pomieszczenia kondygnacji do pokazania: z rzutu oraz zamknięte przestrzenie, których rzut nie opisuje.
 * Te drugie mają w floor.rooms najwyżej nazwę z punktem { name, x, z }, a bez niej są "Pokój 1, 2…".
 * Na piętrze z opisami z rzutu przestrzeń bez nazwy ma `unlisted`: nie wiadomo, czy to pokój, więc nie liczy się do sumy.
 */
export function floorRooms(floor, holes = []) {
    const stored = floor.rooms || [], walls = floor.walls || [];
    const planned = stored.filter(r => r.fromPlan).map(r => wallInside(r.outline, walls)
        ? { ...r, uncertain: true, note: 'W obrysie pokoju stoi ściana; powierzchnia z rzutu może być nieaktualna' } : r);
    const named = stored.filter(r => !r.fromPlan);
    let no = 1;
    const fromWalls = enclosedAreas(walls, holes).filter(a => coveredShare(a.outline, planned) < 0.5).map(a => {
        const own = named.find(r => polygonContains(a.outline, r.x, r.z));
        const room = { id: own?.id ?? null, number: '', area: a.area, outline: a.outline, fromPlan: false, uncertain: false, note: '' };
        if (own || !planned.length) return { ...room, name: own?.name || `Pokój ${no++}` };
        return {
            ...room, name: 'Bez opisu', unlisted: true, uncertain: true,
            note: 'Rzut nie opisuje tej przestrzeni, więc nie wlicza się do sumy. Jeśli to pustka, wytnij otwór w stropie; jeśli pokój, nadaj mu nazwę'
        };
    });
    return [...planned.map(r => ({ ...r, name: r.name || `Pokój ${no++}` })), ...fromWalls];
}
