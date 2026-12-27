import test from 'node:test';
import assert from 'node:assert/strict';
import { TRUSS_DEFAULTS, parseSection, readTruss, trussLayout, trussSchedule, trussSpan, trussSystem } from '../StandaloneApp/wwwroot/truss.js';

const near = (a, b, eps = 0.01) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
const roof = (id, x0, z0, x1, z1, ridge, extra = {}) => ({ id, type: 'GABLE', x0, z0, x1, z1, ridge, pitch: 45, eave: 5, overhang: 0, thickness: 0.3, ...extra });
const layout = (roofs, extra = {}) => trussLayout({ roofs, floorOf: () => 3, ...extra });
const of = (l, kind) => l.members.filter(m => m.kind === kind);
const total = list => list.reduce((s, m) => s + m.length, 0);
const R2 = Math.SQRT2;

test('ustawienia: braki i błędne wartości wracają do domyślnych', () => {
    assert.deepEqual(readTruss(), TRUSS_DEFAULTS);
    assert.deepEqual(readTruss({ system: 'X', spacing: 'a', rafter: [0, 9], waste: -5 }), { ...TRUSS_DEFAULTS, waste: 0 });
    assert.equal(readTruss({ spacing: 0.01 }).spacing, 0.4);
    assert.deepEqual(readTruss({ rafter: [0.1, 0.2] }).rafter, [0.1, 0.2]);
});

test('przekrój wpisany w centymetrach', () => {
    assert.deepEqual(parseSection('8x18'), [0.08, 0.18]);
    assert.deepEqual(parseSection(' 2,5 × 5 '), [0.025, 0.05]);
    assert.equal(parseSection('osiem'), null);
    assert.equal(parseSection('0x18'), null);
});

test('układ automatyczny zależy od rozpiętości, wybrany ręcznie obowiązuje zawsze', () => {
    const wide = w => roof('r', 0, 0, 20, w, 'X');
    near(trussSpan(wide(8)), 8);
    assert.deepEqual([5, 8, 12].map(w => trussSystem(wide(w), TRUSS_DEFAULTS)), ['RAFTER', 'COLLAR', 'PURLIN']);
    assert.equal(trussSystem(wide(5), { ...TRUSS_DEFAULTS, system: 'PURLIN' }), 'PURLIN');
});

test('dach dwuspadowy: pary krokwi, jętki i murłaty', () => {
    const l = layout([roof('r', 0, 0, 9.08, 8, 'X')]);
    const rafters = of(l, 'RAFTER');
    assert.equal(rafters.length, 22); // 9 m / 0,9 = 10 pól, 11 par
    rafters.forEach(r => near(r.length, 4 * R2));
    assert.equal(of(l, 'COLLAR').length, 11);
    const plates = of(l, 'PLATE');
    assert.equal(plates.length, 2);
    near(total(plates), 2 * 9.08);
    assert.equal(of(l, 'POST').length + of(l, 'PURLIN').length + of(l, 'HIP').length + of(l, 'VALLEY').length, 0);
    near(l.ridge, 9.08);
    near(l.area, 2 * 9.08 * 4 * R2);
});

test('jętki leżą 2,6 m nad podłogą i kończą się na krokwiach', () => {
    const [c] = of(layout([roof('r', 0, 0, 9, 8, 'X')]), 'COLLAR');
    near(c.a.y, 3 + 2.6 + 0.08);
    near(c.a.y, c.b.y);
    // oś krokwi jest pod wierzchem dachu o łaty, pokrycie i pół krokwi
    const drop = (0.05 + 0.04 + 0.025 + 0.09) * R2;
    near(c.length, 2 * (4 - (c.a.y + drop - 5)));
});

test('okap wydłuża krokwie, ale nie murłaty', () => {
    const l = layout([roof('r', 0, 0, 9, 8, 'X', { overhang: 0.5 })]);
    near(of(l, 'RAFTER')[0].length, 4.5 * R2);
    near(total(of(l, 'PLATE')), 18);
});

test('dach płatwiowy: płatwie, słupy co najwyżej co 4 m i podwójne kleszcze przy słupach', () => {
    const l = layout([roof('r', 0, 0, 14, 12, 'X')]), posts = of(l, 'POST');
    assert.equal(of(l, 'PURLIN').length, 2);
    assert.equal(posts.length, 6); // 14 m to 4 pola, końce stoją na ścianach szczytowych
    posts.forEach(p => { near(Math.min(p.a.y, p.b.y), 3); assert.ok(p.length > 2.5); });
    assert.equal(of(l, 'TIE').length, 6); // 3 miejsca po 2 deski
    assert.equal(of(l, 'COLLAR').length, 0);
});

test('okno dachowe szersze niż pole przecina krokwie i dostaje dwa wymiany', () => {
    const plain = layout([roof('r', 0, 0, 9.08, 8, 'X')]);
    const l = layout([roof('r', 0, 0, 9.08, 8, 'X', { windows: [{ id: 'w', side: 'LOW', along: 4.54, dist: 1, width: 1.14, height: 1.4 }] })]);
    const trimmers = of(l, 'TRIMMER');
    assert.equal(trimmers.length, 2);
    trimmers.forEach(t => near(t.length, 1.8 - 0.08));
    assert.equal(of(l, 'RAFTER').length, of(plain, 'RAFTER').length + 1); // jedna krokiew w dwóch kawałkach
    near(plain.area - l.area, 1.14 * 1.4);
});

test('dwa okna obok siebie mają wspólne wymiany, oparte na całych krokwiach', () => {
    const win = (id, along) => ({ id, side: 'LOW', along, dist: 1, width: 0.78, height: 1.4 }); // krokwie 0,04 + 0,9·i
    const trimmers = of(layout([roof('r', 0, 0, 9.08, 8, 'X', { windows: [win('a', 3.64), win('b', 4.54)] })]), 'TRIMMER');
    assert.equal(trimmers.length, 2);
    trimmers.forEach(t => near(t.length, 3 * 0.9 - 0.08));
});

test('okno mieszczące się między krokwiami niczego nie przecina', () => {
    const l = layout([roof('r', 0, 0, 9.08, 8, 'X', { windows: [{ id: 'w', side: 'LOW', along: 0.04 + 0.45, dist: 1, width: 0.78, height: 1.4 }] })]);
    assert.equal(of(l, 'TRIMMER').length, 0);
});

test('komin w kalenicy przecina krokwie obu połaci, a wymian jest tylko od dołu', () => {
    const l = layout([roof('r', 0, 0, 9.08, 8, 'X')], { chimneys: [{ id: 'c', x: 4.54, z: 4, width: 0.5, depth: 0.5 }] });
    assert.equal(of(l, 'TRIMMER').length, 2);
    assert.equal(of(l, 'RAFTER').length, 22);
});

test('okno kolankowe przerywa murłatę', () => {
    const l = layout([roof('r', 0, 0, 9, 8, 'X', { windows: [{ id: 'k', side: 'LOW', along: 4.5, dist: 0, width: 1.2, height: 1.2, knee: true }] })]);
    near(total(of(l, 'PLATE')), 18 - 1.2);
    assert.equal(of(l, 'TRIMMER').length, 1);
});

test('dach kopertowy: cztery krokwie narożne, krótsze kulawki i murłata dookoła', () => {
    const l = layout([roof('r', 0, 0, 12, 8, 'X', { type: 'HIP' })]), hips = of(l, 'HIP');
    assert.equal(hips.length, 4);
    hips.forEach(h => near(h.length, 4 * Math.sqrt(3)));
    assert.equal(of(l, 'VALLEY').length, 0);
    near(l.ridge, 4 + 4 * 4 * Math.sqrt(3));
    near(l.area, 12 * 8 * R2);
    assert.ok(Math.abs(total(of(l, 'PLATE')) - 40) < 2);
    const lengths = of(l, 'RAFTER').map(r => r.length);
    assert.ok(Math.max(...lengths) <= 4 * R2 + 0.01 && Math.min(...lengths) < 2);
});

test('dwa dachy pod kątem prostym: dwa kosze, a krokwie nie nachodzą na siebie', () => {
    const l = layout([roof('main', -9.5, 0, 9.5, 8, 'X'), roof('wing', -3, -6, 3, 0, 'Z')]), valleys = of(l, 'VALLEY');
    assert.equal(valleys.length, 2);
    valleys.forEach(v => near(v.length, 3 * Math.sqrt(3), 0.05));
    near(l.valley, total(valleys));
    // suma pól: rzut obu dachów bez części wspólnej
    near(l.area, (19 * 8 + 6 * 6) * R2, 0.05);
    assert.equal(l.systems.main, 'COLLAR');
    assert.equal(l.systems.wing, 'RAFTER');
});

test('dach wielospadowy z obrysu L ma jeden kosz', () => {
    const l = layout([{ ...roof('r', 0, 0, 12, 12, 'X'), type: 'POLY', rects: [{ x0: 0, z0: 0, x1: 12, z1: 6 }, { x0: 0, z0: 6, x1: 6, z1: 12 }] }]);
    assert.equal(of(l, 'VALLEY').length, 1);
    near(l.area, (72 + 36) * R2, 0.05);
    assert.ok(of(l, 'RAFTER').length > 20);
});

test('lukarna: krokwie dachu kończą się pod nią', () => {
    const dormer = type => ({ id: 'd', side: 'LOW', along: 4.54, width: 2, setback: 1, type, top: 8, pitch: 30 });
    const flat = layout([roof('r', 0, 0, 9.08, 8, 'X', { dormers: [dormer('FLAT')] })]);
    assert.equal(of(flat, 'TRIMMER').length, 2);
    const gable = layout([roof('r', 0, 0, 9.08, 8, 'X', { dormers: [{ ...dormer('GABLE'), top: 7 }] })]);
    assert.equal(of(gable, 'VALLEY').length, 2);
});

test('dach płaski nie ma więźby', () => {
    const l = layout([{ ...roof('r', 0, 0, 9, 8, 'X'), type: 'FLAT', pitch: 0 }]);
    assert.equal(l.members.length, 0);
    assert.equal(l.area, 0);
    assert.equal(l.isEmpty, true);
});

test('łaty co 33 cm po spadku, kontrłaty na każdej krokwi, a pod blachą deski', () => {
    const l = layout([roof('r', 0, 0, 9.08, 8, 'X')]);
    near(l.counter, total(of(l, 'RAFTER')));
    near(l.batten, 2 * 9.08 * 18); // 5,66 m połaci to 18 rzędów
    assert.equal(l.boards, 0);
    const metal = layout([roof('r', 0, 0, 9.08, 8, 'X')], { isBoarded: () => true });
    near(metal.boards, metal.area);
    assert.equal(metal.batten, 0);
});

test('zestawienie: sztuki, metry i objętość z zapasem', () => {
    const l = layout([roof('r', 0, 0, 9.08, 8, 'X')]), s = trussSchedule(l, TRUSS_DEFAULTS);
    const rafters = s.rows.find(r => r.kind === 'RAFTER');
    assert.equal(rafters.count, 22);
    near(rafters.length, 5.7); // długość do zamówienia, w górę do 10 cm
    assert.equal(rafters.section, '8×18');
    near(rafters.volume, 22 * 4 * R2 * 0.08 * 0.18, 0.001);
    near(s.volume, s.rows.reduce((v, r) => v + r.volume, 0), 1e-9);
    near(s.volumeWithWaste, s.volume * 1.1, 1e-9);
    assert.equal(s.count, l.members.length);
});

test('dach cieńszy niż krokiew z pokryciem jest zgłaszany', () => {
    assert.equal(layout([roof('r', 0, 0, 9, 8, 'X')]).thin.length, 0);
    assert.deepEqual(layout([roof('r', 0, 0, 9, 8, 'X', { thickness: 0.22 })]).thin.map(t => [t.thickness, Math.round(t.needed * 1000)]), [[0.22, 295]]);
});
