import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatHour, litHours, sunDirection, sunPosition, sunTimes, utcOf } from '../StandaloneApp/wwwroot/sun.js';

const WARSAW = { lat: 52.23, lon: 21.01 };
const near = (a, b, e, what = '') => assert.ok(Math.abs(a - b) <= e, `${what} ${a} ≠ ${b} ± ${e}`);
const highest = (date, place) => {
    let best = { altitude: -90 };
    for (let h = 10; h < 15; h += 1 / 60) { const p = sunPosition(date, h, place); if (p.altitude > best.altitude) best = { ...p, h }; }
    return best;
};

test('czas zegarowy: zimą UTC+1, latem UTC+2, zmiana w ostatnie niedziele marca i października', () => {
    assert.equal(utcOf('2026-12-21', 12), Date.UTC(2026, 11, 21, 11));
    assert.equal(utcOf('2026-06-21', 12), Date.UTC(2026, 5, 21, 10));
    assert.equal(utcOf('2026-03-28', 12), Date.UTC(2026, 2, 28, 11));
    assert.equal(utcOf('2026-03-29', 12), Date.UTC(2026, 2, 29, 10));
    assert.equal(utcOf('2026-10-24', 12), Date.UTC(2026, 9, 24, 10));
    assert.equal(utcOf('2026-10-25', 12), Date.UTC(2026, 9, 25, 11));
});

test('przykład z algorytmu NREL: Golden, 17.10.2003', () => {
    // 12:30:30 UTC−7 to 19:30:30 UTC, czyli 21:30:30 czasu letniego w Polsce; zenit 50,11°, azymut 194,34°
    const p = sunPosition('2003-10-17', 21 + 30.5 / 60, { lat: 39.742476, lon: -105.1786 });
    near(p.altitude, 90 - 50.1116, 0.05, 'wysokość');
    near(p.azimuth, 194.3402, 0.05, 'azymut');
});

test('w południe wysokość wynika z szerokości i pory roku, a słońce stoi na południu', () => {
    for (const [date, declination] of [['2026-12-21', -23.44], ['2026-03-20', 0], ['2026-06-21', 23.44]]) {
        const p = highest(date, WARSAW);
        near(p.altitude, 90 - WARSAW.lat + declination, 0.2, date);
        near(p.azimuth, 180, 1, date);
    }
});

test('wschód i zachód w Warszawie zgadza się z kalendarzem', () => {
    for (const [date, rise, set] of [['2026-12-21', 7 + 43 / 60, 15 + 25 / 60], ['2026-06-21', 4 + 14 / 60, 21 + 1 / 60]]) {
        const t = sunTimes(date, WARSAW);
        near(t.rise, rise, 3 / 60, `wschód ${date}`);
        near(t.set, set, 3 / 60, `zachód ${date}`);
    }
    assert.equal(sunTimes('2026-06-21', { lat: 75, lon: 20 }), null);
});

test('kierunek: góra rzutu to północ, dopóki użytkownik jej nie obróci', () => {
    const south = sunDirection({ altitude: 0, azimuth: 180 });
    near(south.z, 1, 1e-9);
    near(sunDirection({ altitude: 0, azimuth: 90 }).x, 1, 1e-9);
    // Północ w prawo na rzucie: południe jest po lewej
    near(sunDirection({ altitude: 0, azimuth: 180 }, 90).x, -1, 1e-9);
    near(sunDirection({ altitude: 30, azimuth: 45 }, 20).y, 0.5, 1e-9);
});

test('okno na wschód ma słońce rano, na zachód po południu, a razem dają cały dzień', () => {
    const times = sunTimes('2026-03-21', WARSAW);
    const east = litHours('2026-03-21', WARSAW, 0, d => d.x > 0), west = litHours('2026-03-21', WARSAW, 0, d => d.x <= 0);
    assert.equal(east.length, 1);
    assert.equal(west.length, 1);
    near(east[0][1], west[0][0], 1e-6);
    near(east[0][1], 11 + 43 / 60, 0.1, 'południe słoneczne');
    near(east[0][1] - east[0][0] + west[0][1] - west[0][0], times.set - times.rise, 0.3);
});

test('godzina bez zer na początku i bez 60 minut', () => {
    assert.equal(formatHour(7.999), '8:00');
    assert.equal(formatHour(4.25), '4:15');
});
