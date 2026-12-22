import test from 'node:test';
import assert from 'node:assert/strict';
import { flightPath, frameTimes, orbitPath, unwrapAngle } from '../StandaloneApp/wwwroot/flythrough.js';

function distToSegment(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
    const lenSq = dx * dx + dy * dy + dz * dz;
    if (lenSq === 0) return Math.hypot(p.x - a.x, p.y - a.y, p.z - a.z);
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy + (p.z - a.z) * dz) / lenSq));
    return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy), p.z - (a.z + t * dz));
}

function distToPolyline(p, pts) {
    let best = Infinity;
    for (let i = 0; i < pts.length - 1; i++) {
        best = Math.min(best, distToSegment(p, pts[i], pts[i + 1]));
    }
    return best;
}

test('unwrapAngle: 3 -> -3 daje około 3,283, a różnica nigdy nie przekracza π', () => {
    const unwrapped = unwrapAngle(3, -3);
    assert.ok(Math.abs(unwrapped - (-3 + 2 * Math.PI)) < 1e-12);
    assert.ok(Math.abs(unwrapped - 3.283185) < 1e-5);

    const angles = [-25, -10, -2 * Math.PI, -Math.PI - 0.1, -Math.PI, -3, -1.5, -0.2, 0, 0.4, 1.7, 3, Math.PI, Math.PI + 0.1, 7, 19.5];
    for (const from of angles) {
        for (const to of angles) {
            const res = unwrapAngle(from, to);
            const diff = Math.abs(res - from);
            assert.ok(diff <= Math.PI + 1e-12, `różnica ${diff} > π dla (${from}, ${to})`);
            const turns = (res - to) / (2 * Math.PI);
            assert.ok(Math.abs(turns - Math.round(turns)) < 1e-9, 'kąt różni się o wielokrotność 2π');
        }
    }
});

test('dwa miejsca: początek, koniec, środek w połowie oraz łagodny start i koniec z postojem hold', () => {
    const a = { x: 1, y: 1.6, z: 2, yaw: 0.2, pitch: -0.1 };
    const b = { x: 5, y: 2.4, z: -2, yaw: 1.0, pitch: 0.3 };
    const path = flightPath([a, b], { speed: 1.2, turnSpeed: 0.9, hold: 0.5 });

    assert.deepEqual(path.at(0), a);
    assert.deepEqual(path.at(-5), a);
    assert.deepEqual(path.at(0.5), a);
    assert.deepEqual(path.at(path.duration), b);
    assert.deepEqual(path.at(path.duration + 10), b);
    assert.deepEqual(path.at(path.duration - 0.5), b);

    const mid = path.at(path.duration / 2);
    assert.ok(Math.abs(mid.x - 3) < 1e-9);
    assert.ok(Math.abs(mid.y - 2.0) < 1e-9);
    assert.ok(Math.abs(mid.z - 0) < 1e-9);
    assert.ok(Math.abs(mid.yaw - 0.6) < 1e-9);
    assert.ok(Math.abs(mid.pitch - 0.1) < 1e-9);

    const dt = 1 / 30;
    const pStart = path.at(0.5 + dt);
    const pMid1 = path.at(path.duration / 2 - dt / 2), pMid2 = path.at(path.duration / 2 + dt / 2);
    const stepStart = Math.hypot(pStart.x - a.x, pStart.y - a.y, pStart.z - a.z);
    const stepMid = Math.hypot(pMid2.x - pMid1.x, pMid2.y - pMid1.y, pMid2.z - pMid1.z);
    assert.ok(stepStart > 0 && stepStart < stepMid * 0.3, 'prędkość rośnie łagodnie od zera');
});

test('trzy miejsca pod kątem prostym: tor nie odchodzi od łamanej dalej niż 0,3 m', () => {
    const keys = [
        { x: 0, y: 1.6, z: 0, yaw: 0, pitch: 0 },
        { x: 4, y: 1.6, z: 0, yaw: -Math.PI / 2, pitch: 0 },
        { x: 4, y: 1.6, z: -3, yaw: 0, pitch: 0 }
    ];
    const path = flightPath(keys);
    for (const t of frameTimes(path.duration, 60)) {
        const p = path.at(t);
        const d = distToPolyline(p, keys);
        assert.ok(d <= 0.3, `odchylenie ${d} m > 0,3 m w chwili ${t}`);
    }
    const cornerPos = path.at(path.duration * 0.55);
    assert.ok(cornerPos.x < 4 || cornerPos.z < 0, 'tor porusza się po zakręcie');
});

test('ciągłość położenia i kątów przy próbkowaniu 1/30 s (także przy przejściu przez ±π)', () => {
    const speed = 1.2, turnSpeed = 0.9, dt = 1 / 30;
    const keys = [
        { x: 0, y: 1.6, z: 0, yaw: 2.9, pitch: 0 },
        { x: 2.5, y: 1.6, z: 0, yaw: -2.9, pitch: 0.4 },
        { x: 2.5, y: 3.0, z: -2.0, yaw: -1.2, pitch: -0.3 },
        { x: 0.5, y: 3.0, z: -2.0, yaw: 3.0, pitch: 0.1 }
    ];
    const path = flightPath(keys, { speed, turnSpeed, hold: 0.4 });
    const times = [...frameTimes(path.duration, 30), path.duration];

    for (let i = 1; i < times.length; i++) {
        const a = path.at(times[i - 1]), b = path.at(times[i]);
        const dist = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
        const dYaw = Math.abs(b.yaw - a.yaw);
        const dPitch = Math.abs(b.pitch - a.pitch);
        assert.ok(dist <= 2.5 * speed * dt + 1e-9, `skok pozycji ${dist} m w kroku ${i}`);
        assert.ok(dYaw <= 2.5 * turnSpeed * dt + 1e-9, `skok yaw ${dYaw} rad w kroku ${i}`);
        assert.ok(dPitch <= 2.5 * turnSpeed * dt + 1e-9, `skok pitch ${dPitch} rad w kroku ${i}`);
    }

    const wrapPair = flightPath([
        { x: 0, y: 1.6, z: 0, yaw: 3, pitch: 0 },
        { x: 0, y: 1.6, z: 0, yaw: -3, pitch: 0 }
    ], { hold: 0 });
    const midWrap = wrapPair.at(wrapPair.duration / 2);
    assert.ok(Math.abs(midWrap.yaw - Math.PI) < 0.2, 'w połowie drogi między 3 i -3 kąt przechodzi przez okolicę π');
});

test('sam obrót w miejscu i miejsca powtórzone nie dają NaN', () => {
    const spin = flightPath([
        { x: 2, y: 1.6, z: -1, yaw: 0, pitch: 0 },
        { x: 2, y: 1.6, z: -1, yaw: Math.PI / 2, pitch: -0.2 }
    ]);
    assert.ok(spin.duration > 1);
    for (const t of [...frameTimes(spin.duration, 30), spin.duration]) {
        const p = spin.at(t);
        assert.equal(p.x, 2);
        assert.equal(p.y, 1.6);
        assert.equal(p.z, -1);
        assert.ok(Number.isFinite(p.yaw) && Number.isFinite(p.pitch));
    }

    const dupPt = { x: 1, y: 1.6, z: 1, yaw: 0.5, pitch: 0 };
    const withDups = flightPath([
        dupPt,
        { ...dupPt },
        { x: 3, y: 1.6, z: 1, yaw: 0.5, pitch: 0 },
        { x: 3, y: 1.6, z: 1, yaw: -1.0, pitch: 0.2 },
        { x: 3, y: 1.6, z: -2, yaw: -1.0, pitch: 0.2 },
        { x: 3, y: 1.6, z: -2, yaw: -1.0, pitch: 0.2 }
    ], { hold: 0 });
    for (const t of [...frameTimes(withDups.duration, 30), withDups.duration]) {
        const p = withDups.at(t);
        for (const v of [p.x, p.y, p.z, p.yaw, p.pitch]) {
            assert.ok(Number.isFinite(v), 'żadna współrzędna nie jest NaN');
        }
        assert.ok(distToPolyline(p, [dupPt, { x: 3, y: 1.6, z: 1 }, { x: 3, y: 1.6, z: -2 }]) <= 0.3);
    }
});

test('mniej niż dwa miejsca zwraca null, a tablica wejściowa nie jest zmieniana', () => {
    assert.equal(flightPath([]), null);
    assert.equal(flightPath([{ x: 0, y: 1.6, z: 0, yaw: 0, pitch: 0 }]), null);

    const input = [
        { x: 0, y: 1.6, z: 0, yaw: 3, pitch: 0.1 },
        { x: 2, y: 1.6, z: 0, yaw: -3, pitch: -0.1 }
    ];
    const snapshot = structuredClone(input);
    const path = flightPath(input);
    const sample = path.at(0);
    sample.x = 999;
    assert.deepEqual(input, snapshot);
    assert.equal(path.at(0).x, 0);
});

test('orbitPath: stała prędkość i po całym czasie yaw większy dokładnie o 2π', () => {
    const start = { target: { x: 2, y: 1.5, z: -3 }, distance: 12, yaw: 0.4, pitch: 0.35 };
    const orbit = orbitPath(start, { duration: 20, turns: 1 });
    assert.equal(orbit.duration, 20);
    assert.deepEqual(orbit.at(0), start);
    assert.equal(orbit.at(20).yaw, start.yaw + 2 * Math.PI);
    assert.ok(Math.abs(orbit.at(10).yaw - (start.yaw + Math.PI)) < 1e-12);
    assert.ok(Math.abs(orbit.at(5).yaw - (start.yaw + Math.PI / 2)) < 1e-12);
    assert.deepEqual(orbit.at(20).target, start.target);
    assert.equal(orbit.at(20).distance, 12);
    assert.equal(orbit.at(20).pitch, 0.35);
});

test('frameTimes(2, 30) ma 60 elementów bez błędu narastania', () => {
    const frames = frameTimes(2, 30);
    assert.equal(frames.length, 60);
    assert.equal(frames[0], 0);
    assert.equal(frames[30], 1);
    assert.equal(frames[59], 59 / 30);
    assert.ok(frames.every((t, i) => t === i / 30 && t < 2));
    assert.deepEqual(frameTimes(0, 30), []);
    assert.deepEqual(frameTimes(2, 0), []);
});
