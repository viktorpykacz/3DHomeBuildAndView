import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rcdGroups, schematicSvg } from '../StandaloneApp/wwwroot/diagram.js';
import { planCircuits } from '../StandaloneApp/wwwroot/circuits.js';

const mkCircuit = (index, overrides = {}) => ({
    id: `G${index}`,
    name: `Gniazda – Pokój ${index}`,
    phase: ['L1', 'L2', 'L3'][(index - 1) % 3],
    cable: '3×2,5',
    breaker: 'B16',
    rcd: 30,
    power: 350 * index,
    ...overrides
});

const checkCoordsInArea = (svg, area) => {
    const basicMatches = [...svg.matchAll(/\b(x|y|x1|y1|x2|y2)="(-?[\d.]+)"/g)];
    assert.ok(basicMatches.length > 0, 'brak współrzędnych x/y/x1/y1/x2/y2 w SVG');
    const allMatches = [...svg.matchAll(/\b(x|y|x1|y1|x2|y2|cx|cy)="(-?[\d.]+)"/g)];
    for (const [, name, raw] of allMatches) {
        const v = Number(raw);
        assert.ok(Number.isFinite(v), `nieliczbowa współrzędna ${name}="${raw}"`);
        if (name.includes('x')) {
            assert.ok(v >= area.x && v <= area.x + area.w, `${name}=${v} poza zakresem X [${area.x}, ${area.x + area.w}]`);
        } else {
            assert.ok(v >= area.y && v <= area.y + area.h, `${name}=${v} poza zakresem Y [${area.y}, ${area.y + area.h}]`);
        }
    }
    for (const [, rx, ry, rw, rh] of svg.matchAll(/<rect x="(-?[\d.]+)" y="(-?[\d.]+)" width="(-?[\d.]+)" height="(-?[\d.]+)"/g)) {
        const x = Number(rx), y = Number(ry), w = Number(rw), h = Number(rh);
        assert.ok(x + w <= area.x + area.w + 1e-6, `rect x+width=${x + w} poza area`);
        assert.ok(y + h <= area.y + area.h + 1e-6, `rect y+height=${y + h} poza area`);
    }
};

test('rcdGroups: 7 obwodów z 30 mA daje 6 i 1, różne wartości osobno, obwody bez RCD na końcu', () => {
    const without1 = mkCircuit(100, { id: 'U1', rcd: 0 });
    const without2 = mkCircuit(101, { id: 'U2', rcd: 0 });
    const rcd30 = Array.from({ length: 7 }, (_, i) => mkCircuit(i + 1));
    const input = [without1, ...rcd30.slice(0, 4), without2, ...rcd30.slice(4)];

    const groups = rcdGroups(input);
    assert.equal(groups.length, 3);
    assert.equal(groups[0].rcd, 30);
    assert.deepEqual(groups[0].circuits.map(c => c.id), ['G1', 'G2', 'G3', 'G4', 'G5', 'G6']);
    assert.equal(groups[1].rcd, 30);
    assert.deepEqual(groups[1].circuits.map(c => c.id), ['G7']);
    assert.equal(groups[2].rcd, 0);
    assert.deepEqual(groups[2].circuits.map(c => c.id), ['U1', 'U2']);

    const mixed = [
        mkCircuit(1, { id: 'A1', rcd: 300 }),
        mkCircuit(2, { id: 'B1', rcd: 30 }),
        mkCircuit(3, { id: 'A2', rcd: 300 }),
        mkCircuit(4, { id: 'C1', rcd: 0 }),
        mkCircuit(5, { id: 'B2', rcd: 30 }),
        mkCircuit(6, { id: 'A3', rcd: 300 })
    ];
    const byTwo = rcdGroups(mixed, 2);
    assert.deepEqual(
        byTwo.map(g => [g.rcd, g.circuits.map(c => c.id)]),
        [
            [300, ['A1', 'A2']],
            [300, ['A3']],
            [30, ['B1', 'B2']],
            [0, ['C1']]
        ]
    );
    assert.deepEqual(rcdGroups([]), []);
});

test('schematicSvg: zawiera zasilanie, Q0 3P, SPD, RCD1, RCD2, id, breaker, fazę, przewód i moc bez znacznika <svg>', () => {
    const circuits = [
        ...Array.from({ length: 7 }, (_, i) => mkCircuit(i + 1, { breaker: i === 0 ? 'B10' : 'B16' })),
        mkCircuit(8, { id: 'U1', name: 'Pompa ciepła', phase: '3F', cable: '5×2,5', breaker: 'C16', rcd: 0, power: 4000 })
    ];
    const area = { x: 10, y: 10, w: 281, h: 170 };
    const svg = schematicSvg({ circuits }, area);

    assert.ok(!svg.includes('<svg') && !svg.includes('</svg>'));
    for (const token of ['Zasilanie 3×400 V', 'Q0 3P', 'SPD', 'RCD1 30 mA', 'RCD2 30 mA', 'B10', 'B16', 'C16', '3F', '5×2,5', '4000 W']) {
        assert.ok(svg.includes(token), `brak ${token}`);
    }
    assert.ok(!svg.includes('RCD3'));
    for (const c of circuits) {
        assert.match(svg, new RegExp(`<text [^>]*font-weight="600"[^>]*>${c.id}</text>`));
    }
    checkCoordsInArea(svg, area);
});

test('schematicSvg: nazwa z < i & jest uciekana, a za długa skracana wielokropkiem', () => {
    const circuits = [
        mkCircuit(1, { name: 'Kuchnia <1> & "2"' }),
        mkCircuit(2, {
            name: 'Bardzo długa nazwa obwodu gniazd w salonie, jadalni, kuchni oraz korytarzu <A> & <B> na parterze domu'
        })
    ];
    const area = { x: 10, y: 10, w: 281, h: 170 };
    const svg = schematicSvg({ circuits }, area);

    assert.ok(svg.includes('Kuchnia &lt;1&gt; &amp; &quot;2&quot;'));
    assert.ok(!svg.includes('<1>'));
    assert.ok(!/&(?!amp;|lt;|gt;|quot;)/.test(svg), 'nieucieczony znak & w SVG');
    assert.ok(svg.includes('…'), 'za długa nazwa powinna być skrócona wielokropkiem');
    checkCoordsInArea(svg, area);
});

test('schematicSvg: 30 obwodów na polu 281×170 mm mieści wszystkie współrzędne x, y, x1, y1, x2, y2 w area i zachowuje szerokość kolumny 9..16 mm', () => {
    const circuits = Array.from({ length: 30 }, (_, i) =>
        mkCircuit(i + 1, {
            id: i < 10 ? `O${i + 1}` : `G${i - 9}`,
            breaker: i < 10 ? 'B10' : 'B16',
            cable: i < 10 ? '3×1,5' : '3×2,5',
            rcd: i === 29 ? 0 : 30,
            power: 150 + i * 100
        })
    );
    const area = { x: 8, y: 10, w: 281, h: 170 };
    const svg = schematicSvg({ circuits }, area);

    checkCoordsInArea(svg, area);
    for (const c of circuits) {
        assert.ok(svg.includes(`>${c.id}<`), `brak obwodu ${c.id}`);
    }
    assert.ok(svg.includes('RCD5 30 mA'));

    // Odległość X między obwodami O1 i O2 w jednej grupie odpowiada szerokości kolumny z przedziału [9, 16] mm
    const idX = id => Number(svg.match(new RegExp(`<text x="(-?[\\d.]+)"[^>]*font-weight="600"[^>]*>${id}</text>`))[1]);
    const colStep = idX('O2') - idX('O1');
    assert.ok(colStep >= 9 - 1e-3 && colStep <= 16 + 1e-3, `szerokość kolumny ${colStep} poza [9, 16] mm`);

    // Obwody rozłożone w więcej niż jednym rzędzie (różne poziomy Y napisów id)
    const idY = id => Number(svg.match(new RegExp(`<text x="-?[\\d.]+" y="(-?[\\d.]+)"[^>]*font-weight="600"[^>]*>${id}</text>`))[1]);
    assert.ok(idY('G20') > idY('O1'), 'ostatnie grupy powinny przejść do kolejnego rzędu');

    // Grupa szersza niż cały rząd (z RCD oraz bez RCD) jest dzielona i też mieści się w area
    const svgWideNoRcd = schematicSvg({ circuits: circuits.map(c => ({ ...c, rcd: 0 })) }, area);
    checkCoordsInArea(svgWideNoRcd, area);
    const svgWideRcd = schematicSvg({ circuits, rcdSize: 30 }, area);
    checkCoordsInArea(svgWideRcd, area);
    assert.ok(svgWideRcd.includes('RCD1 30 mA') && !svgWideRcd.includes('RCD2 30 mA'));
});

test('schematicSvg: współpracuje bezpośrednio z wynikiem planCircuits z circuits.js', () => {
    const plan = planCircuits({
        points: [
            { id: 'l1', category: 'CEILING_LIGHT', floor: 0, room: 'Salon' },
            { id: 's1', category: 'SOCKET_230', floor: 0, room: 'Kuchnia' },
            { id: 'ev', category: 'EV_CHARGER', floor: 0, room: 'Garaż' }
        ],
        devices: [{ id: 'hob', kind: 'HOB', floor: 0, room: 'Kuchnia' }]
    });
    const area = { x: 10, y: 10, w: 277, h: 173 };
    const svg = schematicSvg({ circuits: plan.circuits }, area);
    checkCoordsInArea(svg, area);
    for (const c of plan.circuits) {
        assert.ok(svg.includes(`>${c.id}<`));
    }
});

test('schematicSvg: pusta lista obwodów zwraca napis Brak obwodów w granicach area', () => {
    const area = { x: 10, y: 10, w: 281, h: 170 };
    const svg = schematicSvg({ circuits: [] }, area);
    assert.ok(svg.includes('Brak obwodów'));
    assert.ok(!svg.includes('<svg'));
    checkCoordsInArea(svg, area);
});

test('rcdGroups i schematicSvg nie modyfikują argumentów wejściowych', () => {
    const circuits = Array.from({ length: 8 }, (_, i) =>
        Object.freeze(mkCircuit(i + 1, { rcd: i === 7 ? 0 : 30 }))
    );
    Object.freeze(circuits);
    const spec = Object.freeze({ circuits, rcdSize: 6 });
    const area = Object.freeze({ x: 10, y: 10, w: 281, h: 170 });
    const beforeSpec = JSON.stringify(spec);
    const beforeArea = JSON.stringify(area);

    rcdGroups(circuits, 6);
    schematicSvg(spec, area);

    assert.equal(JSON.stringify(spec), beforeSpec);
    assert.equal(JSON.stringify(area), beforeArea);
});
