import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../StandaloneApp/wwwroot/room-card.js', import.meta.url), 'utf8');
const { cardBoxes, roomCardSvg, roomViewpoint } = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);

const PNG = 'data:image/png;base64,AAAA';
const AREAS = [{ x: 10, y: 20, w: 277, h: 170 }, { x: 5, y: 7, w: 190, h: 250 }];
const list = (n, make) => Array.from({ length: n }, (_, i) => make(i));
const card = ({ swatches = 4, items = 3, lamps = 2, notes = ['Blat do ustalenia'], picture = { href: PNG, ratio: 1.6 } } = {}) => ({
    name: 'Salon', area: 24.53, height: 2.6, picture,
    swatches: list(swatches, i => ({ place: 'Podłoga', name: `Panele / deska podłogowa 19×129 cm nr ${i}`, color: '#b98b56', amount: '24,5 m²', ...(i % 2 && { href: PNG }) })),
    items: list(items, i => ({ name: `Mebel ${i}`, size: '220 × 90 cm', count: 2, colors: ['#112233', 'zły'] })),
    lamps: list(lamps, i => ({ name: `Lampa ${i}`, count: 1, kelvin: 3000, lumen: 800 })), notes
});
const freeze = v => { if (v && typeof v === 'object') Object.values(v).forEach(freeze); return Object.freeze(v); };

function check(area, data, label) {
    const boxes = cardBoxes(area, data), svg = roomCardSvg(area, data), e = 1e-6;
    for (const b of boxes) {
        assert.ok([b.x, b.y, b.w, b.h].every(Number.isFinite) && b.w > 0 && b.h > 0, `${label}: ${JSON.stringify(b)}`);
        assert.ok(b.x >= area.x - e && b.y >= area.y - e && b.x + b.w <= area.x + area.w + e && b.y + b.h <= area.y + area.h + e, `${label}: poza polem ${JSON.stringify(b)}`);
    }
    boxes.forEach((a, i) => boxes.slice(i + 1).forEach(b => assert.ok(
        a.x + a.w <= b.x + e || b.x + b.w <= a.x + e || a.y + a.h <= b.y + e || b.y + b.h <= a.y + e, `${label}: ${a.kind} na ${b.kind}`)));
    assert.doesNotMatch(svg, /NaN|undefined|Infinity/);
    for (const [, x, y, size, text] of svg.matchAll(/<text x="([\d.-]+)" y="([\d.-]+)" font-size="([\d.]+)"[^>]*>([^<]*)</g)) {
        assert.ok(+size >= 2, label);
        const length = [...text.replace(/&\w+;/g, '&')].length * size * 0.54;
        assert.ok(boxes.some(b => +x >= b.x - 0.01 && +x + length <= b.x + b.w + 0.02 && +y >= b.y && +y <= b.y + b.h + 0.01), `${label}: tekst poza blokiem: ${text}`);
    }
    return { boxes, svg };
}
const count = (boxes, kind) => boxes.filter(b => b.kind === kind).length;

test('bloki się nie nakładają i mieszczą w obu formatach', () => {
    for (const area of AREAS) for (const picture of [null, { href: PNG, ratio: 1.6 }, { href: PNG, ratio: 0.7 }]) for (const swatches of [0, 1, 12, 15]) for (const items of [0, 1, 30]) for (const lamps of [0, 2, 20]) {
        const label = `${area.w} obraz ${picture?.ratio} próbki ${swatches} meble ${items} lampy ${lamps}`, { boxes, svg } = check(area, card({ swatches, items, lamps, picture }), label);
        assert.equal(count(boxes, 'swatch'), Math.min(12, swatches), label);
        assert.equal(count(boxes, 'more'), swatches > 12 ? 1 : 0, label);
        if (swatches > 12) assert.ok(svg.includes('>i jeszcze 3<'));
        for (const b of boxes.filter(b => b.kind === 'swatch')) assert.ok(b.w === b.h && b.w >= 18 && b.w <= 32);
        const image = boxes.find(b => b.kind === 'picture');
        assert.equal(!!image, !!picture);
        if (image) { assert.ok(image.w <= area.w * 0.55 + 1e-6); assert.ok(Math.abs(image.w / image.h - picture.ratio) < 1e-6); }
    }
});

test('meble bez lamp i uwag zajmują dwie kolumny, a nadmiar jest policzony', () => {
    const { boxes, svg } = check(AREAS[0], card({ items: 30, lamps: 0, notes: [] }), 'dwie kolumny');
    assert.equal(count(boxes, 'items'), 2);
    const shown = (svg.match(/>Mebel \d+,/g) || []).length, [, rest] = svg.match(/>i jeszcze (\d+)</);
    assert.equal(shown + Number(rest), 30);
});

test('teksty są zabezpieczone i przycięte', () => {
    const data = card();
    data.name = '<b>Salon & "jadalnia"</b>';
    data.items[0].name = 'Stół & <krzesła>';
    data.swatches[0].name = 'x'.repeat(300);
    data.lamps[0].name = 'Bardzo długa nazwa lampy '.repeat(20);
    data.notes = ['Uwaga '.repeat(100)];
    const { svg } = check(AREAS[1], data, 'długie');
    assert.ok(svg.includes('&lt;b&gt;Salon &amp; &quot;jadalnia&quot;&lt;/b&gt;') && svg.includes('Stół &amp; &lt;krzesła&gt;'));
    assert.ok(!svg.includes('<b>') && svg.includes('…'));
});

test('obrazy tylko z danych, a zły kolor staje się szary', () => {
    const data = card({ picture: { href: 'http://example.com/a.png', ratio: 1 }, swatches: 1 });
    Object.assign(data.swatches[0], { href: 'https://example.com/b.png', color: 'red" onload="x' });
    const { boxes, svg } = check(AREAS[0], data, 'adresy');
    assert.equal(count(boxes, 'picture'), 0);
    assert.ok(!svg.includes('<image') && !svg.includes('example.com') && !svg.includes('onload') && svg.includes('fill="#cccccc"'));
});

test('puste i błędne dane nie powodują błędu, a argumenty się nie zmieniają', () => {
    for (const data of [undefined, null, {}, { swatches: [null, {}], items: [null, {}], lamps: [{}], notes: 'Jedna uwaga', area: NaN, picture: { href: PNG } }]) check(AREAS[0], data, 'puste');
    for (const area of [undefined, { x: 0, y: 0, w: 0, h: 0 }, { x: 0, y: 0, w: 20, h: 15 }]) assert.doesNotMatch(roomCardSvg(area, card()), /NaN|undefined/);
    const data = freeze(card());
    assert.equal(roomCardSvg(freeze({ ...AREAS[0] }), data), roomCardSvg(AREAS[0], data));
});

test('widok pokoju: stoi w środku, patrzy w głąb i omija wysokie meble', () => {
    const room = [[0, 0], [6, 0], [6, 3], [0, 3]], at = roomViewpoint(room);
    assert.ok(at.x > 0 && at.x < 6 && at.z > 0 && at.z < 3);
    assert.ok(Math.abs(at.dx) > 0.7 && (at.x < 3 ? at.dx > 0 : at.dx < 0), 'wzdłuż dłuższego boku');
    const wardrobes = [[[0, 0], [1, 0], [1, 3], [0, 3]], [[5, 0], [6, 0], [6, 0.6], [5, 0.6]]], beside = roomViewpoint(room, wardrobes);
    assert.ok(beside.x > 1 && !(beside.x > 5 && beside.z < 0.6));
    // Obrys w drugą stronę i pokój w kształcie L
    assert.ok(roomViewpoint([...room].reverse()));
    const l = roomViewpoint([[0, 0], [5, 0], [5, 2], [2, 2], [2, 5], [0, 5]]);
    assert.ok(l.x < 2 || l.z < 2);
    assert.equal(roomViewpoint([[0, 0], [1, 0]]), null);
    assert.equal(roomViewpoint(room, [[[-1, -1], [7, -1], [7, 4], [-1, 4]]]), null, 'cały pokój zastawiony');
});
