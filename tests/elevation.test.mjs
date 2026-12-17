import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FROM_SIDES, SIDES, compassIndex, cornerViews, elevationSides } from '../StandaloneApp/wwwroot/elevation.js';
import { sectionFrame, toSection } from '../StandaloneApp/wwwroot/section.js';

const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} ≠ ${b}`);
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a, b) => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const norm = v => {
    const len = Math.hypot(v.x, v.y, v.z);
    return { x: v.x / len, y: v.y / len, z: v.z / len };
};

test('compassIndex wskazuje najbliższy z ośmiu kierunków świata', () => {
    assert.equal(SIDES.length, 8);
    assert.equal(FROM_SIDES.length, 8);
    assert.equal(compassIndex({ x: 0, z: -1 }, 0), 0);
    assert.equal(compassIndex({ x: 1, z: 0 }, 0), 2);
    assert.equal(compassIndex({ x: 0, z: 1 }, 0), 4);
    assert.equal(compassIndex({ x: -1, z: 0 }, 0), 6);
    assert.equal(compassIndex({ x: 1, z: 0 }, 90), 0);
    assert.equal(compassIndex({ x: 0, z: 1 }, 30), 3);
    assert.equal(compassIndex({ x: 1, z: -1 }, 30), 0);
});

test('elevationSides bez północy ustawia cztery linie odsunięte o margines i zwrócone na dom', () => {
    const box = { x0: -5, x1: 7, z0: -4, z1: 6 };
    const corners = [
        { x: box.x0, z: box.z0 }, { x: box.x1, z: box.z0 },
        { x: box.x1, z: box.z1 }, { x: box.x0, z: box.z1 }
    ];
    const sides = elevationSides(box, null, 1);
    assert.deepEqual(sides.map(s => s.id), ['FRONT', 'RIGHT', 'BACK', 'LEFT']);
    assert.deepEqual(sides.map(s => s.title), ['Elewacja przednia', 'Elewacja prawa', 'Elewacja tylna', 'Elewacja lewa']);
    assert.deepEqual(sides.map(s => s.file), ['elewacja przednia', 'elewacja prawa', 'elewacja tylna', 'elewacja lewa']);

    assert.ok(sides[0].section.a.x < sides[0].section.b.x);
    assert.ok(sides[1].section.a.z > sides[1].section.b.z);
    assert.ok(sides[2].section.a.x > sides[2].section.b.x);
    assert.ok(sides[3].section.a.z < sides[3].section.b.z);

    for (const side of sides) {
        const frame = sectionFrame(side.section);
        near(frame.look.x, -side.normal.x, 1e-9);
        near(frame.look.z, -side.normal.z, 1e-9);
        const expectedLen = side.normal.z !== 0 ? box.x1 - box.x0 : box.z1 - box.z0;
        near(frame.length, expectedLen, 1e-9);

        const projected = corners.map(p => toSection(frame, p));
        for (const p of projected) {
            assert.ok(p.depth > 0, `depth=${p.depth} dla ${side.id}`);
            assert.ok(p.u >= -1e-9 && p.u <= frame.length + 1e-9);
        }
        near(Math.min(...projected.map(p => p.depth)), 1, 1e-9);
        near(Math.min(...projected.map(p => p.u)), 0, 1e-9);
        near(Math.max(...projected.map(p => p.u)), expectedLen, 1e-9);
    }
});

test('elevationSides z ustawioną północą nazywa elewacje stronami świata', () => {
    const box = { x0: -5, x1: 7, z0: -4, z1: 6 };
    assert.deepEqual(elevationSides(box, 0).map(s => s.title), [
        'Elewacja południowa', 'Elewacja wschodnia', 'Elewacja północna', 'Elewacja zachodnia'
    ]);
    assert.equal(elevationSides(box, 0)[0].file, 'elewacja południowa');
    assert.equal(elevationSides(box, 180)[0].title, 'Elewacja północna');
    assert.equal(elevationSides(box, 45)[0].title, 'Elewacja południowo-wschodnia');
});

test('cornerViews ustawia cztery kamery narożne w minimalnej odległości mieszczącej cały dom', () => {
    const box = { x0: -5, x1: 7, z0: -4, z1: 6 };
    const opts = { y0: -0.3, y1: 8.2, north: null, fov: 35, aspect: 1.4, pitch: 22, margin: 1.1 };
    const views = cornerViews(box, opts);

    assert.deepEqual(views.map(v => v.id), ['FRONT_LEFT', 'FRONT_RIGHT', 'BACK_RIGHT', 'BACK_LEFT']);
    assert.deepEqual(views.map(v => v.title), [
        'Widok z przodu z lewej', 'Widok z przodu z prawej', 'Widok z tyłu z prawej', 'Widok z tyłu z lewej'
    ]);

    const frontRight = views[1];
    assert.ok(frontRight.position.x > frontRight.target.x);
    assert.ok(frontRight.position.z > frontRight.target.z);

    const corners = [box.x0, box.x1].flatMap(x => [opts.y0, opts.y1].flatMap(y => [box.z0, box.z1].map(z => ({ x, y, z }))));
    const tanV = Math.tan(opts.fov * Math.PI / 360);
    const tanH = tanV * opts.aspect;

    for (const view of views) {
        assert.equal(view.fov, opts.fov);
        assert.equal(view.aspect, opts.aspect);
        near(view.target.x, 1);
        near(view.target.y, 3.95);
        near(view.target.z, 1);

        const dx = view.position.x - view.target.x;
        const dy = view.position.y - view.target.y;
        const dz = view.position.z - view.target.z;
        near(Math.abs(dx), Math.abs(dz), 1e-6);
        near(Math.atan2(dy, Math.hypot(dx, dz)) * 180 / Math.PI, opts.pitch, 1e-6);

        const forward = norm({ x: -dx, y: -dy, z: -dz });
        const right = norm(cross(forward, { x: 0, y: 1, z: 0 }));
        const up = cross(right, forward);

        let onMarginBorder = false;
        for (const p of corners) {
            const rel = { x: p.x - view.position.x, y: p.y - view.position.y, z: p.z - view.position.z };
            const r = dot(rel, right), u = dot(rel, up), f = dot(rel, forward);
            assert.ok(f > 0);
            const rx = Math.abs(r) / f, ry = Math.abs(u) / f;
            assert.ok(rx <= tanH + 1e-9);
            assert.ok(ry <= tanV + 1e-9);
            assert.ok(rx <= tanH / opts.margin + 1e-9);
            assert.ok(ry <= tanV / opts.margin + 1e-9);
            if (Math.abs(rx - tanH / opts.margin) < 1e-6 || Math.abs(ry - tanV / opts.margin) < 1e-6) onMarginBorder = true;
        }
        assert.ok(onMarginBorder, `Brak narożnika na granicy kadru dla ${view.id}`);
    }

    // Wysoki wąski budynek: odległość ograniczona pionowym kątem kadru
    const tallViews = cornerViews({ x0: -1, x1: 1, z0: -1, z1: 1 }, { y0: 0, y1: 12, fov: 35, aspect: 1.4, pitch: 22, margin: 1.1 });
    const tall = tallViews[1];
    const fwd = norm({ x: tall.target.x - tall.position.x, y: tall.target.y - tall.position.y, z: tall.target.z - tall.position.z });
    const rgt = norm(cross(fwd, { x: 0, y: 1, z: 0 }));
    const upV = cross(rgt, fwd);
    const tallCorners = [-1, 1].flatMap(x => [0, 12].flatMap(y => [-1, 1].map(z => ({ x, y, z }))));
    const maxRy = Math.max(...tallCorners.map(p => {
        const rel = { x: p.x - tall.position.x, y: p.y - tall.position.y, z: p.z - tall.position.z };
        return Math.abs(dot(rel, upV)) / dot(rel, fwd);
    }));
    near(maxRy, tanV / 1.1, 1e-6);

    const withNorth = cornerViews(box, { ...opts, north: 0 });
    assert.equal(withNorth[1].title, 'Widok od południowego wschodu');
    assert.deepEqual(withNorth.map(v => v.title), [
        'Widok od południowego zachodu',
        'Widok od południowego wschodu',
        'Widok od północnego wschodu',
        'Widok od północnego zachodu'
    ]);
});
