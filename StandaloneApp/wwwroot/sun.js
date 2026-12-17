// Położenie słońca (wzory NOAA) i godziny, w których wpada ono do pokoi. Bez DOM i Three.js.
// Kąty w stopniach, azymut od północy zgodnie z ruchem wskazówek zegara. Godziny to czas zegarowy w Polsce.

const RAD = Math.PI / 180;
const sin = deg => Math.sin(deg * RAD), cos = deg => Math.cos(deg * RAD), tan = deg => Math.tan(deg * RAD);
const DAY = 86400000;
const HORIZON = -0.833; // wschód i zachód: górny brzeg tarczy na horyzoncie, z załamaniem światła w atmosferze

export const DEFAULT_PLACE = { lat: 52.07, lon: 19.48 }; // środek Polski

export const CITIES = [
    ['Białystok', 53.13, 23.16], ['Bydgoszcz', 53.12, 18.01], ['Częstochowa', 50.81, 19.12], ['Gdańsk', 54.35, 18.65], ['Gorzów Wielkopolski', 52.73, 15.24],
    ['Katowice', 50.26, 19.02], ['Kielce', 50.87, 20.63], ['Kraków', 50.06, 19.94], ['Lublin', 51.25, 22.57], ['Łódź', 51.76, 19.46], ['Olsztyn', 53.78, 20.49],
    ['Opole', 50.67, 17.93], ['Poznań', 52.41, 16.93], ['Radom', 51.40, 21.15], ['Rzeszów', 50.04, 22.00], ['Szczecin', 53.43, 14.55], ['Toruń', 53.01, 18.60],
    ['Warszawa', 52.23, 21.01], ['Wrocław', 51.11, 17.04], ['Zakopane', 49.30, 19.95], ['Zielona Góra', 51.94, 15.51]
].map(([name, lat, lon]) => ({ name, lat, lon }));

const lastSunday = (year, month) => {
    const last = new Date(Date.UTC(year, month + 1, 0));
    return Date.UTC(year, month, last.getUTCDate() - last.getUTCDay(), 1);
};

/** Przesunięcie czasu zegarowego względem UTC: 2 h od ostatniej niedzieli marca do ostatniej niedzieli października. */
function clockOffset(utc) {
    const year = new Date(utc).getUTCFullYear();
    return utc >= lastSunday(year, 2) && utc < lastSunday(year, 9) ? 2 : 1;
}

/** Chwila UTC dla daty 'RRRR-MM-DD' i godziny zegarowej. */
export function utcOf(date, hours) {
    const winter = Date.parse(`${date}T00:00:00Z`) + (hours - 1) * DAY / 24;
    return clockOffset(winter) === 2 ? winter - DAY / 24 : winter;
}

/** { altitude, azimuth } słońca. Bez załamania światła, które przy horyzoncie podnosi je o ok. 0,5°. */
export function sunPosition(date, hours, { lat, lon }) {
    const utc = utcOf(date, hours);
    const t = (utc / DAY + 2440587.5 - 2451545) / 36525; // stulecia od 2000 r.
    const meanLon = 280.46646 + t * (36000.76983 + t * 0.0003032);
    const anomaly = 357.52911 + t * (35999.05029 - 0.0001537 * t);
    const centre = sin(anomaly) * (1.914602 - t * 0.004817) + sin(2 * anomaly) * 0.019993 + sin(3 * anomaly) * 0.000289;
    const node = 125.04 - 1934.136 * t;
    const lambda = meanLon + centre - 0.00569 - 0.00478 * sin(node);
    const tilt = 23.439291 - t * 0.0130042 + 0.00256 * cos(node);
    const declination = Math.asin(sin(tilt) * sin(lambda)) / RAD;
    const e = 0.016708634 - t * 0.000042037, y = tan(tilt / 2) ** 2;
    const equation = 4 / RAD * (y * sin(2 * meanLon) - 2 * e * sin(anomaly) + 4 * e * y * sin(anomaly) * cos(2 * meanLon)
        - 0.5 * y * y * sin(4 * meanLon) - 1.25 * e * e * sin(2 * anomaly)); // minuty
    const solarMinutes = (utc % DAY) / 60000 + equation + 4 * lon;
    const hourAngle = solarMinutes / 4 - 180;
    const altitude = Math.asin(sin(lat) * sin(declination) + cos(lat) * cos(declination) * cos(hourAngle)) / RAD;
    const azimuth = Math.atan2(sin(hourAngle), cos(hourAngle) * sin(lat) - tan(declination) * cos(lat)) / RAD + 180;
    return { altitude, azimuth: ((azimuth % 360) + 360) % 360 };
}

/** Godziny wschodu i zachodu { rise, set } albo null w dzień polarny i noc polarną. */
export function sunTimes(date, place) {
    const height = h => sunPosition(date, h, place).altitude - HORIZON;
    let noon = 0;
    for (let h = 0; h < 24; h += 0.25) if (height(h) > height(noon)) noon = h;
    if (height(noon) < 0 || height(0) > 0 || height(23.99) > 0) return null;
    const cross = (below, above) => {
        for (let i = 0; i < 20; i++) {
            const mid = (below + above) / 2;
            if (height(mid) < 0) below = mid; else above = mid;
        }
        return (below + above) / 2;
    };
    return { rise: cross(0, noon), set: cross(23.99, noon) };
}

/**
 * Kierunek do słońca w układzie domu. `north` to kąt, o jaki północ jest odchylona od góry rzutu (−Z),
 * zgodnie z ruchem wskazówek zegara.
 */
export function sunDirection({ altitude, azimuth }, north = 0) {
    const bearing = azimuth + north;
    return { x: sin(bearing) * cos(altitude), y: sin(altitude), z: -cos(bearing) * cos(altitude) };
}

export const formatHour = hours => {
    const minutes = Math.round(hours * 60);
    return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`;
};

/**
 * Przedziały godzin, w których isLit(kierunek do słońca) jest prawdą: [[od, do], ...].
 * Każda próbka odpowiada za swój odcinek czasu, więc suma przedziałów to czas nasłonecznienia.
 */
export function litHours(date, place, north, isLit, step = 1 / 6) {
    const times = sunTimes(date, place);
    if (!times) return [];
    const count = Math.ceil((times.set - times.rise) / step), width = (times.set - times.rise) / count;
    const spans = [];
    for (let i = 0; i < count; i++) {
        const from = times.rise + i * width;
        if (!isLit(sunDirection(sunPosition(date, from + width / 2, place), north))) continue;
        const last = spans.at(-1);
        if (last && from - last[1] < 1e-6) last[1] = from + width;
        else spans.push([from, from + width]);
    }
    return spans;
}
