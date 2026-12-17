// Uruchomienie z katalogu głównego: node --test "tests/*.test.mjs"
import test from 'node:test';
import assert from 'node:assert/strict';
import { PLANTS, PLANT_GROUPS, plantParts, plantSize, plantSymbol, winterShade } from '../StandaloneApp/wwwroot/plants.js';

const ALLOWED_MATS = new Set(['bark', 'leaf', 'needle', 'flower', 'wood', 'dark']);
const ALLOWED_SHAPES = new Set(['box', 'tube']);
const ALLOWED_CROWNS = new Set(['round', 'oval', 'cone', 'column', 'umbrella', 'bush', 'tuft', 'box']);
const AGES = [0, 5, 15, 40];

const bounds = parts => ({
    x: [Math.min(...parts.map(p => p.x - p.w / 2)), Math.max(...parts.map(p => p.x + p.w / 2))],
    y: [Math.min(...parts.map(p => p.y)), Math.max(...parts.map(p => p.y + p.h))],
    z: [Math.min(...parts.map(p => p.z - p.d / 2)), Math.max(...parts.map(p => p.z + p.d / 2))]
});

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} != ${b} (tol ${tol})`);
const isClosed = poly => poly.length >= 4 && poly[0][0] === poly.at(-1)[0] && poly[0][1] === poly.at(-1)[1];

for (const [id, def] of Object.entries(PLANTS)) {
    test(`${def.name}: wzrost, model bryłowy i symbol rzutu dla wieku 0, 5, 15 i 40 lat`, () => {
        assert.ok(PLANT_GROUPS[def.group], `nieznana grupa ${def.group}`);
        assert.ok(ALLOWED_CROWNS.has(def.crown), `nieznany kształt korony ${def.crown}`);
        assert.equal(typeof def.deciduous, 'boolean');
        assert.ok(Number.isFinite(def.years) && def.years > 0);

        const atZero = plantSize(id, 0);
        assert.deepEqual(plantSize(id, -5), atZero, 'wiek ujemny powinien dawać wymiar sadzenia');
        assert.equal(atZero.y, def.planted.height);
        assert.equal(atZero.z, def.planted.width);
        assert.equal(atZero.x, def.group === 'HEDGE' ? 2.0 : def.planted.width);

        const atMature = plantSize(id, def.years * 3);
        near(atMature.y, def.mature.height, def.mature.height * 0.06, 'wysokość dorosła');
        near(atMature.z, def.mature.width, def.mature.width * 0.06, 'szerokość dorosła');
        if (def.group === 'HEDGE') {
            assert.equal(atMature.x, 2.0);
        } else {
            near(atMature.x, def.mature.width, def.mature.width * 0.06, 'rozpiętość dorosła');
        }

        let prevSize = null;
        for (const age of AGES) {
            const size = plantSize(id, age);
            assert.ok(size && [size.x, size.y, size.z].every(v => Number.isFinite(v) && v > 0));
            if (def.group === 'HEDGE') assert.equal(size.x, 2.0);
            if (prevSize) {
                assert.ok(size.x >= prevSize.x, `x maleje z wiekiem dla ${id}`);
                assert.ok(size.y >= prevSize.y, `y maleje z wiekiem dla ${id}`);
                assert.ok(size.z >= prevSize.z, `z maleje z wiekiem dla ${id}`);
            }
            prevSize = size;

            const parts = plantParts(id, size);
            assert.ok(Array.isArray(parts) && parts.length >= 1 && parts.length <= 10, `liczba brył poza 1..10 dla ${id}`);
            for (const p of parts) {
                assert.ok(ALLOWED_SHAPES.has(p.shape), `nieznany kształt ${p.shape}`);
                assert.ok(ALLOWED_MATS.has(p.mat), `niedozwolony materiał ${p.mat}`);
                assert.ok([p.w, p.h, p.d].every(v => Number.isFinite(v) && v > 0), `niepoprawne wymiary bryły w ${id}`);
                assert.ok([p.x, p.y, p.z].every(Number.isFinite), `nieskończone położenie bryły w ${id}`);
            }
            const b = bounds(parts);
            near(b.x[0], -size.x / 2, 0.05, 'lewy bok');
            near(b.x[1], size.x / 2, 0.05, 'prawy bok');
            near(b.z[0], 0, 0.05, 'tył');
            near(b.z[1], size.z, 0.05, 'przód');
            near(b.y[0], 0, 0.05, 'spód');
            near(b.y[1], size.y, 0.05, 'wierzch');

            const lines = plantSymbol(id, size);
            assert.ok(Array.isArray(lines) && lines.length >= 2, `za mało łamanych symbolu dla ${id}`);
            assert.ok(isClosed(lines[0]), `pierwsza łamana (obrys) nie jest zamknięta dla ${id}`);
            for (const poly of lines) {
                assert.ok(Array.isArray(poly) && poly.length >= 2, `za mało punktów w łamanej ${id}`);
                for (const pt of poly) {
                    assert.ok(Array.isArray(pt) && pt.length === 2, `niepoprawny punkt w ${id}`);
                    const [x, z] = pt;
                    assert.ok(Number.isFinite(x) && Number.isFinite(z), `nieskończone współrzędne w ${id}`);
                    assert.ok(x >= -size.x / 2 - 0.02 && x <= size.x / 2 + 0.02, `x=${x} poza obrysem dla ${id}`);
                    assert.ok(z >= -0.02 && z <= size.z + 0.02, `z=${z} poza obrysem dla ${id}`);
                }
            }
        }
    });
}

test('zacienienie zimowe odpowiada grupom iglastym, zimozielonym i zrzucającym liście', () => {
    for (const [id, def] of Object.entries(PLANTS)) {
        const shade = winterShade(id);
        if (def.group === 'CONIFER' || id === 'hedge_thuja' || id === 'hedge_boxwood' || id === 'boxwood_ball') {
            assert.equal(shade, 1, `zimozielona roślina ${id} powinna mieć cień 1`);
        } else if (def.group === 'DECIDUOUS' || def.group === 'FRUIT') {
            assert.equal(shade, 0.3, `drzewo liściaste/owocowe ${id} powinno mieć cień 0.3`);
        } else {
            assert.equal(shade, def.deciduous ? 0.3 : 1);
        }
    }
});

test('cechy modeli grup: igły dla iglastych, owoce dla owocowych, brak pnia dla traw i żywopłotów', () => {
    for (const [id, def] of Object.entries(PLANTS)) {
        const parts = plantParts(id, plantSize(id, 10));
        if (def.group === 'CONIFER' || id === 'hedge_thuja') {
            assert.ok(parts.some(p => p.mat === 'needle'), `${id} powinien używać materiału needle`);
        } else {
            assert.ok(parts.some(p => p.mat === 'leaf'), `${id} powinien używać materiału leaf`);
        }
        if (def.group === 'FRUIT') {
            const fruits = parts.filter(p => p.mat === 'flower');
            assert.ok(fruits.length >= 1 && fruits.length <= 2, `${id} powinien mieć 1–2 bryły flower`);
        }
        if (def.group === 'GRASS' || def.group === 'HEDGE') {
            assert.ok(!parts.some(p => p.mat === 'bark'), `${id} nie powinien mieć pnia bark`);
        }
        if (def.group === 'DECIDUOUS' || def.group === 'CONIFER' || def.group === 'FRUIT') {
            assert.ok(parts.some(p => p.mat === 'bark'), `${id} powinien mieć pień bark`);
        }
    }
    assert.deepEqual(plantParts('maple'), plantParts('maple', plantSize('maple', 0)));
    assert.deepEqual(plantSymbol('maple'), plantSymbol('maple', plantSize('maple', 0)));
});

test('nieznane id zwraca null z plantSize, plantParts, plantSymbol i winterShade', () => {
    const size = { x: 1, y: 2, z: 1 };
    assert.equal(plantSize('nieznana_roslina', 5), null);
    assert.equal(plantParts('nieznana_roslina', size), null);
    assert.equal(plantSymbol('nieznana_roslina', size), null);
    assert.equal(winterShade('nieznana_roslina'), null);
    assert.equal(plantSize('toString', 5), null);
});
