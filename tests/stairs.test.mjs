import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultRisers, defaultWinders, recognizeStairs, stairFromCorners, stairLayout, stairTreads, treadHeightAt, underStairs, wallCutsUnderStairs } from '../StandaloneApp/wwwroot/stairs.js';

const near = (a, b, eps = 0.01) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
const area = p => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a.x * b.z - b.x * a.z; }, 0)) / 2;
const U = { x0: 0, z0: 0, x1: 2.3, z1: 2.77, shape: 'U', entry: 'N', turn: 'RIGHT', winders: 5, turnDepth: 1.15, risers: 18 };

test('liczba podniesień i stopni zabiegowych', () => {
    assert.equal(defaultRisers(3.15), 18);
    assert.equal(defaultWinders(18), 5);
    assert.equal(defaultWinders(17), 6);
});

test('schody proste: równe stopnie rosnące od wejścia', () => {
    const s = { x0: 0, z0: 0, x1: 1, z1: 4, shape: 'STRAIGHT', entry: 'S', risers: 17 };
    const treads = stairTreads(s, 3.4);
    assert.equal(treads.length, 16);
    near(treadHeightAt(treads, 0.5, 3.9), 0.2);
    near(treadHeightAt(treads, 0.5, 0.1), 3.2);
    assert.equal(treadHeightAt(treads, 1.5, 2), null);
});

test('schody dwubiegowe zabiegowe wypełniają prostokąt bez nakładania', () => {
    const treads = stairTreads(U, 3.24);
    assert.equal(treads.length, 17);
    near(treads.reduce((s, t) => s + area(t.polygon), 0), 2.3 * 2.77);
    near(treads[0].y, 0.18);
    near(stairLayout(U).going, 0.27);
});

test('skręt w prawo: pierwszy bieg po lewej ręce wchodzącego', () => {
    const treads = stairTreads(U, 3.24); // wejście od N, lewa ręka to większe x
    near(treadHeightAt(treads, 2, 0.1), 0.18);
    near(treadHeightAt(treads, 0.3, 0.1), 17 * 0.18);
    near(treadHeightAt(stairTreads({ ...U, turn: 'LEFT' }, 3.24), 0.3, 0.1), 0.18);
});

test('spocznik to jeden stopień na całą szerokość', () => {
    const treads = stairTreads({ ...U, winders: 0, risers: 16 }, 2.8);
    assert.equal(treads.length, 15);
    near(Math.max(...treads.map(t => area(t.polygon))), 2.3 * 1.15);
});

test('obrys z dwóch kliknięć: pierwsze wskazuje wejście', () => {
    assert.equal(stairFromCorners({ x: 0, z: 4 }, { x: 1, z: 0 }, 'STRAIGHT').entry, 'S');
    assert.equal(stairFromCorners({ x: 0, z: 1 }, { x: 4, z: 0 }, 'STRAIGHT').entry, 'W');
});

// Rysunek: oś Y w górę, skala 1
const seg = (x1, z1, x2, z2) => ({ x1, y1: -z1, x2, y2: -z2 });
const plan = (segments, name = 'A_schody wewn') => recognizeStairs({ layers: [{ name, segments }], scale: 1, cx: 0, cy: 0 });
const flight = (xa, xb, z0, n) => Array.from({ length: n + 1 }, (_, i) => seg(xa, z0 + i * 0.27, xb, z0 + i * 0.27));
const turnZ = 6 * 0.27;
const U_PLAN = [
    ...flight(0, 1.15, 0, 6), ...flight(1.15, 2.3, 0, 6),
    seg(0, turnZ + 1.15, 2.3, turnZ + 1.15),
    ...[36, 72, 108, 144].map(a => a * Math.PI / 180).map(a => {
        const t = Math.min(1.15 / Math.abs(Math.cos(a)), 1.15 / Math.sin(a));
        return seg(1.15, turnZ, 1.15 + Math.cos(a) * t, turnZ + Math.sin(a) * t);
    }),
    seg(0.575, 0, 0, 0.27) // grot strzałki na końcu lewego biegu
];

test('rzut: schody zabiegowe z liczbą stopni i kierunkiem', () => {
    const { stairs, partial } = plan(U_PLAN);
    assert.equal(stairs.length, 1);
    assert.equal(partial, false);
    const [s] = stairs;
    assert.deepEqual([s.shape, s.entry, s.turn, s.winders, s.risers, s.uncertain], ['U', 'N', 'RIGHT', 5, 18, false]);
    near(s.z1, 2.77);
});

test('rzut obrócony o 90° daje te same schody', () => {
    const turned = U_PLAN.map(s => ({ x1: s.y1, y1: -s.x1, x2: s.y2, y2: -s.x2 }));
    const [s] = plan(turned).stairs;
    assert.deepEqual([s.shape, s.turn, s.winders, s.risers], ['U', 'RIGHT', 5, 18]);
});

test('rzut: przecięty bieg nie daje schodów', () => {
    assert.deepEqual(plan(flight(0, 1.15, 0, 5)), { stairs: [], partial: true });
});

test('rzut: długi bieg to schody proste', () => {
    const { stairs } = plan(flight(0, 1, 0, 15));
    assert.deepEqual([stairs[0].shape, stairs[0].risers, stairs[0].uncertain], ['STRAIGHT', 16, true]);
});

test('schody zewnętrzne i inne warstwy są pomijane', () => {
    assert.equal(plan(U_PLAN, 'A_tarasy i schody zewn').stairs.length, 0);
    assert.equal(plan(U_PLAN, 'A_sciany').stairs.length, 0);
});

test('schody L: dwa biegi i narożnik w prostokącie, balustrada od duszy', async () => {
    const { stairTreads, stairLayout, stairRailPosts } = await import('../StandaloneApp/wwwroot/stairs.js');
    for (const winders of [0, 3]) for (const turn of ['LEFT', 'RIGHT']) {
        const s = { x0: 0, z0: 0, x1: 3, z1: 3.2, entry: 'N', shape: 'L', winders, turn, risers: 16 };
        const treads = stairTreads(s, 2.8), layout = stairLayout(s);
        assert.equal(treads.length, 15);
        assert.equal(layout.first + layout.second + (winders || 1), 15);
        for (const t of treads) for (const p of t.polygon) assert.ok(p.x > -1e-9 && p.x < 3 + 1e-9 && p.z > -1e-9 && p.z < 3.2 + 1e-9);
        const area = treads.reduce((sum, t) => sum + Math.abs(t.polygon.reduce((a, p, i) => { const q = t.polygon[(i + 1) % t.polygon.length]; return a + p.x * q.z - q.x * p.z; }, 0) / 2), 0);
        const b = layout.flight;
        assert.ok(Math.abs(area - (3.2 * b + (3 - b) * b)) < 1e-6, 'stopnie pokrywają oba biegi');
        const posts = stairRailPosts(s, 2.8);
        assert.ok(posts.some(p => p.side === 'INNER') && !posts.some(p => p.side === 'N'), 'balustrada od duszy, nie od wejścia');
    }
});

test('schody kręcone: stopnie w kole, słupki na obwodzie', async () => {
    const { stairTreads, stairRailPosts, spiralLayout } = await import('../StandaloneApp/wwwroot/stairs.js');
    const s = { x0: 0, z0: 0, x1: 1.6, z1: 1.6, entry: 'S', shape: 'SPIRAL', turn: 'LEFT', risers: 15 };
    const treads = stairTreads(s, 2.7), { radius, step } = spiralLayout(s);
    assert.equal(treads.length, 14);
    assert.ok(radius === 0.8 && step * 14 >= 2 * Math.PI * 0.75);
    for (const t of treads) for (const p of t.polygon) assert.ok(Math.hypot(p.x - 0.8, p.z - 0.8) <= 0.8 + 1e-9);
    const posts = stairRailPosts(s, 2.7);
    assert.equal(posts.length, 14);
    assert.ok(posts.every(p => p.side === 'ARC' && Math.abs(Math.hypot(p.x - 0.8, p.z - 0.8) - 0.8) < 1e-6));
});

test('wyjście ze schodów na piętrze: bok i zakres ostatniego stopnia', async () => {
    const { stairExit } = await import('../StandaloneApp/wwwroot/stairs.js');
    // Proste, wejście od południa (z1), w górę ku północy
    const straight = stairExit({ x0: 0, z0: 0, x1: 1, z1: 4, entry: 'S', shape: 'STRAIGHT', risers: 16 }, 2.8);
    assert.equal(straight.side, 'N');
    near(straight.from, 0); near(straight.to, 1);
    // Dwubiegowe: wyjście z powrotem od strony wejścia, na połowie szerokości
    const u = stairExit({ x0: 0, z0: 0, x1: 2, z1: 3, entry: 'S', shape: 'U', winders: 0, turn: 'LEFT', risers: 16 }, 2.8);
    assert.equal(u.side, 'S');
    near(u.to - u.from, 1);
    // L: drugi bieg wzdłuż tylnego boku, wyjście w bok
    const l = stairExit({ x0: 0, z0: 0, x1: 3, z1: 3, entry: 'S', shape: 'L', winders: 3, turn: 'LEFT', risers: 16 }, 2.8);
    assert.equal(l.side, 'W');
});

test('balustrada nie zagradza wyjścia ze schodów', async () => {
    const { stairRailPosts } = await import('../StandaloneApp/wwwroot/stairs.js');
    const straight = stairRailPosts({ x0: 0, z0: 0, x1: 1, z1: 3, entry: 'N', shape: 'STRAIGHT', risers: 16 }, 3);
    assert.deepEqual([...new Set(straight.map(p => p.side))].sort(), ['E', 'W']);
    assert.equal(straight.length, 30);
    const l = stairRailPosts({ x0: 0, z0: 0, x1: 3, z1: 3, entry: 'S', shape: 'L', winders: 3, turn: 'LEFT', risers: 16 }, 2.8);
    assert.ok(!l.some(p => p.side === 'W'));
});

const wallAt = (x, z0, z1) => ({ start: { x, z: z0 }, end: { x, z: z1 } });

test('ściana pod drugim biegiem kończy się schodkowo od spodu stopni', () => {
    const cuts = wallCutsUnderStairs([U], 3.24, wallAt(0.9, 0.05, 1.6));
    near(cuts[0].from, 0);
    near(cuts[0].top, 2.70);
    near(cuts.at(-1).to, 1.55);
    near(cuts.at(-1).top, 1.80);
    assert.equal(cuts.length, 6);
});

test('pod pierwszymi stopniami ściana schodzi do podłogi', () => {
    near(wallCutsUnderStairs([U], 3.24, wallAt(1.8, 0.05, 0.2))[0].top, 0);
});

test('ściana obok schodów, także licująca z ich brzegiem, zostaje cała', () => {
    assert.deepEqual(wallCutsUnderStairs([U], 3.24, wallAt(-0.12, 0, 2.7)), []);
    assert.deepEqual(wallCutsUnderStairs([U], 3.24, wallAt(0, 0, 2.7)), []);
});

test('ściana między biegami sięga pod wyższy z nich', () => {
    near(wallCutsUnderStairs([U], 3.24, wallAt(1.15, 0.05, 0.2))[0].top, 2.70);
});

test('schody ażurowe obcinają ścianę tuż pod stopniem', () => {
    near(wallCutsUnderStairs([{ ...U, open: true }], 3.24, wallAt(0.9, 0.05, 0.2))[0].top, 3.01);
});

test('wierzch ściany obniża się tylko pod schodami, także w wystającym narożniku', () => {
    const top = [{ t0: -0.02, t1: 1, front: [2.75, 2.75], back: [2.75, 2.75], roofed: false }];
    const out = underStairs(top, [{ from: 0, to: 1, top: 1.8 }], 4);
    assert.equal(out.length, 2);
    near(out[0].t0, -0.02);
    near(out[0].t1, 0.25);
    assert.deepEqual([out[0].front, out[0].back, out[0].roofed], [[1.8, 1.8], [1.8, 1.8], true]);
    assert.deepEqual([out[1].front, out[1].roofed], [[2.75, 2.75], false]);
});
