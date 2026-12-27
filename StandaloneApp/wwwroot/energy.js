// Roczny bilans energii elektrycznej: produkcja PV, zużycie domu, symulacja magazynu energii i kontrola falownika.
// Czyste funkcje bez DOM i Three.js (testy: tests/energy.test.mjs). Bez cen.

import { DEFAULT_PLACE, sunDirection, sunPosition } from './sun.js';

const RAD = Math.PI / 180;
const EPS = 1e-9;

/** Miesięczne nasłonecznienie płaszczyzny poziomej [kWh/m²] dla środkowej Polski. */
export const IRRADIATION = [22, 37, 75, 117, 155, 160, 158, 137, 90, 52, 24, 16];

/** Miesięczny udział promieniowania rozproszonego w nasłonecznieniu poziomym (0–1). */
export const DIFFUSE_SHARE = [0.70, 0.65, 0.58, 0.52, 0.50, 0.50, 0.50, 0.48, 0.50, 0.58, 0.68, 0.73];

/** Średnia temperatura miesięczna [°C] dla środkowej Polski. */
export const TEMPERATURES = [-2, -1, 3, 9, 14, 17, 19, 18.5, 13.5, 8.5, 3.5, 0];

export const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
export const MONTH_NAMES = ['Sty', 'Lut', 'Mar', 'Kwi', 'Maj', 'Cze', 'Lip', 'Sie', 'Wrz', 'Paź', 'Lis', 'Gru'];

export const ALBEDO = 0.2;
export const MIN_SIN_ALT = 0.087; // sin(5°): ograniczenie przelicznika bezpośredniego przy niskim słońcu
export const INVERTER_RULES = { minDcAc: 0.8, maxDcAc: 1.3 };

/** Typowe roczne zużycie energii odbiorników domowych [kWh/rok]. */
export const APPLIANCES = [
    { id: 'fridge', name: 'Lodówka', kwh: 250 },
    { id: 'hob', name: 'Płyta indukcyjna', kwh: 700 },
    { id: 'oven', name: 'Piekarnik', kwh: 250 },
    { id: 'dishwasher', name: 'Zmywarka', kwh: 260 },
    { id: 'washer', name: 'Pralka', kwh: 200 },
    { id: 'dryer', name: 'Suszarka', kwh: 300 },
    { id: 'lighting', name: 'Oświetlenie', kwh: 400 },
    { id: 'media', name: 'TV i komputery', kwh: 500 },
    { id: 'rack', name: 'Rack z kamerami', kwh: 600 },
    { id: 'recuperator', name: 'Rekuperator', kwh: 500 },
    { id: 'pumps', name: 'Pompy obiegowe', kwh: 250 },
    { id: 'other', name: 'Pozostałe', kwh: 400 }
];

const APPLIANCE_BY_ID = new Map(APPLIANCES.map(a => [a.id, a]));

// Dobowy profil domowy (suma = 1): baza nocna, szczyt poranny (6–9) i główny szczyt wieczorny (17–22).
const HOME_PROFILE = [
    0.020, 0.018, 0.018, 0.018, 0.020, 0.026,
    0.052, 0.065, 0.055, 0.038, 0.035, 0.035,
    0.038, 0.038, 0.036, 0.038, 0.048, 0.068,
    0.078, 0.078, 0.068, 0.052, 0.034, 0.024
];
const FLAT_PROFILE = Array(24).fill(1 / 24);
// Ładowanie auta: w nocy 22:00–6:00 (8 h) albo w dzień 9:00–17:00 (8 h).
const CAR_NIGHT_PROFILE = Array.from({ length: 24 }, (_, h) => (h >= 22 || h < 6 ? 1 / 8 : 0));
const CAR_DAY_PROFILE = Array.from({ length: 24 }, (_, h) => (h >= 9 && h < 17 ? 1 / 8 : 0));

const fmt = (v, d = 2) => Number(v).toFixed(d).replace('.', ',');

/**
 * Produkcja energii z instalacji PV w modelu izotropowym dla 15. dnia każdego miesiąca co godzinę.
 * arrays: [{ kwp, tilt, azimuth }] — tilt w stopniach (0 = poziomo), azimuth w układzie planu od góry rzutu (−Z) zgodnie z zegarem.
 * isShaded(arrayIndex, dir, month) zwraca udział zacienienia 0–1 dla części bezpośredniej.
 */
export function production({ arrays = [], place = DEFAULT_PLACE, north = 0, performance = 0.85, isShaded } = {}) {
    const loc = place || DEFAULT_PLACE;
    const rawPerf = Number(performance ?? 0.85);
    const perf = Number.isFinite(rawPerf) ? Math.max(0, rawPerf) : 0.85;
    const panels = (arrays || []).map(a => {
        const kwp = Math.max(0, Number(a?.kwp) || 0);
        const tilt = (Number(a?.tilt) || 0) * RAD;
        const az = (Number(a?.azimuth) || 0) * RAD;
        const cosTilt = Math.cos(tilt), sinTilt = Math.sin(tilt);
        return {
            kwp,
            nx: Math.sin(az) * sinTilt,
            ny: cosTilt,
            nz: -Math.cos(az) * sinTilt,
            diffuseFactor: (1 + cosTilt) / 2,
            reflectedFactor: ALBEDO * (1 - cosTilt) / 2
        };
    });
    const totalKwp = panels.reduce((s, p) => s + p.kwp, 0);
    const hourly = Array.from({ length: 12 }, () => Array(24).fill(0));
    const months = Array(12).fill(0);

    if (totalKwp > 0 && perf > 0) {
        for (let m = 0; m < 12; m++) {
            const date = `2026-${String(m + 1).padStart(2, '0')}-15`;
            const fd = DIFFUSE_SHARE[m], fb = 1 - fd;
            const dirs = [];
            let horizSum = 0;
            for (let h = 0; h < 24; h++) {
                const dir = sunDirection(sunPosition(date, h + 0.5, loc), north);
                dirs.push(dir);
                if (dir.y > 0) {
                    const rbHoriz = dir.y / Math.max(MIN_SIN_ALT, dir.y);
                    horizSum += dir.y * (fb * rbHoriz + fd);
                }
            }
            const scale = horizSum > 0 ? (IRRADIATION[m] / MONTH_DAYS[m]) / horizSum : 0;
            let dayTotal = 0;
            for (let h = 0; h < 24; h++) {
                const dir = dirs[h];
                if (dir.y <= 0 || scale <= 0) continue;
                const denom = Math.max(MIN_SIN_ALT, dir.y);
                let hourKwh = 0;
                for (let idx = 0; idx < panels.length; idx++) {
                    const p = panels[idx];
                    if (p.kwp <= 0) continue;
                    const cosTheta = dir.x * p.nx + dir.y * p.ny + dir.z * p.nz;
                    let beam = 0;
                    if (cosTheta > 0) {
                        const rawShade = isShaded ? Number(isShaded(idx, { x: dir.x, y: dir.y, z: dir.z }, m)) : 0;
                        const shade = Math.max(0, Math.min(1, Number.isFinite(rawShade) ? rawShade : 0));
                        beam = fb * (cosTheta / denom) * (1 - shade);
                    }
                    const irr = scale * dir.y * (beam + fd * p.diffuseFactor + p.reflectedFactor);
                    hourKwh += p.kwp * perf * irr;
                }
                hourly[m][h] = hourKwh;
                dayTotal += hourKwh;
            }
            months[m] = dayTotal * MONTH_DAYS[m];
        }
    }

    const total = months.reduce((s, v) => s + v, 0);
    return {
        months,
        total,
        hourly,
        perKwp: totalKwp > 0 ? total / totalKwp : 0
    };
}

/**
 * Roczne i godzinowe zużycie energii elektrycznej domu:
 * odbiorniki bytowe, ogrzewanie pompą ciepła, ciepła woda użytkowa i samochód elektryczny.
 */
export function consumption({ appliances, heating, hotWater, car, cooling } = {}) {
    const months = Array(12).fill(0);
    const hourly = Array.from({ length: 12 }, () => Array(24).fill(0));
    const parts = [];

    const addPart = (id, name, partMonths, profile) => {
        const kwh = partMonths.reduce((s, v) => s + v, 0);
        if (kwh <= 0) return;
        parts.push({ id, name, kwh, months: partMonths });
        for (let m = 0; m < 12; m++) {
            months[m] += partMonths[m];
            const daily = partMonths[m] / MONTH_DAYS[m];
            for (let h = 0; h < 24; h++) hourly[m][h] += daily * profile[h];
        }
    };

    if (Array.isArray(appliances)) {
        for (const item of appliances) {
            if (!item) continue;
            const def = APPLIANCE_BY_ID.get(item.id);
            const unitKwh = item.kwh !== undefined ? Number(item.kwh) : (def?.kwh ?? 0);
            const count = item.count !== undefined ? Number(item.count) : 1;
            const annual = Math.max(0, unitKwh || 0) * Math.max(0, count || 0);
            if (annual <= 0) continue;
            const name = item.name || def?.name || String(item.id || 'Odbiornik');
            addPart(item.id || 'custom', name, MONTH_DAYS.map(days => annual * days / 365), HOME_PROFILE);
        }
    }

    if (heating && Number(heating.lossW) > 0) {
        const lossW = Number(heating.lossW);
        const inside = Number(heating.inside ?? 20);
        const outside = Number(heating.outside ?? -20);
        const scop = Number(heating.scop ?? 3.2);
        const dtDesign = inside - outside;
        if (dtDesign > 0 && scop > 0) {
            const hlc = lossW / dtDesign;
            const partMonths = MONTH_DAYS.map((days, m) => {
                const temp = TEMPERATURES[m];
                if (temp >= 15) return 0;
                const heatKwh = hlc * Math.max(0, 17 - temp) * (days * 24) / 1000;
                return heatKwh / scop;
            });
            addPart('heating', 'Ogrzewanie', partMonths, FLAT_PROFILE);
        }
    }

    if (hotWater && Number(hotWater.persons) > 0) {
        const persons = Number(hotWater.persons);
        const litres = Math.max(0, Number(hotWater.litres ?? 50));
        const cop = Number(hotWater.cop ?? 2.8);
        if (litres > 0 && cop > 0) {
            const dailyKwh = (persons * litres * 40 * 1.163) / (1000 * cop);
            addPart('hotWater', 'Ciepła woda', MONTH_DAYS.map(days => dailyKwh * days), HOME_PROFILE);
        }
    }

    if (car && Number(car.km) > 0) {
        const km = Number(car.km);
        const per100 = Math.max(0, Number(car.per100 ?? 18));
        if (per100 > 0) {
            const annual = (km / 100) * per100;
            const profile = car.charge === 'DAY' ? CAR_DAY_PROFILE : CAR_NIGHT_PROFILE;
            addPart('car', 'Samochód elektryczny', MONTH_DAYS.map(days => annual * days / 365), profile);
        }
    }

    // Chłodzenie: moc jednostek × godziny pełnej mocy / SEER, w miesiącach letnich i po południu
    if (cooling && Number(cooling.kw) > 0) {
        const annual = Number(cooling.kw) * Math.max(0, Number(cooling.hours ?? 350)) / Math.max(1, Number(cooling.seer ?? 6));
        const hot = [0, 0, 0, 0, 0.08, 0.25, 0.32, 0.28, 0.07, 0, 0, 0];
        const profile = Array.from({ length: 24 }, (_, h) => h >= 11 && h < 21 ? 0.1 : 0);
        addPart('cooling', 'Klimatyzacja', hot.map(share => annual * share), profile);
    }

    const total = months.reduce((s, v) => s + v, 0);
    return { months, total, parts, hourly };
}

/**
 * Godzinowy bilans energii dla średniego dnia każdego miesiąca (magazyn rozgrzany dwiema dobami), pomnożony przez liczbę dni.
 * Domknięcie bilansu: produkcja = własne zużycie + eksport + straty magazynu; zużycie = własne zużycie + import.
 */
export function balance({ production: prod, consumption: cons, battery = {} } = {}) {
    const rawCap = Number(battery?.kwh ?? 0);
    const rawEff = Number(battery?.efficiency ?? 0.9);
    const rawPower = Number(battery?.powerKw ?? 5);
    const cap = Number.isFinite(rawCap) ? Math.max(0, rawCap) : 0;
    const eff = Number.isFinite(rawEff) ? Math.max(0, Math.min(1, rawEff)) : 0.9;
    const power = Number.isFinite(rawPower) ? Math.max(0, rawPower) : 5;
    const useBattery = cap > 0 && power > 0 && eff > 0;
    const eta = useBattery ? Math.sqrt(eff) : 1;

    const months = MONTH_DAYS.map((days, m) => {
        const pHours = prod?.hourly?.[m] || Array(24).fill((prod?.months?.[m] || 0) / (days * 24));
        const cHours = cons?.hourly?.[m] || Array(24).fill((cons?.months?.[m] || 0) / (days * 24));

        let netDc = 0;
        if (useBattery) {
            for (let h = 0; h < 24; h++) {
                const diff = Math.max(0, pHours[h] || 0) - Math.max(0, cHours[h] || 0);
                if (diff >= 0) netDc += Math.min(diff, power) * eta;
                else netDc -= Math.min(-diff, power) / eta;
            }
        }

        let soc = useBattery && netDc > 0 ? cap : 0;
        let dayProd = 0, dayCons = 0, daySelf = 0, dayImported = 0, dayExported = 0, dayLoss = 0;

        for (let d = 0; d < 3; d++) {
            const record = d === 2;
            for (let h = 0; h < 24; h++) {
                const p = Math.max(0, pHours[h] || 0);
                const c = Math.max(0, cHours[h] || 0);
                if (p >= c) {
                    const surplus = p - c;
                    const chargeIn = useBattery ? Math.min(surplus, power, (cap - soc) / eta) : 0;
                    const nextSoc = Math.min(cap, soc + chargeIn * eta);
                    const stored = nextSoc - soc;
                    soc = nextSoc;
                    if (record) {
                        dayProd += p;
                        dayCons += c;
                        daySelf += c;
                        dayExported += surplus - chargeIn;
                        dayLoss += chargeIn - stored;
                    }
                } else {
                    const deficit = c - p;
                    const dischargeOut = useBattery ? Math.min(deficit, power, soc * eta) : 0;
                    const nextSoc = Math.max(0, soc - dischargeOut / eta);
                    const taken = soc - nextSoc;
                    soc = nextSoc;
                    if (record) {
                        dayProd += p;
                        dayCons += c;
                        daySelf += p + dischargeOut;
                        dayImported += deficit - dischargeOut;
                        dayLoss += taken - dischargeOut;
                    }
                }
            }
        }

        return {
            production: dayProd * days,
            consumption: dayCons * days,
            self: daySelf * days,
            imported: dayImported * days,
            exported: dayExported * days,
            loss: dayLoss * days
        };
    });

    const totals = months.reduce((acc, m) => ({
        production: acc.production + m.production,
        consumption: acc.consumption + m.consumption,
        self: acc.self + m.self,
        imported: acc.imported + m.imported,
        exported: acc.exported + m.exported,
        loss: acc.loss + m.loss
    }), { production: 0, consumption: 0, self: 0, imported: 0, exported: 0, loss: 0 });

    return {
        months,
        totals,
        selfShare: totals.production > 0 ? totals.self / totals.production : 0,
        coverage: totals.consumption > 0 ? totals.self / totals.consumption : 0
    };
}

/** Kontrola doboru falownika do mocy modułów (DC/AC 0,8–1,3) oraz do mocy przyłączeniowej. */
export function checkInverter({ kwp = 0, inverterKw = 0, connectionKw } = {}) {
    const dc = Number(kwp) || 0;
    const ac = Number(inverterKw) || 0;
    const conn = connectionKw !== undefined && connectionKw !== null ? Number(connectionKw) : null;
    const warnings = [];

    if (dc <= 0 && ac <= 0) return warnings;
    if (dc > 0 && ac <= 0) {
        warnings.push('Brak dobranej mocy falownika dla instalacji PV');
    } else if (ac > 0) {
        const ratio = dc / ac;
        if (ratio < INVERTER_RULES.minDcAc - EPS) {
            warnings.push(`Stosunek mocy DC/AC (${fmt(ratio)}) poniżej zakresu ${fmt(INVERTER_RULES.minDcAc, 1)}–${fmt(INVERTER_RULES.maxDcAc, 1)} (falownik przewymiarowany)`);
        } else if (ratio > INVERTER_RULES.maxDcAc + EPS) {
            warnings.push(`Stosunek mocy DC/AC (${fmt(ratio)}) powyżej zakresu ${fmt(INVERTER_RULES.minDcAc, 1)}–${fmt(INVERTER_RULES.maxDcAc, 1)} (falownik niedowymiarowany)`);
        }
    }

    if (conn > 0 && ac > conn + EPS) {
        warnings.push(`Moc falownika (${fmt(ac, 1)} kW) przekracza moc przyłączeniową (${fmt(conn, 1)} kW)`);
    }

    return warnings;
}

// ---- Ustawienia z projectData.energy, wiersze wyników i wykres 12 miesięcy ----

const number = (v, min, max, fallback) => {
    const n = v === null || v === undefined || v === '' ? NaN : Number(v);
    return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
};

/** Uzupełnia ustawienia bilansu. batteryKwh null = z magazynów w projekcie, inverterKw i connectionKw null = nie podano. */
export function readEnergy(raw = {}) {
    const own = raw && typeof raw === 'object' ? raw : {};
    return {
        appliances: Object.fromEntries(APPLIANCES.map(a => [a.id, number(own.appliances?.[a.id], 0, 100000, a.kwh)])),
        persons: number(own.persons, 0, 30, 4),
        heatPump: own.heatPump !== false,
        scop: number(own.scop, 1, 8, 3.2),
        carKm: number(own.carKm, 0, 200000, 0),
        carPer100: number(own.carPer100, 5, 50, 18),
        carCharge: own.carCharge === 'DAY' ? 'DAY' : 'NIGHT',
        batteryKwh: number(own.batteryKwh, 0, 200, null),
        inverterKw: number(own.inverterKw, 0, 200, null),
        connectionKw: number(own.connectionKw, 0, 500, null)
    };
}

/** Argumenty consumption() z ustawień i strat ciepła domu (W przy temperaturze obliczeniowej `outside`). */
export function energyDemand(settings, { lossW = 0, outside = -20, coolingKw = 0 } = {}) {
    return {
        appliances: Object.entries(settings.appliances).map(([id, kwh]) => ({ id, kwh })),
        heating: settings.heatPump ? { lossW, outside, scop: settings.scop } : null,
        hotWater: { persons: settings.persons },
        car: { km: settings.carKm, per100: settings.carPer100, charge: settings.carCharge },
        ...(coolingKw > 0 && { cooling: { kw: coolingKw } })
    };
}

const kwhText = v => `${Math.round(v).toLocaleString('pl-PL')} kWh`;
const percent = v => `${Math.round(v * 100)}%`;

/** Wiersze wyniku [nazwa, wartość]; `stored` i `plain` to balance() z magazynem i bez. */
export function energyRows({ kwp = 0, produced, used, stored, plain, batteryKwh = 0, shadeLoss = 0 }) {
    const rows = [
        ['Moc instalacji PV', `${fmt(kwp)} kWp`],
        ['Produkcja roczna', kwhText(produced.total)],
        ['Zacienienie odbiera', percent(shadeLoss)],
        ['Zużycie roczne', kwhText(used.total)],
        ['Autokonsumpcja bez magazynu', percent(plain.selfShare)],
        ['Pokrycie zużycia bez magazynu', percent(plain.coverage)]
    ];
    if (batteryKwh > 0) rows.push([`Autokonsumpcja z magazynem ${fmt(batteryKwh, 1)} kWh`, percent(stored.selfShare)], ['Pokrycie zużycia z magazynem', percent(stored.coverage)]);
    const final = batteryKwh > 0 ? stored : plain;
    rows.push(['Pobór z sieci', kwhText(final.totals.imported)], ['Oddane do sieci', kwhText(final.totals.exported)]);
    return rows;
}

/** Wykres 12 miesięcy w prostokącie { x, y, w, h }: produkcja, zużycie i jego część z własnych paneli. */
export function energyChart(months, { x, y, w, h }, { font = 3, color = '#1b1f27' } = {}) {
    const top = Math.max(1, ...months.map(m => Math.max(m.production, m.consumption)));
    const raw = top / 4, power = 10 ** Math.floor(Math.log10(raw));
    const step = power * [1, 2, 2.5, 5, 10].find(f => f * power >= raw);
    const max = step * Math.ceil(top / step);
    const left = x + font * 4.5, bottom = y + h - font * 1.8, head = y + font * 2.2;
    const scale = (bottom - head) / max, slot = (x + w - left) / 12;
    const n = v => Math.round(v * 100) / 100;
    const text = (tx, ty, value, anchor = 'start') => `<text x="${n(tx)}" y="${n(ty)}" font-size="${font}" fill="${color}" text-anchor="${anchor}">${value}</text>`;
    const bar = (bx, value, fill, width) => `<rect x="${n(bx)}" y="${n(bottom - value * scale)}" width="${n(width)}" height="${n(value * scale)}" fill="${fill}"/>`;
    const out = [];
    for (let v = 0; v <= max + EPS; v += step) {
        const gy = bottom - v * scale;
        out.push(`<line x1="${n(left)}" y1="${n(gy)}" x2="${n(x + w)}" y2="${n(gy)}" stroke="#c8cdd5" stroke-width="${n(font / 20)}"/>`, text(left - font / 2, gy + font / 3, Math.round(v), 'end'));
    }
    const width = slot * 0.36;
    months.forEach((m, i) => {
        const at = left + i * slot + slot * 0.12;
        out.push(bar(at, m.production, '#f59f00', width), bar(at + width, m.consumption, '#74c0fc', width), bar(at + width, Math.min(m.self, m.consumption), '#1971c2', width));
        out.push(text(left + (i + 0.5) * slot, bottom + font * 1.3, MONTH_NAMES[i], 'middle'));
    });
    [['#f59f00', 'produkcja'], ['#74c0fc', 'zużycie'], ['#1971c2', 'zużycie z własnych paneli']].forEach(([fill, name], i) => {
        const lx = left + i * font * 8;
        out.push(`<rect x="${n(lx)}" y="${n(y)}" width="${n(font)}" height="${n(font)}" fill="${fill}"/>`, text(lx + font * 1.4, y + font * 0.9, name));
    });
    out.push(text(x, head - font, 'kWh'));
    return out.join('');
}
