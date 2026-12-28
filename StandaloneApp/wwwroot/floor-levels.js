// Podłoga pokoju niżej niż reszta kondygnacji, na przykład w garażu: zasięg obniżenia, poziomy płyty i progi drzwi.
// Zapisane jest tylko floor.roomLevels ([{ x, z, level }], punkt w pokoju i poziom względem podłogi kondygnacji).
// Czyste funkcje bez DOM i Three.js (testy: tests/floor-levels.test.mjs).

import { floorFootprint, gridRegion, wallGrid } from './floors.js';
import { labelPlace, polygonContains } from './rooms.js';

export const MAX_DROP = 0.45; // m, jeden krok w spacerze (MAX_STEP w walk.js)

const round3 = v => Math.round(v * 1000) / 1000;
const isStraight = w => Math.abs(w.start.x - w.end.x) < 1e-3 || Math.abs(w.start.z - w.end.z) < 1e-3;
const isInside = (rects, x, z) => rects.some(r => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1);

/** lowest: najniższy dozwolony poziom, czyli teren względem podłogi kondygnacji. */
export const clampLevel = (level, lowest = 0) => Number.isFinite(level) ? round3(Math.min(0, Math.max(level, -MAX_DROP, lowest))) || 0 : 0;

export function setRoomLevel(floor, room, level) {
    const { x, z } = labelPlace(room.outline), others = (floor.roomLevels || []).filter(l => !polygonContains(room.outline, l.x, l.z));
    const list = level < 0 ? [...others, { x: round3(x), z: round3(z), level }] : others;
    if (list.length) floor.roomLevels = list; else delete floor.roomLevels;
}

/** Przestrzeń między ścianami, w której leży punkt: { rects (bez otworów w podłodze), contains }. null w ścianie i na zewnątrz. */
function spaceAt(walls, holes, x, z) {
    if (!walls.length) return null;
    const { gx, gz, nx, nz, cells, isCut } = wallGrid(walls, holes);
    const i0 = gx.findLastIndex(v => v <= x), j0 = gz.findLastIndex(v => v <= z), isFree = (i, j) => i >= 0 && j >= 0 && i < nx && j < nz && cells[j * nx + i] === 0;
    if (!isFree(i0, j0)) return null;
    const own = new Uint8Array(nx * nz), stack = [[i0, j0]];
    own[j0 * nx + i0] = 1;
    while (stack.length) {
        const [i, j] = stack.pop();
        for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) if (isFree(a, b) && !own[b * nx + a]) { own[b * nx + a] = 1; stack.push([a, b]); }
    }
    const isOwn = (i, j) => own[j * nx + i] === 1;
    const { rects } = gridRegion(gx, gz, (i, j) => isOwn(i, j) && !isCut((gx[i] + gx[i + 1]) / 2, (gz[j] + gz[j + 1]) / 2));
    return { rects, contains: gridRegion(gx, gz, isOwn).contains };
}

/** Czy ściana dotyka przestrzeni którymś licem. */
function isBeside(space, { start, end, thickness }) {
    const dx = end.x - start.x, dz = end.z - start.z, length = Math.hypot(dx, dz) || 1, steps = Math.max(1, Math.ceil(length / 0.1));
    return [1, -1].some(s => Array.from({ length: steps + 1 }, (_, i) => i / steps).some(t => space.contains(start.x + dx * t - dz / length * s * (thickness / 2 + 0.1), start.z + dz * t + dx / length * s * (thickness / 2 + 0.1))));
}

/** Dlaczego podłogi tego pokoju nie da się obniżyć; pusty napis, gdy się da. */
export function blockReason({ walls, holes = [], rooms, room, stairs = [], lowest = 0 }) {
    if (!(lowest < -0.005)) return 'Teren jest na poziomie podłogi. Najpierw wpisz „Parter nad terenem”';
    const { x, z } = labelPlace(room.outline), space = spaceAt(walls, holes, x, z);
    const isOpen = !space || rooms.some(r => { if (r === room) return false; const p = labelPlace(r.outline); return space.contains(p.x, p.z); });
    if (isOpen) return 'Pokój nie jest zamknięty ścianami ze wszystkich stron';
    if (walls.some(w => !isStraight(w) && isBeside(space, w))) return 'Przy pokoju stoi ściana pod kątem, a podłogę da się obniżyć tylko przy ścianach prostopadłych';
    if (stairs.some(s => space.contains((s.x0 + s.x1) / 2, (s.z0 + s.z1) / 2))) return 'W pokoju zaczynają się schody, a ich wysokość liczy się od podłogi kondygnacji';
    return '';
}

/** Obniżone pokoje: [{ level, room, rects }]. Wpis, którego nie da się użyć, na przykład po usunięciu ściany, jest pomijany. */
export function loweredSpaces({ walls, holes = [], rooms, stairs = [], levels = [], lowest = 0 }) {
    return levels.flatMap(({ x, z, level }) => {
        const room = rooms.find(r => polygonContains(r.outline, x, z)), y = clampLevel(level, lowest);
        if (!room || !y || blockReason({ walls, holes, rooms, room, stairs, lowest })) return [];
        const p = labelPlace(room.outline);
        return [{ level: y, room, rects: spaceAt(walls, holes, p.x, p.z).rects }];
    });
}

/** Poziom podłogi w punkcie względem kondygnacji: 0 albo liczba ujemna. */
export const levelAt = (spaces, x, z) => spaces.find(s => isInside(s.rects, x, z))?.level ?? 0;

// ---- Trasy instalacji: liczone na poziomie kondygnacji (y = 0), w niższym pokoju schodzą razem z podłogą ----

const WALL_GAP = 0.5; // m: krótszy odcinek między dwoma niższymi pokojami to przejście przez ścianę
const lengthOf = path => path.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - path[i][0], p[1] - path[i][1], p[2] - path[i][2]), 0);

/** Trasa [[x, y, z]], której odcinki w podłodze leżą na poziomie podłogi pokoju, z pionem przy ścianie. */
export function lowerPath(path, spaces = []) {
    if (!spaces.length) return path;
    const isFloor = p => Math.abs(p[1]) < 1e-6, out = [];
    const push = p => {
        const q = p.map(v => round3(v) + 0), [a, b] = [out.at(-2), out.at(-1)];
        if (b && Math.hypot(...q.map((v, i) => v - b[i])) < 1e-6) return;
        if (a && Math.abs(lengthOf([a, b, q]) - lengthOf([a, q])) < 1e-9) out.pop();
        out.push(q);
    };
    path.forEach((b, i) => {
        const a = path[i - 1];
        if (!a) return;
        const dx = b[0] - a[0], dz = b[2] - a[2], length = Math.hypot(dx, dz);
        if (!isFloor(a) || !isFloor(b) || length < 1e-6) {
            for (const p of [a, b]) push(isFloor(p) ? [p[0], levelAt(spaces, p[0], p[2]), p[2]] : p);
            return;
        }
        const lines = (from, d, keys) => Math.abs(d) < 1e-9 ? [] : spaces.flatMap(s => s.rects.flatMap(r => keys.map(k => (r[k] - from) / d)));
        const cuts = [0, ...[...lines(a[0], dx, ['x0', 'x1']), ...lines(a[2], dz, ['z0', 'z1'])].filter(t => t > 1e-6 && t < 1 - 1e-6).sort((p, q) => p - q), 1];
        const pieces = [];
        for (let k = 1; k < cuts.length; k++) {
            const t = (cuts[k - 1] + cuts[k]) / 2, level = cuts[k] - cuts[k - 1] < 1e-9 ? null : levelAt(spaces, a[0] + dx * t, a[2] + dz * t);
            if (level === null) continue;
            if (pieces.at(-1)?.level === level) pieces.at(-1).to = cuts[k]; else pieces.push({ from: cuts[k - 1], to: cuts[k], level });
        }
        pieces.forEach((p, k) => { // w ścianie między niższymi pokojami rura nie wraca na poziom kondygnacji
            const [before, after] = [pieces[k - 1]?.level, pieces[k + 1]?.level];
            if (!p.level && before && after && (p.to - p.from) * length <= WALL_GAP) p.level = Math.max(before, after);
            for (const t of [p.from, p.to]) push([a[0] + dx * t, p.level, a[2] + dz * t]);
        });
    });
    return out;
}

/** Przebiegi { kind, system, floor, path, length, riser? } po obniżeniu; floors[].lowered z loweredSpaces. Trasy w ziemi i podejścia pod podłogą mają własną głębokość. */
export const lowerRuns = (runs, floors) => runs.map(run => {
    const spaces = floors[run.floor]?.lowered;
    const isBuried = /_BURIED$|_UNDER$/.test(run.kind) && run.kind !== 'POWER_BURIED'; // kabel zasilający ma ten sam rodzaj także w posadzce
    if (!spaces?.length || isBuried || (run.system === 'SEWAGE' && !run.riser)) return run;
    const path = lowerPath(run.path, spaces);
    return { ...run, path, length: round3(run.length + lengthOf(path) - lengthOf(run.path)) };
});

/** Poziom, na którym stoją drzwi albo brama: wyższa z podłóg po obu stronach ściany. Okna mierzy się od podłogi kondygnacji. */
export function doorLevel(spaces, house, wall, op) {
    if (!spaces.length || op.type === 'WINDOW') return 0;
    const length = Math.hypot(wall.end.x - wall.start.x, wall.end.z - wall.start.z) || 1, ux = (wall.end.x - wall.start.x) / length, uz = (wall.end.z - wall.start.z) / length;
    const sides = [1, -1].map(s => s * (wall.thickness / 2 + 0.1)).map(off => [wall.start.x + ux * op.dist - uz * off, wall.start.z + uz * op.dist + ux * off]).filter(p => house.contains(...p));
    return sides.length ? Math.max(...sides.map(p => levelAt(spaces, ...p))) : 0;
}

/** Czy otwór przerywa listwę przypodłogową wysokości base: stoi na podłodze pokoju albo jego próg jest niżej niż góra listwy. */
export const isPassage = (sill, drop, base) => sill - drop < (drop ? Math.max(0.05, base) : 0.05) - 1e-9;

/** Płyta podzielona na poziomy: [{ level, footprint }], najpierw poziom kondygnacji. Pod niższymi drzwiami obniżenie przechodzi przez całą ścianę. */
export function slabLevels(walls, holes, spaces) {
    if (!spaces.length) return [{ level: 0, footprint: floorFootprint(walls, holes) }];
    const house = floorFootprint(walls, []), byLevel = new Map(), put = (level, rects) => byLevel.set(level, [...(byLevel.get(level) || []), ...rects]);
    spaces.forEach(s => put(s.level, s.rects));
    for (const wall of walls) {
        const isX = Math.abs(wall.start.z - wall.end.z) < 1e-3, sign = Math.sign(isX ? wall.end.x - wall.start.x : wall.end.z - wall.start.z), half = wall.thickness / 2;
        for (const op of wall.openings || []) {
            const level = doorLevel(spaces, house, wall, op);
            if (!level) continue;
            const c = (isX ? wall.start.x : wall.start.z) + sign * op.dist, [a, b] = [c - op.width / 2, c + op.width / 2];
            put(level, [isX ? { x0: a, x1: b, z0: wall.start.z - half, z1: wall.start.z + half } : { x0: wall.start.x - half, x1: wall.start.x + half, z0: a, z1: b }]);
        }
    }
    const union = rects => {
        const lines = values => values.sort((p, q) => p - q).filter((v, i, all) => i === 0 || v - all[i - 1] > 1e-6);
        const gx = lines(rects.flatMap(r => [r.x0, r.x1])), gz = lines(rects.flatMap(r => [r.z0, r.z1]));
        return gridRegion(gx, gz, (i, j) => isInside(rects, (gx[i] + gx[i + 1]) / 2, (gz[j] + gz[j + 1]) / 2));
    };
    return [{ level: 0, footprint: floorFootprint(walls, [...holes, ...[...byLevel.values()].flat()]) }, ...[...byLevel].map(([level, rects]) => ({ level, footprint: { closed: true, ...union(rects) } }))];
}
