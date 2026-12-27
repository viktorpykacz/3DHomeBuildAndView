import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rotatePlan, rotatePoint, rotateUnderlay } from '../StandaloneApp/wwwroot/plan-rotate.js';
import { drawnRows } from '../StandaloneApp/wwwroot/bim-recognition.js';

const plan = () => ({
    BoundsMinX: 0, BoundsMaxX: 40, BoundsMinY: 10, BoundsMaxY: 30,
    BuildingMinX: 4, BuildingMaxX: 24, BuildingMinY: 12, BuildingMaxY: 20,
    BuildingCenterX: 14, BuildingCenterY: 16, SheetCenterX: 20, SheetCenterY: 20,
    RecommendedWallLayer: 'oc1',
    Layers: [{ Tag: 'oc1', Name: 'A_sciany', MinX: 4, MaxX: 24, MinY: 12, MaxY: 20, Segments: [{ X1: 4, Y1: 12, X2: 24, Y2: 12 }], TextItems: [{ Text: '90', X: 5, Y: 18 }] }]
});

test('ćwierć obrotu zgodnie z zegarem: góra rysunku idzie w prawo', () => {
    assert.deepEqual(rotatePoint(0, 1, 1), [1, 0]);
    const out = rotatePlan(plan(), 1);
    assert.deepEqual(out.Layers[0].Segments[0], { X1: 12, Y1: -4, X2: 12, Y2: -24 });
    assert.deepEqual([out.Layers[0].TextItems[0].X, out.Layers[0].TextItems[0].Y], [18, -5]);
    assert.deepEqual([out.BuildingMinX, out.BuildingMaxX, out.BuildingMinY, out.BuildingMaxY], [12, 20, -24, -4]);
    assert.deepEqual([out.BuildingCenterX, out.BuildingCenterY], [16, -14]);
    assert.deepEqual([out.BoundsMinX, out.BoundsMaxX, out.BoundsMinY, out.BoundsMaxY], [10, 30, -40, 0]);
    assert.deepEqual([out.Layers[0].MinX, out.Layers[0].MaxY], [12, -4]);
    assert.equal(out.Turns, 1);
    assert.equal(out.RecommendedWallLayer, 'oc1');
});

test('cztery ćwiartki wracają do początku, a oryginał zostaje bez zmian', () => {
    const source = plan();
    let out = source;
    for (let i = 0; i < 4; i++) out = rotatePlan(out, 1);
    assert.deepEqual(out, { ...plan(), Turns: 0 });
    assert.deepEqual(source, plan());
});

test('podkład obraca się razem z rysunkiem i zamienia wymiary', () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200.0 100.0" width="200.0" height="100.0">\n<line x1="1" y1="2" x2="3" y2="4" />\n</svg>';
    const url = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
    const turned = Buffer.from(rotateUnderlay(url, 1).split(',')[1], 'base64').toString();
    assert.match(turned, /viewBox="0 0 100 200" width="100" height="200"/);
    assert.ok(turned.includes('<g transform="matrix(0 1 -1 0 100 0)">') && turned.includes('<line x1="1"'));
    assert.equal(rotateUnderlay(url, 0), url);
});

test('napisy narysowane kreskami czytają się po obrocie rzutu tak jak przed nim', () => {
    // Dwa znaki w kształcie litery L, 10 x 20 cm
    const shape = [[0, 0], [0.1, 0], [0.1, 0.04], [0.04, 0.04], [0.04, 0.2], [0, 0.2], [0, 0]];
    const segs = [1, 1.14].flatMap(at => shape.slice(1).map((p, i) => ({ x1: shape[i][0] + at, y1: shape[i][1] + 2, x2: p[0] + at, y2: p[1] + 2 })));
    const upright = drawnRows(segs)[0];
    for (const turns of [1, 2, 3]) {
        const turned = segs.map(s => {
            const [x1, y1] = rotatePoint(s.x1, s.y1, turns), [x2, y2] = rotatePoint(s.x2, s.y2, turns);
            return { x1, y1, x2, y2 };
        });
        const row = drawnRows(turned, turns)[0], [x, y] = rotatePoint(upright.x, upright.y, turns);
        assert.equal(row.glyphs[0].bits, upright.glyphs[0].bits, `obrót ${turns}`);
        assert.ok(Math.hypot(row.x - x, row.y - y) < 1e-9, `obrót ${turns}`);
        assert.ok(row.box.x1 <= x && x <= row.box.x2 && row.box.y1 <= y && y <= row.box.y2, `ramka po obrocie ${turns}`);
    }
});
