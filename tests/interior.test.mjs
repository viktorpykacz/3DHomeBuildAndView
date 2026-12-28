import test from 'node:test';
import assert from 'node:assert/strict';
import { assignFaces, onWalls, baseboardRuns, insetOutline, mouldingAt, putMoulding, readInterior, putHouseMoulding, putHouseBeams, joinRuns, runsLength, INTERIOR_DEFAULTS } from '../StandaloneApp/wwwroot/interior.js';

const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} ≠ ${b}`);
const room = [[0, 0], [5, 0], [5, 4], [0, 4]];

test('listwy bez drzwi obiegają cały pokój', () => {
    const runs = baseboardRuns(room);
    assert.equal(runs.length, 4);
    near(runsLength(runs), 18);
});

test('normalne listew wskazują do środka niezależnie od kierunku obrysu', () => {
    for (const outline of [room, [...room].reverse()]) {
        for (const r of baseboardRuns(outline)) {
            const mx = (r.a[0] + r.b[0]) / 2 + r.nx * 0.1, mz = (r.a[1] + r.b[1]) / 2 + r.nz * 0.1;
            assert.ok(mx > 0 && mx < 5 && mz > 0 && mz < 4, JSON.stringify(r));
        }
    }
});

test('drzwi przerywają listwę na swojej szerokości', () => {
    // drzwi 90 cm w ścianie z = 0 (oś ściany 12 cm za licem)
    const runs = baseboardRuns(room, [{ x: 2, z: -0.12, width: 0.9 }]);
    assert.equal(runs.length, 5);
    near(runsLength(runs), 18 - 0.9);
    const bottom = runs.filter(r => r.a[1] === 0 && r.b[1] === 0);
    near(bottom[0].b[0], 1.55);
    near(bottom[1].a[0], 2.45);
});

test('drzwi przy narożniku i daleko od boku', () => {
    const corner = baseboardRuns(room, [{ x: 0.3, z: -0.12, width: 0.9 }]);
    near(runsLength(corner), 18 - 0.75); // przerwa od 0 do 0,75
    const far = baseboardRuns(room, [{ x: 2, z: -2, width: 0.9 }]);
    near(runsLength(far), 18);
});

test('wnęka sufitu: obrys przesunięty do środka', () => {
    const inner = insetOutline(room, 0.4);
    assert.deepEqual(inner.map(p => p.map(v => Math.round(v * 1000) / 1000)), [[0.4, 0.4], [4.6, 0.4], [4.6, 3.6], [0.4, 3.6]]);
    assert.equal(insetOutline(room, 2.5), null);
});

test('wnęka w pokoju w kształcie L', () => {
    const L = [[0, 0], [6, 0], [6, 3], [3, 3], [3, 6], [0, 6]];
    const inner = insetOutline(L, 0.5);
    assert.equal(inner.length, 6);
    assert.deepEqual(inner[3].map(v => Math.round(v * 1000) / 1000), [2.5, 2.5]);
});

test('ustawienia: dom i pokój nadpisują domyślne, granice', () => {
    assert.deepEqual(readInterior(), INTERIOR_DEFAULTS);
    const r = readInterior({ crown: 0.06, drop: 0.1, led: true }, { base: 0.12 });
    assert.equal(r.base, 0.12);
    assert.equal(r.crown, 0.06);
    assert.equal(r.led, true);
    assert.equal(readInterior({ led: true }).led, false); // bez obniżenia nie ma wnęki
    assert.equal(readInterior({ base: 5 }).base, 0.3);
});

test('boazeria: pełna z listwą, pod oknem do parapetu', async () => {
    const { baseboardRuns, wainscotItems } = await import('../StandaloneApp/wwwroot/interior.js');
    const runs = baseboardRuns([[0, 0], [4, 0], [4, 3], [0, 3]]);
    const items = wainscotItems(runs, { height: 1.1, windows: [{ x: 2, z: -0.12, width: 1, sill: 0.85 }], reach: 0.3 });
    const under = items.filter(i => Math.abs(i.y1 - 0.85) < 1e-9);
    assert.ok(under.length >= 1, 'pod oknem kończy się na parapecie');
    assert.ok(under.some(i => Math.abs(i.r.length - 1) < 1e-9));
    const full = items.filter(i => i.depth === 0.012 && Math.abs(i.y1 - 1.06) < 1e-9);
    assert.ok(Math.abs(full.reduce((s, i) => s + i.r.length, 0) - (14 - 1)) < 1e-9);
});

test('boazeria z ramkami: cztery listewki na ramkę, ramki co około 0,7 m', async () => {
    const { baseboardRuns, wainscotItems } = await import('../StandaloneApp/wwwroot/interior.js');
    const runs = baseboardRuns([[0, 0], [2.1, 0], [2.1, 2.1], [0, 2.1]]);
    const items = wainscotItems(runs, { height: 1, style: 'FRAMES', base: 0.08 });
    assert.equal(items.length, 4 * (1 + 3 * 4));
});

test('belki sufitowe w poprzek dłuższego boku, przycięte do obrysu L', async () => {
    const { ceilingBeams } = await import('../StandaloneApp/wwwroot/interior.js');
    const rect = ceilingBeams([[0, 0], [6, 0], [6, 4], [0, 4]], 1);
    assert.equal(rect.length, 5);
    assert.ok(rect.every(b => Math.abs(b.length - 4) < 1e-9 && Math.abs(b.a[0] - b.b[0]) < 1e-9));
    assert.deepEqual(rect.map(b => b.a[0]), [1, 2, 3, 4, 5]);
    const l = ceilingBeams([[0, 0], [6, 0], [6, 2], [3, 2], [3, 4], [0, 4]], 1);
    assert.ok(l.filter(b => b.a[0] > 3).every(b => Math.abs(b.length - 2) < 1e-9));
});

test('ustawienia boazerii i belek w granicach', async () => {
    const { readInterior } = await import('../StandaloneApp/wwwroot/interior.js');
    const set = readInterior({ wainscot: 5, panel: 'X', beams: 0.1, beamColor: 'zły' });
    assert.equal(set.wainscot, 1.8);
    assert.equal(set.panel, 'BOARD');
    assert.equal(set.beams, 0.4);
    assert.equal(set.beamColor, '#8a5a35');
    assert.equal(readInterior({}).beams, 0);
});

test('kolor listew: osobny dla podłogowej i sufitowej, bez niego wspólny kolor', () => {
    const old = readInterior({ color: '#112233' });
    assert.deepEqual([old.baseColor, old.crownColor], ['#112233', '#112233']);
    const own = readInterior({ color: '#112233', baseColor: '#445566' });
    assert.deepEqual([own.baseColor, own.crownColor], ['#445566', '#112233']);
    // Pokój ze wspólnym kolorem wygrywa z kolorem listwy domu, a pokój z samą wysokością go nie zmienia
    assert.equal(readInterior({ baseColor: '#445566' }, { color: '#aabbcc' }).baseColor, '#aabbcc');
    assert.equal(readInterior({ baseColor: '#445566' }, { base: 0.1 }).baseColor, '#445566');
});

const face = (id, a, b, n) => ({ id, a, b, n });

test('odcinki listew dostają lico ściany, a suma długości się nie zmienia', () => {
    const faces = [face('s1', [0, 0], [2, 0], [0, 1]), face('s2', [5, 0], [2, 0], [0, 1]), face('e', [5, 0.1], [5, 3.9], [-1, 0]), face('n', [0, 4], [5, 4], [0, -1]), face('w', [0, 0], [0, 4], [1, 0])];
    const runs = baseboardRuns(room, [{ x: 1, z: -0.12, width: 0.9 }]), parts = assignFaces(runs, faces);
    near(runsLength(parts), runsLength(runs));
    const lengths = Object.fromEntries(faces.map(f => [f.id, runsLength(parts.filter(p => p.face === f))]));
    near(lengths.s1, 1.1); near(lengths.s2, 3); near(lengths.e, 4); near(lengths.n, 5); near(lengths.w, 4);
});

test('odcinek bez ściany nie dostaje lica, a lico drugiej strony ściany się nie liczy', () => {
    const parts = assignFaces(baseboardRuns(room), [face('s', [0, 0], [2, 0], [0, 1]), face('obok', [0, -0.12], [5, -0.12], [0, -1])]);
    near(runsLength(parts.filter(p => p.face)), 2);
    near(runsLength(parts.filter(p => !p.face)), 16);
});

test('listwa na jednej ścianie: wyjątek, zmiana, usunięcie i powrót do ustawień pokoju', () => {
    const set = readInterior({ base: 0.08 }), span = { side: 1, u0: 0, u1: 3 };
    assert.deepEqual(mouldingAt(undefined, span, 'BASE', set), { height: 0.08, color: set.baseColor });
    let list = putMoulding(undefined, span, 'BASE', { height: 0.12, color: '#112233' });
    list = putMoulding(list, span, 'CROWN', { height: 0.06, color: '#ffffff' });
    list = putMoulding(list, { side: -1, u0: 0, u1: 3 }, 'BASE', { height: 0.2, color: '#ffffff' });
    list = putMoulding(list, { side: 1, u0: 3.1, u1: 5 }, 'BASE', { height: 0.05, color: '#ffffff' });
    assert.deepEqual(mouldingAt(list, span, 'BASE', set), { height: 0.12, color: '#112233' });
    list = putMoulding(list, span, 'BASE', { height: 0 });
    assert.equal(list.length, 4, 'zmiana zastępuje wpis');
    assert.equal(mouldingAt(list, span, 'BASE', set).height, 0);
    assert.equal(mouldingAt(list, span, 'CROWN', set).height, 0.06);
    list = putMoulding(list, span, 'BASE', null);
    assert.equal(mouldingAt(list, span, 'BASE', set).height, 0.08);
    assert.equal(putMoulding([{ side: 1, at: 1, part: 'BASE', height: 0 }], span, 'BASE', null), undefined);
});

test('listwa w całym domu zastępuje wyjątki pokoi i ścian tego rodzaju, reszta zostaje', () => {
    const project = {
        interior: { drop: 0.1, color: '#111111' },
        floors: [{
            finishes: { rooms: [{ x: 1, z: 1, interior: { base: 0.2, crown: 0.05, color: '#222222' } }, { x: 3, z: 1, floors: { id: 'tiles' } }, { x: 5, z: 1, interior: { base: 0.2 } }] },
            walls: [{ mouldings: [{ side: 1, at: 1, part: 'BASE', height: 0 }, { side: 1, at: 1, part: 'CROWN', height: 0.1 }] }, { mouldings: [{ side: 1, at: 1, part: 'BASE', height: 0 }] }, {}]
        }]
    };
    putHouseMoulding(project, 'BASE', { height: 0.12, color: '#333333' });
    const [floor] = project.floors, rooms = floor.finishes.rooms;
    for (const r of rooms) { const set = readInterior(project.interior, r.interior); assert.deepEqual([set.base, set.baseColor], [0.12, '#333333']); }
    const first = readInterior(project.interior, rooms[0].interior);
    assert.deepEqual([first.crown, first.crownColor, first.drop], [0.05, '#222222', 0.1]);
    assert.deepEqual(floor.walls[0].mouldings.map(m => m.part), ['CROWN']);
    assert.ok(!('mouldings' in floor.walls[1]));
    assert.equal(rooms.length, 2, 'pusty wpis pokoju znika');
});

test('listwa nie biegnie przez otwartą podłogę, a koniec ścianki idzie z sąsiednią listwą', () => {
    const run = (a, b, nx, nz) => ({ a, b, nx, nz, length: Math.hypot(b[0] - a[0], b[1] - a[1]) });
    const wallFace = { id: 'w' };
    const parts = [
        { ...run([0, 0], [2, 0], 0, 1), face: wallFace },
        { ...run([2, 0], [2, -0.12], 1, 0), face: null },     // koniec ścianki 12 cm
        { ...run([2, -0.12], [6, -0.12], 0, 1), face: null }  // przejście do sąsiedniego pokoju
    ];
    const isWall = (x, z) => x < 2 && z < 0 && z > -0.12;
    const kept = onWalls(parts, isWall);
    assert.deepEqual(kept.map(p => [p.length.toFixed(2), p.face]), [['2.00', wallFace], ['0.12', wallFace]]);
});

test('boazeria na jednej ścianie: wysokość do 1,8 m, rodzaj i kolor z wyjątku albo z pokoju', () => {
    const set = readInterior({ wainscot: 1, panel: 'FRAMES', panelColor: '#112233' }), span = { side: 1, u0: 0, u1: 3 };
    assert.deepEqual(mouldingAt(undefined, span, 'WAINSCOT', set), { height: 1, color: '#112233', panel: 'FRAMES' });
    const list = putMoulding(undefined, span, 'WAINSCOT', { height: 9, color: '#445566', panel: 'BOARD' });
    assert.deepEqual(mouldingAt(list, span, 'WAINSCOT', set), { height: 1.8, color: '#445566', panel: 'BOARD' });
    assert.deepEqual(mouldingAt(putMoulding(list, span, 'WAINSCOT', { height: 0 }), span, 'WAINSCOT', set).height, 0);
});

test('boazeria w całym domu zastępuje rodzaj i wyjątki, listwy zostają', () => {
    const project = { floors: [{ finishes: { rooms: [{ x: 1, z: 1, interior: { base: 0.2, wainscot: 1.2, panel: 'BOARD' } }] }, walls: [{ mouldings: [{ side: 1, at: 1, part: 'WAINSCOT', height: 0 }, { side: 1, at: 1, part: 'BASE', height: 0 }] }] }] };
    putHouseMoulding(project, 'WAINSCOT', { height: 0.9, color: '#445566', panel: 'FRAMES' });
    const [floor] = project.floors, set = readInterior(project.interior, floor.finishes.rooms[0].interior);
    assert.deepEqual([set.wainscot, set.panel, set.panelColor, set.base], [0.9, 'FRAMES', '#445566', 0.2]);
    assert.deepEqual(floor.walls[0].mouldings.map(m => m.part), ['BASE']);
});

test('belki w całym domu zastępują belki pokoi', () => {
    const project = { floors: [{ finishes: { rooms: [{ x: 1, z: 1, interior: { beams: 2 } }] }, walls: [] }] };
    putHouseBeams(project, { spacing: 0.8, color: '#445566' });
    assert.deepEqual([project.interior.beams, project.interior.beamColor, project.floors[0].finishes.rooms.length], [0.8, '#445566', 0]);
});

test('odcinki boazerii z kilku kawałków ściany łączą się, a różne i rozdzielone drzwiami nie', () => {
    const run = (x0, x1, group = 'g', height = 1) => ({ r: { a: [x0, 0], b: [x1, 0], nx: 0, nz: 1, length: x1 - x0 }, group, height, color: '#ffffff' });
    const joined = joinRuns([run(0, 2), run(2, 3), run(4, 5), run(5, 6, 'g', 0.5)]);
    assert.deepEqual(joined.map(p => [p.r.a[0], p.r.b[0], p.r.length]), [[0, 3, 3], [4, 5, 1], [5, 6, 1]]);
});
