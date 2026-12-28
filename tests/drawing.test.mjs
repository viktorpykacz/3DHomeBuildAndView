import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    buildSheet, chainItems, chainPad, convexHull, depthMap, fitsSheet, furnitureItems, isPictureSheet, itemBounds, openingItems, outerChains, sheetSize, suggestSheets, visibleEdges, wallPolygons
} from '../StandaloneApp/wwwroot/drawing.js';
import { innerChains } from '../StandaloneApp/wwwroot/drawing.js';
import { enclosedAreas, polygonContains } from '../StandaloneApp/wwwroot/rooms.js';

const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} ≠ ${b}`);
const pad = { left: 5, right: 5, top: 5, bottom: 5 };
const lineOf = (length, color = '#123456') => ({ type: 'lines', lines: [[[0, 0], [length, 0]]], color });
const numbers = s => s.match(/-?\d+(\.\d+)?/g).map(Number);
const area = p => Math.abs(p.reduce((s, [x, y], i) => { const [a, b] = p[(i + 1) % p.length]; return s + x * b - a * y; }, 0)) / 2;

test('5 m ma na arkuszu 50 mm w skali 1:100, a w innych skalach odpowiednio', () => {
    for (const [scale, mm] of [[50, 100], [100, 50], [200, 25]]) {
        const { svg } = buildSheet({ items: [lineOf(5)], title: 'x', pad }, { scale, format: 'A4' });
        const [x0, , x1] = numbers(svg.match(/d="([^"]+)" fill="none" stroke="#123456"/)[1]);
        near(x1 - x0, mm, 0.002);
    }
});

test('kartka ma prawdziwy wymiar, a jednostką rysunku jest milimetr', () => {
    const sheet = buildSheet({ items: [lineOf(1)], title: 'x', pad }, { scale: 100, format: 'A3', isPortrait: true });
    assert.match(sheet.svg, /width="297mm" height="420mm" viewBox="0 0 297 420"/);
});

test('podziałka liniowa ma długość zgodną ze skalą', () => {
    for (const [scale, mm] of [[50, 40], [100, 50], [200, 50]]) {
        const { svg } = buildSheet({ items: [lineOf(1)], title: 'x', pad }, { scale, format: 'A4' });
        const bars = [...svg.matchAll(/<rect x="([\d.]+)" y="[\d.]+" width="([\d.]+)" height="1.2"/g)];
        near(bars.reduce((s, b) => s + Number(b[2]), 0), mm, 0.01);
    }
});

test('tabelka ma skalę i zastrzeżenie, a nazwy są zabezpieczone', () => {
    const { svg } = buildSheet({ items: [lineOf(1)], title: 'Parter <1> & 2', pad }, { scale: 100, format: 'A4', project: 'Dom "A"', date: '16.12.2026', north: 30 });
    for (const text of ['1:100', 'nie zastępuje projektu budowlanego', 'Parter &lt;1&gt; &amp; 2', 'Dom &quot;A&quot;', '16.12.2026', 'rotate(30)']) assert.ok(svg.includes(text), text);
    assert.ok(!buildSheet({ items: [], title: '', pad }, { scale: 100, format: 'A4' }).svg.includes('>N<'));
});

test('za duży rysunek: propozycja większej kartki i mniejszej skali', () => {
    const big = { bounds: { x0: 0, y0: 0, x1: 30, y1: 12 }, pad };
    assert.equal(fitsSheet(big, { scale: 100, format: 'A4' }), false);
    assert.deepEqual(suggestSheets([big], { scale: 100, format: 'A4' }), [{ scale: 100, format: 'A3', isPortrait: false }, { scale: 200, format: 'A4', isPortrait: false }]);
    const tall = { bounds: { x0: 0, y0: 0, x1: 12, y1: 22 }, pad };
    assert.deepEqual(suggestSheets([tall], { scale: 100, format: 'A4' })[0], { scale: 100, format: 'A4', isPortrait: true });
    assert.deepEqual(suggestSheets([{ bounds: { x0: 0, y0: 0, x1: 500, y1: 12 }, pad }], { scale: 100, format: 'A4' }), []);
    near(sheetSize('A4', false, true).area.w, sheetSize('A4').area.w - 52);
});

test('legenda: jednakowe litery w każdym wierszu i wszystko w ramce', () => {
    const legend = Array.from({ length: 25 }, (_, i) => ({ lines: [[[0, 0], [0.2, 0.1]]], color: '#f00', rows: [i ? 'Gniazdo' : 'Pompa ciepła lub kocioł', `${i} szt.`] }));
    const { svg } = buildSheet({ items: [lineOf(1)], title: 'x', pad, legend }, { scale: 100, format: 'A4' });
    const texts = [...svg.matchAll(/<text x="[\d.]+" y="([\d.]+)" font-size="([\d.]+)" fill="[^"]+">(?:\d+ szt|Gniazdo|Pompa)/g)];
    assert.equal(texts.length, 50);
    assert.equal(new Set(texts.map(t => t[2])).size, 1);
    assert.ok(Math.max(...texts.map(t => Number(t[1]))) < 210 - 10 - 17);
});

const wall = { start: { x: 0, z: 0 }, end: { x: 6, z: 0 }, thickness: 0.4 };
const miter = { startLeft: { x: -0.2, z: 0.2 }, endLeft: { x: 6.2, z: 0.2 }, startRight: { x: 0.2, z: -0.2 }, endRight: { x: 5.8, z: -0.2 }, dir: { x: 1, z: 0 }, normal: { x: 0, z: 1 } };

test('ściana dzieli się na otworach i zachowuje skosy narożników', () => {
    const whole = wallPolygons(wall, miter, []);
    assert.equal(whole.length, 1);
    near(area(whole[0]), 2.4);
    const parts = wallPolygons(wall, miter, [{ dist: 4, width: 1 }, { dist: 1.5, width: 1 }]);
    assert.equal(parts.length, 3);
    near(parts.reduce((s, p) => s + area(p), 0), 2.4 - 0.8);
    assert.equal(wallPolygons(wall, miter, [{ dist: 0.5, width: 1 }]).length, 1);
    assert.equal(wallPolygons(wall, miter, [{ dist: 3, width: 6 }]).length, 0);
});

test('drzwi: skrzydło przy zawiasach, łuk kończy się po drugiej stronie otworu', () => {
    const items = openingItems({ x: 2, z: 0, dir: { x: 1, z: 0 }, normal: { x: 0, z: 1 }, width: 0.9, thickness: 0.2, kind: 'DOOR', hinge: 1, swing: -1 });
    const [arc, leaf] = [items[0].lines[0], items[1].lines[0]];
    near(leaf[0][0], 2.45); near(leaf[0][1], -0.1); near(leaf[1][1], -1);
    near(arc[0][0], 2.45); near(arc[0][1], -1);
    near(arc.at(-1)[0], 1.55); near(arc.at(-1)[1], -0.1);
    assert.equal(openingItems({ x: 0, z: 0, dir: { x: 1, z: 0 }, normal: { x: 0, z: 1 }, width: 2, thickness: 0.4, kind: 'WINDOW' })[0].lines.length, 4);
});

test('mebel z góry: niższe części pod wyższymi, wiszący kreską przerywaną', () => {
    const square = (s, o = 0) => [[o, o], [o + s, o], [o + s, o + s], [o, o + s], [o + s / 2, o + s / 2]];
    const items = furnitureItems([{ points: square(0.5), top: 0.9, bottom: 0.8 }, { points: square(1), top: 0.8, bottom: 0 }]);
    near(area(items[0].polygons[0]), 1); near(area(items[1].polygons[0]), 0.25);
    const hung = furnitureItems([{ points: square(1), top: 2, bottom: 1.4 }]);
    assert.ok(hung.length === 1 && hung[0].dash);
    assert.equal(convexHull(square(1)).length, 4);
});

test('wymiary zewnętrzne: otwory, narożniki i całość; cofnięta ściana też się liczy', () => {
    // Dom w kształcie litery L: od północy widać dwie krawędzie na różnych poziomach
    const edges = [
        { x0: 0, x1: 4, z0: 0, z1: 0, nx: 0, nz: -1 }, { x0: 4, x1: 10, z0: 3, z1: 3, nx: 0, nz: -1 }, { x0: 0, x1: 10, z0: 8, z1: 8, nx: 0, nz: 1 },
        { x0: 0, x1: 0, z0: 0, z1: 8, nx: -1, nz: 0 }, { x0: 4, x1: 4, z0: 0, z1: 3, nx: 1, nz: 0 }, { x0: 10, x1: 10, z0: 3, z1: 8, nx: 1, nz: 0 }
    ];
    const openings = [{ x: 7, z: 3.2, dir: { x: 1, z: 0 }, width: 2, thickness: 0.4 }, { x: 7, z: 5, dir: { x: 1, z: 0 }, width: 1, thickness: 0.1 }];
    const chains = outerChains(edges, openings), rows = side => chains.find(c => c.side === side).rows;
    assert.deepEqual(rows('N'), [[0, 4, 6, 8, 10], [0, 4, 10], [0, 10]]);
    assert.deepEqual(rows('S'), [[0, 10]]);
    assert.deepEqual(rows('E'), [[0, 3, 8], [0, 8]]);
    const items = chainItems(chains, { x0: 0, y0: 0, x1: 10, y1: 8 });
    assert.equal(items.length, 4 + 2 + 1 + 1 + 1 + 2 + 1);
    assert.deepEqual(chainPad(chains), { top: 24, bottom: 12, left: 12, right: 18 });
    // Rzędy odsuwają się na zewnątrz arkusza
    const ys = numbers(buildSheet({ items: [items[0], { type: 'area', polygons: [[[0, 0], [10, 0], [10, 8], [0, 8]]], fill: '#eee' }], title: '', pad: chainPad(chains) }, { scale: 100, format: 'A4' }).svg.match(/fill="#eee"[^>]*>.*|<path d="M[^"]+" fill="none" stroke="#1b1f27" stroke-width="0.13"/)[0]);
    assert.ok(ys.length);
});

test('schodki obrysu ukośnej ściany nie są wymiarowane', () => {
    const steps = Array.from({ length: 10 }, (_, i) => ({ x0: i * 0.3, x1: (i + 1) * 0.3, z0: 3 - i * 0.3, z1: 3 - i * 0.3, nx: 0, nz: -1 }));
    const edges = [...steps, { x0: 3, x1: 8, z0: 0, z1: 0, nx: 0, nz: -1 }];
    const walls = [{ start: { x: 0, z: 3.1 }, end: { x: 3, z: 0.1 }, thickness: 0.2 }, { start: { x: 3, z: 0.1 }, end: { x: 8, z: 0.1 }, thickness: 0.2 }];
    assert.deepEqual(outerChains(edges, [], walls)[0].rows, [[0, 3, 8], [0, 8]]);
});

test('zasięg rysunku liczy wymiary użytkownika, a pomija napisy i wymiary odsunięte w milimetrach', () => {
    assert.deepEqual(itemBounds([lineOf(3), { type: 'text', x: 50, y: 50, rows: ['x'] }, { type: 'dimension', a: [0, 0], b: [90, 0], offsetMm: 8 }]), { x0: 0, y0: 0, x1: 3, y1: 0 });
    assert.deepEqual(itemBounds([{ type: 'dimension', a: [0, 0], b: [4, 0], offset: 1 }]), { x0: 0, y0: 0, x1: 4, y1: 1 });
});

/** Prostokąt równoległy do kartki jako dwa trójkąty. */
const rect = (u0, y0, u1, y1, d) => [u0, y0, d, u1, y0, d, u1, y1, d, u0, y0, d, u1, y1, d, u0, y1, d];
const box = { u0: -1, y0: -1, u1: 5, y1: 4 };
const total = lines => lines.reduce((s, [a, b]) => s + Math.hypot(a[0] - b[0], a[1] - b[1]), 0);

test('krawędź zasłonięta bliższą ścianą jest rysowana tylko tam, gdzie wystaje', () => {
    const map = depthMap([...rect(0, 0, 2, 3, 1), ...rect(0, 0, 4, 2, 3)], box);
    const lines = visibleEdges([[[0, 2, 3], [4, 2, 3]]], map);
    assert.equal(lines.length, 1);
    near(lines[0][0][0], 2, 0.03); near(lines[0][1][0], 4, 0.03);
    near(total(visibleEdges([[[2, 0, 1], [2, 3, 1]]], map)), 3, 0.05);
});

test('szew w jednej płaszczyźnie znika, a załamanie zostaje', () => {
    const flat = depthMap([...rect(0, 0, 2, 2, 1), ...rect(2, 0, 4, 2, 1)], box), seam = [[[2, 0, 1], [2, 2, 1]]];
    assert.equal(visibleEdges(seam, flat).length, 0);
    const bent = depthMap([...rect(0, 0, 2, 2, 1), 2, 0, 1, 4, 0, 3, 4, 2, 3, 2, 0, 1, 4, 2, 3, 2, 2, 1], box);
    near(total(visibleEdges(seam, bent)), 2, 0.05);
});

test('to, co jest przed płaszczyzną cięcia, nie zasłania i nie jest rysowane', () => {
    const map = depthMap([...rect(0, 0, 4, 3, -0.5), ...rect(0, 0, 4, 2, 2)], box);
    near(total(visibleEdges([[[0, 2, 2], [4, 2, 2]]], map)), 4, 0.05);
    assert.equal(visibleEdges([[[0, 3, -0.5], [4, 3, -0.5]]], map).length, 0);
    // Krawędź biegnąca w głąb ukosem zaczyna się na płaszczyźnie cięcia
    const slanted = depthMap([0, 0, -1, 4, 0, 1, 4, 3, 1, 0, 0, -1, 4, 3, 1, 0, 3, -1], box);
    near(visibleEdges([[[0, 3, -1], [4, 3, 1]]], slanted)[0][0][0], 2, 0.03);
});

test('obraz w skali ma wymiary w mm, opcjonalną przezroczystość i zabezpieczony adres', () => {
    const base = { type: 'image', x: 0, y: 0, width: 5, height: 2, href: 'data:image/png;base64,AAA' };
    const { svg } = buildSheet({ items: [base, lineOf(1)], title: 'x', pad }, { scale: 100, format: 'A4' });
    const tag = svg.match(/<image [^>]+>/)[0];
    assert.match(tag, /width="50" height="20"/);
    assert.match(tag, /preserveAspectRatio="none"/);
    assert.ok(!tag.includes('opacity='));
    const faded = buildSheet({ items: [{ ...base, opacity: 0.5 }, lineOf(1)], title: 'x', pad }, { scale: 100, format: 'A4' }).svg;
    assert.match(faded, /<image [^>]*opacity="0\.5"/);
    const escaped = buildSheet({ items: [{ ...base, opacity: 1, href: 'data:image/png;a=1&b="2"' }], title: 'x', pad }, { scale: 100, format: 'A4' }).svg;
    assert.ok(escaped.includes('href="data:image/png;a=1&amp;b=&quot;2&quot;"'));
    assert.ok(!escaped.includes('opacity='));
    assert.deepEqual(itemBounds([{ type: 'image', x: 1, y: 2, width: 3, height: 4, href: '' }]), { x0: 1, y0: 2, x1: 4, y1: 6 });
});

test('arkusz z czterema obrazami układa siatkę 2x2 z podpisami i tabelką bez skali', () => {
    const pictures = ['Widok 1', 'Widok 2', 'Widok <3>', 'Widok 4'].map((caption, i) => ({ href: `data:image/png;base64,A${i}`, aspect: 1.4, caption }));
    const sheet = buildSheet({ pictures, title: 'Widoki 3D' }, { scale: 100, format: 'A4', north: 45 });
    assert.equal(sheet.fits, true);
    assert.equal(sheet.place, null);
    const field = sheetSize('A4', false, false).area;
    const imgs = [...sheet.svg.matchAll(/<image x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"/g)].map(m => m.slice(1).map(Number));
    assert.equal(imgs.length, 4);
    for (const [x, y, w, h] of imgs) {
        assert.ok(x >= field.x && y >= field.y && x + w <= field.x + field.w && y + h <= field.y + field.h);
        near(w / h, 1.4, 0.01);
    }
    for (const text of ['Widok 1', 'Widok 2', 'Widok &lt;3&gt;', 'Widok 4', 'bez skali', 'rotate(45)']) assert.ok(sheet.svg.includes(text), text);
    assert.ok(!sheet.svg.includes('1:100'));
    assert.ok(!sheet.svg.includes('height="1.2"'));
});

test('dwa obrazy leżą obok siebie na kartce poziomej i jeden pod drugim na pionowej', () => {
    const pictures = [{ href: 'a', aspect: 1.5, caption: 'A' }, { href: 'b', aspect: 1.5, caption: 'B' }];
    const coords = isPortrait => [...buildSheet({ pictures, title: 'x' }, { scale: 100, format: 'A4', isPortrait }).svg
        .matchAll(/<image x="([\d.]+)" y="([\d.]+)"/g)].map(m => [Number(m[1]), Number(m[2])]);
    const [[hx0, hy0], [hx1, hy1]] = coords(false);
    near(hy0, hy1);
    assert.ok(hx1 > hx0);
    const [[vx0, vy0], [vx1, vy1]] = coords(true);
    near(vx0, vx1);
    assert.ok(vy1 > vy0);
});

test('isPictureSheet rozpoznaje arkusz z niepustą listą obrazów', () => {
    assert.equal(isPictureSheet({ pictures: [] }), false);
    assert.equal(isPictureSheet({ items: [] }), false);
    assert.equal(isPictureSheet({ pictures: [{}] }), true);
});

test('arkusz z tabelą: bez skali, numer arkusza, wiersze i przycięcie długiej listy', async () => {
    const { buildSheet, isPictureSheet } = await import('../StandaloneApp/wwwroot/drawing.js');
    const drawing = { title: 'Zestawienie', tables: [{ title: 'Stolarka', columns: [{ name: 'Symbol', width: 1 }, { name: 'Rodzaj', width: 2 }], rows: [['O1', 'okno'], ['D1', 'drzwi']] }] };
    assert.ok(isPictureSheet(drawing));
    const sheet = buildSheet(drawing, { scale: 100, format: 'A4', sheet: '2/3' });
    assert.ok(sheet.fits);
    assert.ok(sheet.svg.includes('arkusz 2/3'));
    assert.ok(sheet.svg.includes('>drzwi<') && sheet.svg.includes('bez skali'));
    const long = buildSheet({ title: 'x', tables: [{ title: 't', columns: [{ name: 'a', width: 1 }], rows: Array.from({ length: 200 }, (_, i) => [String(i)]) }] }, { scale: 100, format: 'A4' });
    assert.ok(long.svg.includes('dalszych wierszy'));
});

test('warstwy ściany na rzucie dzielą wielokąty ściany między licami', async () => {
    const { wallLayerPolygons, wallPolygons } = await import('../StandaloneApp/wwwroot/drawing.js');
    const wall = { start: { x: 0, z: 0 }, end: { x: 4, z: 0 }, thickness: 0.4 };
    const miter = { startLeft: { x: 0, z: -0.2 }, endLeft: { x: 4, z: -0.2 }, startRight: { x: 0, z: 0.2 }, endRight: { x: 4, z: 0.2 } };
    const openings = [{ dist: 2, width: 1 }];
    const layers = wallLayerPolygons(wall, miter, openings, [0, 0.25, 1]);
    assert.equal(layers.length, 2);
    assert.equal(layers[0].length, wallPolygons(wall, miter, openings).length);
    const ys = p => p.map(q => q[1]);
    assert.deepEqual(ys(layers[0][0]).map(v => Math.round(v * 1000) / 1000), [-0.2, -0.2, -0.1, -0.1]);
    assert.deepEqual(ys(layers[1][1]).map(v => Math.round(v * 1000) / 1000), [-0.1, -0.1, 0.2, 0.2]);
});

test('tekst ze strzałką ma linię i wypełniony grot przed tekstem, a bez arrow ich nie ma', () => {
    const frame = { type: 'lines', lines: [[[0, 0], [4, 2]]], color: '#123456' };
    const plain = { type: 'text', x: 1, y: 1, rows: ['Uwaga'], size: 2.5, color: '#ab1234' };
    const plainSvg = buildSheet({ items: [frame, plain], title: 'x', pad }, { scale: 100, format: 'A4' }).svg;
    assert.ok(!plainSvg.includes('stroke="#ab1234"'));
    assert.ok(!plainSvg.includes('Z" fill="#ab1234"'));
    assert.equal(buildSheet({ items: [frame, { ...plain, arrow: [1, 1] }], title: 'x', pad }, { scale: 100, format: 'A4' }).svg, plainSvg);

    const withArrow = { ...plain, arrow: [3, 1], shift: [2, 0] };
    const { svg, place } = buildSheet({ items: [frame, withArrow], title: 'x', pad }, { scale: 100, format: 'A4' });
    const lineIdx = svg.indexOf('fill="none" stroke="#ab1234" stroke-width="0.18"');
    const headMatch = svg.match(/<path d="M([\d.]+) ([\d.]+)L[\d.]+ [\d.]+L[\d.]+ [\d.]+Z" fill="#ab1234"\/>/);
    const textIdx = svg.indexOf('fill="#ab1234" text-anchor="middle"');
    assert.ok(lineIdx > 0 && headMatch && textIdx > 0);
    assert.ok(lineIdx < textIdx && headMatch.index < textIdx);
    near(Number(headMatch[1]), place.x + 3 * place.k, 0.002);
    near(Number(headMatch[2]), place.y + 1 * place.k, 0.002);
});

test('arrow daleko poza rysunkiem powiększa obszar arkusza', () => {
    assert.deepEqual(itemBounds([lineOf(3), { type: 'text', x: 1, y: 1, rows: ['Notatka'], arrow: [40, -12] }]), { x0: 0, y0: -12, x1: 40, y1: 0 });
    const small = buildSheet({ items: [lineOf(3), { type: 'text', x: 1, y: 1, rows: ['Notatka'] }], title: 'x', pad }, { scale: 100, format: 'A4' });
    const wide = buildSheet({ items: [lineOf(3), { type: 'text', x: 1, y: 1, rows: ['Notatka'], arrow: [40, 0] }], title: 'x', pad }, { scale: 100, format: 'A4' });
    assert.equal(small.fits, true);
    assert.equal(wide.fits, false);
});

const mkWall = (x1, z1, x2, z2, thickness = 0.24) => ({ start: { x: x1, z: z1 }, end: { x: x2, z: z2 }, thickness });

test('innerChains: jeden prostokątny pokój ze ścian 0,24 daje wymiary w świetle poza środkiem', () => {
    const walls = [mkWall(0, 0, 5, 0), mkWall(5, 0, 5, 4), mkWall(5, 4, 0, 4), mkWall(0, 4, 0, 0)];
    const rooms = enclosedAreas(walls);
    const chains = innerChains(walls, rooms);
    assert.equal(chains.length, 2);
    const [cx, cz] = chains;
    assert.equal(cx.axis, 'x');
    assert.equal(cz.axis, 'z');
    near(cx.a.x, 0.12);
    near(cx.b.x, 4.88);
    near(cx.b.x - cx.a.x, 4.76);
    assert.equal(cx.a.z, cx.b.z);
    assert.ok(Math.abs(cx.a.z - 2) > 0.5);
    near(cz.a.z, 0.12);
    near(cz.b.z, 3.88);
    near(cz.b.z - cz.a.z, 3.76);
    assert.equal(cz.a.x, cz.b.x);
    assert.ok(Math.abs(cz.a.x - 2.5) > 0.5);
});

test('innerChains: dwa pokoje obok siebie z działówką 0,12 mają wspólną linię X i osobne Z', () => {
    const walls = [
        mkWall(0, 0, 8, 0), mkWall(8, 0, 8, 4), mkWall(8, 4, 0, 4), mkWall(0, 4, 0, 0),
        mkWall(4, 0, 4, 4, 0.12)
    ];
    const rooms = enclosedAreas(walls);
    const chains = innerChains(walls, rooms);
    const xs = chains.filter(c => c.axis === 'x'), zs = chains.filter(c => c.axis === 'z');
    assert.equal(xs.length, 2);
    assert.equal(xs[0].a.z, xs[1].a.z);
    assert.deepEqual(xs.map(c => [c.a.x, c.b.x]), [[0.12, 3.94], [4.06, 7.88]]);
    assert.equal(zs.length, 2);
    for (const room of rooms) {
        assert.ok(zs.some(c => polygonContains(room.outline, c.a.x, (c.a.z + c.b.z) / 2)));
    }
    assert.deepEqual(zs.map(c => [c.a.z, c.b.z]), [[0.12, 3.88], [0.12, 3.88]]);
});

test('innerChains: dom w kształcie L nie daje odcinków poza domem i pokrywa każdy pokój w obu osiach', () => {
    // Dom L: lewe skrzydło x in [0, 4], z in [0, 8]; dolne skrzydło x in [0, 9], z in [4, 8]
    const walls = [
        mkWall(0, 0, 4, 0), mkWall(4, 0, 4, 4), mkWall(4, 4, 9, 4),
        mkWall(9, 4, 9, 8), mkWall(9, 8, 0, 8), mkWall(0, 8, 0, 0),
        mkWall(0, 3, 4, 3, 0.12), mkWall(6, 4, 6, 8, 0.12)
    ];
    const rooms = enclosedAreas(walls);
    assert.equal(rooms.length, 3);
    const chains = innerChains(walls, rooms);
    const xs = chains.filter(c => c.axis === 'x'), zs = chains.filter(c => c.axis === 'z');
    assert.ok(xs.length > 0 && zs.length > 0);
    // Kolejność: najpierw wszystkie 'x', potem wszystkie 'z'
    assert.equal(chains.findIndex(c => c.axis === 'z'), xs.length);
    for (const c of chains) {
        assert.ok(c.a[c.axis] < c.b[c.axis]);
        const mx = (c.a.x + c.b.x) / 2, mz = (c.a.z + c.b.z) / 2;
        assert.ok(rooms.some(r => polygonContains(r.outline, mx, mz)), `odcinek poza domem: ${JSON.stringify(c)}`);
    }
    for (const room of rooms) {
        assert.ok(xs.some(c => polygonContains(room.outline, (c.a.x + c.b.x) / 2, c.a.z)));
        assert.ok(zs.some(c => polygonContains(room.outline, c.a.x, (c.a.z + c.b.z) / 2)));
    }
});

test('innerChains: pusta lista pokoi lub ścian zwraca pustą tablicę', () => {
    const walls = [mkWall(0, 0, 4, 0), mkWall(4, 0, 4, 3), mkWall(4, 3, 0, 3), mkWall(0, 3, 0, 0)];
    const rooms = enclosedAreas(walls);
    assert.deepEqual(innerChains(walls, []), []);
    assert.deepEqual(innerChains([], rooms), []);
    assert.deepEqual(innerChains([], []), []);
});

test('innerChains: ściana ukośna, pomijanie duplikatów w już pokrytym pokoju i unikanie równoległej ścianki', () => {
    // Układ T: salon po lewej (z in [0, 6]), po prawej dwa pokoje rozdzielone ścianką na z = 3
    const tWalls = [
        mkWall(0, 0, 8, 0), mkWall(8, 0, 8, 6), mkWall(8, 6, 0, 6), mkWall(0, 6, 0, 0),
        mkWall(4, 0, 4, 6, 0.12), mkWall(4, 3, 8, 3, 0.12)
    ];
    const tRooms = enclosedAreas(tWalls);
    const tXs = innerChains(tWalls, tRooms).filter(c => c.axis === 'x');
    // Salon dostaje tylko jeden odcinek [0.12, 3.94], mimo że dwie linie X przechodzą przez dom
    assert.equal(tXs.filter(c => Math.abs(c.a.x - 0.12) < 0.02 && Math.abs(c.b.x - 3.94) < 0.02).length, 1);
    assert.equal(tXs.length, 3);

    // Półścianka równoległa na poziomie pierwszego kandydata (0.2 rozpiętości Z): kandydat zostaje odrzucony
    const partZ = 0.12 + 0.2 * (3.88 - 0.12);
    const pWalls = [
        mkWall(0, 0, 6, 0), mkWall(6, 0, 6, 4), mkWall(6, 4, 0, 4), mkWall(0, 4, 0, 0),
        mkWall(0, partZ, 2.5, partZ, 0.12)
    ];
    const pChains = innerChains(pWalls, enclosedAreas(pWalls)).filter(c => c.axis === 'x');
    assert.equal(pChains.length, 1);
    assert.ok(Math.abs(pChains[0].a.z - partZ) > 0.11);
    near(pChains[0].b.x - pChains[0].a.x, 5.76);

    // Pokój ze ścianą ukośną 45°: (3, 0) -> (7, 4), gr. 0.2
    const sWalls = [mkWall(0, 0, 3, 0, 0.2), mkWall(3, 0, 7, 4, 0.2), mkWall(7, 4, 0, 4, 0.2), mkWall(0, 4, 0, 0, 0.2)];
    const sOutline = [[0.1, 0.1], [2.959, 0.1], [6.759, 3.9], [0.1, 3.9]];
    const [sx] = innerChains(sWalls, [{ outline: sOutline }]).filter(c => c.axis === 'x');
    near(sx.a.x, 0.1);
    near(sx.b.x, 3 + sx.a.z - 0.1 * Math.SQRT2, 0.002);

    // Przerwa węższa niż 0,3 m (np. podwójna ścianka z pustką 0,2 m) nie tworzy odcinka
    const gapWalls = [
        mkWall(0, 0, 6, 0), mkWall(6, 0, 6, 4), mkWall(6, 4, 0, 4), mkWall(0, 4, 0, 0),
        mkWall(2.8, 0, 2.8, 4, 0.12), mkWall(3.12, 0, 3.12, 4, 0.12)
    ];
    const gapRooms = [
        { outline: [[0.12, 0.12], [2.74, 0.12], [2.74, 3.88], [0.12, 3.88]] },
        { outline: [[2.86, 0.12], [3.06, 0.12], [3.06, 3.88], [2.86, 3.88]] },
        { outline: [[3.18, 0.12], [5.88, 0.12], [5.88, 3.88], [3.18, 3.88]] }
    ];
    const gapXs = innerChains(gapWalls, gapRooms).filter(c => c.axis === 'x');
    assert.ok(gapXs.every(c => c.b.x - c.a.x >= 0.3));
    assert.equal(gapXs.length, 2);
});

test('drzwi dwuskrzydłowe i przesuwne na rzucie: DOUBLE_DOOR i SLIDE_DOOR', () => {
    const dbl = openingItems({ x: 2, z: 0, dir: { x: 1, z: 0 }, normal: { x: 0, z: 1 }, width: 1.6, thickness: 0.2, kind: 'DOUBLE_DOOR', swing: -1 });
    assert.equal(dbl.length, 2);
    const [arcs, leaves] = [dbl[0].lines, dbl[1].lines];
    assert.equal(leaves.length, 2);
    assert.equal(arcs.length, 2);
    // Lewe i prawe skrzydło o szerokości 0,8 m spotykają się łukami w środku otworu (x = 2, z = -0.1)
    near(leaves[0][0][0], 1.2); near(leaves[0][0][1], -0.1); near(leaves[0][1][1], -0.9);
    near(leaves[1][0][0], 2.8); near(leaves[1][0][1], -0.1); near(leaves[1][1][1], -0.9);
    near(arcs[0].at(-1)[0], 2); near(arcs[0].at(-1)[1], -0.1);
    near(arcs[1].at(-1)[0], 2); near(arcs[1].at(-1)[1], -0.1);

    const slide = openingItems({ x: 3, z: 0, dir: { x: 1, z: 0 }, normal: { x: 0, z: 1 }, width: 1.0, thickness: 0.24, kind: 'SLIDE_DOOR', hinge: 1, swing: -1 });
    assert.equal(slide.length, 2);
    const [jambs, panel] = [slide[0].lines, slide[1].lines];
    assert.equal(jambs.length, 2);
    assert.equal(panel.length, 1);
    // Kreski ościeży na końcach otworu w poprzek ściany
    near(jambs[0][0][0], 2.5); near(jambs[0][0][1], -0.12); near(jambs[0][1][0], 2.5); near(jambs[0][1][1], 0.12);
    near(jambs[1][0][0], 3.5); near(jambs[1][0][1], -0.12); near(jambs[1][1][0], 3.5); near(jambs[1][1][1], 0.12);
    // Skrzydło od środka (u = 0 -> x = 3) poza krawędź po stronie przeciwnej do hinge = 1 (u = -1 -> x = 2) na v = -(0.12 + 0.04)
    near(panel[0][0][0], 3); near(panel[0][0][1], -0.16);
    near(panel[0][1][0], 2); near(panel[0][1][1], -0.16);
});

test('itemBounds pomija elementy, które nie wyznaczają kadru arkusza', () => {
    const house = { type: 'lines', lines: [[[0, 0], [10, 8]]] };
    const tree = { type: 'area', polygons: [[[4, 30], [5, 30], [5, 31]]], framing: false };
    assert.deepEqual(itemBounds([house, tree]), { x0: 0, y0: 0, x1: 10, y1: 8 });
});

test('okno HS: ruchome skrzydło od środka i strzałka w stronę stałego', () => {
    const at = (kind, hinge, swing) => openingItems({ x: 0, z: 0, dir: { x: 1, z: 0 }, normal: { x: 0, z: 1 }, width: 4, thickness: 0.4, kind, hinge, swing });
    for (const hinge of [1, -1]) for (const swing of [1, -1]) {
        const [thin, bold] = at('HS', hinge, swing), middle = l => (l[0][0] + l[1][0]) / 2;
        const moving = bold.lines.find(l => l[0][1] * swing > 0), fixed = bold.lines.find(l => l[0][1] * swing < 0);
        assert.equal(Math.sign(middle(moving)), hinge);
        assert.equal(Math.sign(middle(fixed)), -hinge);
        const arrow = thin.lines.find(l => l.length === 5);
        assert.ok(arrow.every(p => p[1] * swing > 0.2)); // przed ścianą, w pokoju
        assert.equal(Math.sign(arrow[1][0] - arrow[0][0]), -hinge);
    }
    // zwykłe przesuwne: bez zmian, a po odwróceniu lustrzanie
    const lines = hinge => at('SLIDING', hinge, 1)[1].lines.flat().map(p => p.map(v => +v.toFixed(3)));
    assert.deepEqual(lines(-1), [[-2, -0.03], [0.04, -0.03], [-0.04, 0.03], [2, 0.03]]);
    assert.deepEqual(lines(1), [[2, -0.03], [-0.04, -0.03], [0.04, 0.03], [-2, 0.03]]);
});
