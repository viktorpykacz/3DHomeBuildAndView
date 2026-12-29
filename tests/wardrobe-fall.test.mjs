// Szafa pod skosem opadającym do tyłu i garderoby w układach L i U: node --test "tests/wardrobe-fall.test.mjs"
import test from 'node:test';
import assert from 'node:assert/strict';
import { roofFaces, slopeOver, fallOver, undersideAt } from '../StandaloneApp/wwwroot/roof.js';
import { newCloset, newUnderSlope, newWardrobe, trimFall, wardrobeModel, wardrobeNotes, wardrobeProfile, wardrobeSides, WARDROBE_PRESETS, WARDROBE_ZONES } from '../StandaloneApp/wwwroot/wardrobe.js';

const near = (a, b, msg = '', by = 1e-6) => assert.ok(Math.abs(a - b) < by, `${msg}: ${a} != ${b}`);
const faces = roofFaces([{ id: 'r', type: 'GABLE', x0: -5, x1: 5, z0: -4, z1: 4, pitch: 45, eave: 5, overhang: 0, thickness: 0.2, ridge: 'X' }]), BASE = 3.2;
const SPOT = { x: 0, z: -3.9, rotY: 0 }, RAW = { x: 1.6, y: 2.3, z: 0.6 }; // tył przy okapie
const sized = (doors, raw = RAW) => ({ ...raw, ...trimFall(raw, fallOver(faces, SPOT, raw, BASE, 0.02), doors) });
const all = m => [...m.body, ...m.shell, ...m.moving.flatMap(p => [...p.front, ...p.inside])];
const corners = p => p.axis === 'x' ? p.points : [[p.z - p.d / 2, p.y], [p.z + p.d / 2, p.y], [p.z + p.d / 2, p.y + p.h], [p.z - p.d / 2, p.y + p.h]];
const roofAt = d => undersideAt(faces, SPOT.x, SPOT.z + d).y - BASE - 0.02;

test('zarys do tyłu: od tylnej ściany w górę, a w bok nie ma go wcale', () => {
    const fall = fallOver(faces, SPOT, RAW, BASE, 0.02);
    near(fall[0][0], 0); near(fall.at(-1)[2], 0.6); near(fall[0][1], roofAt(0), 'tył');
    assert.equal(slopeOver(faces, SPOT, RAW, BASE), null);
    assert.equal(fallOver(faces, { x: 0, z: 0, rotY: 0 }, RAW, BASE), null, 'pod kalenicą');
    const front = { x: 0, z: -3.3, rotY: Math.PI };
    assert.equal(trimFall(RAW, fallOver(faces, front, RAW, BASE), 'NONE'), null, 'skos opadający do przodu zostaje przy równej górze');
});

test('front sięga dachu przy drzwiach, nic nie wystaje ponad skos', () => {
    for (const doors of ['NONE', 'HINGED', 'SLIDING']) for (const id of Object.keys(WARDROBE_PRESETS)) {
        const size = sized(doors), inner = { NONE: 0.6, HINGED: 0.578, SLIDING: 0.51 }[doors];
        near(size.y, Math.min(2.3, roofAt(inner)), doors, 0.0011);
        const m = wardrobeModel(size, { doors, top: 'SLOPE', columns: [{ zones: WARDROBE_PRESETS[id].make() }, { zones: WARDROBE_PRESETS[id].make() }] });
        for (const p of all(m)) {
            assert.ok(p.w > 0 && p.h > 0 && p.d > 0, `${doors} ${id} ${p.mat}`);
            for (const [z, y] of corners(p)) assert.ok(y <= roofAt(z) + 0.0015, `${doors} ${id} ${p.mat} z ${z.toFixed(3)} y ${y.toFixed(3)} dach ${roofAt(z).toFixed(3)}`);
        }
    }
});

test('każde wnętrze mieści się na każdej wysokości', () => {
    const size = sized('NONE');
    for (const kind of Object.keys(WARDROBE_ZONES)) for (const low of [0.3, 0.8, 1.2, 1.35]) {
        const m = wardrobeModel(size, { doors: 'NONE', top: 'SLOPE', columns: [{ zones: [{ kind: 'OPEN', height: low }, { kind }] }] });
        for (const p of all(m)) { assert.ok(p.w > 0 && p.h > 0 && p.d > 0, `${kind} ${low}`); for (const [z, y] of corners(p)) assert.ok(y <= roofAt(z) + 0.0015, `${kind} ${low} ${p.mat} ${z} ${y}`); }
    }
});

test('drzwi zostają zwykłe, szuflady na dole pełne, u góry płytsze', () => {
    const size = sized('HINGED'), config = { doors: 'HINGED', top: 'SLOPE', columns: [{ zones: [{ kind: 'DRAWERS', count: 5 }] }] }, m = wardrobeModel(size, config), pulls = m.frame.pulls.map(p => p.motion.dist);
    for (const p of m.moving.filter(p => p.motion.kind === 'HINGE')) assert.equal(p.front[0].shape, 'box');
    assert.ok(pulls[0] > pulls.at(-1), pulls.join());
    const shallow = { ...RAW, z: 0.36 }, tight = { ...shallow, ...trimFall(shallow, fallOver(faces, SPOT, shallow, BASE, 0.02), 'NONE') };
    assert.match(wardrobeNotes(tight, { doors: 'NONE', columns: [{ zones: [{ kind: 'DRAWERS', count: 5 }] }] }).join(), /za płytko/);
});

test('boki mają ścięty tylny róg, profil zamyka się przy podłodze', () => {
    const size = sized('NONE'), [left] = wardrobeSides(size);
    assert.equal(left.axis, 'x'); near(Math.min(...left.points.filter(p => p[0] < 0.002).map(p => p[1]).filter(y => y > 0.1)), roofAt(0), 'tył', 0.002);
    assert.deepEqual(wardrobeProfile(size)[0], [0, 0]);
});

test('garderoba L: w narożniku obie ściany mają tę samą wysokość', () => {
    // ściana A stoi tyłem do okapu, B prostopadle, przed jej licem
    const d = 0.5, a = { x: 2, y: 2.6, z: d }, A = { ...a, ...trimFall(a, fallOver(faces, { x: 0, z: -3.9, rotY: 0 }, a, BASE, 0.02), 'NONE') };
    const b = { x: 2, y: 2.6, z: d }, slope = slopeOver(faces, { x: 1, z: -3.9 + d + 1, rotY: -Math.PI / 2 }, b, BASE, 0.02), ends = [slope[0][1], slope.at(-1)[3]];
    near(Math.min(...ends), A.y, 'styk', 0.002);
});

test('kolumna w narożniku pod skosem zostawia dojście', () => {
    for (const side of [1, -1]) {
        const slope = side > 0 ? [[-1.2, 2.3, 0.2, 2.3], [0.2, 2.3, 1.2, 1.3]] : [[-1.2, 1.3, -0.2, 2.3], [-0.2, 2.3, 1.2, 2.3]], size = { x: 2.4, y: 2.3, z: 0.5, slope };
        for (const corner of [{ side, depth: 0.5 }, { side: -side, depth: 0.5 }]) {
            const config = newUnderSlope(size, (width, at) => newCloset(width, 2.3, at), corner), notes = wardrobeNotes(size, { ...config, top: 'SLOPE' }, corner);
            assert.deepEqual(notes, [], `${side} ${corner.side}`);
        }
    }
});

test('bez zarysu nic się nie zmienia', () => {
    const size = { x: 2, y: 2.4, z: 0.6 }, config = newWardrobe(2, 2.4);
    assert.deepEqual(wardrobeModel(size, { ...config, top: 'SLOPE' }).shell, wardrobeModel(size, config).shell);
});
