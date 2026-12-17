import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MotionScale, maxRatio } from '../StandaloneApp/wwwroot/render-quality.js';

/** Karta, dla której czas klatki to stała część plus część zależna od liczby pikseli. */
const run = (motion, ratio, fixed, perPixel, frames = 400) => {
    for (let i = 0; i < frames; i++) motion.frame(fixed + perPixel * (motion.scale * ratio) ** 2, ratio);
    return motion.scale;
};

test('gęstość pikseli nie przekracza gęstości ekranu ani 2', () => {
    assert.equal(maxRatio('AUTO', 1), 1);
    assert.equal(maxRatio('HIGH', 3), 2);
    assert.equal(maxRatio('FAST', 2), 1);
    assert.equal(maxRatio('FAST', 0.9), 0.9);
});

test('płynny obraz zostaje w pełnej rozdzielczości', () => assert.equal(run(new MotionScale(), 2, 4, 2), 1));

test('za dużo pikseli: skala spada, aż klatki są płynne', () => {
    const motion = new MotionScale(), scale = run(motion, 2, 5, 8);
    assert.ok(scale < 1 && 5 + 8 * (scale * 2) ** 2 <= 20);
});

test('gdy piksele nie są wąskim gardłem, rozdzielczość wraca', () => {
    const motion = new MotionScale();
    assert.equal(run(motion, 2, 40, 0.1), 1);
    assert.ok(motion.locked);
});

test('rozdzielczość ma dolną granicę', () => assert.ok(run(new MotionScale(), 2, 5, 400) * 2 >= 0.75));

test('krótka przerwa w ruchu nie liczy się jako wolna klatka', () => {
    const motion = new MotionScale();
    for (let i = 0; i < 200; i++) { if (i % 10 === 0) motion.pause(); motion.frame(i % 10 === 9 ? 500 : 8, 2); }
    assert.equal(motion.scale, 1);
});
