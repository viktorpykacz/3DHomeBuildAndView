// Uruchomienie z katalogu głównego: node --test "tests/*.test.mjs"
import test from 'node:test';
import assert from 'node:assert/strict';
import { GARDEN, GARDEN_GROUPS, gardenParts, gardenSymbol, serviceZone } from '../StandaloneApp/wwwroot/garden.js';

const ALLOWED_MATS = new Set(['wood', 'white', 'front', 'metal', 'inox', 'dark', 'fabric', 'linen', 'ceramic', 'glass', 'glow']);
const ALLOWED_SHAPES = new Set(['box', 'tube']);

const bounds = parts => ({
    x: [Math.min(...parts.map(p => p.x - p.w / 2)), Math.max(...parts.map(p => p.x + p.w / 2))],
    y: [Math.min(...parts.map(p => p.y)), Math.max(...parts.map(p => p.y + p.h))],
    z: [Math.min(...parts.map(p => p.z - p.d / 2)), Math.max(...parts.map(p => p.z + p.d / 2))]
});
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} != ${b}`);

for (const [id, item] of Object.entries(GARDEN)) {
    test(`${item.name}: model wypełnia podany wymiar i używa dozwolonych materiałów`, () => {
        assert.ok(GARDEN_GROUPS[item.group], `nieznana grupa ${item.group}`);
        assert.equal(typeof item.sunk, 'boolean');
        assert.equal(typeof item.solid, 'boolean');
        for (const k of [1, 0.8, 1.3]) {
            const size = { x: item.size.x * k, y: item.size.y * k, z: item.size.z * k };
            const parts = gardenParts(id, size);
            assert.ok(Array.isArray(parts) && parts.length >= 2);
            for (const p of parts) {
                assert.ok(ALLOWED_SHAPES.has(p.shape), `nieznany kształt ${p.shape}`);
                assert.ok(ALLOWED_MATS.has(p.mat), `niedozwolony materiał ${p.mat}`);
                assert.ok([p.w, p.h, p.d].every(v => Number.isFinite(v) && v > 0));
                assert.ok([p.x, p.y, p.z].every(Number.isFinite));
            }
            const b = bounds(parts);
            near(b.x[0], -size.x / 2, 0.03, 'lewy bok');
            near(b.x[1], size.x / 2, 0.03, 'prawy bok');
            near(b.z[0], 0, 0.05, 'tył');
            near(b.z[1], size.z, 0.05, 'przód');
            if (item.sunk) {
                near(b.y[0], -size.y + 0.1, 0.05, 'spód zagłębiony');
                near(b.y[1], 0.1, 0.02, 'wierzch zagłębiony');
            } else {
                near(b.y[0], 0, 0.05, 'spód');
                near(b.y[1], size.y, id === 'parasol' ? 0.05 : 0.02, 'wierzch');
            }
        }
    });
}

for (const [id, item] of Object.entries(GARDEN)) {
    test(`${item.name}: symbol rzutu ma poprawne łamane i mieści się w obrysie`, () => {
        const isSauna = id.startsWith('sauna_');
        const maxZLimit = sizeZ => sizeZ + (isSauna ? 0.31 : 0.01);
        for (const k of [1, 0.8, 1.3]) {
            const size = { x: item.size.x * k, y: item.size.y * k, z: item.size.z * k };
            const lines = gardenSymbol(id, size);
            assert.ok(Array.isArray(lines) && lines.length >= 2, `za mało łamanych dla ${id}`);
            for (const poly of lines) {
                assert.ok(Array.isArray(poly) && poly.length >= 2, `za mało punktów w łamanej ${id}`);
                for (const pt of poly) {
                    assert.ok(Array.isArray(pt) && pt.length === 2, `niepoprawny punkt w ${id}`);
                    const [x, z] = pt;
                    assert.ok(Number.isFinite(x) && Number.isFinite(z), `nieskończone współrzędne w ${id}`);
                    assert.ok(x >= -size.x / 2 - 0.01 && x <= size.x / 2 + 0.01, `x=${x} poza zakresem dla ${id}`);
                    assert.ok(z >= -0.01 && z <= maxZLimit(size.z), `z=${z} poza zakresem dla ${id}`);
                }
            }
            const pts = lines.flat();
            const xs = pts.map(p => p[0]), zs = pts.map(p => p[1]);
            const minX = Math.min(...xs), maxX = Math.max(...xs);
            const minZ = Math.min(...zs), maxZ = Math.max(...zs);
            near(minX, -size.x / 2, 0.05, 'symbol lewy bok');
            near(maxX, size.x / 2, 0.05, 'symbol prawy bok');
            near(minZ, 0, 0.05, 'symbol tył');
            if (isSauna) {
                assert.ok(maxZ >= size.z - 0.05 && maxZ <= size.z + 0.31, `symbol przód sauny: ${maxZ}`);
            } else {
                near(maxZ, size.z, 0.05, 'symbol przód');
            }
        }
    });
}

test('nieznane id zwraca null dla brył, symbolu i pasa obsługi', () => {
    const size = { x: 1, y: 1, z: 1 };
    assert.equal(gardenParts('nieznane', size), null);
    assert.equal(gardenSymbol('nieznane', size), null);
    assert.equal(serviceZone('nieznane', size), null);
});

test('sauna beczka ma gładki płaszcz z co najmniej 14 pasów wood oraz wyraźne ściany czołowe z drzwiami', () => {
    for (const k of [1, 0.8, 1.3]) {
        const size = {
            x: GARDEN.sauna_barrel.size.x * k,
            y: GARDEN.sauna_barrel.size.y * k,
            z: GARDEN.sauna_barrel.size.z * k
        };
        const parts = gardenParts('sauna_barrel', size);
        const woodCount = parts.filter(p => p.mat === 'wood').length;
        assert.ok(woodCount >= 14, `za mało brył wood: ${woodCount}`);
        const endWalls = parts.filter(p => p.mat === 'front' || p.mat === 'dark');
        assert.ok(endWalls.some(p => p.z - p.d / 2 <= 0.02), 'brak tylnej ściany czołowej');
        assert.ok(endWalls.some(p => p.z + p.d / 2 >= size.z - 0.03), 'brak przedniej ściany czołowej');
        assert.ok(parts.some(p => p.mat === 'glass' && p.z > size.z * 0.8), 'brak szyby drzwi z przodu');
        assert.ok(parts.some(p => p.mat === 'metal'), 'brak obręczy');
    }
});

test('pasy obsługi, zagłębienie, kolizje oraz materiał wody i kabiny są zgodne ze specyfikacją', () => {
    for (const id of ['jacuzzi_stand', 'jacuzzi_sunk']) {
        const z = serviceZone(id, GARDEN[id].size);
        assert.deepEqual(z, { front: 0.9, back: 0.6, left: 0.6, right: 0.6 });
        assert.ok(gardenParts(id, GARDEN[id].size).some(p => p.mat === 'glass'));
    }
    for (const id of ['sauna_barrel', 'sauna_cabin']) {
        assert.deepEqual(serviceZone(id, GARDEN[id].size), { front: 1.0, back: 0.5, left: 0.5, right: 0.5 });
    }
    for (const id of ['grill', 'outdoor_kitchen']) {
        assert.deepEqual(serviceZone(id, GARDEN[id].size), { front: 1.0, back: 0, left: 0, right: 0 });
    }
    const carZone = serviceZone('car', GARDEN.car.size);
    assert.equal(carZone.left, 0.8);
    assert.equal(carZone.right, 0.8);
    assert.deepEqual(carZone, { front: 0.5, back: 0.5, left: 0.8, right: 0.8 });
    assert.ok(gardenParts('car', GARDEN.car.size).some(p => p.mat === 'glass'));

    const sunkIds = Object.keys(GARDEN).filter(id => GARDEN[id].sunk);
    assert.deepEqual(sunkIds, ['jacuzzi_sunk']);

    const solidIds = new Set(Object.keys(GARDEN).filter(id => GARDEN[id].solid));
    assert.deepEqual(solidIds, new Set(['jacuzzi_stand', 'sauna_barrel', 'sauna_cabin', 'gazebo', 'carport', 'tool_shed', 'car']));

    for (const [id, item] of Object.entries(GARDEN)) {
        assert.deepEqual(serviceZone(id, item.size), item.service);
    }
});

test('symbole mają wymagane cechy architektoniczne i domyślny wymiar z katalogu', () => {
    const isClosed = poly => poly.length >= 4 && poly[0][0] === poly.at(-1)[0] && poly[0][1] === poly.at(-1)[1];

    const parasol = gardenSymbol('parasol');
    assert.equal(parasol.length, 9);
    assert.ok(isClosed(parasol[0]) && parasol[0].length >= 16 && parasol[0].length <= 24);
    assert.ok(parasol.slice(1).every(r => r.length === 2));

    const firePit = gardenSymbol('fire_pit');
    assert.equal(firePit.length, 2);
    assert.ok(firePit.every(c => isClosed(c) && c.length >= 16 && c.length <= 24));

    const bins = gardenSymbol('trash_bins');
    assert.equal(bins.length, 3);
    assert.ok(bins.every(r => isClosed(r) && r.length === 5));

    const table = gardenSymbol('garden_table');
    assert.equal(table.length, 7);
    assert.ok(table.every(r => isClosed(r) && r.length === 5));

    const barrel = gardenSymbol('sauna_barrel');
    const barrelMaxZ = Math.max(...barrel.flat().map(p => p[1]));
    assert.ok(barrelMaxZ > GARDEN.sauna_barrel.size.z && barrelMaxZ <= GARDEN.sauna_barrel.size.z + 0.3);

    const car = gardenSymbol('car');
    assert.ok(isClosed(car[0]) && car[0].length >= 16 && car[0].length <= 24);
    assert.deepEqual(gardenSymbol('jacuzzi_stand'), gardenSymbol('jacuzzi_stand', GARDEN.jacuzzi_stand.size));
});
