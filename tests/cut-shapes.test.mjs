// Uruchomienie z katalogu głównego: node --test tests/cut-shapes.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { CUTS_PER_CARD, cutCards, cutsSvg, labelBoxes } from '../StandaloneApp/wwwroot/cut-shapes.js';

const SIDE_SHAPE = [[0, 0], [0, 0.497], [2.212, 0.497], [2.212, 0.46], [1.752, 0]];

const makeBoard = (name, a, b, shape, count = 1) => ({
    name, a, b, t: 0.018, count, material: 'BODY', edges: [a], ...(shape && { shape })
});

/** Oczekiwana liczba napisów rysunku płyty: boki >= 1 mm + kąty skośnych boków + 1 podpis. */
function expectedLabelCount({ shape }) {
    let n = 1;
    for (let i = 0; i < shape.length; i++) {
        const [p0, q0] = shape[i], [p1, q1] = shape[(i + 1) % shape.length];
        const dp = p1 - p0, dq = q1 - q0, len = Math.hypot(dp, dq);
        if (len < 0.000999) continue;
        n += 1;
        const deg = Math.round(Math.atan2(Math.abs(dp), Math.abs(dq)) * 180 / Math.PI);
        if (deg > 0 && deg < 90) n += 1;
    }
    return n;
}

/** Test rozdzielających osi (SAT) dla dwóch obróconych prostokątów [[x, y] × 4]. */
function boxesOverlapSat(a, b) {
    for (const poly of [a, b]) {
        for (let i = 0; i < 4; i++) {
            const [x0, y0] = poly[i], [x1, y1] = poly[(i + 1) % 4];
            const ux = -(y1 - y0), uy = x1 - x0, len = Math.hypot(ux, uy);
            assert.ok(len > 1e-6, 'zdegenerowany bok prostokąta napisu');
            const nx = ux / len, ny = uy / len;
            const pa = a.map(([x, y]) => x * nx + y * ny), pb = b.map(([x, y]) => x * nx + y * ny);
            if (Math.max(...pa) <= Math.min(...pb) + 1e-6 || Math.max(...pb) <= Math.min(...pa) + 1e-6) return false;
        }
    }
    return true;
}

test('podział na karty: 0, 1, 6, 7 i 13 płyt oraz pomijanie płyt bez shape', () => {
    assert.equal(CUTS_PER_CARD, 6);
    const plain = [makeBoard('Wieniec', 1.2, 0.55, null), makeBoard('Półka', 0.58, 0.5, undefined)];
    assert.deepEqual(cutCards({ numbers: [1], title: 'Szafa', boards: [] }), []);
    assert.deepEqual(cutCards({ numbers: [1], title: 'Szafa', boards: plain }), []);

    for (const [n, expectedSizes] of [[1, [1]], [6, [6]], [7, [6, 1]], [13, [6, 6, 1]]]) {
        const boards = [];
        for (let i = 0; i < n; i++) {
            if (i % 2 === 0) boards.push(makeBoard(`Zwykła ${i}`, 1, 0.5, null));
            boards.push(makeBoard(`Ścięta ${i + 1}`, 2.212, 0.497, SIDE_SHAPE, (i % 3) + 1));
        }
        boards.push(makeBoard('Cokół', 1.2, 0.08, null));
        const cards = cutCards({ numbers: [4, 5], title: 'Szafa poddasze', boards });
        assert.deepEqual(cards.map(c => c.boards.length), expectedSizes, `n=${n}`);
        for (const card of cards) {
            assert.equal(card.kind, 'CUTS');
            assert.deepEqual(card.numbers, [4, 5]);
            assert.equal(card.title, 'Szafa poddasze: ścięte płyty');
            assert.ok(card.boards.every(b => Array.isArray(b.shape)));
        }
        assert.deepEqual(cards.flatMap(c => c.boards.map(b => b.name)), Array.from({ length: n }, (_, i) => `Ścięta ${i + 1}`));
    }
});

test('długości boków i kąt policzone ręcznie dla boku szafy oraz pomijanie boków < 1 mm', () => {
    const side = makeBoard('Bok', 2.212, 0.497, SIDE_SHAPE, 2);
    const [card] = cutCards({ numbers: [4, 5], title: 'Szafa', boards: [side] });
    const boxes = labelBoxes(card, 10, 20, 135, 85);
    const svg = cutsSvg(card, 10, 20, 135, 85);

    assert.deepEqual(boxes.map(b => b.text).sort(), ['1752', '2212', '37', '45°', '497', '651', 'Bok, 2 szt.'].sort());
    for (const box of boxes) {
        assert.equal(box.board, side);
        assert.equal(box.corners.length, 4);
        const h = Math.hypot(box.corners[2][0] - box.corners[1][0], box.corners[2][1] - box.corners[1][1]);
        const w = Math.hypot(box.corners[1][0] - box.corners[0][0], box.corners[1][1] - box.corners[0][1]);
        assert.ok(h >= 1.7 - 1e-6 && h <= 2.2 + 1e-6, `wysokość czcionki ${h}`);
        assert.ok(Math.abs(w - box.text.length * 0.54 * h) < 1e-4, `szerokość napisu ${box.text}`);
        assert.ok(svg.includes(box.text), `brak ${box.text} w SVG`);
    }
    assert.match(svg, /Nr 4, 5\s+Szafa: ścięte płyty/);
    assert.match(svg, /stroke-width="0\.25"/);
    assert.match(svg, /stroke-dasharray="/);

    // Dodatkowy mikroskopijny uskok 0,4 mm (< 1 mm) nie dostaje napisu
    const micro = makeBoard('Bok mikro', 2.212, 0.497, [[0, 0], [0, 0.4966], [0, 0.497], [2.212, 0.497], [2.212, 0.46], [1.752, 0]], 1);
    const [microCard] = cutCards({ numbers: [1], title: 'Szafa', boards: [micro] });
    const microTexts = labelBoxes(microCard, 0, 0, 135, 85).map(b => b.text);
    assert.ok(!microTexts.includes('0') && !microTexts.includes('1'));
});

test('różne kształty, obie kolejności punktów i dwie wielkości karty: brak kolizji, w granicach karty i pola, bez NaN', () => {
    const shapes = [
        makeBoard('Bok', 2.212, 0.497, SIDE_SHAPE, 2),
        makeBoard('Bok odbity', 2.212, 0.497, [[0, 0], [0, 0.497], [1.752, 0.497], [2.212, 0.037], [2.212, 0]], 1),
        makeBoard('Trójkąt', 0.55, 0.75, [[0, 0], [0, 0.75], [0.55, 0.25]], 2),
        makeBoard('Dwa załamania', 2.25, 0.9, [[0, 0], [0, 0.9], [1.65, 0.9], [2.05, 0.58], [2.25, 0.22], [2.25, 0]], 1),
        makeBoard('Dwuspadowa góra', 2.2, 1.0, [[0, 0], [0, 1.0], [1.8, 1.0], [2.2, 0.5], [1.85, 0]], 1),
        makeBoard('Uskok 7 pkt', 2.3, 0.75, [[0, 0], [0, 0.75], [1.75, 0.75], [2.0, 0.4], [2.18, 0.4], [2.3, 0.15], [2.3, 0]], 2),
        makeBoard('Uskok 8 pkt z bardzo długą nazwą płyty frontowej', 2.3, 0.8, [[0, 0], [0, 0.8], [1.7, 0.8], [1.95, 0.5], [1.95, 0.42], [2.15, 0.42], [2.3, 0.18], [2.3, 0]], 1),
        makeBoard('Wąska pionowa', 2.6, 0.1, [[0, 0], [0, 0.1], [2.6, 0.1], [2.5, 0]], 2),
        makeBoard('Wąski trójkąt', 2.6, 0.1, [[0, 0], [0, 0.1], [2.6, 0.1]], 1),
        makeBoard('Wąska pozioma', 0.1, 2.6, [[0, 0], [0, 2.6], [0.1, 2.5], [0.1, 0]], 1),
        makeBoard('Niska szeroka', 0.3, 1.2, [[0, 0], [0, 1.2], [0.12, 1.2], [0.3, 0.4], [0.3, 0]], 3),
        makeBoard('Niski trójkąt', 0.3, 1.2, [[0, 0], [0, 1.2], [0.3, 0]], 1)
    ];
    const cardSizes = [[10, 15, 135, 85], [5, 8, 180, 65]];

    for (const reversed of [false, true]) {
        const list = shapes.map(b => ({ ...b, shape: reversed ? [...b.shape].reverse() : b.shape.map(p => [...p]) }));
        const cards = cutCards({ numbers: [2, 6], title: 'Zabudowa poddasza', boards: list });
        for (const [x, y, w, h] of cardSizes) {
            const cellW = w / 3, cellH = (h - 7) / 2;
            for (const card of cards) {
                const label = `rev=${reversed} ${w}x${h} (${card.boards.map(b => b.name).join(', ')})`;
                const svg = cutsSvg(card, x, y, w, h);
                const boxes = labelBoxes(card, x, y, w, h);
                assert.doesNotMatch(svg, /NaN|undefined/, label);

                // Każda płyta ma komplet napisów (wszystkie boki >= 1 mm, kąty skosów i podpis)
                card.boards.forEach((board, idx) => {
                    const own = boxes.filter(b => b.board === board);
                    assert.equal(own.length, expectedLabelCount(board), `${label}: brak napisów dla ${board.name}`);
                    const col = idx % 3, row = Math.floor(idx / 3);
                    const minX = x + col * cellW, maxX = minX + cellW;
                    const minY = y + 7 + row * cellH, maxY = minY + cellH;
                    for (const box of own) {
                        for (const [px, py] of box.corners) {
                            assert.ok(Number.isFinite(px) && Number.isFinite(py), `${label}: niefinitywne współrzędne ${box.text}`);
                            assert.ok(px >= x && px <= x + w && py >= y + 7 && py <= y + h,
                                `${label}: napis "${box.text}" poza kartą`);
                            assert.ok(px >= minX - 0.5 && px <= maxX + 0.5 && py >= minY - 0.5 && py <= maxY + 0.5,
                                `${label}: napis "${box.text}" wyszedł poza pole płyty ${board.name}`);
                        }
                    }
                });

                // Żaden obrócony napis w SVG nie jest do góry nogami
                for (const m of svg.matchAll(/rotate\(([-\d.]+)/g)) {
                    const deg = Number(m[1]);
                    assert.ok(deg >= -90.01 && deg <= 90.01, `${label}: obrót ${deg}° do góry nogami`);
                }

                // Żadne dwa napisy na karcie nie nachodzą na siebie (SAT)
                for (let i = 0; i < boxes.length; i++) {
                    for (let j = i + 1; j < boxes.length; j++) {
                        assert.ok(!boxesOverlapSat(boxes[i].corners, boxes[j].corners),
                            `${label}: kolizja napisów "${boxes[i].text}" (${boxes[i].board.name}) i "${boxes[j].text}" (${boxes[j].board.name})`);
                    }
                }
            }
        }
    }
});

test('znaki < i & w nazwie płyty i tytule karty są zamieniane', () => {
    const board = makeBoard('Front <lewy> & bok', 2.212, 0.497, SIDE_SHAPE, 2);
    const [card] = cutCards({ numbers: [3], title: 'Szafa <główna> & garderoba', boards: [board] });
    const svg = cutsSvg(card, 0, 0, 135, 85);
    assert.match(svg, /Szafa &lt;główna&gt; &amp; garderoba/);
    assert.match(svg, /Front &lt;lewy&gt; &amp; bok/);
    assert.doesNotMatch(svg, /<lewy>|<główna>|& garderoba|& bok/);
});

test('argumenty nie są zmieniane przez cutCards, cutsSvg ani labelBoxes', () => {
    const input = {
        numbers: [4, 5],
        title: 'Szafa',
        boards: [
            makeBoard('Wieniec', 1.0, 0.5, null, 2),
            makeBoard('Bok', 2.212, 0.497, SIDE_SHAPE.map(p => [...p]), 2)
        ]
    };
    const snapshot = JSON.parse(JSON.stringify(input));
    const cards = cutCards(input);
    assert.deepEqual(input, snapshot);

    const cardSnapshot = JSON.parse(JSON.stringify(cards[0]));
    cutsSvg(cards[0], 0, 0, 135, 85);
    labelBoxes(cards[0], 0, 0, 135, 85);
    assert.deepEqual(cards[0], cardSnapshot);
    assert.deepEqual(input, snapshot);
});

test('kąt na wąskiej płycie leży cały w środku, mniejszą literą zamiast na linii cięcia', () => {
    const board = makeBoard('Plecy', 2.649, 0.391, [[0, 0], [0, 0.391], [2.649, 0.391], [2.258, 0]]), [card] = cutCards({ numbers: [5], title: 'Szafa', boards: [board] });
    const boxes = labelBoxes(card, 0, 0, 132, 79), angle = boxes.find(b => b.text === '45°'), by = t => boxes.find(b => b.text === t).corners;
    // boki 2258 i 2649 opisane są po obu stronach płyty, a skos biegnie od lewej w górę
    const poly = cutsSvg(card, 0, 0, 132, 79).match(/<path d="([^"]+)Z"[^>]*stroke-width="0\.25"/)[1].split(/[ML]/).filter(Boolean).map(p => p.trim().split(' ').map(Number));
    const xs = poly.map(p => p[0]), left = Math.min(...xs), right = Math.max(...xs), low = poly.filter(p => p[0] === left).sort((a, b) => a[1] - b[1])[0], high = poly.filter(p => p[0] === right).sort((a, b) => a[1] - b[1])[0];
    for (const [px, py] of angle.corners) {
        assert.ok(px > left && px < right, `x ${px} poza ${left}–${right}`);
        assert.ok(py > low[1] + (high[1] - low[1]) * (px - left) / (right - left), `${px}, ${py} ponad linią cięcia`);
    }
    assert.ok(by('2258') && by('2649'));
});
