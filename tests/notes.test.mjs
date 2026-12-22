import { test } from 'node:test';
import assert from 'node:assert/strict';
import { noteLeader } from '../StandaloneApp/wwwroot/notes.js';

const near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) < e, `${a} ≠ ${b}`);
const outsideInterior = ([cx, cy], { width, height }, [px, py]) =>
    !(Math.abs(px - cx) < width / 2 - 1e-12 && Math.abs(py - cy) < height / 2 - 1e-12);

test('strzałka w prawo i w górę: grot w tip, linia od brzegu do środka podstawy', () => {
    const center = [10, 20], box = { width: 8, height: 4 }, head = 2;

    const right = noteLeader(center, box, [22, 20], head);
    assert.ok(right);
    assert.deepEqual(right.head[0], [22, 20]);
    near(right.line[0][0], 14); near(right.line[0][1], 20);
    near(right.line[1][0], 20); near(right.line[1][1], 20);
    near((right.head[1][0] + right.head[2][0]) / 2, 20);
    near((right.head[1][1] + right.head[2][1]) / 2, 20);
    near(Math.hypot(right.head[1][0] - right.head[2][0], right.head[1][1] - right.head[2][1]), head * 0.6);
    for (const p of right.line) assert.ok(outsideInterior(center, box, p));

    const up = noteLeader(center, box, [10, 30], head);
    assert.ok(up);
    assert.deepEqual(up.head[0], [10, 30]);
    near(up.line[0][0], 10); near(up.line[0][1], 22);
    near(up.line[1][0], 10); near(up.line[1][1], 28);
    near(Math.hypot(up.head[1][0] - up.head[2][0], up.head[1][1] - up.head[2][1]), head * 0.6);
    for (const p of up.line) assert.ok(outsideInterior(center, box, p));
});

test('strzałka na ukos: wyjście bokiem i górą prostokąta, podstawa prostopadła do linii', () => {
    const center = [0, 0], box = { width: 10, height: 4 }, head = 2;

    // Wyjście prawym bokiem (|dx|/5 > |dy|/2)
    const side = noteLeader(center, box, [15, 3], head);
    assert.ok(side);
    assert.deepEqual(side.head[0], [15, 3]);
    near(side.line[0][0], 5);
    near(side.line[0][1], 1);
    for (const p of side.line) assert.ok(outsideInterior(center, box, p));
    const sideDir = [side.line[1][0] - side.line[0][0], side.line[1][1] - side.line[0][1]];
    const sideBase = [side.head[1][0] - side.head[2][0], side.head[1][1] - side.head[2][1]];
    near(sideDir[0] * sideBase[0] + sideDir[1] * sideBase[1], 0);
    near(Math.hypot(sideBase[0], sideBase[1]), head * 0.6);

    // Wyjście górą prostokąta (|dy|/2 > |dx|/5)
    const top = noteLeader(center, box, [4, 8], head);
    assert.ok(top);
    assert.deepEqual(top.head[0], [4, 8]);
    near(top.line[0][0], 1);
    near(top.line[0][1], 2);
    for (const p of top.line) assert.ok(outsideInterior(center, box, p));
    const topDir = [top.line[1][0] - top.line[0][0], top.line[1][1] - top.line[0][1]];
    const topBase = [top.head[1][0] - top.head[2][0], top.head[1][1] - top.head[2][1]];
    near(topDir[0] * topBase[0] + topDir[1] * topBase[1], 0);
    near(Math.hypot(topBase[0], topBase[1]), head * 0.6);
});

test('tip w środku prostokąta albo na jego brzegu zwraca null', () => {
    const center = [5, -3], box = { width: 6, height: 4 };
    assert.equal(noteLeader(center, box, [5, -3], 2), null);
    assert.equal(noteLeader(center, box, [7.9, -1.1], 2), null);
    assert.equal(noteLeader(center, box, [8, -3], 2), null);
    assert.equal(noteLeader(center, box, [5, -1], 2), null);
    assert.equal(noteLeader(center, box, [8, -1], 2), null);
});

test('bardzo krótka strzałka skraca grot proporcjonalnie i nie daje NaN', () => {
    const center = [0, 0], box = { width: 6, height: 2 }, head = 2;
    for (const tip of [[3.5, 0], [3.0001, 0], [0, -1.2]]) {
        const res = noteLeader(center, box, tip, head);
        assert.ok(res);
        for (const [x, y] of [...res.line, ...res.head]) {
            assert.ok(Number.isFinite(x) && Number.isFinite(y));
        }
        assert.deepEqual(res.head[0], tip);
        near(Math.hypot(res.line[1][0] - res.line[0][0], res.line[1][1] - res.line[0][1]), 0);
        for (const p of res.line) assert.ok(outsideInterior(center, box, p));
    }
    const short = noteLeader(center, box, [3.5, 0], head); // 0.5 od prawego brzegu x = 3
    near(Math.hypot(short.head[1][0] - short.head[2][0], short.head[1][1] - short.head[2][1]), 0.5 * 0.6);
});
