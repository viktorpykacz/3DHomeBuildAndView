// Kino domowe i nagłośnienie: układ głośników, ekran, przewody, kontrole, schemat i przekrój.
// Czyste funkcje bez DOM i Three.js (testy: tests/audio.test.mjs). Zalecenia, nie projekt akustyczny.
import { routeStar } from './pipes.js';
import { levelAt } from './floor-levels.js';
import { keepInside } from './plumbing.js';
import { polygonContains } from './rooms.js';

export const AUDIO_RULES = {
    ears: 1.1,                                          // wysokość uszu siedzącego widza
    view: { PROJECTOR: [30, 55, 40], TV: [26, 45, 33] }, // kąt widzenia ekranu: od, do, zalecany
    azimuth: { FL: [22, 32], FR: [22, 32], C: [0, 8], SL: [90, 115], SR: [90, 115], BL: [135, 155], BR: [135, 155] },
    top: [30, 55],                                      // kąt wzniesienia kolumn sufitowych
    front: [0.7, 1.5], surround: [1.0, 2.2],            // wysokość środka głośnika
    maxCable: { 1.5: 15, 2.5: 25, 4: 40 },
    hdmi: 10,
    throwRatio: [1.2, 1.9],
    socket: 1.0,
    slack: 0.5
};

export const LAYOUTS = {
    '5.1': ['FL', 'C', 'FR', 'SL', 'SR', 'SUB'],
    '7.1': ['FL', 'C', 'FR', 'SL', 'SR', 'BL', 'BR', 'SUB'],
    '5.1.4': ['FL', 'C', 'FR', 'SL', 'SR', 'SUB', 'TFL', 'TFR', 'TRL', 'TRR']
};
export const CHANNELS = {
    FL: 'przednia lewa', C: 'centralna', FR: 'przednia prawa', SL: 'boczna lewa', SR: 'boczna prawa', BL: 'tylna lewa', BR: 'tylna prawa',
    SUB: 'subwoofer', TFL: 'sufitowa przednia lewa', TFR: 'sufitowa przednia prawa', TRL: 'sufitowa tylna lewa', TRR: 'sufitowa tylna prawa'
};
const SPEAKERS = ['SPEAKER', 'SPEAKER_CEILING', 'SUBWOOFER'];
const PLACES = { FL: -27, C: 0, FR: 27, SL: -105, SR: 105, BL: -145, BR: 145, SUB: -14, TFL: -45, TFR: 45, TRL: -135, TRR: 135 };
const HALF = 0.16; // połowa wysokości kolumny

const round = v => Math.round(v * 1000) / 1000 + 0;
const number = v => String(Math.round(v * 100) / 100 + 0).replace('.', ',');
const degrees = r => r * 180 / Math.PI;
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const lengthOf = path => round(path.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - path[i][0], p[1] - path[i][1], p[2] - path[i][2]), 0));

export function screenSize(diagonal) {
    const d = diagonal * 0.0254 / Math.hypot(16, 9);
    return { w: 16 * d, h: 9 * d };
}
export const recommendedDiagonal = (distance, angle) => Math.round(2 * distance * Math.tan(angle * Math.PI / 360) / screenSize(1).w);

/** Kierunek widza na ekran i wektor w prawo (rzut: X w prawo, Z w dół). */
function axes(seat, screen) {
    const d = flat(seat, screen) || 1, f = { x: (screen.x - seat.x) / d, z: (screen.z - seat.z) / d };
    return { distance: d, f, r: { x: -f.z, z: f.x } };
}

// Odległość od punktu do ściany pokoju w danym kierunku
function reach(from, dir, outline) {
    let best = Infinity;
    outline.forEach(([ax, az], i) => {
        const [bx, bz] = outline[(i + 1) % outline.length], ex = bx - ax, ez = bz - az, det = dir.x * ez - dir.z * ex;
        if (Math.abs(det) < 1e-9) return;
        const t = ((ax - from.x) * ez - (az - from.z) * ex) / det, u = ((ax - from.x) * dir.z - (az - from.z) * dir.x) / det;
        if (t > 1e-6 && u >= -1e-6 && u <= 1 + 1e-6) best = Math.min(best, t);
    });
    return best;
}

/** Proponowane miejsca głośników dla układu z miejsca widza: [{ channel, category, mount, x, y, z, angle }]. */
export function cinemaLayout({ seat, screen, outline, height = 2.7 }) {
    const { distance, f, r } = axes(seat, screen);
    return (LAYOUTS[seat.layout] || LAYOUTS['5.1']).map(channel => {
        const a = PLACES[channel] * Math.PI / 180, dir = { x: f.x * Math.cos(a) + r.x * Math.sin(a), z: f.z * Math.cos(a) + r.z * Math.sin(a) };
        const top = channel.startsWith('T'), front = ['FL', 'C', 'FR', 'SUB'].includes(channel);
        const wall = outline ? reach(seat, dir, outline) - 0.2 : Infinity;
        const wish = top ? height - AUDIO_RULES.ears : front ? distance / Math.cos(a) - (channel === 'C' ? 0.05 : 0.15) : 2.5;
        const t = Math.max(0.3, Math.min(wish, wall));
        const x = round(seat.x + dir.x * t), z = round(seat.z + dir.z * t);
        const place = top ? { category: 'SPEAKER_CEILING', mount: 'CEILING', y: height }
            : channel === 'SUB' ? { category: 'SUBWOOFER', mount: 'FLOOR', y: 0 }
            : { category: 'SPEAKER', mount: 'FLOOR', y: round(channel === 'C' ? Math.max(0.55, Math.min(1.1, screen.y - screenSize(screen.diagonal || 75).h / 2 - 0.2) - HALF) : (front ? AUDIO_RULES.ears : 1.4) - HALF) };
        return { channel, ...place, x, z, angle: Math.round(degrees(Math.atan2(seat.x - x, seat.z - z))) };
    });
}

/**
 * floors jak w piping.js; rooms: [{ floor, name, outline }].
 * Wynik: { runs, cinema: null | { floor, seat, screen, projector, room, distance, viewAngle, layout, height, speakers }, proposals, missing }.
 */
export function planAudio({ floors = [], rooms = [], edges = [] } = {}) {
    const all = floors.flatMap((f, floor) => f.points.map(p => ({ ...p, floor })));
    const of = category => all.filter(p => p.category === category);
    const result = { runs: [], cinema: null, proposals: [], missing: [] };
    // W kinie wysokości liczą się od podłogi pokoju, także gdy leży niżej niż kondygnacja
    const seat = of('AV_SEAT')[0], base = seat ? levelAt(floors[seat.floor].lowered || [], seat.x, seat.z) : 0;
    const screen = seat && of('AV_SCREEN').filter(s => s.floor === seat.floor).sort((a, b) => flat(a, seat) - flat(b, seat)).map(s => ({ ...s, y: round(s.y - base) }))[0];
    if (seat && screen) {
        const { distance, f, r } = axes(seat, screen), room = rooms.find(m => m.floor === seat.floor && polygonContains(m.outline, seat.x, seat.z));
        const speakers = all.filter(p => SPEAKERS.includes(p.category) && p.floor === seat.floor && CHANNELS[p.channel]).map(p => {
            const x = p.x - seat.x, z = p.z - seat.z, ahead = x * f.x + z * f.z, side = x * r.x + z * r.z;
            const y = p.mount === 'FLOOR' && p.category === 'SPEAKER' ? p.y - base + HALF : p.y - base;
            return { id: p.id, channel: p.channel, x: p.x, z: p.z, y: round(y), ahead: round(ahead), azimuth: Math.round(degrees(Math.atan2(side, ahead))), elevation: Math.round(degrees(Math.atan2(y - AUDIO_RULES.ears, Math.hypot(ahead, side)))) };
        });
        const layout = LAYOUTS[seat.layout] ? seat.layout : '5.1', height = round(floors[seat.floor].height - base);
        const projector = of('AV_PROJECTOR').find(p => p.floor === seat.floor);
        const size = screenSize(screen.diagonal || 75);
        result.cinema = {
            floor: seat.floor, seat, screen: { ...screen, ...size }, projector, room: room?.name, outline: room?.outline, layout, height, speakers,
            distance: round(distance), viewAngle: Math.round(degrees(2 * Math.atan(size.w / 2 / distance)) * 10) / 10
        };
        const have = new Set(speakers.map(s => s.channel));
        result.proposals = cinemaLayout({ seat, screen, outline: room?.outline, height }).filter(s => !have.has(s.channel)).map(s => ({ ...s, floor: seat.floor }));
    }

    const receivers = of('AV_RECEIVER'), racks = of('RACK');
    const nearest = (list, p) => [...list].sort((a, b) => (flat(a, p) + 20 * Math.abs(a.floor - p.floor)) - (flat(b, p) + 20 * Math.abs(b.floor - p.floor)))[0];
    const wired = [];
    for (const p of all) {
        const cinema = () => nearest(receivers, p) || nearest(racks, p), house = () => nearest(racks, p) || nearest(receivers, p);
        if (p.category === 'SUBWOOFER') wired.push([p, 'SUB_CABLE', cinema()]);
        else if (SPEAKERS.includes(p.category)) wired.push([p, `SPEAKER_${{ 1.5: '15', 4: '40' }[p.cable] || '25'}`, CHANNELS[p.channel] ? cinema() : house()]);
        else if (p.category === 'AV_SCREEN') wired.push([p, 'HDMI', cinema()]);
        else if (p.category === 'AV_PROJECTOR') wired.push([p, 'HDMI', cinema()], [p, 'AUDIO_LAN', house()]);
        else if (p.category === 'AUDIO_PANEL') wired.push([p, 'AUDIO_LAN', house()]);
        else if (p.category === 'AV_RECEIVER' && racks.length) wired.push([p, 'AUDIO_LAN', nearest(racks, p)]);
    }
    for (const [target, kind, source] of wired) {
        if (!source) { if (!result.missing.includes('AUDIO')) result.missing.push('AUDIO'); continue; }
        const floor = floors[target.floor], drop = round(floors[source.floor].elevation - floor.elevation);
        const from = source.floor === target.floor ? source : { ...source, y: 0, wallId: undefined };
        const via = target.mount === 'CEILING' ? 'CEILING' : 'FLOOR';
        const [run] = routeStar({ walls: floor.walls, height: floor.height, source: from, targets: [target], via, waypoints: keepInside(from, [target], edges) }).runs;
        if (!run) continue;
        const path = source.floor === target.floor ? run.path : [[round(source.x), round(drop + source.y), round(source.z)], ...run.path];
        result.runs.push({ id: target.id, device: target.category, kind, system: 'AUDIO', floor: target.floor, from: source.id, path, length: round(lengthOf(path) + AUDIO_RULES.slack) });
    }
    return result;
}

/** Wynik: [{ system: 'AUDIO', floor, id, text }]. */
export function audioChecks({ plan, floors = [] } = {}) {
    const out = [], R = AUDIO_RULES;
    if (!plan) return out;
    const add = (floor, id, text) => out.push({ system: 'AUDIO', floor, id, text });
    const points = floors.flatMap((f, floor) => f.points.map(p => ({ ...p, floor })));
    const c = plan.cinema;
    if (c) {
        const name = c.room || 'Kino';
        const [min, max] = R.view[c.screen.screen === 'PROJECTOR' ? 'PROJECTOR' : 'TV'];
        if (c.viewAngle < min || c.viewAngle > max) add(c.floor, c.screen.id, `${name}: kąt widzenia ekranu ${number(c.viewAngle)}°, zalecane ${min}–${max}°.`);
        const missing = LAYOUTS[c.layout].filter(ch => !c.speakers.some(s => s.channel === ch));
        if (missing.length) add(c.floor, c.seat.id, `${name}: w układzie ${c.layout} brakuje: ${missing.map(ch => CHANNELS[ch]).join(', ')}.`);
        for (const s of c.speakers) {
            const who = `${name}: kolumna ${CHANNELS[s.channel]}`;
            if (s.channel.startsWith('T')) {
                if (s.elevation < R.top[0] || s.elevation > R.top[1]) add(c.floor, s.id, `${who}: kąt wzniesienia ${s.elevation}°, zalecane ${R.top[0]}–${R.top[1]}°.`);
                continue;
            }
            const range = R.azimuth[s.channel];
            if (!range) continue;
            const left = /L$/.test(s.channel);
            if (s.channel !== 'C' && (left ? s.azimuth > 0 : s.azimuth < 0)) add(c.floor, s.id, `${who} stoi po złej stronie widza.`);
            else if (Math.abs(s.azimuth) < range[0] - 3 || Math.abs(s.azimuth) > range[1] + 3) add(c.floor, s.id, `${who}: kąt ${Math.abs(s.azimuth)}° od osi, zalecane ${range[0]}–${range[1]}°.`);
            const [low, high] = ['FL', 'FR', 'C'].includes(s.channel) ? [s.channel === 'C' ? 0.5 : R.front[0], R.front[1]] : R.surround;
            if (s.y < low - 0.05 || s.y > high + 0.05) add(c.floor, s.id, `${who}: wysokość ${number(s.y)} m, zalecane ${number(low)}–${number(high)} m.`);
        }
        if (c.projector) {
            const p = c.projector, ratio = flat(p, c.screen) / c.screen.w;
            if (ratio < R.throwRatio[0] || ratio > R.throwRatio[1]) add(c.floor, p.id, `Projektor ${number(flat(p, c.screen))} m od ekranu: sprawdź w karcie, czy rzuci obraz szerokości ${number(c.screen.w)} m.`);
            const { distance, f, r } = axes(p, c.screen);
            for (const lamp of points.filter(q => q.floor === c.floor && q.category === 'CEILING_LIGHT')) {
                const x = lamp.x - p.x, z = lamp.z - p.z, ahead = x * f.x + z * f.z;
                if (ahead > 0.2 && ahead < distance && Math.abs(x * r.x + z * r.z) < c.screen.w / 2 * ahead / distance + 0.1) add(c.floor, lamp.id, `${name}: lampa sufitowa stoi w wiązce projektora.`);
            }
        }
    }
    for (const p of points.filter(q => q.category === 'AV_SCREEN' || q.category === 'AV_PROJECTOR')) {
        const socket = points.some(q => q.floor === p.floor && q.category.startsWith('SOCKET') && flat(q, p) <= R.socket);
        if (!socket) add(p.floor, p.id, `${p.category === 'AV_SCREEN' ? 'Ekran' : 'Projektor'}: brak gniazda 230 V w promieniu ${R.socket} m.`);
    }
    for (const run of plan.runs) {
        const section = { SPEAKER_15: 1.5, SPEAKER_25: 2.5, SPEAKER_40: 4 }[run.kind];
        if (section && run.length > R.maxCable[section]) add(run.floor, run.id, `Przewód głośnikowy 2×${number(section)} mm² ma ${number(run.length)} m, powyżej ${R.maxCable[section]} m: daj grubszy.`);
        if (run.kind === 'HDMI' && run.length > R.hdmi) add(run.floor, run.id, `HDMI ma ${number(run.length)} m, powyżej ${R.hdmi} m potrzebny przewód aktywny albo światłowodowy.`);
    }
    return out;
}

/** Drobiazgi poza przewodami: [{ name, count }]. */
export function audioFittings({ plan } = {}) {
    if (!plan) return [];
    const count = kinds => plan.runs.filter(r => kinds.includes(r.kind)).length;
    return [
        { name: 'Peszel Ø40 z pilotem do wymiany HDMI (odcinki)', count: count(['HDMI']) },
        { name: 'Gniazdo głośnikowe w ścianie', count: count(['SPEAKER_15', 'SPEAKER_25', 'SPEAKER_40']) },
        { name: 'Wtyki RCA do subwoofera (komplet)', count: count(['SUB_CABLE']) }
    ].filter(f => f.count);
}

const escape = text => String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const svgText = (x, y, value, size = 3, anchor = 'start') => `<text x="${round(x)}" y="${round(y)}" font-size="${size}" text-anchor="${anchor}" font-family="Segoe UI, Arial, sans-serif" fill="#1b1f27">${escape(value)}</text>`;
const svgBox = (x, y, w, h, label) => `<rect x="${round(x)}" y="${round(y)}" width="${w}" height="${h}" fill="#fff" stroke="#1b1f27" stroke-width="0.35"/>` + svgText(x + w / 2, y + h / 2 + 1, label, 2.8, 'middle');
const svgLine = (points, color = '#1b1f27', width = 0.35, dash = '') => `<polyline points="${points.map(p => `${round(p[0])},${round(p[1])}`).join(' ')}" fill="none" stroke="${color}" stroke-width="${width}"${dash && ` stroke-dasharray="${dash}"`}/>`;
const CABLE_NAMES = { SPEAKER_15: 'OFC 2×1,5', SPEAKER_25: 'OFC 2×2,5', SPEAKER_40: 'OFC 2×4', SUB_CABLE: 'RG-6', HDMI: 'HDMI w peszlu', AUDIO_LAN: 'U/UTP kat. 6' };
const DEVICE_NAMES = { AV_RECEIVER: 'Amplituner', RACK: 'Szafa rack', SPEAKER: 'Głośnik', SPEAKER_CEILING: 'Głośnik sufitowy', SUBWOOFER: 'Subwoofer', AV_SCREEN: 'Ekran / TV', AV_PROJECTOR: 'Projektor', AUDIO_PANEL: 'Panel nagłośnienia' };

/** Schemat połączeń: każde źródło i podłączone do niego urządzenia. `names`: { id: nazwa }, `area` w mm kartki. */
export function audioSchemeSvg(area, plan, names = {}) {
    const sources = [...new Set(plan.runs.map(r => r.from))];
    const channel = Object.fromEntries((plan.cinema?.speakers || []).map(s => [s.id, CHANNELS[s.channel]]));
    const label = run => names[run.id] || (channel[run.id] && run.device !== 'SUBWOOFER' ? `Kolumna ${channel[run.id]}` : DEVICE_NAMES[run.device]);
    const step = Math.min(12, (area.h - 10) / Math.max(1, plan.runs.length + sources.length));
    let svg = '', y = area.y + 6;
    for (const source of sources) {
        const runs = plan.runs.filter(r => r.from === source);
        const name = names[source] || (plan.runs.some(r => r.from === source && r.kind !== 'AUDIO_LAN' && channel[r.id]) || runs.some(r => r.kind === 'HDMI' || r.kind === 'SUB_CABLE') ? 'Amplituner' : 'Szafa rack');
        svg += svgBox(area.x + 8, y, 46, Math.min(10, step), name);
        runs.forEach((run, i) => {
            const row = y + step / 2 + i * step;
            svg += svgLine([[area.x + 54, y + step / 2], [area.x + 62, y + step / 2], [area.x + 62, row], [area.x + 180, row]], '#1098ad', 0.5)
                + svgText(area.x + 66, row - 1, `${CABLE_NAMES[run.kind]}, ${number(run.length)} m`, 2.4)
                + svgBox(area.x + 180, row - step * 0.4, 90, round(step * 0.8), label(run));
        });
        y += runs.length * step + 6;
    }
    return svg;
}

/** Przekrój przez widownię i ekran: widz, ekran, projektor z wiązką i głośniki. */
export function cinemaSectionSvg(area, plan) {
    const c = plan.cinema;
    if (!c) return '';
    const R = AUDIO_RULES, aheads = [0, c.distance, ...c.speakers.map(s => s.ahead)];
    const back = Math.min(...aheads) - 0.6, front = Math.max(...aheads) + 0.6;
    const scale = Math.min((area.w - 40) / (front - back), (area.h - 50) / c.height);
    const X = a => area.x + 20 + (a - back) * scale, Y = h => area.y + area.h - 25 - h * scale;
    const eye = [X(0), Y(R.ears)], sc = c.screen;
    let svg = svgLine([[X(back), Y(0)], [X(front), Y(0)]], '#1b1f27', 0.7) + svgLine([[X(back), Y(c.height)], [X(front), Y(c.height)]], '#1b1f27', 0.7)
        + svgLine([[X(c.distance), Y(sc.y - sc.h / 2)], [X(c.distance), Y(sc.y + sc.h / 2)]], '#1b1f27', 1.6)
        + svgLine([[X(c.distance), Y(sc.y + sc.h / 2)], eye, [X(c.distance), Y(sc.y - sc.h / 2)]], '#868e96', 0.25, '2 1')
        + `<circle cx="${round(eye[0])}" cy="${round(eye[1])}" r="2" fill="#1b1f27"/>` + svgLine([eye, [X(0), Y(0.45)], [X(-0.35), Y(0.45)], [X(-0.35), Y(0)]], '#1b1f27', 0.5)
        + svgText(X(0), Y(0) + 6, 'widz', 3, 'middle') + svgText(X(c.distance), Y(0) + 6, `ekran ${number(sc.w)} × ${number(sc.h)} m`, 3, 'middle')
        + svgLine([[X(0), Y(0) + 10], [X(c.distance), Y(0) + 10]]) + svgText(X(c.distance / 2), Y(0) + 14, `${number(c.distance)} m, kąt widzenia ${number(c.viewAngle)}°`, 3, 'middle')
        + svgText(area.x + 8, area.y + 8, `${c.room || 'Kino'}, układ ${c.layout}, wysokość ${number(c.height)} m`, 3.5);
    if (c.projector) {
        const p = c.projector, ahead = (sc.x - c.seat.x) && ((p.x - c.seat.x) * (sc.x - c.seat.x) + (p.z - c.seat.z) * (sc.z - c.seat.z)) / c.distance || c.distance - flat(p, sc);
        const lens = [X(ahead), Y(c.height - 0.2)];
        svg += svgBox(lens[0] - 4, lens[1] - 2.5, 8, 4, '') + svgLine([[X(c.distance), Y(sc.y + sc.h / 2)], lens, [X(c.distance), Y(sc.y - sc.h / 2)]], '#d9480f', 0.25)
            + svgText(lens[0], lens[1] + 6, 'projektor', 2.6, 'middle');
    }
    const seen = new Set();
    for (const s of c.speakers) {
        if (s.channel === 'SUB' || /R$/.test(s.channel)) continue; // prawe zasłaniają lewe
        const at = [X(s.ahead), Y(s.y)], key = `${round(at[0])}|${round(at[1])}`;
        if (seen.has(key)) continue;
        seen.add(key);
        svg += `<rect x="${round(at[0] - 2)}" y="${round(at[1] - 2)}" width="4" height="4" fill="#1098ad"/>` + svgText(at[0], at[1] - 3, s.channel.startsWith('T') ? `${s.channel} ${s.elevation}°` : s.channel, 2.6, 'middle');
        if (s.channel.startsWith('T')) svg += svgLine([eye, at], '#1098ad', 0.2, '1 1');
    }
    return svg;
}
