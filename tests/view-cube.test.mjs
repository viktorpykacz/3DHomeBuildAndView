import test from 'node:test';
import assert from 'node:assert/strict';
import { SIDES_OF_CUBE, cubeCells, cubeView, ringTurn, sideLabels, turnTo } from '../StandaloneApp/wwwroot/view-cube.js';

const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} ≠ ${b}`);
const deg = v => v * Math.PI / 180;

test('kostka: klik ustawia kamerę po klikniętej stronie', () => {
    // Kamera stoi w kierunku (sin yaw, cos yaw), jak w updateCameraTransform
    for (const [x, z] of [[0, 1], [1, 0], [0, -1], [-1, 0], [1, 1], [-1, -1]]) {
        const { yaw } = cubeView([x, 0, z]), l = Math.hypot(x, z);
        near(Math.sin(yaw), x / l);
        near(Math.cos(yaw), z / l);
    }
    near(cubeView([1, 1, 1]).pitch, Math.atan(1 / Math.SQRT2));
    near(cubeView([0, 1, 1]).pitch, Math.PI / 4);
    assert.ok(cubeView([0, 1, 0]).pitch > 1.4);
    assert.equal(cubeView([0, 1, 0]).yaw, 0); // z góry układ jak na rzucie
    assert.ok(cubeView([0, -1, 1]).pitch >= 0.15); // nigdy spod ziemi
});

test('kostka: pole na ściance leży tam, gdzie kierunek, który ustawia', () => {
    // Te same obroty, co w CSS (y w dół): najpierw translateZ, potem rotateX albo rotateY
    const place = (face, [x, y, z]) => {
        const { rx, ry } = SIDES_OF_CUBE[face], [a, b] = [deg(rx), deg(ry)];
        const [y1, z1] = [y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
        return [x * Math.cos(b) + z1 * Math.sin(b), -y1, -x * Math.sin(b) + z1 * Math.cos(b)];
    };
    for (const face of Object.keys(SIDES_OF_CUBE)) for (const { col, row, dir } of cubeCells(face)) {
        place(face, [col, row, 1]).forEach((v, i) => near(v, dir[i]));
    }
});

test('kostka: napisy ścian według północy, bez niej strony domu', () => {
    assert.deepEqual(sideLabels(null), { FRONT: 'Przód', RIGHT: 'Prawo', BACK: 'Tył', LEFT: 'Lewo' });
    assert.deepEqual(sideLabels(0), { FRONT: 'S', RIGHT: 'E', BACK: 'N', LEFT: 'W' });
    // Północ odchylona o 45° w prawo od góry rzutu: tył domu patrzy na północny zachód
    assert.deepEqual(sideLabels(45), { FRONT: 'SE', RIGHT: 'NE', BACK: 'NW', LEFT: 'SW' });
    assert.equal(sideLabels(-350).BACK, 'N');
});

test('pierścień: na rzucie obrócony o północ, z boku u góry jest kierunek patrzenia', () => {
    near(ringTurn(30, null), 30);
    near(ringTurn(0, { x: 0, z: -1 }), 0);      // patrzy na północ
    near(ringTurn(0, { x: 1, z: 0 }), -90);     // patrzy na wschód: E u góry
});

test('obrót: najkrótszą drogą', () => {
    near(turnTo(0.1, 2 * Math.PI - 0.1), -0.1);
    near(turnTo(-Math.PI + 0.1, Math.PI - 0.1), -Math.PI - 0.1);
    near(turnTo(20, 20 + 0.5), 20.5);
});
