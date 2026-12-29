import test from 'node:test';
import assert from 'node:assert/strict';
import { WC, cabinetOverWc, loftGeometry, packWc, readWc, wcParts, wcSupply } from '../StandaloneApp/wwwroot/wc.js';

const SIZE = { x: 0.9, y: 1.2, z: 0.74 };
const near = (a, b, message) => assert.ok(Math.abs(a - b) < 1e-6, `${message || ''} ${a} != ${b}`);
const byMat = (parts, mat) => parts.filter(p => p.mat === mat);

test('brak ustawień to wartości domyślne, a domyślne nie są zapisywane', () => {
    assert.deepEqual(readWc(), { frame: WC.frame, rim: WC.rim, plate: 'inox', color: null });
    assert.equal(packWc(readWc()), undefined);
    assert.deepEqual(packWc({ frame: 0, plate: 'black' }), { frame: 0, plate: 'black' });
});

test('ustawienia spoza zakresu są przycinane, nieznany przycisk i kolor znikają', () => {
    assert.deepEqual(readWc({ frame: 2, rim: 0.1, plate: 'x', color: 'czerwony' }), { frame: WC.limits.frame[1], rim: WC.limits.rim[0], plate: 'inox', color: null });
    assert.equal(readWc({ color: '#aabbcc' }).color, '#aabbcc');
});

test('zabudowa ma wymiar mebla i własną głębokość, miska wisi przed nią do końca mebla', () => {
    const parts = wcParts(SIZE), [box] = byMat(parts, 'boxing'), [bowl, lid] = byMat(parts, 'ceramic');
    near(box.w, 0.9); near(box.h, 1.2); near(box.d, WC.frame); near(box.z, WC.frame / 2);
    assert.equal(bowl.shape, 'loft');
    near(bowl.z - bowl.d / 2, WC.frame, 'tył miski'); near(bowl.z + bowl.d / 2, SIZE.z, 'przód miski');
    near(bowl.y + bowl.h, WC.rim, 'wierzch miski');
    assert.ok(bowl.y > 0.05, 'pod miską widać posadzkę');
    near(lid.y, WC.rim, 'deska leży na misce');
});

test('bez zabudowy stelaż jest w ścianie: tylko przycisk i miska', () => {
    const parts = wcParts(SIZE, { frame: 0 });
    assert.equal(byMat(parts, 'boxing').length, 0);
    near(byMat(parts, 'ceramic')[0].z - byMat(parts, 'ceramic')[0].d / 2, 0);
});

test('przycisk leży na licu zabudowy i ma wybrany kolor', () => {
    const [plate] = byMat(wcParts(SIZE, { plate: 'black' }), 'dark');
    near(plate.z - plate.d / 2, WC.frame);
    assert.ok(plate.y > WC.rim && plate.y + plate.h <= SIZE.y);
});

test('obrys miski jest zaokrąglony z przodu, a pierścienie mają tyle samo punktów', () => {
    const [bowl] = byMat(wcParts(SIZE), 'ceramic'), lengths = new Set(bowl.rings.map(r => r.points.length));
    assert.equal(lengths.size, 1);
    const top = bowl.rings.at(-1).points, front = Math.max(...top.map(p => p[1]));
    assert.equal(top.filter(p => Math.abs(p[1] - front) < 1e-9).length, 1, 'z przodu jeden najdalszy punkt');
});

test('siatka bryły jest domknięta i patrzy na zewnątrz', () => {
    const [bowl] = byMat(wcParts(SIZE), 'ceramic'), { positions, index } = loftGeometry(bowl);
    const at = i => positions.slice(i * 3, i * 3 + 3), key = i => at(i).map(v => v.toFixed(5)).join(',');
    const edges = new Map();
    let volume = 0;
    for (let t = 0; t < index.length; t += 3) {
        const [a, b, c] = [index[t], index[t + 1], index[t + 2]], [p, q, r] = [at(a), at(b), at(c)];
        if (new Set([key(a), key(b), key(c)]).size < 3) continue; // zdegenerowane w narożnikach pleców
        volume += (p[0] * (q[1] * r[2] - q[2] * r[1]) - p[1] * (q[0] * r[2] - q[2] * r[0]) + p[2] * (q[0] * r[1] - q[1] * r[0])) / 6;
        for (const [u, v] of [[a, b], [b, c], [c, a]]) edges.set(`${key(u)}>${key(v)}`, (edges.get(`${key(u)}>${key(v)}`) || 0) + 1);
    }
    for (const [edge, n] of edges) assert.equal(edges.get(edge.split('>').reverse().join('>')), n, edge);
    assert.ok(volume > 0.01 && volume < bowl.w * bowl.h * bowl.d, `objętość ${volume}`);
});

test('przyłącza: zimna woda w zabudowie i odpływ 110 pod nią', () => {
    const [water, drain] = wcSupply();
    assert.equal(water.category, 'WATER_COLD'); assert.equal(drain.category, 'SEWAGE_110');
    assert.ok(water.y > drain.y);
    near(drain.x, 0);
});

test('szafka nad stelażem wisi nad zabudową, ma jej głębokość i mieści się pod sufitem', () => {
    const { size, body } = cabinetOverWc(SIZE, undefined, 2.7);
    assert.deepEqual(size, { x: 0.6, y: 2.4, z: WC.frame });
    near(size.y - body, SIZE.y + 0.15, 'spód');
    assert.equal(cabinetOverWc({ x: 0.5, y: 1.2 }, { frame: 0 }, 2.2).size.z, 0.2);
    near(cabinetOverWc({ x: 0.5, y: 1.2 }, { frame: 0 }, 2.2).size.y, 2.15);
});
