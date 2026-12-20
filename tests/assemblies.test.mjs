import test from 'node:test';
import assert from 'node:assert/strict';
import { ASSEMBLIES, RULES, assemblyThickness, readEnvelope, roomHeatLoss, roomTemperature, uValue } from '../StandaloneApp/wwwroot/assemblies.js';

const near = (a, b, eps = 0.005) => assert.ok(Math.abs(a - b) < eps, `${a} ≠ ${b}`);

test('U ściany z pustaka i styropianu grafitowego 15 cm', () => {
    // R = 0,13 + 0,015/0,4 + 0,25/0,3 + 0,15/0,031 + 0,005/0,7 + 0,04 ≈ 5,887
    near(uValue('wallCeramicEps'), 1 / 5.887, 0.002);
    assert.ok(uValue('wallCeramicEps') <= RULES.WALL);
    near(assemblyThickness('wallCeramicEps'), 0.42, 1e-9);
});

test('ściana bez docieplenia nie spełnia wymagań, dach z 30 cm wełny spełnia', () => {
    assert.ok(uValue('wallCeramicSingle') > RULES.WALL);
    assert.ok(uValue('roofWool30') <= RULES.ROOF);
    assert.ok(uValue('groundEps15') <= RULES.GROUND);
});

test('każdy typ ma znane warstwy i dodatnie U', () => {
    for (const id of Object.keys(ASSEMBLIES)) assert.ok(uValue(id) > 0 && uValue(id) < 3, id);
    assert.equal(uValue('nieznany'), null);
});

test('ustawienia: domyślne, zły typ i granice', () => {
    const e = readEnvelope({ wall: 'roofWool30', windowU: 0.1, outside: -50 });
    assert.equal(e.wall, 'wallCeramicEps');
    assert.equal(e.windowU, 0.4);
    assert.equal(e.outside, -30);
    assert.equal(readEnvelope().roof, 'roofWool30');
});

test('strata ciepła: przenikanie i wentylacja', () => {
    const loss = roomHeatLoss({ parts: [{ area: 10, u: 0.2 }, { area: 2, u: 0.9 }, { area: 20, u: 0.25, factor: 0.6 }], volume: 50, inside: 20, outside: -20 });
    near(loss.transmission, (2 + 1.8 + 3) * 40, 1e-9);
    near(loss.ventilation, 0.34 * 0.5 * 50 * 40, 1e-9);
    near(loss.total, loss.transmission + loss.ventilation, 1e-9);
});

test('temperatura pomieszczeń z nazwy', () => {
    assert.equal(roomTemperature('Łazienka'), 24);
    assert.equal(roomTemperature('Korytarz'), 16);
    assert.equal(roomTemperature('Salon z aneksem'), 20);
});
