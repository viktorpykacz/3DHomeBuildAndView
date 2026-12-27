// Uruchomienie z katalogu głównego: node --test "tests/*.test.mjs"
import test from 'node:test';
import assert from 'node:assert/strict';
import {
    FENCE_TYPES,
    GATE_TYPES,
    fenceLayout,
    fenceParts,
    fenceReport,
    fenceSymbol,
    gateLeaves, changeGate, gateSpot, gateSupplyPoint
} from '../StandaloneApp/wwwroot/fence.js';

const FENCE_MATS = new Set(['post', 'infill', 'plinth', 'wall', 'mesh']);
const LEAF_MATS = new Set(['post', 'infill', 'mesh']);

const pts = (...list) => list.map(([x, z]) => ({ x, z }));
const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const near = (a, b, tol = 1e-6, msg = '') =>
    assert.ok(Math.abs(a - b) <= tol, `${msg ? `${msg}: ` : ''}${a} != ${b} (tol ${tol})`);
const isClosedPoly = poly =>
    Array.isArray(poly) && poly.length >= 4 && poly[0][0] === poly.at(-1)[0] && poly[0][1] === poly.at(-1)[1];

test('prosty płot [(0,0), (10,0)] typu PANEL: długość 10, 5 słupków co 2.5 m i jeden odcinek', () => {
    const layout = fenceLayout({ points: pts([0, 0], [10, 0]), type: 'PANEL' });
    assert.equal(layout.error, null);
    near(layout.length, 10);
    assert.equal(layout.runs.length, 1);
    assert.deepEqual(layout.runs[0], { a: [0, 0], b: [10, 0], length: 10 });
    assert.equal(layout.posts.length, 5);
    assert.deepEqual(layout.posts, [[0, 0], [2.5, 0], [5, 0], [7.5, 0], [10, 0]]);
});

test('prostokąt 20 × 30 closed: długość 100, narożniki dokładnie raz, odstępy <= spacing', () => {
    const corners = [[0, 0], [20, 0], [20, 30], [0, 30]];
    for (const [type, def] of Object.entries(FENCE_TYPES)) {
        const layout = fenceLayout({ points: pts(...corners), closed: true, type });
        assert.equal(layout.error, null);
        near(layout.length, 100);
        assert.equal(layout.runs.length, 4);

        for (const corner of corners) {
            const matches = layout.posts.filter(p => dist(p, corner) < 1e-6);
            assert.equal(matches.length, 1, `narożnik ${corner} dla ${type} powinien wystąpić dokładnie raz`);
        }

        for (let i = 0; i < layout.posts.length; i++) {
            const a = layout.posts[i];
            const b = layout.posts[(i + 1) % layout.posts.length];
            const d = dist(a, b);
            assert.ok(d <= def.spacing + 1e-6, `odstęp ${d} > ${def.spacing} dla ${type}`);
            assert.ok(d >= 0.05, `słupki bliższe niż 0.05 m: ${d}`);
        }
    }
});

test('furtka at: 5 na płocie 10 m: długość 9, dwa odcinki, słupki na 4.5 i 5.5, zestawienie 1 furtka i 0 bram', () => {
    const fence = {
        points: pts([0, 0], [10, 0]),
        type: 'PANEL',
        gates: [{ id: 'w1', kind: 'WICKET', side: 0, at: 5 }]
    };
    const layout = fenceLayout(fence);
    assert.equal(layout.error, null);
    near(layout.length, 9);
    assert.equal(layout.runs.length, 2);
    near(layout.runs[0].length, 4.5);
    near(layout.runs[1].length, 4.5);
    assert.ok(layout.posts.some(p => dist(p, [4.5, 0]) < 1e-6), 'brak słupka na 4.5');
    assert.ok(layout.posts.some(p => dist(p, [5.5, 0]) < 1e-6), 'brak słupka na 5.5');
    assert.equal(layout.gates.length, 1);
    assert.deepEqual(layout.rejected, []);

    const report = fenceReport([fence]);
    near(report.length, 9);
    assert.equal(report.posts, layout.posts.length);
    assert.equal(report.wickets, 1);
    assert.equal(report.gates, 0);
});

test('brama przesuwna 4 m na boku 10 m przy at: 3: bez flip odrzucona, z flip przyjęta i zone za końcem b', () => {
    const withoutFlip = fenceLayout({
        points: pts([0, 0], [10, 0]),
        type: 'PANEL',
        gates: [{ id: 's1', kind: 'SLIDING', side: 0, at: 3, width: 4 }]
    });
    assert.equal(withoutFlip.gates.length, 0);
    assert.deepEqual(withoutFlip.rejected, ['s1']);
    near(withoutFlip.length, 10);

    const withFlip = fenceLayout({
        points: pts([0, 0], [10, 0]),
        type: 'PANEL',
        gates: [{ id: 's2', kind: 'SLIDING', side: 0, at: 3, width: 4, flip: true }]
    });
    assert.equal(withFlip.gates.length, 1);
    assert.deepEqual(withFlip.rejected, []);
    near(withFlip.length, 6);

    const [gate] = withFlip.gates;
    assert.deepEqual(gate.a, [1, 0]);
    assert.deepEqual(gate.b, [5, 0]);
    assert.ok(isClosedPoly(gate.zone));
    const xs = gate.zone.map(p => p[0]);
    const zs = gate.zone.map(p => p[1]);
    near(Math.min(...xs), 5, 1e-6, 'początek zone na końcu b');
    near(Math.max(...xs), 9, 1e-6, 'koniec zone mieści się na boku 10 m');
    near(Math.min(...zs), -0.1, 1e-6, 'grubość zone -0.1');
    near(Math.max(...zs), 0.1, 1e-6, 'grubość zone +0.1');
});

test('odrzucone bramy: wychodząca poza bok, za blisko narożnika, nieistniejący bok i nakładające się bramy', () => {
    const layout = fenceLayout({
        points: pts([0, 0], [12, 0]),
        type: 'PANEL',
        gates: [
            { id: 'poza', kind: 'SWING', side: 0, at: 1.5, width: 4 },
            { id: 'naroznik', kind: 'WICKET', side: 0, at: 0.55, width: 1 },
            { id: 'zly_bok', kind: 'WICKET', side: 2, at: 3, width: 1 },
            { id: 'ok1', kind: 'SWING', side: 0, at: 5, width: 4 },
            { id: 'naklada', kind: 'WICKET', side: 0, at: 6.8, width: 1 },
            { id: 'ok2', kind: 'WICKET', side: 0, at: 7.53, width: 1 }
        ]
    });

    assert.deepEqual(layout.gates.map(g => g.id), ['ok1', 'ok2']);
    assert.deepEqual(layout.rejected, ['poza', 'naroznik', 'zly_bok', 'naklada']);
});

test('łączenie słupków bliższych niż 0.05 m pomiędzy sąsiednimi bramami', () => {
    const layout = fenceLayout({
        points: pts([0, 0], [12, 0]),
        type: 'PANEL',
        gates: [
            { id: 'g1', kind: 'SWING', side: 0, at: 4, width: 4 },
            { id: 'g2', kind: 'WICKET', side: 0, at: 6.53, width: 1 }
        ]
    });
    assert.deepEqual(layout.gates.map(g => g.id), ['g1', 'g2']);
    for (let i = 0; i < layout.posts.length; i++) {
        for (let j = i + 1; j < layout.posts.length; j++) {
            assert.ok(dist(layout.posts[i], layout.posts[j]) >= 0.05, 'słupki bliższe niż 0.05 m nie zostały połączone');
        }
    }
});

test('fenceParts dla każdego typu: skończone liczby, dodatnie wymiary, dozwolone materiały, czysty otwór bramy i wysokość <= height + 0.1', () => {
    for (const [type, def] of Object.entries(FENCE_TYPES)) {
        const fence = {
            points: pts([0, 0], [12, 0], [12, 8]),
            type,
            gates: [
                { id: 'g1', kind: 'SWING', side: 0, at: 6, width: 4 },
                { id: 'w1', kind: 'WICKET', side: 1, at: 4, width: 1 }
            ]
        };
        const layout = fenceLayout(fence);
        const parts = fenceParts(fence);
        assert.ok(parts.length > 0, `brak brył dla ${type}`);

        for (const p of parts) {
            assert.equal(p.shape, 'box');
            assert.ok(FENCE_MATS.has(p.mat), `niedozwolony materiał ${p.mat} dla ${type}`);
            assert.ok([p.x, p.y, p.z, p.w, p.h, p.d, p.angle].every(Number.isFinite), `nieskończona liczba w bryle dla ${type}`);
            assert.ok(p.w > 0 && p.h > 0 && p.d > 0, `niedodatni wymiar w bryle dla ${type}`);
            assert.ok(p.y >= -1e-9, `spód poniżej terenu dla ${type}`);
            assert.ok(p.y + p.h <= def.height + 0.1 + 1e-6, `wierzch ${p.y + p.h} > ${def.height + 0.1} dla ${type}`);

            for (const g of layout.gates) {
                const dx = p.x - g.center[0];
                const dz = p.z - g.center[1];
                const along = Math.abs(dx * g.dir[0] + dz * g.dir[1]);
                const across = Math.abs(dx * g.normal[0] + dz * g.normal[1]);
                const onGateSegment = across < 0.25;
                if (onGateSegment) {
                    assert.ok(
                        along > g.width / 2 + 1e-6 && along >= g.width / 2 + p.w / 2 - 1e-6,
                        `bryła (${p.mat}, x=${p.x}, z=${p.z}, w=${p.w}) wchodzi w otwór bramy ${g.id} dla ${type}`
                    );
                }
            }
        }

        if (def.plinth > 0) {
            assert.ok(parts.some(p => p.mat === 'plinth' && Math.abs(p.h - def.plinth) < 1e-6));
        } else {
            assert.ok(!parts.some(p => p.mat === 'plinth'));
        }
        if (type === 'MESH') assert.ok(parts.some(p => p.mat === 'mesh'));
        if (type === 'WALL') {
            assert.ok(parts.every(p => p.mat === 'wall'));
            assert.ok(parts.some(p => Math.abs(p.h - (def.height + 0.1)) < 1e-6));
        }
        if (type === 'PICKET') {
            const pickets = parts.filter(p => p.mat === 'infill' && Math.abs(p.w - 0.08) < 1e-6);
            assert.ok(pickets.length >= 10, 'za mało sztachet w płocie PICKET');
        }
    }
});

test('płot ukośny [(0,0), (3,4)]: angle każdej bryły równy Math.atan2(-4/5, 3/5)', () => {
    const expected = Math.atan2(-4 / 5, 3 / 5);
    for (const type of Object.keys(FENCE_TYPES)) {
        const parts = fenceParts({ points: pts([0, 0], [3, 4]), type });
        assert.ok(parts.length > 0);
        for (const p of parts) {
            near(p.angle, expected, 1e-12, `kąt bryły dla ${type}`);
        }
    }
});

test('gateLeaves: SWING dwa skrzydła o przeciwnych turn, WICKET jedno, SLIDING slide = -width i pokrycie otworu', () => {
    const fence = {
        points: pts([0, 0], [20, 0]),
        type: 'PANEL',
        gates: [
            { id: 'sw', kind: 'SWING', side: 0, at: 3, width: 4 },
            { id: 'wk', kind: 'WICKET', side: 0, at: 7, width: 1 },
            { id: 'sl', kind: 'SLIDING', side: 0, at: 15, width: 4 }
        ]
    };
    const { gates } = fenceLayout(fence);
    const [swing, wicket, sliding] = gates;

    const swingLeaves = gateLeaves(swing, fence);
    assert.equal(swingLeaves.length, 2);
    near(swingLeaves[0].turn, Math.PI / 2);
    near(swingLeaves[1].turn, -Math.PI / 2);
    assert.equal(swingLeaves[0].turn, -swingLeaves[1].turn);
    assert.equal(swingLeaves[0].slide, 0);
    assert.equal(swingLeaves[1].slide, 0);
    assert.deepEqual(swingLeaves[0].pivot, [-2, 0]);
    assert.deepEqual(swingLeaves[1].pivot, [2, 0]);

    const swingFlipped = gateLeaves({ ...swing, flip: true }, fence);
    near(swingFlipped[0].turn, -Math.PI / 2);
    near(swingFlipped[1].turn, Math.PI / 2);

    const wicketLeaves = gateLeaves(wicket, fence);
    assert.equal(wicketLeaves.length, 1);
    near(wicketLeaves[0].turn, Math.PI / 2);
    assert.equal(wicketLeaves[0].slide, 0);
    assert.deepEqual(wicketLeaves[0].pivot, [-0.5, 0]);
    near(gateLeaves({ ...wicket, flip: true }, fence)[0].turn, -Math.PI / 2);

    const slidingLeaves = gateLeaves(sliding, fence);
    assert.equal(slidingLeaves.length, 1);
    assert.equal(slidingLeaves[0].turn, 0);
    near(slidingLeaves[0].slide, -sliding.width);
    assert.deepEqual(slidingLeaves[0].pivot, [0, 0]);
    near(gateLeaves({ ...sliding, flip: true }, fence)[0].slide, sliding.width);

    for (const g of gates) {
        for (const type of Object.keys(FENCE_TYPES)) {
            const leaves = gateLeaves(g, { ...fence, type, height: 1.9 });
            const worldSpans = leaves.map(leaf => {
                for (const p of leaf.parts) {
                    assert.equal(p.shape, 'box');
                    assert.equal('angle' in p, false, 'bryła skrzydła nie powinna mieć pola angle');
                    assert.ok(LEAF_MATS.has(p.mat), `niedozwolony materiał skrzydła ${p.mat}`);
                    assert.ok([p.x, p.y, p.z, p.w, p.h, p.d].every(Number.isFinite));
                    assert.ok(p.w > 0 && p.h > 0 && p.d > 0);
                }
                assert.ok(leaf.parts.some(p => p.mat === 'post'), 'brak ramy post w skrzydle');
                const expectedFill = type === 'MESH' ? 'mesh' : 'infill';
                assert.ok(leaf.parts.some(p => p.mat === expectedFill), `brak wypełnienia ${expectedFill}`);
                const topY = Math.max(...leaf.parts.map(p => p.y + p.h));
                near(topY, type === 'WALL' ? 1.6 : 1.9, 1e-6, `wysokość skrzydła dla ${type}`);

                const minX = Math.min(...leaf.parts.map(p => leaf.pivot[0] + p.x - p.w / 2));
                const maxX = Math.max(...leaf.parts.map(p => leaf.pivot[0] + p.x + p.w / 2));
                return { minX, maxX, span: maxX - minX };
            });

            const leftEdge = Math.min(...worldSpans.map(s => s.minX));
            const rightEdge = Math.max(...worldSpans.map(s => s.maxX));
            const covered = worldSpans.reduce((s, l) => s + l.span, 0);
            near(leftEdge, -g.width / 2 + 0.02, 1e-6, 'lewy skraj otworu ze szczeliną');
            near(rightEdge, g.width / 2 - 0.02, 1e-6, 'prawy skraj otworu ze szczeliną');
            const expectedGaps = g.kind === 'SWING' ? 0.06 : 0.04;
            near(covered, g.width - expectedGaps, 1e-6, 'łączna szerokość skrzydeł');
        }
    }
});

test('fenceSymbol: skończone punkty, zones tylko dla bram przesuwnych, swings 2 dla skrzydłowych i 1 dla furtek', () => {
    const fence = {
        points: pts([0, 0], [22, 0]),
        type: 'MESH',
        gates: [
            { id: 'sw', kind: 'SWING', side: 0, at: 3, width: 4 },
            { id: 'wk', kind: 'WICKET', side: 0, at: 7, width: 1 },
            { id: 'sl', kind: 'SLIDING', side: 0, at: 16, width: 4 }
        ]
    };
    const sym = fenceSymbol(fence);
    assert.equal(sym.zones.length, 1);
    assert.equal(sym.swings.length, 3);
    assert.ok(sym.lines.length >= 3);
    assert.ok(sym.posts.length >= 6);

    for (const group of [sym.lines, sym.posts, sym.swings, sym.zones]) {
        for (const poly of group) {
            assert.ok(Array.isArray(poly) && poly.length >= 2);
            for (const [x, z] of poly) {
                assert.ok(Number.isFinite(x) && Number.isFinite(z));
            }
        }
    }

    for (const postPoly of sym.posts) {
        assert.equal(postPoly.length, 5);
        assert.ok(isClosedPoly(postPoly));
        near(dist(postPoly[0], postPoly[1]), 0.08, 1e-6, 'minimalny bok słupka 0.08 dla MESH (post=0.05)');
    }

    for (const arc of sym.swings) {
        assert.equal(arc.length, 8, 'łuk otwierania powinien mieć 8 punktów');
    }
    // Pierwsze dwa łuki to SWING (at: 3, width: 4 -> a=[1,0], center=[3,0], b=[5,0]), trzeci to WICKET (at: 7, width: 1 -> a=[6.5,0], b=[7.5,0])
    assert.deepEqual(sym.swings[0][0], [3, 0]);
    near(sym.swings[0][7][0], 1, 1e-6);
    near(sym.swings[0][7][1], 2, 1e-6);
    assert.deepEqual(sym.swings[1][0], [3, 0]);
    near(sym.swings[1][7][0], 5, 1e-6);
    near(sym.swings[1][7][1], 2, 1e-6);
    assert.deepEqual(sym.swings[2][0], [7.5, 0]);
    near(sym.swings[2][7][0], 6.5, 1e-6);
    near(sym.swings[2][7][1], 1, 1e-6);

    const symOnlyWicket = fenceSymbol({
        points: pts([0, 0], [6, 0]),
        gates: [{ id: 'w', kind: 'WICKET', side: 0, at: 3 }]
    });
    assert.equal(symOnlyWicket.zones.length, 0);
    assert.equal(symOnlyWicket.swings.length, 1);

    const symOnlySwing = fenceSymbol({
        points: pts([0, 0], [8, 0]),
        gates: [{ id: 's', kind: 'SWING', side: 0, at: 4 }]
    });
    assert.equal(symOnlySwing.zones.length, 0);
    assert.equal(symOnlySwing.swings.length, 2);
});

test('opcjonalne height, spacing, plinth=0 oraz strefy zone dla SWING i WICKET z flip', () => {
    const custom = {
        points: pts([0, 0], [6, 0]),
        type: 'PANEL',
        height: 1.8,
        spacing: 3.0,
        plinth: 0
    };
    const layout = fenceLayout(custom);
    assert.equal(layout.posts.length, 3);
    const parts = fenceParts(custom);
    assert.ok(!parts.some(p => p.mat === 'plinth'), 'plinth: 0 nie powinien tworzyć podmurówki');
    const infills = parts.filter(p => p.mat === 'infill');
    assert.equal(infills.length, 2);
    near(infills[0].y, 0);
    near(infills[0].h, 1.75);

    const withGates = fenceLayout({
        points: pts([0, 0], [14, 0]),
        gates: [
            { id: 'sw', kind: 'SWING', side: 0, at: 4, width: 4, flip: true },
            { id: 'wk', kind: 'WICKET', side: 0, at: 10, width: 1, flip: false }
        ]
    });
    const [sw, wk] = withGates.gates;
    assert.ok(isClosedPoly(sw.zone));
    near(Math.min(...sw.zone.map(p => p[1])), -2, 1e-6, 'SWING z flip otwiera się w -normal na głębokość width/2');
    near(Math.max(...sw.zone.map(p => p[1])), 0, 1e-6);
    assert.ok(isClosedPoly(wk.zone));
    near(Math.min(...wk.zone.map(p => p[1])), 0, 1e-6);
    near(Math.max(...wk.zone.map(p => p[1])), 1, 1e-6, 'WICKET bez flip otwiera się w +normal na głębokość width');
});

test('złe dane (1 punkt, closed z 2 punktami, odcinek 0.05 m): niepusty error i pominięcie w fenceReport', () => {
    const invalidFences = [
        { points: pts([0, 0]) },
        { points: pts([0, 0], [5, 0]), closed: true },
        { points: pts([0, 0], [0.05, 0]) },
        { points: pts([0, 0], [5, 0], [5, 0.05]) }
    ];

    for (const bad of invalidFences) {
        const layout = fenceLayout(bad);
        assert.equal(typeof layout.error, 'string');
        assert.ok(layout.error.length > 0);
        assert.equal(layout.length, 0);
        assert.deepEqual(layout.runs, []);
        assert.deepEqual(layout.posts, []);
        assert.deepEqual(layout.gates, []);
        assert.deepEqual(layout.rejected, []);
        assert.deepEqual(fenceParts(bad), []);
        assert.deepEqual(fenceSymbol(bad), { lines: [], posts: [], swings: [], zones: [] });
    }

    const valid = {
        points: pts([0, 0], [10, 0]),
        type: 'PANEL',
        gates: [
            { id: 'g1', kind: 'SWING', side: 0, at: 3, width: 4 },
            { id: 'w1', kind: 'WICKET', side: 0, at: 8, width: 1 }
        ]
    };
    const report = fenceReport([...invalidFences, valid]);
    near(report.length, 5);
    assert.equal(report.gates, 1);
    assert.equal(report.wickets, 1);
    assert.ok(report.posts >= 4);
    assert.equal(GATE_TYPES.SLIDING.width, 4.0);
});

const gated = gates => ({ points: pts([0, 0], [20, 0], [20, 10]), type: 'PANEL', gates });
const wicket = { id: 'w1', kind: 'WICKET', side: 0, at: 8 };

test('changeGate: szerokość zmienia się wokół tego samego środka, a za szeroka zostawia płot bez zmian', () => {
    const fence = gated([wicket]);
    const wider = changeGate(fence, 'w1', { width: 1.4 });
    assert.equal(wider.gate.width, 1.4);
    assert.equal(wider.gate.at, 8);
    near(wider.placed.a[0], 7.3);
    assert.deepEqual(wider.gates, [wider.gate]);
    assert.match(changeGate(fence, 'w1', { width: 30 }).error, /nie mieści/);
    assert.equal(fence.gates[0].width, undefined);
});

test('changeGate: edge to odległość od początku boku do krawędzi bramy', () => {
    assert.equal(changeGate(gated([wicket]), 'w1', { edge: 2 }).gate.at, 2.5);
});

test('changeGate: furtka zmieniona w bramę dostaje jej szerokość, skrzydłowa w przesuwną zachowuje własną', () => {
    assert.equal(changeGate(gated([wicket]), 'w1', { kind: 'SWING' }).placed.width, 4);
    const swing = { id: 'g1', kind: 'SWING', side: 0, at: 10, width: 3 };
    assert.equal(changeGate(gated([swing]), 'g1', { kind: 'SLIDING' }).placed.width, 3);
    assert.equal(changeGate(gated([{ ...swing, width: 3 }]), 'g1', { kind: 'WICKET' }).placed.width, 1);
});

test('changeGate: przesuwna bez miejsca na odjazd zmienia kierunek sama, ale nie wbrew wyborowi', () => {
    const fence = gated([{ id: 'g1', kind: 'SLIDING', side: 0, at: 10 }]);
    const moved = changeGate(fence, 'g1', { at: 3 });
    assert.equal(moved.gate.flip, true);
    assert.match(changeGate(gated([moved.gate]), 'g1', { flip: false }).error, /nie mieści/);
});

test('gateSpot: najbliższy bok i miejsce co 5 cm, przycięte do boku; daleko od płotu nic', () => {
    const fence = gated([wicket]);
    assert.deepEqual(gateSpot(fence, 'w1', 12.02, 0.4), { side: 0, at: 12 });
    assert.deepEqual(gateSpot(fence, 'w1', 19.9, -0.2), { side: 0, at: 19.4 });
    assert.deepEqual(gateSpot(fence, 'w1', 20.3, 5), { side: 1, at: 5 });
    assert.equal(gateSpot(fence, 'w1', 10, 5), null);
});

test('gateSupplyPoint: za bramą po stronie otwierania, przy przesuwnej po stronie odjazdu', () => {
    const at = gate => gateSupplyPoint(fenceLayout(gated([gate])).gates[0]);
    const swing = at({ id: 'g1', kind: 'SWING', side: 0, at: 10 });
    near(swing[0], 12.3); near(swing[1], 0.35);
    const sliding = at({ id: 'g1', kind: 'SLIDING', side: 0, at: 10 });
    near(sliding[0], 7.4); near(sliding[1], 0.35);
});

test('changeGate: nie wsuwa bramy w sąsiednią, także tę zapisaną później na liście', () => {
    const fence = gated([wicket, { id: 'g2', kind: 'SWING', side: 0, at: 13 }]);
    assert.match(changeGate(fence, 'w1', { at: 12 }).error, /nie mieści/);
    assert.match(changeGate(fence, 'w1', { kind: 'SWING', at: 10 }).error, /nie mieści/);
});
