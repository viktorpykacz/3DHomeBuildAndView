import test from 'node:test';
import assert from 'node:assert/strict';
import { FIXTURES, applyScene, fixtureParts, kelvinColor, lampPower, readLamp } from '../StandaloneApp/wwwroot/luminaires.js';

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
