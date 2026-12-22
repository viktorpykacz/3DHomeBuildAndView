import test from 'node:test';
import assert from 'node:assert/strict';
import { toDxf } from '../StandaloneApp/wwwroot/dxf.js';
import { meshesToGlb, meshesToObj } from '../StandaloneApp/wwwroot/model-export.js';

const count = (s, word) => s.split('\r\n').filter((l, i, a) => l === word && a[i - 1] === '0').length;

test('DXF: linie, ściany i tekst w milimetrach z y w górę', () => {
    const dxf = toDxf([
        { type: 'walls', groups: [{ fill: '#000', polygons: [[[0, 0], [5, 0], [5, 0.24], [0, 0.24]]] }] },
        { type: 'lines', lines: [[[1, 1], [2, 1], [2, 2]]], layer: 'STOLARKA' },
        { type: 'text', x: 2.5, y: 2, rows: ['Salon', '20 m²'], size: 2.4 }
    ], { scale: 100 });
    assert.equal(count(dxf, 'LINE'), 4 + 2);
    assert.equal(count(dxf, 'TEXT'), 2);
    assert.ok(dxf.includes('\r\nSCIANY\r\n') && dxf.includes('\r\nSTOLARKA\r\n') && dxf.includes('\r\nOPISY\r\n'));
    assert.ok(dxf.includes('\r\n11\r\n5000\r\n21\r\n0\r\n')); // koniec ściany: 5 m → 5000 mm
    assert.ok(dxf.includes('\r\n20\r\n-1000\r\n')); // y = 1 m w dół arkusza → -1000 mm
    assert.ok(dxf.includes('\r\n40\r\n240\r\n')); // 2,4 mm na kartce w 1:100
    assert.ok(dxf.trim().endsWith('EOF'));
});

test('DXF: wymiar jako linie i napis z długością', () => {
    const dxf = toDxf([{ type: 'dimension', a: [0, 0], b: [4.5, 0], offsetMm: -8 }]);
    assert.ok(count(dxf, 'LINE') >= 3);
    assert.ok(dxf.includes('\r\n1\r\n4,50\r\n'));
    assert.ok(dxf.includes('\r\nWYMIARY\r\n'));
});

test('DXF: tekst ze strzałką daje 4 linie na warstwie OPISY, a grot kończy się w tip', () => {
    const dxf = toDxf([{ type: 'text', x: 1, y: 2, rows: ['Uwaga'], size: 2.5, arrow: [3.5, -1.2] }], { scale: 100 });
    assert.equal(count(dxf, 'LINE'), 4);
    assert.equal(count(dxf, 'TEXT'), 1);
    const tokens = dxf.split('\r\n'), lines = [];
    for (let i = 0; i < tokens.length; i++) {
        if (tokens[i] === '0' && tokens[i + 1] === 'LINE') {
            const entry = {};
            for (let j = i + 2; j < tokens.length && tokens[j] !== '0'; j += 2) entry[tokens[j]] = tokens[j + 1];
            lines.push({ layer: entry['8'], a: [Number(entry['10']), Number(entry['20'])], b: [Number(entry['11']), Number(entry['21'])] });
        }
    }
    assert.equal(lines.length, 4);
    assert.ok(lines.every(l => l.layer === 'OPISY'));
    // W DXF milimetry i y w górę: [3.5, -1.2] m → [3500, 1200] mm
    assert.deepEqual(lines[1].a, [3500, 1200]);
    assert.deepEqual(lines[3].b, [3500, 1200]);
});

const triangle = { name: 'trójkąt', positions: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), normals: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]), indices: new Uint32Array([0, 1, 2]), color: [1, 0.5, 0] };

test('GLB: nagłówek, długość i JSON z siatką i materiałem', () => {
    const glb = meshesToGlb([triangle, { ...triangle, name: 'drugi' }]), dv = new DataView(glb);
    assert.equal(dv.getUint32(0, true), 0x46546C67);
    assert.equal(dv.getUint32(8, true), glb.byteLength);
    const jsonLength = dv.getUint32(12, true), json = JSON.parse(new TextDecoder().decode(new Uint8Array(glb, 20, jsonLength)));
    assert.equal(json.meshes.length, 2);
    assert.equal(json.materials.length, 1); // ten sam kolor
    assert.deepEqual(json.accessors[0].max, [1, 1, 0]);
    assert.equal(glb.byteLength % 4, 0);
    const bin = 20 + jsonLength;
    assert.equal(dv.getUint32(bin + 4, true), 0x004E4942);
    assert.equal(new DataView(glb, bin + 8).getFloat32(12, true), 1); // drugi wierzchołek x = 1
});

test('OBJ: wierzchołki, normalne, ściany z przesunięciem numerów i MTL', () => {
    const { obj, mtl } = meshesToObj([triangle, { ...triangle, color: [0, 0, 1] }], 'dom.mtl');
    assert.ok(obj.includes('mtllib dom.mtl'));
    assert.ok(obj.includes('f 1//1 2//2 3//3'));
    assert.ok(obj.includes('f 4//4 5//5 6//6'));
    assert.equal((mtl.match(/newmtl/g) || []).length, 2);
});

test('GLB: obraz wzoru raz w pliku, współrzędne z v w dół', () => {
    const texture = { key: 'deski', bytes: new Uint8Array([0xFF, 0xD8, 9]) }, uvs = new Float32Array([0, 0.25, 1, 0, 0, 1]);
    const glb = meshesToGlb([triangle, { ...triangle, texture, uvs }, { ...triangle, texture, uvs }]), dv = new DataView(glb), length = dv.getUint32(12, true);
    const json = JSON.parse(new TextDecoder().decode(new Uint8Array(glb, 20, length))), bin = 28 + length;
    assert.equal(json.images.length, 1);
    assert.equal(json.materials.length, 2);
    assert.equal(json.materials[1].pbrMetallicRoughness.baseColorTexture.index, 0);
    const image = json.bufferViews[json.images[0].bufferView];
    assert.deepEqual([...new Uint8Array(glb, bin + image.byteOffset, image.byteLength)], [0xFF, 0xD8, 9]);
    const uv = json.accessors[json.meshes[1].primitives[0].attributes.TEXCOORD_0];
    assert.equal(dv.getFloat32(bin + json.bufferViews[uv.bufferView].byteOffset + 4, true), 0.75);
    assert.ok(!('TEXCOORD_0' in json.meshes[0].primitives[0].attributes));
});
