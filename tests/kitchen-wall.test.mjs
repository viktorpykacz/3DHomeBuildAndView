// Uruchomienie z katalogu głównego: node --test "tests/kitchen-wall.test.mjs"
import test from 'node:test';
import assert from 'node:assert/strict';
import { addItem, exposedSides, kitchenLook, mergeItem, moveItem, removeItem, setKind, setWidth, splitItem, splitWorktop, sinkBowl, topParts } from '../StandaloneApp/wwwroot/kitchen-wall.js';

const near = (a, b, msg = '') => assert.ok(Math.abs(a - b) < 1.5e-3, `${msg}: ${a} != ${b}`);
/** Rząd od `from`: 'a:60 b:80s f:3f' → litera na końcu to rodzaj. */
const KINDS = { '': 'CABINET', s: 'SINK', h: 'HOB', z: 'DISHWASHER', t: 'TALL', n: 'CORNER', f: 'FILLER', o: 'HOOD' };
function row(text, from = 0, row = 'LOWER') {
    let u = from;
    return text.split(' ').map(part => {
        const [, id, cm, k] = part.match(/^(\w+):([\d.]+)(\w?)$/), item = { id, row, kind: KINDS[k], u0: u, width: cm / 100 };
        u += item.width;
        return item;
    });
}
const wall = (lower, { upper = [], tops = [], range = [0, 3], blocked = { LOWER: [], UPPER: [] } } = {}) => ({ items: [...row(lower), ...upper], tops, range, blocked });
const show = (w, r = 'LOWER') => w.items.filter(i => i.row === r).sort((a, b) => a.u0 - b.u0).map(i => `${i.id ?? (i.kind === 'FILLER' ? 'blenda' : 'nowa')}:${Math.round(i.width * 1000) / 10}`).join(' ');
/** Bez dziur i nakładania od pierwszej do ostatniej szafki. */
function isTight(w, r = 'LOWER') {
    const list = w.items.filter(i => i.row === r).sort((a, b) => a.u0 - b.u0);
    list.slice(1).forEach((i, k) => near(i.u0, list[k].u0 + list[k].width, `${i.id} przylega`));
    return [list[0].u0, list.at(-1).u0 + list.at(-1).width];
}

test('60 na 80 w rzędzie od ściany do ściany: blenda, potem najbliższa szafka', () => {
    const w = setWidth(wall('a:80 b:60 c:80 d:60h f:20f'), 'b', 0.8);
    assert.equal(show(w), 'a:80 b:80 c:80 d:60'); // blenda 20 cm znika w całości
    assert.deepEqual(isTight(w).map(v => Math.round(v * 100)), [0, 300]);
    const v = setWidth(wall('a:80 b:60 c:80 d:60h e:15 f:5f'), 'b', 0.8);
    assert.equal(show(v), 'a:80 b:80 c:60 d:60 e:15 f:5');
    assert.deepEqual(isTight(v).map(x => Math.round(x * 100)), [0, 300]);
});

test('wolne miejsce przy końcu: rząd się wydłuża, sąsiednie się przesuwają', () => {
    const w = setWidth(wall('a:60 b:60 c:60', { range: [0, 5] }), 'a', 0.8);
    assert.equal(show(w), 'a:80 b:60 c:60');
    assert.deepEqual(isTight(w).map(v => Math.round(v * 100)), [0, 200]);
});

test('drzwi i inny mebel ograniczają wydłużanie, rząd rośnie w drugą stronę', () => {
    const items = row('a:60 b:60', 1), w = setWidth({ items, tops: [], range: [0, 5], blocked: { LOWER: [[2.2, 3.1]], UPPER: [] } }, 'a', 0.8);
    assert.deepEqual(isTight(w).map(v => Math.round(v * 100)), [80, 220]);
});

test('brak miejsca: odmowa z liczbą centymetrów, a dane wejściowe bez zmian', () => {
    const before = wall('s:80s z:60z h:60h', { range: [0, 2] }), copy = structuredClone(before), w = setWidth(before, 's', 1);
    assert.match(w.error, /20 cm/);
    assert.deepEqual(before, copy);
});

test('zwężenie: przy ścianie resztę bierze sąsiednia szafka i blenda, przy wolnym końcu rząd się skraca', () => {
    assert.equal(show(setWidth(wall('a:80 b:60 c:80 h:80h'), 'a', 0.6)), 'a:60 b:80 c:80 h:80');
    assert.equal(show(setWidth(wall('a:80 b:80 c:80 h:60h'), 'b', 0.7)), 'a:80 b:70 c:80 h:60 blenda:10');
    const w = setWidth(wall('a:80 b:60', { range: [0, 5] }), 'a', 0.6);
    assert.deepEqual(isTight(w).map(v => Math.round(v * 100)), [0, 120]);
});

test('szafka narożna stoi w narożniku, blenda i zmiany idą na drugi koniec', () => {
    const w = setWidth(wall('a:80 b:60 c:70h n:90n'), 'b', 0.5);
    assert.equal(show(w), 'blenda:10 a:80 b:50 c:70 n:90');
    near(w.items.find(i => i.id === 'n').u0, 2.1);
    assert.match(moveItem(wall('a:80 b:60 c:70h n:90n'), 'c', 1).error, /naroż/);
});

test('dodawanie, usuwanie, zamiana, podział i łączenie nie zostawiają dziur', () => {
    const w = wall('a:60 b:80 c:60', { range: [0, 5] });
    assert.equal(show(addItem(w, 'a', 0.4)), 'a:60 nowa:40 b:80 c:60');
    assert.equal(show(removeItem(w, 'b')), 'a:60 c:60');
    assert.equal(show(moveItem(w, 'a', 1)), 'b:80 a:60 c:60');
    assert.equal(show(moveItem(w, 'c', -1)), 'a:60 c:60 b:80');
    assert.equal(show(splitItem(w, 'b')), 'a:60 b:40 nowa:40 c:60');
    assert.equal(show(mergeItem(wall('a:40 b:40 c:60'), 'a')), 'a:80 c:60');
    for (const v of [addItem(w, 'a', 0.4), removeItem(w, 'b'), moveItem(w, 'a', 1), splitItem(w, 'b')]) isTight(v);
    assert.ok(moveItem(w, 'a', -1).error && splitItem(wall('a:80s'), 'a').error && mergeItem(wall('a:80 b:80'), 'a').error);
    assert.equal(show(addItem(wall('a:80 b:80 f:140f'), 'b', 0.6)), 'a:80 b:80 nowa:60 f:80');
});

test('szafki wiszące idą za dolnymi, okap za płytą', () => {
    const upper = [...row('A:60 B:80 H:60o', 0, 'UPPER')], w = setWidth(wall('a:60 b:80 h:60h', { upper, range: [0, 5] }), 'a', 0.8);
    assert.equal(show(w, 'UPPER'), 'A:80 B:80 H:60');
    near(w.items.find(i => i.id === 'H').u0, w.items.find(i => i.id === 'h').u0);
    assert.equal(show(removeItem(wall('a:60 b:80 h:60h', { upper, range: [0, 5] }), 'b'), 'UPPER'), 'A:60 H:60');
    assert.equal(show(addItem(wall('a:60 b:80 h:60h', { upper, range: [0, 5] }), 'a', 0.4), 'UPPER'), 'A:60 nowa:40 B:80 H:60');
    assert.equal(show(setWidth(wall('a:60 b:80 h:60h', { upper, range: [0, 5] }), 'a', 0.8, { isLinked: false }), 'UPPER'), 'A:60 B:80 H:60');
});

test('okno na drodze: wiszące zostają, a program o tym mówi', () => {
    const upper = row('A:60 B:80', 0, 'UPPER'), blocked = { LOWER: [], UPPER: [[1.45, 2.5]] };
    const w = setWidth(wall('a:60 b:80 c:60', { upper, blocked, range: [0, 5] }), 'a', 0.8);
    assert.equal(show(w, 'UPPER'), 'A:60 B:80');
    assert.match(w.note, /wiszące/i);
});

test('blat, listwa i fartuch idą za rzędem i omijają słupek', () => {
    const tops = [{ id: 't', type: 'TOP', u0: 0, u1: 2 }, { id: 'l', type: 'SPLASH', u0: -0.5, u1: 2 }];
    const w = setWidth(wall('a:60 b:80 c:60', { tops, range: [0, 5] }), 'a', 0.8);
    near(w.tops[0].u1, 2.2); near(w.tops[1].u0, -0.5); near(w.tops[1].u1, 2.2);
    const s = setKind(wall('a:60 b:80 c:60', { tops: tops.slice(0, 1), range: [0, 5] }), 'b', 'TALL', 0.6);
    assert.deepEqual(s.tops.map(t => [t.id, Math.round(t.u0 * 100), Math.round(t.u1 * 100)]), [['t', 0, 60], [null, 120, 180]]);
    assert.deepEqual(removeItem(wall('a:60', { tops: [{ id: 't', type: 'TOP', u0: 0, u1: 0.6 }] }), 'a').tops, []);
});

test('blat z szafkami rozkłada się na szafki wokół zlewu i płyty', () => {
    const parts = splitWorktop(5.03, [{ kind: 'HOB', u: 3.8, width: 0.6 }, { kind: 'SINK', u: 1.9, width: 0.84 }]);
    near(parts.reduce((s, p) => s + p.width, 0), 5.03);
    parts.slice(1).forEach((p, i) => near(p.u0, parts[i].u0 + parts[i].width));
    assert.deepEqual(parts.filter(p => p.kind !== 'CABINET').map(p => p.kind), ['SINK', 'HOB']);
    for (const p of parts) assert.ok(p.width >= 0.299 && p.width <= 0.95, `${p.kind} ${p.width}`);
    const sink = parts.find(p => p.kind === 'SINK');
    near(sink.u0 + sink.width / 2, 1.9);
    assert.deepEqual(splitWorktop(0.55, [{ kind: 'SINK', u: 0.5, width: 0.8 }]).map(p => [p.kind, p.width]), [['SINK', 0.55]]);
});

test('losowe zmiany: rząd nigdy się nie nakłada i nie wychodzi poza ścianę', () => {
    let seed = 7; const rnd = n => (seed = seed * 16807 % 2147483647) % n;
    let w = wall('a:60 b:80 s:80s z:60z c:50 h:60h d:40 n:90n', { range: [0, 5.2], tops: [{ id: 't', type: 'TOP', u0: 0, u1: 5.2 }] }), id = 0, done = 0;
    for (let i = 0; i < 400; i++) {
        const own = w.items.filter(x => x.kind !== 'FILLER'), it = own[rnd(own.length)];
        const next = [() => setWidth(w, it.id, 0.3 + rnd(12) * 0.05), () => moveItem(w, it.id, rnd(2) ? 1 : -1), () => addItem(w, it.id, 0.3 + rnd(6) * 0.1), () => removeItem(w, it.id), () => splitItem(w, it.id), () => mergeItem(w, it.id)][rnd(6)]();
        if (next.error || !next.items.length) continue;
        done++;
        w = { ...next, items: next.items.map(x => ({ ...x, id: x.id ?? `n${id++}` })), tops: next.tops.map(x => ({ ...x, id: x.id ?? `n${id++}` })) };
        const [u0, u1] = isTight(w);
        assert.ok(u0 > -2e-3 && u1 < 5.202, `${show(w)}: ${u0}..${u1}`);
    }
    assert.ok(done > 100);
});

test('szafka wisząca nie wchodzi na słupek', () => {
    const upper = row('A:60', 0.6, 'UPPER'), w = { items: [...row('t:60t a:60 b:60 e:60t'), ...upper], tops: [], range: [0, 3], blocked: { LOWER: [], UPPER: [] } };
    const v = setWidth(w, 'A', 1.2);
    assert.deepEqual(isTight(v, 'UPPER').map(x => Math.round(x * 100)), [60, 180]);
    assert.match(setWidth({ ...w, items: w.items.map(i => i.id === 'b' ? { ...i, kind: 'TALL' } : i) }, 'A', 0.8).error, /20 cm/);
});

test('blat z szafkami w rogu kuchni zaczyna się od szafki narożnej', () => {
    const show = parts => parts.map(p => `${p.kind}:${Math.round(p.width * 100)}`).join(' ');
    assert.equal(show(splitWorktop(3.9, [], { left: true })), 'CORNER:90 CABINET:60 CABINET:60 CABINET:60 CABINET:60 CABINET:60');
    assert.equal(show(splitWorktop(3, [{ kind: 'SINK', u: 1.5, width: 0.8 }], { right: true })), 'CABINET:55 CABINET:55 SINK:100 CORNER:90'.replace('CORNER', 'CORNER'));
    assert.equal(show(splitWorktop(1.1, [], { left: true })), 'CABINET:55 CABINET:55', 'za krótki na narożną');
    assert.equal(show(splitWorktop(2.1, [{ kind: 'SINK', u: 0.5, width: 0.8 }], { left: true })).split(' ')[0], 'SINK:90', 'zlew w rogu zostaje na swoim miejscu');
});

test('rząd pod sufitem idzie za dolnymi, a nad słupkiem zostaje', () => {
    const upper = row('A:60 B:80', 0.6, 'UPPER'), top = row('T:60 X:60 Y:80', 0, 'TOP'), w = wall('t:60t a:60 b:80', { upper: [...upper, ...top], range: [0, 5] });
    const v = setWidth(w, 'a', 0.8);
    assert.equal(show(v, 'UPPER'), 'A:80 B:80');
    assert.equal(show(v, 'TOP'), 'T:60 X:80 Y:80');
    assert.equal(show(setKind(w, 'a', 'TALL', 0.6), 'UPPER'), 'B:80');
    assert.equal(show(setKind(w, 'a', 'TALL', 0.6), 'TOP'), 'T:60 X:60 Y:80');
    assert.equal(show(splitItem(w, 'B'), 'TOP'), 'T:60 X:60 Y:40 nowa:40', 'zmiana wiszącej zmienia też szafkę nad nią');
});

test('blat z otworem na zlew podwieszany, w układzie blatu także po obrocie', () => {
    const top = { id: 't', assetId: 'kitchen_countertop', rotY: Math.PI / 2, pos: { x: 0, y: 0.86, z: 0 }, size: { x: 3, y: 0.06, z: 0.62 } };
    const sink = { id: 's', assetId: 'kitchen_sink', under: true, rotY: Math.PI / 2, pos: { x: 0.06, y: 0.92, z: -0.5 }, size: { x: 0.8, y: 0.3, z: 0.5 } };
    const { holes, depths } = kitchenLook([top, sink]), [hole] = holes.get('t'), bowl = sinkBowl(sink.size);
    near(depths.get('s'), 0.06);
    near((hole.x0 + hole.x1) / 2, 0.5); near(hole.z0, bowl.z0 + 0.06);
    const parts = topParts(top.size, [hole]), area = parts.reduce((sum, p) => sum + p.w * p.d, 0);
    near(area, 3 * 0.62 - (hole.x1 - hole.x0) * (hole.z1 - hole.z0));
    assert.ok(parts.every(p => p.mat === 'wood' && p.h === 0.06));
    assert.equal(topParts(top.size).length, 1);
    assert.equal(kitchenLook([top, { ...sink, under: false }]).holes.size, 0);
    assert.equal(kitchenLook([top, { ...sink, pos: { ...sink.pos, z: 3 } }]).holes.size, 0, 'zlew obok blatu niczego nie wycina');
});

test('szafka z piekarnikiem lub pralką ma co najmniej 60 cm i nie zwęża się sama', () => {
    const w = wall('a:60 b:60 c:60', { range: [0, 1.8] });
    w.items[1].kind = 'WASHER';
    assert.match(setWidth(w, 'b', 0.5).error, /od 60 cm/);
    assert.equal(setWidth(w, 'a', 0.8).items.find(i => i.id === 'b').width, 0.6);
    const tall = { ...w, items: w.items.map(i => i.id === 'b' ? { ...i, kind: 'TALL', min: 0.6 } : i) };
    assert.match(setWidth(tall, 'b', 0.5).error, /od 60 cm/);
});

test('odsłonięte boki: tylko końce rzędu i miejsca, gdzie sąsiad jest niższy albo płytszy', () => {
    const at = (id, x, w, h, d) => ({ id, rotY: 0, pos: { x, y: 0, z: 0 }, size: { x: w, y: h, z: d } });
    const sides = exposedSides([at('a', 0.3, 0.6, 0.86, 0.58), at('b', 0.9, 0.6, 0.86, 0.58), at('t', 1.5, 0.6, 2.1, 0.6)]);
    assert.deepEqual([sides.get('a'), sides.get('b'), sides.get('t')], ['L', '', 'LR']);
});
