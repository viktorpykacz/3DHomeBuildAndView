// Kotłownia: parametry źródeł ciepła i zbiorników, lista armatury, schemat i przypomnienia.
// Wejściem są punkty instalacji (jak dla planPiping); nic z wyniku nie jest zapisywane.

export const BOILER_RULES = {
    litresPerPerson: 50, // zasobnik c.w.u. na osobę
    oversize: 2.5,       // moc źródła względem strat ciepła, powyżej której jest za duże
    modulation: 0.4,     // moc minimalna kotła względem strat, powyżej której będzie taktował
    coldShare: 0.7,      // jaką część strat powinna pokryć sama sprężarka przy -7°C
    combiPoints: 3,      // tyle punktów ciepłej wody obsłuży jeszcze wygodnie kocioł dwufunkcyjny
    combiFlow: 11,       // l/min
    waterPerKw: 15,      // litry zładu na kW, do naczynia wzbiorczego
    vessels: [8, 12, 18, 25, 35, 50, 80, 100],
    lossUnknown: 0
};

export const HEAT_KINDS = {
    PUMP_MONO: 'pompa ciepła powietrzna (monoblok)',
    PUMP_SPLIT: 'pompa ciepła powietrzna (split)',
    PUMP_GROUND: 'pompa ciepła gruntowa',
    ELECTRIC: 'kocioł elektryczny',
    SOLID: 'kocioł na paliwo stałe'
};

export const BOILER_NOTE = 'Lista i schemat są pomocą do rozmowy z instalatorem, nie projektem kotłowni. Dobór sprawdź z kartami urządzeń.';
export const BOILER_DEVICES = ['GAS_BOILER', 'HEAT_SOURCE', 'DHW_TANK', 'BUFFER'];

const given = (v, min, max, fallback) => Number.isFinite(Number(v)) && v !== null && v !== '' && Number(v) > 0 ? Math.max(min, Math.min(max, Number(v))) : fallback;
const num = v => String(Math.round(v * 10) / 10).replace('.', ',');

export const isPump = kind => kind.startsWith('PUMP');

export function readGasBoiler(mep = {}) {
    return {
        kw: given(mep.kw, 1, 200, 24), minKw: given(mep.minKw, 0.5, 100, 3), functions: Number(mep.functions) === 2 ? 2 : 1,
        dhwFlow: given(mep.dhwFlow, 3, 40, 12), efficiency: given(mep.efficiency, 50, 110, 94)
    };
}

export function readHeatSource(mep = {}) {
    const heatKind = Object.hasOwn(HEAT_KINDS, mep.heatKind) ? mep.heatKind : 'PUMP_MONO';
    const kw = given(mep.kw, 1, 200, 9);
    return {
        heatKind, kw, coldKw: given(mep.coldKw, 0.5, 200, Math.round(kw * 0.8 * 10) / 10),
        cop: given(mep.cop, 1, 8, 4.5), scop: given(mep.scop, 1, 8, 4),
        heaterKw: mep.heaterKw === 0 || mep.heaterKw === '0' ? 0 : given(mep.heaterKw, 0, 30, 6)
    };
}

export const tankVolume = (mep = {}) => given(mep.volume, 20, 2000, mep.category === 'BUFFER' ? 100 : 200);

/** Pobór prądu źródła ciepła w W; null, gdy nie podano żadnych parametrów (zostaje wartość domyślna obwodu). */
export function electricPower(mep = {}) {
    if (mep.category !== 'HEAT_SOURCE' || ['heatKind', 'kw', 'cop', 'heaterKw'].every(k => mep[k] === undefined)) return null;
    const s = readHeatSource(mep);
    if (s.heatKind === 'SOLID') return 150; // pompy i sterownik
    if (s.heatKind === 'ELECTRIC') return Math.round(s.kw * 1000);
    return Math.round((s.kw / s.cop + s.heaterKw) * 1000);
}

/** Pola okna „Ustawienia…” dla urządzeń kotłowni; null dla innych. */
export function boilerFields(mep) {
    const number = (id, label, value, step, min, max) => ({ id, label, value, step, min, max });
    if (mep.category === 'GAS_BOILER') {
        const s = readGasBoiler(mep);
        return [
            { id: 'functions', label: 'Rodzaj', value: String(s.functions), options: [['1', 'jednofunkcyjny (c.w.u. z zasobnika)'], ['2', 'dwufunkcyjny (grzeje wodę w przepływie)']] },
            number('kw', 'Moc maksymalna [kW]', s.kw, 1, 1, 200), number('minKw', 'Moc minimalna [kW]', s.minKw, 0.5, 0.5, 100),
            number('dhwFlow', 'Wydatek c.w.u. (dwufunkcyjny) [l/min]', s.dhwFlow, 0.5, 3, 40), number('efficiency', 'Sprawność [%]', s.efficiency, 1, 50, 110)
        ];
    }
    if (mep.category === 'HEAT_SOURCE') {
        const s = readHeatSource(mep);
        return [
            { id: 'heatKind', label: 'Rodzaj', value: s.heatKind, options: Object.entries(HEAT_KINDS) },
            number('kw', 'Moc grzewcza A7/W35 [kW]', s.kw, 0.5, 1, 200), number('coldKw', 'Moc przy A-7/W35 [kW] (pompa powietrzna)', s.coldKw, 0.5, 0.5, 200),
            number('cop', 'COP A7/W35', s.cop, 0.1, 1, 8), number('scop', 'SCOP', s.scop, 0.1, 1, 8), number('heaterKw', 'Grzałka [kW] (0 = bez)', s.heaterKw, 1, 0, 30)
        ];
    }
    if (mep.category === 'BUFFER') return [number('volume', 'Pojemność [l]', tankVolume(mep), 10, 20, 2000)];
    return null;
}

export function boilerSettings(category, values) {
    if (category === 'GAS_BOILER') {
        const s = readGasBoiler(values);
        return { ...s };
    }
    if (category === 'HEAT_SOURCE') return { ...readHeatSource(values) };
    return { volume: tankVolume({ ...values, category }) };
}

const vessel = litres => BOILER_RULES.vessels.find(v => v >= litres) || BOILER_RULES.vessels.at(-1);

/**
 * Układ kotłowni domu. floors[].points jak w planPiping (z ustawieniami punktów).
 * lossW: obliczeniowe straty ciepła, persons: liczba osób, options: { separator: 'AUTO'|'YES'|'NO', softener }.
 */
export function planBoiler({ floors = [], lossW = 0, persons = 4, floorHeating = false, options = {} } = {}) {
    const all = floors.flatMap((f, floor) => (f.points || []).map(p => ({ ...p, floor })));
    const of = category => all.filter(p => p.category === category);
    const gas = of('GAS_BOILER')[0] || null, heat = of('HEAT_SOURCE')[0] || null, tank = of('DHW_TANK')[0] || null, buffer = of('BUFFER')[0] || null;
    const g = gas && readGasBoiler(gas), h = heat && readHeatSource(heat);
    const empty = { gas, heat, tank, buffer, parts: [], issues: [], devices: [], circuits: [], separator: false, isEmpty: true };
    if (!gas && !heat) return empty;

    const circuits = [of('RADIATOR').length && 'RADIATORS', (floorHeating || of('MANIFOLD').length) && 'FLOOR'].filter(Boolean);
    const solid = h?.heatKind === 'SOLID', combi = !!g && g.functions === 2 && !tank;
    const separator = !buffer && (options.separator === 'YES' || (options.separator !== 'NO' && circuits.length > 1));
    const mixer = circuits.includes('FLOOR') && (circuits.length > 1 || solid);
    const pumps = buffer || separator ? Math.max(1, circuits.length) : mixer ? 1 : 0;
    const kw = (g?.kw || 0) + (h?.kw || 0);
    const volume = kw * BOILER_RULES.waterPerKw + (buffer ? tankVolume(buffer) : 0);
    const heatsTank = !!tank && (!!gas || !!heat);
    const circulation = !!tank && tank.circulation !== '0';

    const parts = [];
    const add = (group, name, count = 1, note = '') => { if (count > 0) parts.push({ group, name, count, note }); };
    const CO = 'Ogrzewanie', CWU = 'Woda', GAS = 'Gaz i spaliny', SOURCE = 'Źródło ciepła';

    add(CO, 'Zawór odcinający', 2 + 2 * Math.max(1, circuits.length));
    add(CO, 'Filtr magnetyczny z odmulaczem (na powrocie)');
    add(CO, 'Grupa bezpieczeństwa: zawór 3 bar, manometr, odpowietrznik', 1, gas && !heat ? 'często w kotle' : '');
    add(CO, `Naczynie wzbiorcze przeponowe ${vessel(volume * 0.05)} l`);
    add(CO, 'Zawór do napełniania instalacji z zaworem zwrotnym');
    add(CO, 'Zawór spustowy', 2);
    if (separator) add(CO, 'Sprzęgło hydrauliczne');
    add(CO, 'Pompa obiegowa', pumps);
    if (mixer) add(CO, 'Zawór mieszający z siłownikiem (ogrzewanie podłogowe)');
    if (buffer) add(CO, `Bufor ciepła ${tankVolume(buffer)} l`);

    if (gas) {
        add(GAS, 'Zawór gazowy odcinający');
        add(GAS, 'Filtr gazu');
        add(GAS, 'Przewód powietrzno-spalinowy');
        add(GAS, 'Odpływ kondensatu z syfonem');
        add(GAS, 'Czujnik tlenku węgla');
    }
    if (h && isPump(h.heatKind)) {
        if (h.heatKind === 'PUMP_GROUND') {
            add(SOURCE, 'Pompa obiegu dolnego źródła', 1, 'często w pompie ciepła');
            add(SOURCE, 'Naczynie i zawór bezpieczeństwa dolnego źródła');
            add(SOURCE, 'Rozdzielacz dolnego źródła');
        } else {
            add(SOURCE, 'Odpływ skroplin jednostki zewnętrznej');
            if (h.heatKind === 'PUMP_MONO') add(SOURCE, 'Zawór przeciwzamarzaniowy', 2);
            else add(SOURCE, 'Rury chłodnicze w otulinie (komplet)');
        }
    }
    if (solid) {
        add(SOURCE, 'Zawór ochrony powrotu kotła');
        add(SOURCE, 'Zabezpieczenie termiczne (wężownica schładzająca albo naczynie otwarte)');
        add(SOURCE, 'Komin z czopuchem');
        if (!gas) add(GAS, 'Czujnik tlenku węgla');
    }

    add(CWU, 'Filtr mechaniczny z reduktorem ciśnienia');
    if (options.softener) add(CWU, 'Zmiękczacz wody');
    if (tank) {
        add(CWU, `Zasobnik c.w.u. ${tankVolume(tank)} l`);
        if (heatsTank) add(CWU, 'Zawór trójdrogowy przełączający (c.o. / c.w.u.)', 1, 'w części kotłów i pomp wbudowany');
        add(CWU, 'Zawór bezpieczeństwa c.w.u. 6 bar');
        add(CWU, `Naczynie przeponowe c.w.u. ${vessel(tankVolume(tank) * 0.07)} l`);
        add(CWU, 'Zawór zwrotny na zimnej wodzie');
        add(CWU, 'Termostatyczny zawór mieszający (ochrona przed oparzeniem)');
        if (circulation) add(CWU, 'Pompa cyrkulacyjna z zaworem zwrotnym');
    } else if (combi) add(CWU, 'Zawór odcinający i filtr przed kotłem na zimnej wodzie');

    const issues = [], at = p => ({ system: 'BOILER', floor: p.floor, id: p.id });
    const warn = (p, text) => issues.push({ ...at(p), text });
    const source = heat || gas, loss = lossW / 1000;
    if (loss > 0) {
        if (kw < loss) warn(source, `Moc źródeł ciepła ${num(kw)} kW jest mniejsza niż straty ciepła domu ${num(loss)} kW.`);
        else if (kw > loss * BOILER_RULES.oversize) warn(source, `Moc ${num(kw)} kW to ponad ${num(BOILER_RULES.oversize)} raza więcej niż straty ${num(loss)} kW: źródło będzie często się włączać.`);
        if (g && g.minKw > loss * BOILER_RULES.modulation) warn(gas, `Moc minimalna kotła ${num(g.minKw)} kW jest duża przy stratach ${num(loss)} kW: kocioł będzie taktował.`);
        if (h && isPump(h.heatKind) && h.heatKind !== 'PUMP_GROUND' && !gas) {
            if (h.coldKw + h.heaterKw < loss) warn(heat, `Przy -7°C pompa z grzałką daje ${num(h.coldKw + h.heaterKw)} kW, a dom traci ${num(loss)} kW.`);
            else if (h.coldKw < loss * BOILER_RULES.coldShare) warn(heat, `Przy -7°C sama sprężarka daje ${num(h.coldKw)} kW z ${num(loss)} kW: grzałka będzie pracować często.`);
        }
    }
    if (tank && tankVolume(tank) < persons * BOILER_RULES.litresPerPerson) warn(tank, `Zasobnik ${tankVolume(tank)} l jest mały na ${persons} os.; zwykle przyjmuje się ${BOILER_RULES.litresPerPerson} l na osobę.`);
    const hot = of('WATER_HOT').length;
    if (combi) {
        if (hot > BOILER_RULES.combiPoints) warn(gas, `Kocioł dwufunkcyjny przy ${hot} punktach ciepłej wody: przy dwóch odbiorach naraz woda stygnie, rozważ zasobnik.`);
        if (g.dhwFlow < BOILER_RULES.combiFlow && hot) warn(gas, `Wydatek ${num(g.dhwFlow)} l/min to mało na prysznic i umywalkę naraz.`);
    } else if (!tank && hot) warn(source, 'Źródło ciepła nie ma zasobnika c.w.u.');
    if (h && isPump(h.heatKind) && !buffer && circuits.includes('RADIATORS')) warn(heat, 'Pompa ciepła z grzejnikami zwykle potrzebuje bufora ciepła.');
    if (solid && !buffer) warn(heat, 'Kocioł na paliwo stałe zwykle pracuje z buforem ciepła.');

    const devices = [
        gas && { name: `Kocioł gazowy ${g.functions === 2 ? 'dwufunkcyjny' : 'jednofunkcyjny'}`, value: `${num(g.minKw)}–${num(g.kw)} kW, sprawność ${num(g.efficiency)}%${g.functions === 2 ? `, c.w.u. ${num(g.dhwFlow)} l/min` : ''}` },
        heat && { name: HEAT_KINDS[h.heatKind].replace(/^./, c => c.toUpperCase()), value: isPump(h.heatKind) ? `${num(h.kw)} kW (A7/W35)${h.heatKind === 'PUMP_GROUND' ? '' : `, ${num(h.coldKw)} kW (A-7/W35)`}, COP ${num(h.cop)}, SCOP ${num(h.scop)}, grzałka ${num(h.heaterKw)} kW` : `${num(h.kw)} kW` },
        tank && { name: 'Zasobnik c.w.u.', value: `${tankVolume(tank)} l${circulation ? ', z cyrkulacją' : ''}` },
        buffer && { name: 'Bufor ciepła', value: `${tankVolume(buffer)} l` }
    ].filter(Boolean);

    return { gas, heat, tank, buffer, g, h, combi, separator, mixer, pumps, circulation, circuits, lossW, devices, parts, issues, isEmpty: false };
}

const round = v => Math.round(v * 100) / 100;
const escape = v => String(v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const text = (x, y, value, size = 2.8, anchor = 'middle') => `<text x="${round(x)}" y="${round(y)}" font-size="${size}" text-anchor="${anchor}" font-family="Segoe UI, Arial, sans-serif" fill="#1b1f27">${escape(value)}</text>`;
const box = (x, y, w, h, ...lines) => `<rect x="${round(x)}" y="${round(y)}" width="${w}" height="${h}" rx="1.5" fill="#fff" stroke="#1b1f27" stroke-width="0.35"/>`
    + lines.map((l, i) => text(x + w / 2, y + h / 2 + 1 + (i - (lines.length - 1) / 2) * 3.6, l, i ? 2.4 : 2.8)).join('');
const line = (points, color, dash = '') => `<polyline points="${points.map(p => `${round(p[0])},${round(p[1])}`).join(' ')}" fill="none" stroke="${color}" stroke-width="0.6"${dash && ` stroke-dasharray="${dash}"`}/>`;

const RED = '#e03131', BLUE = '#1971c2', GREEN = '#2f9e44', YELLOW = '#e8a100';

export const SCHEME_SIZE = { w: 260, h: 150 };

/** Schemat ideowy w jednostkach arkusza, dopasowany do pola area { x, y, w, h }. */
export function boilerSchemeSvg(area, plan) {
    if (plan.isEmpty) return '';
    const { gas, g, heat, h, tank, buffer, circuits, separator, mixer, combi, circulation } = plan;
    let svg = '';
    const sourceName = gas && heat ? ['Kocioł gazowy', 'i ' + (isPump(h.heatKind) ? 'pompa ciepła' : 'drugi kocioł')]
        : gas ? ['Kocioł gazowy', `${g.functions === 2 ? '2' : '1'}-funkcyjny, ${num(g.kw)} kW`]
            : [isPump(h.heatKind) ? 'Pompa ciepła' : h.heatKind === 'SOLID' ? 'Kocioł na paliwo stałe' : 'Kocioł elektryczny', `${num(h.kw)} kW`];
    svg += box(20, 30, 46, 30, ...sourceName);
    if (gas) svg += line([[43, 80], [43, 60]], YELLOW) + text(43, 85, 'gaz: zawór, filtr');
    if (h && isPump(h.heatKind)) {
        const outside = h.heatKind === 'PUMP_GROUND' ? 'dolne źródło' : 'jednostka zewn.';
        svg += box(20, 2, 46, 12, outside) + line([[43, 14], [43, 30]], h.heatKind === 'PUMP_SPLIT' ? GREEN : BLUE);
    }
    // Zasilanie (czerwone) i powrót (niebieskie) do sprzęgła, bufora albo wprost do obiegów
    const hub = buffer ? ['Bufor', `${tankVolume(buffer)} l`] : separator ? ['Sprzęgło', 'hydrauliczne'] : null;
    svg += line([[66, 38], [112, 38]], RED) + line([[66, 52], [112, 52]], BLUE) + text(99, 57, 'filtr magnetyczny', 2.4) + text(99, 35, 'grupa bezp., naczynie', 2.4);
    if (hub) svg += box(112, 30, 26, 30, ...hub);
    const from = hub ? 138 : 112, rows = circuits.length ? circuits : ['NONE'];
    rows.forEach((circuit, i) => {
        const top = 14 + i * 34, floor = circuit === 'FLOOR';
        const name = circuit === 'NONE' ? ['Obieg grzewczy'] : floor ? ['Ogrzewanie', 'podłogowe'] : ['Grzejniki'];
        svg += line([[from, 38], [from + 8, 38], [from + 8, top + 6], [210, top + 6]], RED) + line([[from, 52], [from + 14, 52], [from + 14, top + 18], [210, top + 18]], BLUE);
        if (hub || (floor && mixer)) svg += `<circle cx="180" cy="${top + 6}" r="3.5" fill="#fff" stroke="#1b1f27" stroke-width="0.35"/>` + text(180, top + 7, 'P', 2.6);
        if (floor && mixer) svg += text(180, top + 14, 'zawór mieszający', 2.4);
        svg += box(210, top, 42, 24, ...name);
    });
    // Ciepła woda
    if (tank) {
        svg += box(112, 92, 34, 40, 'Zasobnik', `${tankVolume(tank)} l`);
        svg += line([[74, 38], [74, 100], [112, 100]], RED, '2 1') + line([[82, 52], [82, 116], [112, 116]], BLUE, '2 1') + text(72, 96, 'zawór 3-drogowy', 2.4, 'end');
        svg += line([[20, 128], [112, 128]], BLUE) + text(20, 125, 'zimna woda', 2.4, 'start') + text(66, 133, 'zwrotny, 6 bar, naczynie', 2.4);
        svg += line([[146, 100], [230, 100]], RED) + text(230, 97, 'ciepła woda', 2.4, 'end') + text(160, 97, 'zawór termostatyczny', 2.4, 'start');
        if (circulation) svg += line([[230, 114], [146, 114]], RED, '1 1') + text(230, 119, 'cyrkulacja z pompą', 2.4, 'end');
    } else if (combi) {
        svg += line([[20, 110], [32, 110], [32, 60]], BLUE) + text(20, 115, 'zimna woda', 2.4, 'start');
        svg += line([[56, 60], [56, 110], [120, 110]], RED) + text(120, 107, 'ciepła woda', 2.4, 'end');
    }
    const scale = Math.min(area.w / SCHEME_SIZE.w, area.h / SCHEME_SIZE.h);
    return `<g transform="translate(${round(area.x + (area.w - SCHEME_SIZE.w * scale) / 2)} ${round(area.y + (area.h - SCHEME_SIZE.h * scale) / 2)}) scale(${round(scale)})">${svg}</g>`;
}
