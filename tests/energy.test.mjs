import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_PLACE } from '../StandaloneApp/wwwroot/sun.js';
import {
    APPLIANCES,
    DIFFUSE_SHARE,
    IRRADIATION,
    MONTH_DAYS,
    TEMPERATURES,
    balance,
    checkInverter,
    consumption,
    production
} from '../StandaloneApp/wwwroot/energy.js';
import { readEnergy, energyDemand, energyRows, energyChart } from '../StandaloneApp/wwwroot/energy.js';

const near = (a, b, e = 1e-9, what = '') => assert.ok(Math.abs(a - b) <= e, `${what} ${a} ≠ ${b} ± ${e}`);

const deepFreeze = obj => {
    if (!obj || typeof obj !== 'object') return obj;
    Object.freeze(obj);
    for (const v of Object.values(obj)) deepFreeze(v);
    return obj;
};

test('płaszczyzna pozioma daje dokładnie tabelę × kWp × performance', () => {
    const kwp = 6.5, performance = 0.85;
    const res = production({ arrays: [{ kwp, tilt: 0, azimuth: 180 }], place: DEFAULT_PLACE, performance });
    const tableSum = IRRADIATION.reduce((s, v) => s + v, 0);

    assert.equal(res.months.length, 12);
    assert.equal(res.hourly.length, 12);
    for (let m = 0; m < 12; m++) {
        near(res.months[m], IRRADIATION[m] * kwp * performance, 1e-9, `miesiąc ${m}`);
        const daySum = res.hourly[m].reduce((s, v) => s + v, 0);
        near(daySum * MONTH_DAYS[m], res.months[m], 1e-9, `suma godzinowa ${m}`);
    }
    near(res.total, tableSum * kwp * performance, 1e-9, 'rocznie');
    near(res.perKwp, tableSum * performance, 1e-9, 'perKwp');

    const empty = production({ arrays: [] });
    assert.equal(empty.total, 0);
    assert.equal(empty.perKwp, 0);
});

test('południe 35° daje więcej niż wschód, zachód i północ (950–1150 kWh/kWp)', () => {
    const south = production({ arrays: [{ kwp: 1, tilt: 35, azimuth: 180 }], place: DEFAULT_PLACE });
    const east = production({ arrays: [{ kwp: 1, tilt: 35, azimuth: 90 }], place: DEFAULT_PLACE });
    const west = production({ arrays: [{ kwp: 1, tilt: 35, azimuth: 270 }], place: DEFAULT_PLACE });
    const north = production({ arrays: [{ kwp: 1, tilt: 35, azimuth: 0 }], place: DEFAULT_PLACE });

    assert.ok(south.perKwp >= 950 && south.perKwp <= 1150, `południe 35° = ${south.perKwp} kWh/kWp`);
    assert.ok(south.total > east.total, 'południe > wschód');
    assert.ok(south.total > west.total, 'południe > zachód');
    assert.ok(east.total > north.total, 'wschód > północ');
    assert.ok(west.total > north.total, 'zachód > północ');

    // W czerwcu wschód produkuje więcej rano, a zachód po południu
    const morning = arr => arr.hourly[5].slice(5, 11).reduce((s, v) => s + v, 0);
    const afternoon = arr => arr.hourly[5].slice(14, 20).reduce((s, v) => s + v, 0);
    assert.ok(morning(east) > morning(west));
    assert.ok(afternoon(west) > afternoon(east));

    // Wiele połaci sumuje się liniowo, a pionowa elewacja południowa ma skończony uzysk przy niskim słońcu
    const eastWest = production({ arrays: [{ kwp: 3, tilt: 35, azimuth: 90 }, { kwp: 5, tilt: 35, azimuth: 270 }], place: DEFAULT_PLACE });
    near(eastWest.total, 3 * east.total + 5 * west.total, 1e-9, 'wschód + zachód');
    near(eastWest.perKwp, eastWest.total / 8, 1e-9, 'perKwp wschód + zachód');
    const facade = production({ arrays: [{ kwp: 1, tilt: 90, azimuth: 180 }], place: DEFAULT_PLACE });
    assert.ok(facade.perKwp > 400 && facade.perKwp < south.perKwp, `elewacja 90° = ${facade.perKwp}`);
});

test('zacienienie zmniejsza wyłącznie składową bezpośrednią', () => {
    const unshaded = production({ arrays: [{ kwp: 4, tilt: 35, azimuth: 180 }] });
    const halfShaded = production({ arrays: [{ kwp: 4, tilt: 35, azimuth: 180 }], isShaded: () => 0.5 });
    const fullShaded = production({ arrays: [{ kwp: 4, tilt: 35, azimuth: 180 }], isShaded: () => 1 });

    assert.ok(unshaded.total > halfShaded.total);
    assert.ok(halfShaded.total > fullShaded.total);
    assert.ok(fullShaded.total > 0, 'zostaje promieniowanie rozproszone i odbite');
    near(halfShaded.total, (unshaded.total + fullShaded.total) / 2, 1e-9, 'liniowość względem cienia');

    // Dla płaszczyzny poziomej pełne zacienienie zostawia ok. udział rozproszony
    const horizFull = production({ arrays: [{ kwp: 1, tilt: 0, azimuth: 0 }], performance: 1, isShaded: () => 1 });
    for (let m = 0; m < 12; m++) {
        near(horizFull.months[m], IRRADIATION[m] * DIFFUSE_SHARE[m], 0.5, `rozproszone m=${m}`);
    }

    // Zacienienie wybranej połaci i wybranego miesiąca
    const twoUnshaded = production({ arrays: [{ kwp: 2, tilt: 35, azimuth: 90 }, { kwp: 2, tilt: 35, azimuth: 270 }] });
    const juneWestShaded = production({
        arrays: [{ kwp: 2, tilt: 35, azimuth: 90 }, { kwp: 2, tilt: 35, azimuth: 270 }],
        isShaded: (idx, dir, month) => {
            assert.ok(dir.y > 0 && Math.abs(Math.hypot(dir.x, dir.y, dir.z) - 1) < 1e-9);
            return idx === 1 && month === 5 ? 1 : 0;
        }
    });
    assert.ok(juneWestShaded.months[5] < twoUnshaded.months[5]);
    near(juneWestShaded.months[0], twoUnshaded.months[0], 1e-12, 'styczeń bez zmian');
});

test('north obraca układ planu zgodnie ze słońcem z sun.js', () => {
    const southDefault = production({ arrays: [{ kwp: 5, tilt: 35, azimuth: 180 }], north: 0 });
    // Północ w prawo na rzucie (north = 90) -> południe geograficzne jest po lewej (azimuth = 270)
    const southRotated = production({ arrays: [{ kwp: 5, tilt: 35, azimuth: 270 }], north: 90 });
    // Połać skierowana w dół rzutu (azimuth = 180) przy north = 90 patrzy na wschód geograficzny
    const eastFromRotation = production({ arrays: [{ kwp: 5, tilt: 35, azimuth: 180 }], north: 90 });
    const eastDefault = production({ arrays: [{ kwp: 5, tilt: 35, azimuth: 90 }], north: 0 });

    for (let m = 0; m < 12; m++) {
        near(southDefault.months[m], southRotated.months[m], 1e-9, `południe m=${m}`);
        near(eastDefault.months[m], eastFromRotation.months[m], 1e-9, `wschód m=${m}`);
        for (let h = 0; h < 24; h++) {
            near(southDefault.hourly[m][h], southRotated.hourly[m][h], 1e-12);
        }
    }
});

test('zużycie: sumy części, sezon grzewczy, CWU i ładowanie samochodu', () => {
    assert.equal(APPLIANCES.length, 12);

    const cons = consumption({
        appliances: [{ id: 'fridge' }, { id: 'lighting', kwh: 365 }, { id: 'rack', count: 2 }],
        heating: { lossW: 6000, inside: 20, outside: -20, scop: 3.2 },
        hotWater: { persons: 4, litres: 50, cop: 2.8 },
        car: { km: 15000, per100: 18, charge: 'NIGHT' }
    });

    const partsSum = cons.parts.reduce((s, p) => s + p.kwh, 0);
    near(partsSum, cons.total, 1e-9, 'suma roczna części');

    for (let m = 0; m < 12; m++) {
        const monthPartsSum = cons.parts.reduce((s, p) => s + p.months[m], 0);
        near(monthPartsSum, cons.months[m], 1e-9, `suma miesięczna części m=${m}`);
        const fromHourly = cons.hourly[m].reduce((s, v) => s + v, 0) * MONTH_DAYS[m];
        near(fromHourly, cons.months[m], 1e-9, `godzinowe * dni m=${m}`);
    }

    // Ogrzewanie: brak w miesiącach ze średnią >= 15 °C (czerwiec, lipiec, sierpień)
    const heatPart = cons.parts.find(p => p.id === 'heating');
    for (let m = 0; m < 12; m++) {
        if (TEMPERATURES[m] >= 15) assert.equal(heatPart.months[m], 0);
        else {
            const expected = (6000 / 40) * (17 - TEMPERATURES[m]) * (MONTH_DAYS[m] * 24) / 1000 / 3.2;
            near(heatPart.months[m], expected, 1e-9, `ogrzewanie m=${m}`);
        }
    }

    // CWU i auto
    const dhwPart = cons.parts.find(p => p.id === 'hotWater');
    near(dhwPart.kwh, (4 * 50 * 40 * 1.163 / 1000 / 2.8) * 365, 1e-9, 'CWU rocznie');
    const carPart = cons.parts.find(p => p.id === 'car');
    near(carPart.kwh, 2700, 1e-9, 'auto rocznie');

    // Profile dobowe: domowy ma szczyty rano i wieczorem, ogrzewanie równo, auto w nocy
    const homeOnly = consumption({ appliances: [{ id: 'fridge', kwh: 365 }] }).hourly[0];
    assert.ok(homeOnly[7] > homeOnly[2] && homeOnly[7] > homeOnly[11], 'szczyt rano');
    assert.ok(homeOnly[19] > homeOnly[11] && homeOnly[19] > homeOnly[2], 'szczyt wieczorem');
    const heatOnly = consumption({ heating: { lossW: 4000 } }).hourly[0];
    near(Math.max(...heatOnly), Math.min(...heatOnly), 1e-12, 'ogrzewanie równo przez dobę');

    // Ładowanie auta w dzień daje większą autokonsumpcję z PV bez magazynu niż w nocy
    const pv = production({ arrays: [{ kwp: 8, tilt: 35, azimuth: 180 }] });
    const carNight = consumption({ car: { km: 15000, charge: 'NIGHT' } });
    const carDay = consumption({ car: { km: 15000, charge: 'DAY' } });
    assert.equal(carNight.hourly[5][12], 0, 'auto NIGHT nie ładuje w południe');
    assert.ok(carNight.hourly[5][1] > 0, 'auto NIGHT ładuje w nocy');
    assert.ok(balance({ production: pv, consumption: carDay }).totals.self > balance({ production: pv, consumption: carNight }).totals.self);
});

test('magazyn energii zwiększa zużycie własne, a bilans się domyka', () => {
    const prod = production({ arrays: [{ kwp: 8, tilt: 35, azimuth: 180 }] });
    const cons = consumption({
        appliances: APPLIANCES,
        heating: { lossW: 5000 },
        hotWater: { persons: 4 },
        car: { km: 12000, charge: 'NIGHT' }
    });

    const noBat = balance({ production: prod, consumption: cons, battery: { kwh: 0 } });
    const slowBat = balance({ production: prod, consumption: cons, battery: { kwh: 10, efficiency: 0.9, powerKw: 0.4 } });
    const midBat = balance({ production: prod, consumption: cons, battery: { kwh: 10, efficiency: 0.9, powerKw: 5 } });
    const hugeBat = balance({ production: prod, consumption: cons, battery: { kwh: 120, efficiency: 0.88, powerKw: 10 } });

    assert.ok(midBat.totals.self > slowBat.totals.self && slowBat.totals.self > noBat.totals.self, 'pojemność i moc zwiększają autokonsumpcję');
    assert.ok(midBat.selfShare > noBat.selfShare);
    assert.ok(midBat.coverage > noBat.coverage);
    assert.ok(midBat.totals.imported < noBat.totals.imported);
    assert.ok(midBat.totals.exported < noBat.totals.exported);
    near(noBat.totals.loss, 0, 1e-12, 'brak strat bez magazynu');
    assert.ok(midBat.totals.loss > 0, 'dodatnie straty cyklu magazynu');

    for (const [label, b] of [['bez magazynu', noBat], ['10 kWh', midBat], ['120 kWh', hugeBat]]) {
        near(b.totals.production, prod.total, 1e-9, `${label} produkcja`);
        near(b.totals.consumption, cons.total, 1e-9, `${label} zużycie`);
        near(b.totals.production, b.totals.self + b.totals.exported + b.totals.loss, 1e-9, `${label} domknięcie produkcji`);
        near(b.totals.consumption, b.totals.self + b.totals.imported, 1e-9, `${label} domknięcie zużycia`);
        for (let m = 0; m < 12; m++) {
            const bm = b.months[m];
            assert.ok(bm.loss >= -1e-12, `${label} strata >= 0 m=${m}`);
            near(bm.production, bm.self + bm.exported + bm.loss, 1e-9, `${label} domknięcie m=${m}`);
            near(bm.consumption, bm.self + bm.imported, 1e-9, `${label} zużycie m=${m}`);
        }
    }
});

test('kontrola falownika: stosunek DC/AC i moc przyłączeniowa', () => {
    assert.deepEqual(checkInverter({ kwp: 10, inverterKw: 10, connectionKw: 14 }), []);
    assert.deepEqual(checkInverter({ kwp: 8, inverterKw: 10, connectionKw: 10 }), []);
    assert.deepEqual(checkInverter({ kwp: 13, inverterKw: 10, connectionKw: 10 }), []);

    const tooSmall = checkInverter({ kwp: 14, inverterKw: 10, connectionKw: 14 });
    assert.equal(tooSmall.length, 1);
    assert.match(tooSmall[0], /0,8–1,3/);

    const tooBig = checkInverter({ kwp: 6, inverterKw: 10, connectionKw: 14 });
    assert.equal(tooBig.length, 1);
    assert.match(tooBig[0], /0,8–1,3/);

    const overConn = checkInverter({ kwp: 12, inverterKw: 12, connectionKw: 10 });
    assert.equal(overConn.length, 1);
    assert.match(overConn[0], /przyłączeniow/i);

    const both = checkInverter({ kwp: 18, inverterKw: 12, connectionKw: 10 });
    assert.equal(both.length, 2);
});

test('funkcje nie zmieniają przekazanych argumentów', () => {
    const prodArgs = {
        arrays: [{ kwp: 6, tilt: 35, azimuth: 180 }, { kwp: 4, tilt: 35, azimuth: 90 }],
        place: { lat: 52.23, lon: 21.01 },
        north: 15,
        performance: 0.85
    };
    const consArgs = {
        appliances: [{ id: 'fridge', count: 1 }, { id: 'hob', kwh: 650 }],
        heating: { lossW: 5500, inside: 21, outside: -20, scop: 3.4 },
        hotWater: { persons: 3, litres: 45, cop: 2.9 },
        car: { km: 10000, per100: 17, charge: 'NIGHT' }
    };
    const invArgs = { kwp: 10, inverterKw: 8, connectionKw: 11 };

    const prodSnap = structuredClone(prodArgs);
    const consSnap = structuredClone(consArgs);
    const invSnap = structuredClone(invArgs);

    deepFreeze(prodArgs);
    deepFreeze(consArgs);
    deepFreeze(invArgs);

    const prod = production(prodArgs);
    const cons = consumption(consArgs);
    const balArgs = { production: prod, consumption: cons, battery: { kwh: 10, efficiency: 0.9, powerKw: 5 } };
    const balSnap = structuredClone(balArgs);
    deepFreeze(balArgs);

    balance(balArgs);
    checkInverter(invArgs);

    assert.deepEqual(prodArgs, prodSnap);
    assert.deepEqual(consArgs, consSnap);
    assert.deepEqual(balArgs, balSnap);
    assert.deepEqual(invArgs, invSnap);
});

test('readEnergy uzupełnia domyślne, a energyDemand przekłada je na zużycie', () => {
    const settings = readEnergy({ appliances: { fridge: 0 }, carKm: '10000', heatPump: false, batteryKwh: '' });
    assert.equal(settings.appliances.fridge, 0);
    assert.equal(settings.appliances.hob, 700);
    assert.equal(settings.carKm, 10000);
    assert.equal(settings.batteryKwh, null);
    const demand = energyDemand(settings, { lossW: 8000 });
    assert.equal(demand.heating, null);
    assert.equal(consumption(demand).parts.some(p => p.id === 'fridge'), false);
    assert.equal(energyDemand(readEnergy(), { lossW: 8000 }).heating.lossW, 8000);
});

test('wiersze i wykres bilansu', () => {
    const produced = production({ arrays: [{ kwp: 5, tilt: 35, azimuth: 180 }] }), used = consumption(energyDemand(readEnergy(), {}));
    const plain = balance({ production: produced, consumption: used }), stored = balance({ production: produced, consumption: used, battery: { kwh: 10 } });
    const names = energyRows({ kwp: 5, produced, used, plain, stored, batteryKwh: 10 }).map(r => r[0]);
    assert.ok(names.includes('Pokrycie zużycia z magazynem'));
    assert.ok(!energyRows({ kwp: 5, produced, used, plain, stored }).some(r => r[0].includes('z magazynem')));
    const svg = energyChart(stored.months, { x: 0, y: 0, w: 200, h: 100 });
    assert.equal(svg.match(/<rect/g).length, 39);
    assert.ok(!svg.includes('NaN'));
});
