import test from 'node:test';
import assert from 'node:assert/strict';
import { AUDIO_RULES, LAYOUTS, audioChecks, audioFittings, audioSchemeSvg, cinemaSectionSvg, cinemaLayout, planAudio, recommendedDiagonal, screenSize } from '../StandaloneApp/wwwroot/audio.js';

// Pokój 5×6 m, ekran na ścianie północnej (−Z), widz patrzy na północ z odległości 3,5 m
const outline = [[0, 0], [5, 0], [5, 6], [0, 6]];
const rooms = [{ floor: 0, name: 'Salon', outline }];
const pt = (id, category, x, y, z, mount = 'FLOOR', more = {}) => ({ id, category, x, y, z, mount, ...more });
const screen = (more = {}) => pt('scr', 'AV_SCREEN', 2.5, 1.3, 0.1, 'WALL', { diagonal: 100, screen: 'PROJECTOR', ...more });
const seat = (layout = '5.1') => pt('seat', 'AV_SEAT', 2.5, 0, 3.6, 'FLOOR', { layout });
const avr = pt('avr', 'AV_RECEIVER', 4.5, 0.4, 0.3);
const storey = (points, elevation = 0) => ({ elevation, height: 2.7, walls: [], points });
const plan = points => planAudio({ floors: [storey(points)], rooms, edges: [] });
const near = (a, b, eps = 0.5) => assert.ok(Math.abs(a - b) <= eps, `${a} ≠ ${b}`);

test('ekran: wymiary z przekątnej i przekątna z odległości', () => {
    const s = screenSize(100);
    near(s.w, 2.214, 0.001); near(s.h, 1.245, 0.001);
    const d = recommendedDiagonal(3.5, 40);
    near(2 * Math.atan(screenSize(d).w / 2 / 3.5) * 180 / Math.PI, 40, 1);
});

test('układ: 5.1, 7.1 i 5.1.4 mają swoje kanały, a kąty mieszczą się w zaleceniach', () => {
    assert.deepEqual([LAYOUTS['5.1'].length, LAYOUTS['7.1'].length, LAYOUTS['5.1.4'].length], [6, 8, 10]);
    const speakers = cinemaLayout({ seat: seat('5.1.4'), screen: screen(), outline, height: 2.7 });
    const p = plan([seat('5.1.4'), screen(), avr, ...speakers.map((s, i) => ({ ...s, id: `s${i}` }))]);
    assert.deepEqual(p.cinema.speakers.map(s => s.channel).sort(), [...LAYOUTS['5.1.4']].sort());
    const by = Object.fromEntries(p.cinema.speakers.map(s => [s.channel, s]));
    near(by.FL.azimuth, -27, 4); near(by.FR.azimuth, 27, 4); near(by.C.azimuth, 0, 1);
    near(by.SL.azimuth, -105, 6); near(by.TFL.elevation, 45, 6);
    for (const s of speakers) assert.ok(s.x > 0 && s.x < 5 && s.z > 0 && s.z < 6, `${s.channel} poza pokojem`);
    assert.deepEqual(audioChecks({ plan: p, floors: [storey([pt('g', 'SOCKET_230', 2.5, 1.3, 0.1)])] }).filter(c => /kąt|stronie|wysokoś|brakuje/i.test(c.text)), []);
    assert.deepEqual(p.proposals, []);
});

test('brakujące kanały są w propozycjach', () => {
    const p = plan([seat(), screen(), avr, pt('a', 'SPEAKER', 1, 0.95, 0.4, 'FLOOR', { channel: 'FL' })]);
    assert.deepEqual(p.proposals.map(s => s.channel).sort(), ['C', 'FR', 'SL', 'SR', 'SUB']);
    near(p.cinema.distance, 3.5, 0.01);
    near(p.cinema.viewAngle, 35, 0.6);
});

test('przewody: od amplitunera, przekrój z ustawienia, subwoofer koncentrykiem, ekran HDMI', () => {
    const p = plan([seat(), screen(), avr, pt('a', 'SPEAKER', 1, 0.95, 0.4, 'FLOOR', { channel: 'FL', cable: '4' }),
        pt('sub', 'SUBWOOFER', 0.5, 0, 0.5, 'FLOOR', { channel: 'SUB' }), pt('z', 'SPEAKER_CEILING', 2, 2.7, 5, 'CEILING'), pt('r', 'RACK', 0.3, 0, 5.5), pt('pan', 'AUDIO_PANEL', 0.1, 1.1, 4, 'WALL')]);
    const kinds = Object.fromEntries(p.runs.map(r => [`${r.id} ${r.kind}`, r.from]));
    assert.deepEqual(kinds, { 'a SPEAKER_40': 'avr', 'sub SUB_CABLE': 'avr', 'scr HDMI': 'avr', 'z SPEAKER_25': 'r', 'pan AUDIO_LAN': 'r', 'avr AUDIO_LAN': 'r' });
    for (const r of p.runs) assert.ok(r.length > 0 && r.path.length > 1);
    assert.deepEqual(p.missing, []);
});

test('bez amplitunera i racka nie ma przewodów', () => {
    const p = plan([pt('a', 'SPEAKER', 1, 0.95, 0.4)]);
    assert.deepEqual([p.runs, p.missing], [[], ['AUDIO']]);
});

test('przewód z innej kondygnacji ma pion', () => {
    const p = planAudio({ floors: [storey([pt('r', 'RACK', 0, 0, 0)]), storey([pt('z', 'SPEAKER_CEILING', 2, 2.7, 2, 'CEILING')], 3)], rooms: [], edges: [] });
    const [run] = p.runs;
    assert.equal(run.floor, 1);
    assert.deepEqual(run.path[0], [0, -3, 0]);
    assert.ok(run.length > 7);
});

test('kontrole: zła strona, za długi przewód i HDMI, lampa w wiązce, brak gniazda', () => {
    const projector = pt('prj', 'AV_PROJECTOR', 2.5, 2.7, 3.4, 'CEILING');
    const points = [seat(), screen(), pt('avr', 'AV_RECEIVER', 2.5, 0.4, 40), projector, pt('lamp', 'CEILING_LIGHT', 2.5, 2.7, 1.8, 'CEILING'),
        pt('a', 'SPEAKER', 4, 0.95, 1, 'FLOOR', { channel: 'FL', cable: '1.5' })];
    const texts = audioChecks({ plan: plan(points), floors: [storey(points)] }).map(c => c.text).join('\n');
    for (const part of ['po złej stronie', 'powyżej 15 m', 'HDMI', 'lampa', 'gniazd', 'brakuje']) assert.ok(texts.includes(part), `${part}\n${texts}`);
});

test('zestawienie, schemat i przekrój', () => {
    const speakers = cinemaLayout({ seat: seat('5.1.4'), screen: screen(), outline, height: 2.7 }).map((s, i) => ({ ...s, id: `s${i}` }));
    const points = [seat('5.1.4'), screen(), avr, pt('prj', 'AV_PROJECTOR', 2.5, 2.7, 3.2, 'CEILING'), ...speakers];
    const p = plan(points);
    assert.ok(audioFittings({ plan: p }).some(f => f.name.startsWith('Peszel') && f.count === 2));
    const box = { x: 0, y: 0, w: 390, h: 270 };
    for (const svg of [audioSchemeSvg(box, p), cinemaSectionSvg(box, p)]) assert.ok(svg.length > 200 && !/NaN|undefined/.test(svg), svg.slice(0, 200));
    assert.ok(audioSchemeSvg(box, p).includes('Amplituner'));
    assert.ok(cinemaSectionSvg(box, p).includes('3,5 m'));
});

test('zasilanie: amplituner ma własny obwód, głośniki żadnego', async () => {
    const { planCircuits } = await import('../StandaloneApp/wwwroot/circuits.js');
    const planned = planCircuits({ points: [{ id: 'o', category: 'AV_RECEIVER', floor: 0 }, { id: 's', category: 'SPEAKER', floor: 0 }, { id: 'p', category: 'AV_PROJECTOR', floor: 0 }] });
    assert.deepEqual(planned.circuits.map(c => c.points), [['o']]);
    assert.deepEqual(planned.unassigned, []);
});

test('schemat nazywa projektor projektorem, a subwoofer bez słowa kolumna', () => {
    const svg = audioSchemeSvg({ x: 0, y: 0, w: 390, h: 270 }, plan([seat(), screen(), avr, pt('prj', 'AV_PROJECTOR', 2.5, 2.7, 3.2, 'CEILING'), pt('sub', 'SUBWOOFER', 0.5, 0, 0.5, 'FLOOR', { channel: 'SUB' })]));
    assert.equal(svg.match(/>Projektor</g).length, 2); // HDMI i sieć
    assert.ok(svg.includes('>Subwoofer<') && !svg.includes('Panel nagłośnienia') && !svg.includes('Kolumna subwoofer'), svg);
});

test('każde urządzenie audio ma bryłę 3D w swoim rozmiarze', async () => {
    const { equipmentParts } = await import('../StandaloneApp/wwwroot/equipment.js');
    const { MEP_TYPES, defaultSize } = await import('../StandaloneApp/wwwroot/mep.js');
    const types = Object.entries(MEP_TYPES).filter(([, t]) => t.layer === 'AUDIO');
    assert.equal(types.length, 8);
    for (const [category, type] of types) for (const mount of type.mounts) {
        const parts = equipmentParts(category, defaultSize(category, mount), { mount });
        assert.ok(parts?.length, `${category} ${mount}`);
        for (const p of parts) assert.ok([p.x, p.y, p.z, p.w, p.h, p.d].every(Number.isFinite), category);
    }
});

test('kino w niższym pokoju: wysokości i proponowane kolumny liczą się od jego podłogi', () => {
    const at = drop => planAudio({ floors: [{ elevation: 0, height: 2.7, walls: [], points: [
        { id: 'w', category: 'AV_SEAT', x: 0, y: drop, z: 0, layout: '5.1' }, { id: 'e', category: 'AV_SCREEN', x: 0, y: 1.2 + drop, z: 3, diagonal: 75 },
        { id: 'g', category: 'SPEAKER', channel: 'SL', mount: 'WALL', x: 2, y: 1.4 + drop, z: 0 }], ...(drop && { lowered: [{ level: drop, rects: [{ x0: -4, x1: 4, z0: -4, z1: 4 }] }] }) }] });
    const flat = at(0), low = at(-0.15);
    assert.deepEqual(low.cinema.speakers, flat.cinema.speakers);
    assert.deepEqual(low.proposals, flat.proposals);
    assert.equal(low.cinema.height, 2.85);
});
