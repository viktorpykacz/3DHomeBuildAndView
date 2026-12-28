// Statystyki domu, kondygnacji i pomieszczeń oraz ich zapis do CSV.
// Czyste funkcje bez DOM i Three.js (testy: tests/stats.test.mjs). Długości w metrach, pola w m².

import { MEP_ITEM_COLUMNS, formatAmount, mepItemCells } from './mep.js';
import { REPORT_NAMES } from './materials.js';
import { polygonArea as roofPolygonArea, expandRoofs, ridgeHeight, roofFaces, undersideAt, visibleRoofPieces } from './roof.js';
import { enclosedAreas, polygonContains } from './rooms.js';
import { floorFootprint } from './floors.js';

export const BEARING_THICKNESS = 0.2; // m, od tej grubości ściana jest liczona jako nośna
export const FULL_HEIGHT = 1.9;       // m, wysokość, od której podłoga pod skosem liczy się w całości
const STEP = 0.05;                    // m, krok próbkowania wysokości pod dachem
const WALL_REACH = 0.08;              // m, obrys z rzutu leży kilka milimetrów od lica ściany

const inRect = (r, x, z) => x > Math.min(r.x0, r.x1) && x < Math.max(r.x0, r.x1) && z > Math.min(r.z0, r.z1) && z < Math.max(r.z0, r.z1);
const rectOutline = r => [[r.x0, r.z0], [r.x1, r.z0], [r.x1, r.z1], [r.x0, r.z1]];
const sum = (list, value) => list.reduce((s, x) => s + value(x), 0);

function insideWall(walls, x, z) {
    return walls.some(w => {
        const dx = w.end.x - w.start.x, dz = w.end.z - w.start.z, len = Math.hypot(dx, dz) || 1, half = w.thickness / 2;
        const along = ((x - w.start.x) * dx + (z - w.start.z) * dz) / len, across = ((x - w.start.x) * dz - (z - w.start.z) * dx) / len;
        return Math.abs(across) <= half && along >= -half && along <= len + half;
    });
}

/** Powierzchnia ścian wokół obrysu. Krawędź bez ściany, np. między salonem a jadalnią, się nie liczy. */
function wallsAround(outline, walls, heightAt) {
    let area = 0;
    outline.forEach(([x0, z0], i) => {
        const [x1, z1] = outline[(i + 1) % outline.length], len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / STEP));
        let nx = (z1 - z0) / len, nz = -(x1 - x0) / len;
        if (polygonContains(outline, (x0 + x1) / 2 + nx * 0.01, (z0 + z1) / 2 + nz * 0.01)) { nx = -nx; nz = -nz; }
        for (let k = 0; k < n; k++) {
            const x = x0 + (x1 - x0) * (k + 0.5) / n, z = z0 + (z1 - z0) * (k + 0.5) / n;
            if (insideWall(walls, x + nx * WALL_REACH, z + nz * WALL_REACH)) area += heightAt(x - nx * 0.01, z - nz * 0.01) * len / n;
        }
    });
    return area;
}

/** Jaka część obrysu ma wysokość co najmniej `limit`. */
function shareAbove(outline, heightAt, limit) {
    const xs = outline.map(p => p[0]), zs = outline.map(p => p[1]), x0 = Math.min(...xs), z0 = Math.min(...zs);
    const nx = Math.ceil((Math.max(...xs) - x0) / STEP), nz = Math.ceil((Math.max(...zs) - z0) / STEP);
    const dx = (Math.max(...xs) - x0) / nx, dz = (Math.max(...zs) - z0) / nz;
    let all = 0, high = 0;
    for (let i = 0; i < nx; i++) {
        for (let j = 0; j < nz; j++) {
            const x = x0 + (i + 0.5) * dx, z = z0 + (j + 0.5) * dz;
            if (!polygonContains(outline, x, z)) continue;
            all++;
            if (heightAt(x, z) >= limit - 1e-6) high++;
        }
    }
    return all ? high / all : 0;
}

/**
 * @param {object[]} floors od najniższej: { id, name, elevationY, height, rooms, holes, voids, walls }
 *   walls: { start, end, thickness, area, openings: [{ type, dist, area, glass }] }, gdzie area ściany to jedna strona bez odliczania otworów,
 *   area otworu to jego część w ścianie, a glass całe okno (z częścią w połaci); voids to pustki narysowane w stropie, holes także otwory schodów
 * @param {object[]} roofs dachy projektu
 * @param {object[]} roofWindows okna w połaci i w lukarnach: { x, z, area }
 * @param {{ hard: number, green: number }} paving nawierzchnie na zewnątrz w m²
 * @param {number} terrain poziom terenu względem podłogi parteru, np. -0.3
 */
export function buildingStats({ floors, roofs = [], roofWindows = [], terrain = 0, paving = null }) {
    const allRoofs = expandRoofs(roofs), faces = roofFaces(allRoofs);
    const levels = floors.map((floor, i) => {
        const isTop = i === floors.length - 1;
        const footprint = floorFootprint(floor.walls, floor.holes);
        return {
            ...floor, footprint,
            rooms: floor.rooms.filter(r => !r.unlisted).map(r => ({ ...r, windows: 0, glass: 0, openings: 0, upperWalls: 0 })),
            heightAt: (x, z) => {
                const roof = undersideAt(faces, x, z);
                const limit = roof ? Math.max(0, roof.y - floor.elevationY) : Infinity;
                return Math.min(limit, isTop && roof ? Infinity : floor.height);
            }
        };
    });

    // Pokój z podłogą niżej niż kondygnacja (drop < 0) jest o tyle wyższy
    const heightIn = (level, room) => room.drop ? (x, z) => level.heightAt(x, z) - room.drop : level.heightAt;

    /** Pokój w tym miejscu; przez pustkę w stropie sięga do pokoju piętro niżej. */
    const roomAt = (i, x, z) => {
        const level = levels[i];
        if (!level) return null;
        return level.rooms.find(r => polygonContains(r.outline, x, z))
            || (level.voids.some(v => inRect(v, x, z)) ? roomAt(i - 1, x, z) : null);
    };

    levels.forEach((level, i) => {
        for (const w of level.walls) {
            const dx = w.end.x - w.start.x, dz = w.end.z - w.start.z, len = Math.hypot(dx, dz) || 1, off = w.thickness / 2 + 0.1;
            for (const op of w.openings) {
                for (const side of [1, -1]) {
                    const x = w.start.x + dx / len * op.dist - dz / len * off * side, z = w.start.z + dz / len * op.dist + dx / len * off * side;
                    const room = roomAt(i, x, z);
                    if (!room) continue;
                    room.openings += op.area;
                    if (op.type === 'WINDOW') { room.windows++; room.glass += op.glass ?? op.area; }
                }
            }
        }
        for (const v of level.voids) {
            const room = roomAt(i, (v.x0 + v.x1) / 2, (v.z0 + v.z1) / 2);
            if (room) room.upperWalls += wallsAround(rectOutline(v), level.walls, level.heightAt);
        }
    });
    for (const w of roofWindows) {
        // Okno w połaci oświetla najwyższe piętro, które jest pod nim
        for (let i = levels.length - 1; i >= 0; i--) {
            const room = roomAt(i, w.x, w.z);
            if (room) { room.windows++; room.glass += w.area; }
            if (room || levels[i].footprint.contains(w.x, w.z)) break;
        }
    }

    const result = levels.map(level => {
        const rooms = level.rooms.map(r => ({
            id: r.id, number: r.number, name: r.name, outline: r.outline, area: r.area,
            highArea: r.area * shareAbove(r.outline, heightIn(level, r), FULL_HEIGHT),
            wallArea: Math.max(0, wallsAround(r.outline, level.walls, heightIn(level, r)) + r.upperWalls - r.openings),
            windows: r.windows, glass: r.glass, ratio: r.glass > 0 ? r.area / r.glass : null
        }));
        const wallGroup = list => ({
            length: sum(list, w => Math.hypot(w.end.x - w.start.x, w.end.z - w.start.z)),
            area: sum(list, w => Math.max(0, w.area - sum(w.openings, o => o.area)))
        });
        const count = type => sum(level.walls, w => w.openings.filter(o => o.type === type).length);
        return {
            id: level.id, name: level.name, rooms, unlisted: level.rooms.length < floors.find(f => f.id === level.id).rooms.length,
            roomArea: sum(rooms, r => r.area), highArea: sum(rooms, r => r.highArea), innerArea: sum(enclosedAreas(level.walls, level.holes), a => a.area),
            bearing: wallGroup(level.walls.filter(w => w.thickness >= BEARING_THICKNESS - 1e-6)),
            partition: wallGroup(level.walls.filter(w => w.thickness < BEARING_THICKNESS - 1e-6)),
            windows: count('WINDOW'), doors: count('DOOR'), gates: count('GARAGE_DOOR')
        };
    });

    const ground = levels.find(l => l.elevationY > -1) || levels[0], top = levels[levels.length - 1];
    const garage = sum(result.flatMap(f => f.rooms).filter(r => /gara[żz]/i.test(r.name)), r => r.area);
    return {
        floors: result,
        house: {
            roomArea: sum(result, f => f.roomArea), highArea: sum(result, f => f.highArea), garageArea: garage,
            builtArea: ground ? ground.footprint.area : 0,
            roofArea: sum(visibleRoofPieces(allRoofs), p => roofPolygonArea(p.polygon) * Math.hypot(1, p.a, p.b)),
            terrain, paving, height: Math.max(top ? top.elevationY + top.height : 0, ...allRoofs.map(ridgeHeight)),
            windows: sum(result, f => f.windows), roofWindows: roofWindows.filter(w => !w.knee).length,
            doors: sum(result, f => f.doors), gates: sum(result, f => f.gates)
        }
    };
}

export const formatNumber = (v, digits = 2) => v.toFixed(digits).replace('.', ',');

/** Nazwy i wartości tych samych wierszy w oknie i w pliku. */
export const houseRows = h => [
    ['Powierzchnia pomieszczeń', formatNumber(h.roomArea), 'm²'],
    ['W tym o wysokości od 1,90 m', formatNumber(h.highArea), 'm²'],
    ...(h.garageArea ? [['Powierzchnia pomieszczeń bez garażu', formatNumber(h.roomArea - h.garageArea), 'm²']] : []),
    ['Powierzchnia zabudowy', formatNumber(h.builtArea), 'm²'],
    ['Powierzchnia dachu', formatNumber(h.roofArea), 'm²'],
    ['Wysokość od poziomu 0,00', formatNumber(h.height), 'm'],
    ...(h.terrain ? [['Wysokość od terenu', formatNumber(h.height - h.terrain), 'm']] : []),
    ...(h.paving?.hard ? [['Nawierzchnie utwardzone', formatNumber(h.paving.hard), 'm²']] : []),
    ...(h.paving?.green ? [['Trawniki i rabaty', formatNumber(h.paving.green), 'm²']] : []),
    ...(h.plot ? [
        ['Powierzchnia działki', formatNumber(h.plot.area), 'm²'], ['Zabudowa działki', formatNumber(h.plot.builtShare, 1), '%'],
        ['Teren utwardzony', formatNumber(h.plot.hardShare, 1), '%'], ['Teren zielony', formatNumber(h.plot.greenShare, 1), '%']
    ] : []),
    ['Okna w ścianach', String(h.windows), 'szt.'],
    ['Okna w dachu', String(h.roofWindows), 'szt.'],
    ['Drzwi', String(h.doors), 'szt.'],
    ['Bramy garażowe', String(h.gates), 'szt.']
];

export const floorRows = floors => [
    ['Suma pomieszczeń (m²)', f => formatNumber(f.roomArea)],
    ['W tym o wysokości od 1,90 m (m²)', f => formatNumber(f.highArea)],
    ['Powierzchnia między ścianami (m²)', f => formatNumber(f.innerArea)],
    ['Ściany nośne, od 20 cm: długość (m)', f => formatNumber(f.bearing.length)],
    ['Ściany nośne, od 20 cm: powierzchnia bez otworów (m²)', f => formatNumber(f.bearing.area)],
    ['Ściany działowe, do 20 cm: długość (m)', f => formatNumber(f.partition.length)],
    ['Ściany działowe, do 20 cm: powierzchnia bez otworów (m²)', f => formatNumber(f.partition.area)],
    ['Okna (szt.)', f => String(f.windows)],
    ['Drzwi (szt.)', f => String(f.doors)],
    ['Bramy garażowe (szt.)', f => String(f.gates)]
].map(([label, value]) => [label, ...floors.map(value)]);

export const ROOM_COLUMNS = ['Nr', 'Nazwa', 'Podłoga (m²)', 'Od 1,90 m (m²)', 'Ściany (m²)', 'Okna (szt.)', 'Okna (m²)', 'Okna do podłogi'];
export const roomCells = r => [
    r.number || '', r.name, formatNumber(r.area), formatNumber(r.highArea), formatNumber(r.wallArea), String(r.windows), formatNumber(r.glass),
    r.ratio ? `1 : ${formatNumber(r.ratio, 1)}` : ''
];

export const MATERIAL_COLUMNS = ['Miejsce', 'Materiał', 'Ilość', 'Jednostka'];
/** Wiersze zestawienia materiałów; gdy miejsce ma kilka materiałów, ostatni wiersz podaje sumę. */
export const materialCells = (report, names) => report.flatMap(({ place, rows, total, unit }) => {
    const amount = v => unit !== 'szt.' ? formatNumber(v) : String(Math.round(v));
    return [...rows.map((r, i) => [i ? '' : names[place], r.name, amount(r.amount), unit]), ...(rows.length > 1 ? [['', 'Razem', amount(total), unit]] : [])];
});

// Numer 1.10 bez ="…" Excel zamieniłby na liczbę albo datę
const cell = v => /[";\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
const safe = name => /^[=+\-@]/.test(name) ? `'${name}` : name;
const line = cells => cells.map(cell).join(';');
/** Same tabele [[nagłówki], [wiersz], ...] w pliku dla polskiego Excela. */
export const tablesToCsv = tables => tables.flatMap(t => [...t.map(row => line(row.map(v => safe(String(v ?? ''))))), '']).join('\r\n');

/** Plik dla polskiego Excela: średniki i przecinki dziesiętne. tables: dodatkowe tabele [[nagłówki], [wiersz], ...] na końcu. */
export function statsToCsv(stats, projectName, mep = null, materials = [], tables = []) {
    const asText = v => v && `"=""${v.replace(/"/g, '""""')}"""`;
    return [
        line(['Projekt', safe(projectName)]), '',
        line(['Cały dom', 'Wartość', 'Jednostka']), ...houseRows(stats.house).map(line), '',
        line(['Kondygnacja', ...stats.floors.map(f => safe(f.name))]), ...floorRows(stats.floors).map(line), '',
        line(['Kondygnacja', ...ROOM_COLUMNS]),
        ...stats.floors.flatMap(f => f.rooms.map(r => {
            const [number, name, ...rest] = roomCells(r);
            return [cell(safe(f.name)), asText(number), cell(safe(name)), ...rest.slice(0, -1).map(cell), asText(rest.at(-1))].join(';');
        })), '',
        ...(materials.length ? [
            line(MATERIAL_COLUMNS),
            ...materials.flatMap(m => materialCells([m], REPORT_NAMES).map(([, ...rest]) => line([REPORT_NAMES[m.place], ...rest]))), ''
        ] : []),
        ...(mep?.counts.length ? [
            line(['Instalacje', 'Jednostka', ...stats.floors.map(f => safe(f.name)), 'Razem']),
            ...mep.counts.map(c => line([c.name, c.unit, ...c.perFloor.map(v => formatAmount(v, c.unit)), formatAmount(c.total, c.unit)])), '',
            line(['Kondygnacja', 'Pomieszczenie', ...MEP_ITEM_COLUMNS]),
            ...mep.rooms.flatMap(r => r.items.map(item => line([safe(r.floor), safe(r.room), ...mepItemCells(item)]))), ''
        ] : []),
        ...(mep?.cables?.length ? [
            line(['Kabel lub rura na zewnątrz', 'Do ściany domu (m)', 'Z zapasem (m)', 'Wychodzi przez']),
            ...mep.cables.map(c => line([c.name, formatAmount(c.distance, 'm'), formatAmount(c.length, 'm'), c.side])), ''
        ] : []),
        ...tables.flatMap(t => [...t.map(line), ''])
    ].join('\r\n');
}
