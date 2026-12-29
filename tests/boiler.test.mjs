import test from 'node:test';
import assert from 'node:assert/strict';
import { boilerFields, boilerSchemeSvg, boilerSettings, electricPower, planBoiler, readGasBoiler, readHeatSource, tankVolume } from '../StandaloneApp/wwwroot/boiler.js';
import { planWater, plumbingChecks } from '../StandaloneApp/wwwroot/plumbing.js';

const point = (category, x = 1, extra = {}) => ({ id: `${category}-${x}`, category, mount: 'WALL', x, y: 1, z: 1, ...extra });
const house = (...points) => ({ floors: [{ points }] });
const names = plan => plan.parts.map(p => p.name);
const has = (plan, start) => names(plan).some(n => n.startsWith(start));
const texts = plan => plan.issues.map(i => i.text).join(' ');

test('brak parametrów to wartości domyślne', () => {
    assert.equal(readGasBoiler().functions, 1);
    assert.equal(readHeatSource().heatKind, 'PUMP_MONO');
    assert.equal(readHeatSource({ kw: 10 }).coldKw, 8);
    assert.equal(readHeatSource({ heaterKw: 0 }).heaterKw, 0);
    assert.equal(tankVolume({ category: 'DHW_TANK' }), 200);
    assert.equal(tankVolume({ category: 'BUFFER' }), 100);
});

test('pobór prądu liczy się tylko z podanych parametrów', () => {
    assert.equal(electricPower({ category: 'HEAT_SOURCE' }), null);
    assert.equal(electricPower({ category: 'HEAT_SOURCE', kw: 9, cop: 4.5, heaterKw: 6 }), 8000);
    assert.equal(electricPower({ category: 'HEAT_SOURCE', heatKind: 'ELECTRIC', kw: 12 }), 12000);
});

test('pola okna i zapis ustawień', () => {
    for (const category of ['GAS_BOILER', 'HEAT_SOURCE', 'BUFFER']) assert.ok(boilerFields({ category }).length);
    assert.equal(boilerFields({ category: 'RADIATOR' }), null);
    assert.equal(boilerSettings('GAS_BOILER', { functions: '2', kw: 20 }).functions, 2);
    assert.deepEqual(boilerSettings('BUFFER', { volume: 300 }), { volume: 300 });
});

test('bez źródła ciepła nie ma kotłowni', () => {
    const plan = planBoiler(house(point('DHW_TANK')));
    assert.ok(plan.isEmpty);
    assert.equal(boilerSchemeSvg({ x: 0, y: 0, w: 260, h: 150 }, plan), '');
});

test('kocioł z zasobnikiem, grzejnikami i podłogówką: sprzęgło, dwie pompy, zawór mieszający', () => {
    const plan = planBoiler({ ...house(point('GAS_BOILER'), point('DHW_TANK', 2), point('RADIATOR', 3), point('MANIFOLD', 4)), lossW: 9000 });
    assert.ok(plan.separator && plan.mixer);
    assert.equal(plan.parts.find(p => p.name === 'Pompa obiegowa').count, 2);
    for (const name of ['Zawór gazowy', 'Zawór trójdrogowy', 'Zawór bezpieczeństwa c.w.u.', 'Pompa cyrkulacyjna', 'Sprzęgło']) assert.ok(has(plan, name), name);
    assert.match(boilerSchemeSvg({ x: 0, y: 0, w: 260, h: 150 }, plan), /Zasobnik/);
});

test('kocioł dwufunkcyjny bez zasobnika nie ma armatury zasobnika i ostrzega przy wielu punktach', () => {
    const hot = [1, 2, 3, 4].map(x => point('WATER_HOT', x));
    const plan = planBoiler(house(point('GAS_BOILER', 1, { functions: 2 }), ...hot));
    assert.ok(plan.combi);
    assert.ok(!has(plan, 'Zasobnik') && !has(plan, 'Zawór trójdrogowy'));
    assert.match(texts(plan), /dwufunkcyjny/);
});

test('pompa ciepła: za słaba na mrozie, brak bufora przy grzejnikach, mały zasobnik', () => {
    const plan = planBoiler({ ...house(point('HEAT_SOURCE', 1, { kw: 5, coldKw: 3, heaterKw: 0 }), point('DHW_TANK', 2, { volume: 100 }), point('RADIATOR', 3)), lossW: 8000, persons: 4 });
    for (const part of [/mniejsza niż straty/, /Przy -7°C/, /bufora/, /mały na 4 os/]) assert.match(texts(plan), part);
    assert.ok(has(plan, 'Zawór przeciwzamarzaniowy'));
    assert.ok(plan.issues.every(i => i.system === 'BOILER' && i.id));
});

test('bufor zastępuje sprzęgło', () => {
    const plan = planBoiler(house(point('HEAT_SOURCE'), point('BUFFER', 2), point('RADIATOR', 3), point('MANIFOLD', 4)));
    assert.ok(!plan.separator);
    assert.ok(has(plan, 'Bufor ciepła') && !has(plan, 'Sprzęgło'));
});

test('kocioł dwufunkcyjny jest źródłem ciepłej wody', () => {
    const floors = [{ elevation: 0, height: 2.7, walls: [], points: [point('GAS_BOILER', 1, { functions: 2 }), point('WATER_MANIFOLD', 3), point('WATER_HOT', 5)] }];
    const plan = planWater({ floors });
    assert.ok(plan.runs.some(r => r.kind === 'WATER_HOT' && r.from === 'GAS_BOILER-1'), 'ciepła z kotła do rozdzielacza');
    assert.ok(plan.runs.some(r => r.kind === 'WATER_COLD' && r.id === 'GAS_BOILER-1'), 'zimna do kotła');
    assert.ok(!plumbingChecks({ floors, plan }).some(i => /zasobnika c\.w\.u/.test(i.text)));
});
