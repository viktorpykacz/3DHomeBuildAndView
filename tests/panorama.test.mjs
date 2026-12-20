import test from 'node:test';
import assert from 'node:assert/strict';
import { CUBE_FACES, cubeLookup, equirect, panoramaDirection } from '../StandaloneApp/wwwroot/panorama.js';

test('środek każdej ściany sześcianu trafia w jej środek obrazu', () => {
    CUBE_FACES.forEach((face, i) => {
        const r = cubeLookup(face.f);
        assert.equal(r.face, i);
        assert.ok(Math.abs(r.x - 0.5) < 1e-9 && Math.abs(r.y - 0.5) < 1e-9);
    });
});

test('w prawo i w górę obrazu ściany jak w kamerze', () => {
    const front = cubeLookup([0.3, 0.2, -1]);
    assert.equal(front.face, 5);
    assert.ok(front.x > 0.5 && front.y < 0.5);
    const up = cubeLookup([0, 1, -0.3]);
    assert.equal(up.face, 2);
    assert.ok(up.y > 0.5, 'przód jest u dołu obrazu sufitu');
});

test('środek panoramy patrzy przed kamerę, prawa ćwiartka w prawo, góra w górę', () => {
    const near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 1e-9);
    assert.ok(near(panoramaDirection(0.5, 0.5), [0, 0, -1]));
    assert.ok(near(panoramaDirection(0.75, 0.5), [1, 0, 0]));
    assert.ok(Math.abs(panoramaDirection(0.5, 0)[1] - 1) < 1e-9);
    assert.ok(near(panoramaDirection(0.5, 0.5, Math.PI / 2), [-1, 0, 0]), 'kamera obrócona w lewo patrzy na -x');
});

test('złożenie panoramy bierze kolor ściany z danego kierunku', () => {
    const size = 4, faces = CUBE_FACES.map((_, i) => new Uint8ClampedArray(size * size * 4).fill(i * 40));
    const out = equirect(faces, size, 16);
    const at = (i, j) => out[(j * 16 + i) * 4];
    assert.equal(at(8, 4), 5 * 40, 'środek: przód (-z)');
    assert.equal(at(12, 4), 0, 'prawo: +x');
    assert.equal(at(8, 0), 2 * 40, 'góra');
    assert.equal(out.length, 16 * 8 * 4);
});
