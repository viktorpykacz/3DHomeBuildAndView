import test from 'node:test';
import assert from 'node:assert/strict';
import {
    FIXTURES, KELVINS, LAMP_FINISHES, LED_LENGTH, PENDANT_DROP,
    applyScene, beamOf, beamPool, dropOf, fixtureParts, furnitureLamp, kelvinColor, lampOutput, lampPower, readLamp, spotGrid
} from '../StandaloneApp/wwwroot/luminaires.js';

test('domyślne oprawy zależą od miejsca montażu', () => {
    assert.deepEqual(readLamp({ mount: 'CEILING' }), { fixture: 'PLAFOND', kelvin: 3000, lumen: 1600 });
    assert.deepEqual(readLamp({ mount: 'WALL', fixture: 'PENDANT' }), { fixture: 'SCONCE', kelvin: 3000, lumen: 500 });
    assert.deepEqual(readLamp({ mount: 'CEILING', fixture: 'SPOT', kelvin: 4000, lumen: 99999 }), { fixture: 'SPOT', kelvin: 4000, lumen: 5000 });
    assert.equal(readLamp({ mount: 'CEILING', kelvin: 1234 }).kelvin, 3000);
});

test('barwa: ciepła ma mniej niebieskiego niż chłodna', () => {
    const blue = c => c & 0xff, red = c => c >> 16;
    assert.ok(blue(kelvinColor(2700)) < blue(kelvinColor(4000)));
    assert.ok(blue(kelvinColor(4000)) < blue(kelvinColor(5000)));
    assert.equal(red(kelvinColor(3000)), 255);
});

test('jasność: plafon 1600 lm świeci jak dawna lampa sufitowa', () => {
    assert.ok(Math.abs(lampPower(1600) - 7.5) < 0.05);
    assert.ok(Math.abs(lampPower(500) - 2.35) < 0.05);
});

test('każda oprawa ma bryłę, świecącą część i źródło przed oprawą', () => {
    for (const id of Object.keys(FIXTURES)) {
        const { parts, lightZ } = fixtureParts(id);
        assert.ok(parts.some(p => p.mat === 'glow'), id);
        assert.ok(parts.every(p => p.w > 0 && p.h > 0 && p.d > 0), id);
        assert.ok(lightZ > Math.max(...parts.map(p => p.z)), id);
    }
    assert.ok(fixtureParts('PENDANT').lightZ > 0.6, 'lampa wisząca świeci nisko');
});

test('profil LED: długość w granicach, obrót na suficie, taśma na ścianie zawsze poziomo', () => {
    assert.equal(readLamp({ mount: 'CEILING', fixture: 'LED_LINE' }).length, 1.2);
    assert.equal(readLamp({ mount: 'WALL', fixture: 'LED_STRIP', length: 40 }).length, 6);
    assert.equal('length' in readLamp({ mount: 'CEILING', length: 3 }), false);
    const across = fixtureParts('LED_LINE', undefined, { length: 2, turn: 'Z' }).parts[0], wall = fixtureParts('LED_STRIP', undefined, { length: 2, turn: 'Z' }).parts[0];
    assert.equal(across.h, 2);
    assert.equal(wall.w, 2);
});

test('scena światła zmienia tylko lampy ze swojego zakresu', () => {
    assert.deepEqual(applyScene({ scope: ['a', 'b'], on: ['a'] }, ['a', 'b', 'c']), [{ id: 'a', on: true }, { id: 'b', on: false }]);
    assert.deepEqual(applyScene({ on: ['c'] }, ['a', 'c']), [{ id: 'a', on: false }, { id: 'c', on: true }]);
});

test('zamrożone wyniki siedmiu dotychczasowych opraw bez nowych pól', () => {
    const expectedRead = {
        PLAFOND: { fixture: 'PLAFOND', kelvin: 3000, lumen: 1600 },
        PENDANT: { fixture: 'PENDANT', kelvin: 3000, lumen: 1200 },
        LED_LINE: { fixture: 'LED_LINE', kelvin: 3000, lumen: 1800, length: 1.2, turn: 'X' },
        SPOT: { fixture: 'SPOT', kelvin: 3000, lumen: 450 },
        SCONCE: { fixture: 'SCONCE', kelvin: 3000, lumen: 500 },
        UPDOWN: { fixture: 'UPDOWN', kelvin: 3000, lumen: 700 },
        LED_STRIP: { fixture: 'LED_STRIP', kelvin: 3000, lumen: 800, length: 1.2, turn: 'X' }
    };
    const expectedParts = {
        PLAFOND: {
            lightZ: 0.15,
            parts: [
                { shape: 'box', mat: 'body', x: 0, y: 0, z: 0.02, w: 0.28, h: 0.28, d: 0.04 },
                { shape: 'box', mat: 'glow', x: 0, y: 0, z: 0.042, w: 0.22000000000000003, h: 0.22000000000000003, d: 0.01 }
            ]
        },
        PENDANT: {
            lightZ: 0.75,
            parts: [
                { shape: 'tube', mat: 'body', x: 0, y: 0, z: 0.01, w: 0.1, h: 0.1, d: 0.02 },
                { shape: 'tube', mat: 'cord', x: 0, y: 0, z: 0.24, w: 0.008, h: 0.008, d: 0.48 },
                { shape: 'tube', mat: 'body', x: 0, y: 0, z: 0.59, w: 0.28, h: 0.28, d: 0.22 },
                { shape: 'tube', mat: 'glow', x: 0, y: 0, z: 0.702, w: 0.22400000000000003, h: 0.22400000000000003, d: 0.004 }
            ]
        },
        LED_LINE: {
            lightZ: 0.12,
            parts: [
                { shape: 'box', mat: 'body', x: 0, y: 0, z: 0.015, w: 1.2, h: 0.05, d: 0.03 },
                { shape: 'box', mat: 'glow', x: 0, y: 0, z: 0.031, w: 1.19, h: 0.034999999999999996, d: 0.004 }
            ]
        },
        SPOT: {
            lightZ: 0.12,
            parts: [
                { shape: 'tube', mat: 'body', x: 0, y: 0, z: 0.004, w: 0.09, h: 0.09, d: 0.008 },
                { shape: 'tube', mat: 'glow', x: 0, y: 0, z: 0.009, w: 0.05, h: 0.05, d: 0.003 }
            ]
        },
        SCONCE: {
            lightZ: 0.15,
            parts: [
                { shape: 'box', mat: 'body', x: 0, y: 0, z: 0.01, w: 0.196, h: 0.14, d: 0.02 },
                { shape: 'box', mat: 'glow', x: 0, y: 0, z: 0.03, w: 0.28, h: 0.28, d: 0.02 }
            ]
        },
        UPDOWN: {
            lightZ: 0.12,
            parts: [
                { shape: 'box', mat: 'body', x: 0, y: 0, z: 0.05, w: 0.08, h: 0.16, d: 0.1 },
                { shape: 'box', mat: 'glow', x: 0, y: 0.081, z: 0.05, w: 0.06, h: 0.003, d: 0.08 },
                { shape: 'box', mat: 'glow', x: 0, y: -0.081, z: 0.05, w: 0.06, h: 0.003, d: 0.08 }
            ]
        },
        LED_STRIP: {
            lightZ: 0.12,
            parts: [
                { shape: 'box', mat: 'body', x: 0, y: 0, z: 0.006, w: 1.2, h: 0.016, d: 0.012 },
                { shape: 'box', mat: 'glow', x: 0, y: 0, z: 0.013000000000000001, w: 1.19, h: 0.0112, d: 0.004 }
            ]
        }
    };
    const actualParts = Object.fromEntries(Object.keys(expectedRead).map(id => [id, fixtureParts(id)]));
    for (const [id, expected] of Object.entries(expectedRead)) {
        assert.deepEqual(readLamp({ mount: FIXTURES[id].mount, fixture: id }), expected, id);
    }
    assert.deepEqual(actualParts, expectedParts);
});

function hasNoNanOrUndefined(value) {
    if (value === undefined) return false;
    if (typeof value === 'number') return !Number.isNaN(value);
    if (Array.isArray(value)) return value.every(hasNoNanOrUndefined);
    if (value && typeof value === 'object') return Object.values(value).every(hasNoNanOrUndefined);
    return true;
}

test('katalog nowych opraw i wykończeń LAMP_FINISHES', () => {
    assert.equal(Object.keys(FIXTURES).length, 14);
    assert.deepEqual(Object.keys(LAMP_FINISHES), ['white', 'black', 'brass', 'copper', 'steel', 'wood']);
    for (const [key, f] of Object.entries(LAMP_FINISHES)) {
        assert.equal(typeof f.name, 'string', key);
        assert.match(f.color, /^#[0-9a-f]{6}$/, key);
        assert.ok(f.roughness >= 0 && f.roughness <= 1, key);
        assert.ok(f.metalness >= 0 && f.metalness <= 1, key);
    }
    assert.equal(FIXTURES.TUBE.lumen, 600);
    assert.equal(FIXTURES.TRACK.lumen, 2400);
    assert.equal(FIXTURES.CHANDELIER.lumen, 2400);
    assert.equal(FIXTURES.PENDANT_BAR.lumen, 2200);
    assert.equal(FIXTURES.PENDANT_GROUP.lumen, 1800);
    assert.equal(FIXTURES.MIRROR.lumen, 800);
    assert.equal(FIXTURES.STEP.lumen, 100);
    assert.deepEqual([FIXTURES.SPOT.beam, FIXTURES.TUBE.beam, FIXTURES.TRACK.beam, FIXTURES.STEP.beam], [38, 38, 24, 60]);
    for (const id of ['PENDANT', 'CHANDELIER', 'PENDANT_BAR', 'PENDANT_GROUP']) assert.equal(FIXTURES[id].hangs, true, id);
});

test('readLamp: granice ustawień, odrzucanie przy złej oprawie, dropOf, beamOf i lampOutput', () => {
    // finish
    for (const finish of Object.keys(LAMP_FINISHES)) {
        assert.equal(readLamp({ mount: 'CEILING', finish }).finish, finish);
    }
    assert.equal('finish' in readLamp({ mount: 'CEILING', finish: 'gold' }), false);
    assert.equal('finish' in readLamp({ mount: 'CEILING', finish: '' }), false);

    // drop: 0.2–2.5 m, tylko oprawy z hangs
    assert.equal(readLamp({ mount: 'CEILING', fixture: 'PENDANT', drop: 0.05 }).drop, 0.2);
    assert.equal(readLamp({ mount: 'CEILING', fixture: 'CHANDELIER', drop: 5 }).drop, 2.5);
    assert.equal(readLamp({ mount: 'CEILING', fixture: 'PENDANT_BAR', drop: 1.1 }).drop, 1.1);
    assert.equal('drop' in readLamp({ mount: 'CEILING', fixture: 'PENDANT' }), false);
    assert.equal('drop' in readLamp({ mount: 'CEILING', fixture: 'PLAFOND', drop: 1.0 }), false);
    assert.equal('drop' in readLamp({ mount: 'CEILING', fixture: 'TUBE', drop: 1.0 }), false);
    assert.equal('drop' in readLamp({ mount: 'WALL', fixture: 'MIRROR', drop: 1.0 }), false);

    // beam: 10–120°, tylko oprawy z beam
    assert.equal(readLamp({ mount: 'CEILING', fixture: 'SPOT', beam: 3 }).beam, 10);
    assert.equal(readLamp({ mount: 'CEILING', fixture: 'TUBE', beam: 180 }).beam, 120);
    assert.equal(readLamp({ mount: 'CEILING', fixture: 'TRACK', beam: 36 }).beam, 36);
    assert.equal(readLamp({ mount: 'WALL', fixture: 'STEP', beam: 75 }).beam, 75);
    assert.equal('beam' in readLamp({ mount: 'CEILING', fixture: 'TUBE' }), false);
    assert.equal('beam' in readLamp({ mount: 'CEILING', fixture: 'PLAFOND', beam: 40 }), false);
    assert.equal('beam' in readLamp({ mount: 'CEILING', fixture: 'PENDANT', beam: 40 }), false);
    assert.equal('beam' in readLamp({ mount: 'WALL', fixture: 'SCONCE', beam: 40 }), false);

    // heads: zawsze w wyniku dla TRACK (1–8, dom. 3) i PENDANT_GROUP (2–6, dom. 3), odrzucane gdzie indziej
    assert.equal(readLamp({ mount: 'CEILING', fixture: 'TRACK' }).heads, 3);
    assert.equal(readLamp({ mount: 'CEILING', fixture: 'TRACK', heads: 0 }).heads, 1);
    assert.equal(readLamp({ mount: 'CEILING', fixture: 'TRACK', heads: 20 }).heads, 8);
    assert.equal(readLamp({ mount: 'CEILING', fixture: 'TRACK', heads: 4.6 }).heads, 5);
    assert.equal(readLamp({ mount: 'CEILING', fixture: 'PENDANT_GROUP' }).heads, 3);
    assert.equal(readLamp({ mount: 'CEILING', fixture: 'PENDANT_GROUP', heads: 1 }).heads, 2);
    assert.equal(readLamp({ mount: 'CEILING', fixture: 'PENDANT_GROUP', heads: 9 }).heads, 6);
    for (const id of ['PLAFOND', 'PENDANT', 'TUBE', 'CHANDELIER', 'PENDANT_BAR', 'MIRROR', 'STEP']) {
        assert.equal('heads' in readLamp({ mount: FIXTURES[id].mount, fixture: id, heads: 4 }), false, id);
    }

    // dim: 1–99 %
    assert.equal(readLamp({ mount: 'CEILING', dim: 0 }).dim, 1);
    assert.equal(readLamp({ mount: 'CEILING', dim: -20 }).dim, 1);
    assert.equal(readLamp({ mount: 'CEILING', dim: 100 }).dim, 99);
    assert.equal(readLamp({ mount: 'CEILING', dim: 45 }).dim, 45);
    assert.equal('dim' in readLamp({ mount: 'CEILING' }), false);

    // dropOf, beamOf, lampOutput
    assert.equal(dropOf(readLamp({ mount: 'CEILING', fixture: 'PENDANT' })), PENDANT_DROP);
    assert.equal(dropOf(readLamp({ mount: 'CEILING', fixture: 'CHANDELIER', drop: 1.4 })), 1.4);
    assert.equal(dropOf(readLamp({ mount: 'CEILING', fixture: 'PLAFOND' })), 0);
    assert.equal(beamOf(readLamp({ mount: 'CEILING', fixture: 'SPOT' })), 38);
    assert.equal(beamOf(readLamp({ mount: 'CEILING', fixture: 'TRACK', beam: 15 })), 15);
    assert.equal(beamOf(readLamp({ mount: 'WALL', fixture: 'STEP' })), 60);
    assert.equal(beamOf(readLamp({ mount: 'CEILING', fixture: 'PLAFOND' })), null);
    assert.equal(beamOf(readLamp({ mount: 'CEILING', fixture: 'PENDANT' })), null);
    assert.equal(lampOutput(readLamp({ mount: 'CEILING', fixture: 'PLAFOND' })), 1600);
    assert.equal(lampOutput(readLamp({ mount: 'CEILING', fixture: 'PLAFOND', dim: 25 })), 400);
    assert.equal(lampOutput(readLamp({ mount: 'WALL', fixture: 'STEP', dim: 50 })), 50);
});

test('bryły wszystkich opraw dla skrajnych drop, heads, length i obu turn', () => {
    const allowedMats = new Set(['body', 'glow', 'cord']);
    const allowedShapes = new Set(['box', 'tube']);
    for (const id of Object.keys(FIXTURES)) {
        for (const drop of [0.2, PENDANT_DROP, 2.5]) {
            for (const heads of [1, 2, 6, 8]) {
                for (const length of [LED_LENGTH.min, LED_LENGTH.typical, LED_LENGTH.max]) {
                    for (const turn of ['X', 'Z']) {
                        const res = fixtureParts(id, undefined, { drop, heads, length, turn });
                        assert.ok(hasNoNanOrUndefined(res), `${id} NaN/undefined`);
                        assert.ok(res.parts.some(p => p.mat === 'glow'), `${id} glow`);
                        for (const p of res.parts) {
                            assert.ok(allowedMats.has(p.mat), `${id} mat ${p.mat}`);
                            assert.ok(allowedShapes.has(p.shape), `${id} shape ${p.shape}`);
                            assert.ok(p.w > 0 && p.h > 0 && p.d > 0, `${id} wymiary > 0`);
                            assert.ok(res.lightZ > p.z + p.d / 2, `${id} lightZ dalej niż bryła`);
                        }
                    }
                }
            }
        }
    }

    // Zwis opraw wiszących zmienia wysokość dołu i lightZ
    for (const id of ['PENDANT', 'CHANDELIER', 'PENDANT_BAR', 'PENDANT_GROUP']) {
        const short = fixtureParts(id, undefined, { drop: 0.25 });
        const long = fixtureParts(id, undefined, { drop: 1.8 });
        assert.ok(Math.abs(short.lightZ - 0.3) < 0.02, id);
        assert.ok(Math.abs(long.lightZ - 1.85) < 0.02, id);
        assert.ok(short.parts.some(p => p.mat === 'cord'), `${id} przewód`);
    }

    // Liczba źródeł w TRACK i PENDANT_GROUP oraz 5 ramion w CHANDELIER
    assert.equal(fixtureParts('TRACK', undefined, { heads: 1 }).parts.filter(p => p.mat === 'glow').length, 1);
    assert.equal(fixtureParts('TRACK', undefined, { heads: 8 }).parts.filter(p => p.mat === 'glow').length, 8);
    assert.equal(fixtureParts('PENDANT_GROUP', undefined, { heads: 2 }).parts.filter(p => p.mat === 'glow').length, 2);
    assert.equal(fixtureParts('PENDANT_GROUP', undefined, { heads: 6 }).parts.filter(p => p.mat === 'glow').length, 6);
    assert.equal(fixtureParts('CHANDELIER').parts.filter(p => p.mat === 'glow').length, 5);
    assert.equal(fixtureParts('PENDANT_BAR').parts.filter(p => p.mat === 'cord').length, 2);

    // Obrót turn działa dla opraw linear na suficie, a na ścianie (MIRROR, LED_STRIP) zostaje poziomo
    for (const id of ['LED_LINE', 'TRACK', 'PENDANT_BAR', 'PENDANT_GROUP']) {
        const xParts = fixtureParts(id, undefined, { length: 2.4, turn: 'X', heads: 4 }).parts;
        const zParts = fixtureParts(id, undefined, { length: 2.4, turn: 'Z', heads: 4 }).parts;
        const maxWX = Math.max(...xParts.map(p => Math.abs(p.x) + p.w / 2));
        const maxHZ = Math.max(...zParts.map(p => Math.abs(p.y) + p.h / 2));
        assert.ok(Math.abs(maxWX - 1.2) < 1e-6, `${id} X`);
        assert.ok(Math.abs(maxHZ - 1.2) < 1e-6, `${id} Z`);
    }
    const mirrorX = fixtureParts('MIRROR', undefined, { length: 1.5, turn: 'X' }).parts;
    const mirrorZ = fixtureParts('MIRROR', undefined, { length: 1.5, turn: 'Z' }).parts;
    assert.deepEqual(mirrorZ, mirrorX);
});

test('świecące lampy z katalogu mebli i promień plamy światła beamPool', () => {
    const floor = furnitureLamp('floor_lamp', { x: 0.4, y: 1.6, z: 0.4 });
    const table = furnitureLamp('table_lamp', { x: 0.3, y: 0.5, z: 0.3 });
    assert.ok(Math.abs(floor.y - 1.44) < 1e-9);
    assert.ok(Object.hasOwn(KELVINS, floor.kelvin) && floor.lumen > 0);
    assert.ok(Math.abs(table.y - 0.4) < 1e-9);
    assert.ok(Object.hasOwn(KELVINS, table.kelvin) && table.lumen > 0);
    assert.equal(furnitureLamp('dining_table', { x: 1.8, y: 0.76, z: 0.9 }), null);
    assert.equal(furnitureLamp(null), null);

    assert.ok(Math.abs(beamPool(2, 90) - 2) < 1e-9);
    assert.ok(beamPool(2.5, 38) > beamPool(2.5, 24));
    assert.ok(beamPool(3, 38) > beamPool(2, 38));
    assert.equal(beamPool(0, 38), 0);
    assert.equal(beamPool(-1, 38), 0);
});

function edgeDist(outline, x, z) {
    return Math.min(...outline.map((a, i) => {
        const b = outline[(i + 1) % outline.length], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz;
        const t = l2 ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)) : 0;
        return Math.hypot(x - (a[0] + t * dx), z - (a[1] + t * dz));
    }));
}

test('spotGrid: prostokąt, kształt L, otwór i bardzo mały pokój', () => {
    // Prostokąt 4 × 3 m
    const rect = [[0, 0], [4, 0], [4, 3], [0, 3]];
    const grid = spotGrid(rect, { spacing: 1.2, margin: 0.6 });
    assert.equal(grid.length, 12);
    const xs = [...new Set(grid.map(p => Number(p.x.toFixed(6))))].sort((a, b) => a - b);
    const zs = [...new Set(grid.map(p => Number(p.z.toFixed(6))))].sort((a, b) => a - b);
    assert.equal(xs.length, 4);
    assert.equal(zs.length, 3);
    assert.ok(Math.abs((xs[0] + xs.at(-1)) / 2 - 2) < 1e-5, 'wyśrodkowanie X');
    assert.ok(Math.abs((zs[0] + zs.at(-1)) / 2 - 1.5) < 1e-5, 'wyśrodkowanie Z');
    for (let i = 1; i < xs.length; i++) {
        assert.ok(xs[i] - xs[i - 1] <= 1.2 + 1e-6);
        assert.ok(Math.abs((xs[i] - xs[i - 1]) - (xs[1] - xs[0])) < 1e-5, 'równe odstępy X');
    }
    for (let i = 1; i < zs.length; i++) {
        assert.ok(zs[i] - zs[i - 1] <= 1.2 + 1e-6);
        assert.ok(Math.abs((zs[i] - zs[i - 1]) - (zs[1] - zs[0])) < 1e-5, 'równe odstępy Z');
    }
    for (const p of grid) assert.ok(edgeDist(rect, p.x, p.z) >= 0.6 - 1e-6);

    // Kształt L: brak punktów poza obrysem i bliżej niż margin od ścian wewnętrznych
    const lShape = [[0, 0], [4, 0], [4, 2], [2, 2], [2, 4], [0, 4]];
    const lGrid = spotGrid(lShape, { spacing: 1.0, margin: 0.6 });
    assert.ok(lGrid.length >= 6);
    for (const p of lGrid) {
        assert.ok(!(p.x >= 2 && p.z >= 2), 'poza wycięciem L');
        assert.ok(edgeDist(lShape, p.x, p.z) >= 0.6 - 1e-6, 'odstęp od każdej ściany L');
    }

    // Z otworem (zarówno wielokąt, jak i prostokąt { x0, z0, x1, z1 })
    const withPolyHole = spotGrid(rect, { spacing: 1.0, margin: 0.5, holes: [[[1.2, 0.8], [2.8, 0.8], [2.8, 2.2], [1.2, 2.2]]] });
    const withRectHole = spotGrid(rect, { spacing: 1.0, margin: 0.5, holes: [{ x0: 1.2, z0: 0.8, x1: 2.8, z1: 2.2 }] });
    assert.deepEqual(withRectHole, withPolyHole);
    assert.ok(withPolyHole.length > 0 && withPolyHole.length < spotGrid(rect, { spacing: 1.0, margin: 0.5 }).length);
    for (const p of withPolyHole) assert.ok(p.x < 1.2 || p.x > 2.8 || p.z < 0.8 || p.z > 2.2);

    // Bardzo mały pokój: jeden punkt w środku, o ile środek leży w obrysie
    const tiny = [[0, 0], [0.9, 0], [0.9, 0.8], [0, 0.8]];
    assert.deepEqual(spotGrid(tiny, { spacing: 1.2, margin: 0.6 }), [{ x: 0.45, z: 0.4 }]);
    const tinyL = [[0, 0], [1, 0], [1, 0.25], [0.25, 0.25], [0.25, 1], [0, 1]]; // środek (0.5, 0.5) poza obrysem
    assert.deepEqual(spotGrid(tinyL, { spacing: 1.2, margin: 0.6 }), []);
});

test('sceny światła z dim i bez dim', () => {
    assert.deepEqual(
        applyScene({ scope: ['a', 'b', 'c'], on: ['a', 'c'], dim: { a: 40, b: 30, c: 120 } }, ['a', 'b', 'c', 'd']),
        [{ id: 'a', on: true, dim: 40 }, { id: 'b', on: false }, { id: 'c', on: true, dim: 99 }]
    );
    assert.deepEqual(
        applyScene({ on: ['a'], dim: { a: 0 } }, ['a', 'b']),
        [{ id: 'a', on: true, dim: 1 }, { id: 'b', on: false }]
    );
    assert.deepEqual(
        applyScene({ on: ['a'] }, ['a', 'b']),
        [{ id: 'a', on: true }, { id: 'b', on: false }]
    );
});

test('wspólne: niemutowalność argumentów, brak NaN/undefined i odporność na puste dane', () => {
    const mep = Object.freeze({ mount: 'CEILING', fixture: 'TRACK', finish: 'brass', beam: 30, heads: 4, dim: 60, length: 1.8, turn: 'Z' });
    const size = Object.freeze({ w: 0.3, h: 0.3, d: 0.05 });
    const opts = Object.freeze({ length: 1.8, turn: 'Z', drop: 0.9, heads: 4 });
    const outline = Object.freeze([[0, 0], [3, 0], [3, 3], [0, 3]].map(p => Object.freeze(p)));
    const holes = Object.freeze([Object.freeze([[1, 1], [1.4, 1], [1.4, 1.4], [1, 1.4]].map(p => Object.freeze(p)))]);
    const gridOpts = Object.freeze({ spacing: 1.0, margin: 0.5, holes });
    const scene = Object.freeze({ scope: Object.freeze(['a', 'b']), on: Object.freeze(['a']), dim: Object.freeze({ a: 50 }) });
    const ids = Object.freeze(['a', 'b']);

    const results = [
        readLamp(mep), readLamp(), readLamp(null),
        dropOf(mep), dropOf(), dropOf(null),
        beamOf(mep), beamOf(), beamOf(null),
        lampOutput(mep), lampOutput(), lampOutput(null),
        kelvinColor(3000), kelvinColor(),
        lampPower(1600), lampPower(),
        fixtureParts('TRACK', size, opts), fixtureParts(), fixtureParts(null, null, null),
        furnitureLamp('floor_lamp', Object.freeze({ x: 0.4, y: 1.6, z: 0.4 })), furnitureLamp(),
        beamPool(2.4, 38), beamPool(),
        spotGrid(outline, gridOpts), spotGrid(), spotGrid(null, null), spotGrid([]),
        applyScene(scene, ids), applyScene(), applyScene(null, null)
    ];
    for (const r of results) assert.ok(hasNoNanOrUndefined(r));
});

test('spotGrid: wąski korytarz dostaje cały rząd oczek na środku', () => {
    const grid = spotGrid([[0, 0], [5, 0], [5, 1], [0, 1]], { spacing: 1.2 });
    assert.equal(grid.length, 5);
    assert.ok(grid.every(p => p.z === 0.5 && p.x >= 0.6 - 1e-9 && p.x <= 4.4 + 1e-9));
});
