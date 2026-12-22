import test from 'node:test';
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { mergeByColor, meshesToUsda, zipStore, meshesToUsdz } from '../StandaloneApp/wwwroot/usdz.js';

/** Własny odczyt archiwum ZIP do sprawdzenia nagłówków lokalnych, pola extra, wyrównania 64 B i katalogu centralnego. */
function parseZipArchive(zipBytes) {
    assert.ok(zipBytes instanceof Uint8Array, 'wynik musi być Uint8Array');
    assert.ok(zipBytes.length >= 22, 'archiwum musi mieścić rekord EOCD');
    const dv = new DataView(zipBytes.buffer, zipBytes.byteOffset, zipBytes.byteLength);
    const decoder = new TextDecoder();

    const eocdPos = zipBytes.length - 22;
    assert.equal(dv.getUint32(eocdPos, true), 0x06054B50, 'sygnatura EOCD');
    assert.equal(dv.getUint16(eocdPos + 4, true), 0, 'numer dysku');
    assert.equal(dv.getUint16(eocdPos + 6, true), 0, 'dysk katalogu centralnego');
    const countDisk = dv.getUint16(eocdPos + 8, true);
    const countTotal = dv.getUint16(eocdPos + 10, true);
    assert.equal(countDisk, countTotal, 'liczba wpisów w katalogu centralnym');
    const cdSize = dv.getUint32(eocdPos + 12, true);
    const cdOffset = dv.getUint32(eocdPos + 16, true);
    assert.equal(dv.getUint16(eocdPos + 20, true), 0, 'długość komentarza');
    assert.equal(cdOffset + cdSize, eocdPos, 'katalog centralny kończy się przed EOCD');

    const files = [];
    let cdCursor = cdOffset;
    for (let i = 0; i < countTotal; i++) {
        assert.equal(dv.getUint32(cdCursor, true), 0x02014B50, `sygnatura CD wpisu ${i}`);
        const cdMethod = dv.getUint16(cdCursor + 10, true);
        const cdTime = dv.getUint16(cdCursor + 12, true);
        const cdDate = dv.getUint16(cdCursor + 14, true);
        const cdCrc = dv.getUint32(cdCursor + 16, true);
        const cdCompSize = dv.getUint32(cdCursor + 20, true);
        const cdUncompSize = dv.getUint32(cdCursor + 24, true);
        const cdNameLen = dv.getUint16(cdCursor + 28, true);
        const cdExtraLen = dv.getUint16(cdCursor + 30, true);
        const cdCommentLen = dv.getUint16(cdCursor + 32, true);
        const localOffset = dv.getUint32(cdCursor + 42, true);
        const cdName = decoder.decode(zipBytes.subarray(cdCursor + 46, cdCursor + 46 + cdNameLen));

        assert.equal(cdMethod, 0, 'metoda kompresji 0 (STORE) w CD');
        assert.equal(cdCompSize, cdUncompSize, 'rozmiar skompresowany równy nieskompresowanemu');
        assert.equal(cdTime, 0x0000, 'stały czas 00:00:00');
        assert.equal(cdDate, 0x0021, 'stała data 1980-01-01');

        assert.equal(dv.getUint32(localOffset, true), 0x04034B50, `sygnatura nagłówka lokalnego wpisu ${i}`);
        const locMethod = dv.getUint16(localOffset + 8, true);
        const locTime = dv.getUint16(localOffset + 10, true);
        const locDate = dv.getUint16(localOffset + 12, true);
        const locCrc = dv.getUint32(localOffset + 14, true);
        const locCompSize = dv.getUint32(localOffset + 18, true);
        const locUncompSize = dv.getUint32(localOffset + 22, true);
        const locNameLen = dv.getUint16(localOffset + 26, true);
        const locExtraLen = dv.getUint16(localOffset + 28, true);
        const locName = decoder.decode(zipBytes.subarray(localOffset + 30, localOffset + 30 + locNameLen));

        assert.equal(locMethod, 0, 'metoda kompresji 0 w nagłówku lokalnym');
        assert.equal(locTime, cdTime);
        assert.equal(locDate, cdDate);
        assert.equal(locCrc, cdCrc, 'zgodność CRC między nagłówkiem lokalnym a CD');
        assert.equal(locCompSize, cdCompSize);
        assert.equal(locUncompSize, cdUncompSize);
        assert.equal(locName, cdName, 'zgodność nazwy pliku');

        const extraStart = localOffset + 30 + locNameLen;
        if (locExtraLen > 0) {
            assert.ok(locExtraLen >= 4, `pole extra musi mieć co najmniej 4 bajty (ma ${locExtraLen})`);
            const extraId = dv.getUint16(extraStart, true);
            const extraDataLen = dv.getUint16(extraStart + 2, true);
            assert.ok(extraId > 0, 'niezerowy identyfikator rekordu extra');
            assert.equal(extraDataLen, locExtraLen - 4, 'poprawna długość danych w rekordzie extra');
            for (let b = extraStart + 4; b < extraStart + locExtraLen; b++) {
                assert.equal(zipBytes[b], 0, 'dopełnienie rekordu extra wypełnione zerami');
            }
        }

        const dataOffset = extraStart + locExtraLen;
        assert.equal(dataOffset % 64, 0, `początek danych pliku "${locName}" (${dataOffset}) podzielny przez 64`);
        const bytes = zipBytes.subarray(dataOffset, dataOffset + locUncompSize);

        files.push({ name: locName, crc: locCrc, localOffset, extraLen: locExtraLen, dataOffset, bytes });
        cdCursor += 46 + cdNameLen + cdExtraLen + cdCommentLen;
    }

    assert.equal(cdCursor, eocdPos, 'przeczytano cały katalog centralny');
    return files;
}

test('mergeByColor: dwa trójkąty tego samego koloru tworzące kwadrat dają 4 wierzchołki i 6 indeksów, a inny kolor lub krycie osobne siatki', () => {
    const t1 = {
        name: 't1',
        positions: new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0]),
        normals: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]),
        color: [0.8, 0.4, 0.2],
        opacity: 1
    };
    const t2 = {
        name: 't2',
        // przesunięcie 0,03 mm i różnica normalnej 0,003 mieszczą się w tolerancji spawania (0,1 mm i 0,01)
        positions: new Float32Array([0.00003, 0, 0, 1, 1, -0.00002, 0, 1, 0]),
        normals: new Float32Array([0, 0.003, 0.999, 0, 0, 1, 0, 0, 1]),
        color: [0.8, 0.4, 0.2]
    };
    const otherColor = { ...t1, color: [0.2, 0.5, 0.9] };
    const otherOpacity = { ...t1, opacity: 0.5 };

    const merged = mergeByColor([t1, t2, otherColor, otherOpacity]);
    assert.equal(merged.length, 3);

    const quad = merged[0];
    assert.equal(quad.positions.length, 12, '4 wspólne wierzchołki (12 liczb)');
    assert.equal(quad.normals.length, 12, '4 normalne');
    assert.equal(quad.indices.length, 6, '6 indeksów dwóch trójkątów');
    assert.equal(new Set(quad.indices).size, 4, 'użyte dokładnie 4 unikalne indeksy');

    assert.equal(merged[1].positions.length, 9);
    assert.equal(merged[1].indices.length, 3);
    assert.equal(merged[2].opacity, 0.5);
    assert.equal(merged[2].indices.length, 3);
});

test('mergeByColor: siatka z indices, wyliczanie normalnej trójkąta, pomijanie zdegenerowanych trójkątów i pustych siatek', () => {
    const indexedWithoutNormals = {
        name: 'kwadrat_indeksowany',
        positions: new Float32Array([
            0, 0, 0,
            2, 0, 0,
            2, 0, 3,
            0, 0, 3,
            // duplikat wierzchołka (2, 0, 3) z odchyłką 0,02 mm
            2.00002, 0, 3
        ]),
        indices: new Uint32Array([
            0, 2, 1, // normalna +Y (0, 1, 0)
            0, 3, 4, // (4) spawa się z (2), normalna +Y (0, 1, 0)
            1, 1, 2  // zdegenerowany po tym samym indeksie
        ]),
        color: [0.5, 0.5, 0.5]
    };

    const degenerateOnly = {
        name: 'zdegenerowane',
        positions: new Float32Array([
            // dwa wierzchołki identyczne po zaokrągleniu do 0,1 mm (różnica 0,04 mm)
            5, 5, 5, 5.00004, 5, 5, 6, 5, 5,
            // trzy punkty współliniowe bez normalnych
            0, 0, 0, 1, 1, 1, 2, 2, 2
        ]),
        color: [0.5, 0.5, 0.5]
    };

    const empty1 = { name: 'pusta', positions: new Float32Array(0), color: [0.9, 0.1, 0.1] };
    const empty2 = { name: 'brak_indeksow', positions: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), indices: new Uint32Array(0), color: [0.1, 0.9, 0.1] };

    const merged = mergeByColor([empty1, indexedWithoutNormals, degenerateOnly, empty2]);
    assert.equal(merged.length, 1, 'puste i zdegenerowane siatki nie tworzą osobnych grup');

    const mesh = merged[0];
    assert.equal(mesh.positions.length, 12, 'tylko 4 wierzchołki kwadratu bez wierzchołków ze zdegenerowanych trójkątów');
    assert.equal(mesh.indices.length, 6);
    for (let i = 0; i < mesh.normals.length; i += 3) {
        assert.equal(mesh.normals[i], 0);
        assert.ok(Math.abs(mesh.normals[i + 1] - 1) < 1e-6, 'policzona normalna wskazuje +Y');
        assert.equal(mesh.normals[i + 2], 0);
    }
});

test('meshesToUsda: poprawna składnia, liczby punktów/normalnych/indeksów, extent po skali i przesunięciu, brak NaN/e-/-0 i bilans nawiasów', () => {
    const meshes = [
        {
            name: 'sciana',
            positions: new Float32Array([
                2, 0, -4,
                4, 0, -4,
                4, 3, -4,
                2, 3, -4
            ]),
            indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
            color: [0.9, 0.85, 0.8]
        },
        {
            name: 'szyba',
            // wartości bliskie zera (1e-8, -1e-9, -0), które nie mogą dać notacji e- ani -0
            positions: new Float32Array([
                2 + 1e-8, -0, -4 - 1e-9,
                3, 1.234567, -2.5,
                2, 2.5, -2.5
            ]),
            normals: new Float32Array([
                -0, -1e-8, 1,
                0.5773503, 0.5773503, 0.5773503,
                0, 0, 1
            ]),
            color: [0.6, 0.8, 0.95],
            opacity: 0.35
        }
    ];

    const usda = meshesToUsda(meshes, { scale: 0.5, origin: [2, 0, -4] });

    // Nagłówek i kotwiczenie AR Quick Look
    assert.ok(usda.startsWith('#usda 1.0\n'));
    assert.ok(usda.includes('defaultPrim = "Dom"'));
    assert.ok(usda.includes('metersPerUnit = 1'));
    assert.ok(usda.includes('upAxis = "Y"'));
    assert.ok(usda.includes('kind = "component"'));
    assert.ok(usda.includes('assetInfo = {'));
    assert.ok(usda.includes('prepend apiSchemas = ["Preliminary_AnchoringAPI"]'));
    assert.ok(usda.includes('token preliminary:anchoring:type = "plane"'));
    assert.ok(usda.includes('token preliminary:planeAnchoring:alignment = "horizontal"'));

    // Brak NaN, Infinity, notacji naukowej e- i liczby -0
    assert.ok(!usda.includes('NaN'), 'brak NaN');
    assert.ok(!usda.includes('Infinity'), 'brak Infinity');
    assert.ok(!/e-/i.test(usda), 'brak notacji wykładniczej e-');
    assert.ok(!/(^|[^0-9.])-0([^0-9.]|$)/.test(usda), 'brak liczby -0');
    assert.ok(!/-0\.0+(?![0-9])/.test(usda), 'brak liczby -0.0...');

    // Najwyżej 4 cyfry po przecinku w całym pliku
    const decimals = [...usda.matchAll(/\d+\.(\d+)/g)].map(m => m[1]);
    assert.ok(decimals.length > 0);
    assert.ok(decimals.every(d => d.length <= 4), 'wszystkie ułamki mają najwyżej 4 miejsca po przecinku');

    // Bilans nawiasów {}, () i [] ze sprawdzeniem kolejności na stosie
    const pairs = { '}': '{', ')': '(', ']': '[' };
    const openers = new Set(['{', '(', '[']);
    const stack = [];
    let inString = false;
    for (const ch of usda) {
        if (ch === '"') { inString = !inString; continue; }
        if (inString) continue;
        if (openers.has(ch)) stack.push(ch);
        else if (pairs[ch]) assert.equal(stack.pop(), pairs[ch], `niezbilansowany nawias ${ch}`);
    }
    assert.equal(stack.length, 0, 'wszystkie nawiasy domknięte');

    // Zebranie zdefiniowanych materiałów
    const definedMaterials = new Set(
        [...usda.matchAll(/def Material "([A-Za-z0-9_]+)"/g)].map(m => `/Dom/Materialy/${m[1]}`)
    );
    assert.equal(definedMaterials.size, 2);
    assert.ok(usda.includes('uniform token info:id = "UsdPreviewSurface"'));
    assert.ok(usda.includes('float inputs:metallic = 0'));
    assert.ok(usda.includes('float inputs:roughness = 0.8'));
    assert.ok(usda.includes('token outputs:surface'));

    // Weryfikacja każdej siatki Mesh
    const meshBlocks = usda.split('def Mesh ').slice(1);
    assert.equal(meshBlocks.length, 2);

    for (const block of meshBlocks) {
        assert.ok(block.includes('prepend apiSchemas = ["MaterialBindingAPI"]'));
        assert.ok(block.includes('uniform token subdivisionScheme = "none"'));
        assert.ok(block.includes('uniform bool doubleSided = 1'));
        assert.ok(block.includes('interpolation = "vertex"'));

        const binding = block.match(/rel material:binding = <([^>]+)>/);
        assert.ok(binding, 'obecne wiązanie materiału');
        assert.ok(definedMaterials.has(binding[1]), `materiał ${binding[1]} istnieje`);

        const counts = block.match(/int\[\] faceVertexCounts = \[([^\]]+)\]/)[1].split(',').map(Number);
        const indices = block.match(/int\[\] faceVertexIndices = \[([^\]]+)\]/)[1].split(',').map(Number);
        const pointsRaw = [...block.match(/point3f\[\] points = \[([^\]]+)\]/)[1].matchAll(/\(([^)]+)\)/g)]
            .map(m => m[1].split(',').map(Number));
        const normalsRaw = [...block.match(/normal3f\[\] normals = \[([^\]]+)\]/)[1].matchAll(/\(([^)]+)\)/g)]
            .map(m => m[1].split(',').map(Number));
        const extentRaw = [...block.match(/float3\[\] extent = \[([^\]]+)\]/)[1].matchAll(/\(([^)]+)\)/g)]
            .map(m => m[1].split(',').map(Number));

        assert.ok(counts.every(c => c === 3), 'wszystkie ściany są trójkątami');
        assert.equal(indices.length, counts.length * 3, 'liczba indeksów = 3 * liczba ścian');
        assert.equal(pointsRaw.length, normalsRaw.length, 'zgodna liczba punktów i normalnych');
        assert.ok(indices.every(idx => Number.isInteger(idx) && idx >= 0 && idx < pointsRaw.length), 'indeksy w zakresie');

        const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
        for (const [x, y, z] of pointsRaw) {
            min[0] = Math.min(min[0], x); min[1] = Math.min(min[1], y); min[2] = Math.min(min[2], z);
            max[0] = Math.max(max[0], x); max[1] = Math.max(max[1], y); max[2] = Math.max(max[2], z);
        }
        assert.deepEqual(extentRaw, [min, max], 'extent zgodny z punktami po skali i przesunięciu');
    }

    // Sprawdzenie konkretnego extentu pierwszej siatki: punkty [2..4, 0..3, -4] przy origin=[2,0,-4] i scale=0.5 -> [0..1, 0..1.5, 0]
    assert.ok(usda.includes('float3[] extent = [(0, 0, 0), (1, 1.5, 0)]'));
});

test('zipStore i meshesToUsdz: CRC-32 ("123456789" -> 0xCBF43926), wyrównanie do 64 B dla różnych długości nazw i danych oraz pierwszy plik USD', () => {
    const enc = new TextEncoder();
    const inputFiles = [
        { name: 'crc.txt', bytes: enc.encode('123456789') },
        // długości nazw 30..34 testują graniczne reszty mod 64 (extraLen = 4, 67, 66, 65, 0)
        { name: 'n'.repeat(30), bytes: new Uint8Array([1, 2, 3, 4, 5]) },
        { name: 'n'.repeat(31), bytes: new Uint8Array(0) },
        { name: 'n'.repeat(32), bytes: new Uint8Array(64).fill(0xAB) },
        { name: 'n'.repeat(33), bytes: new Uint8Array(131).map((_, i) => (i * 37) & 0xFF) },
        { name: 'p'.repeat(34), bytes: enc.encode('koniec testu archiwum') }
    ];

    const archive = zipStore(inputFiles);
    const archiveRepeat = zipStore(inputFiles);
    assert.deepEqual(archive, archiveRepeat, 'powtarzalny wynik dzięki stałej dacie 1980-01-01');

    const parsed = parseZipArchive(archive);
    assert.equal(parsed.length, inputFiles.length);
    assert.equal(parsed[0].crc, 0xCBF43926, 'znana wartość CRC-32 dla "123456789"');

    for (let i = 0; i < inputFiles.length; i++) {
        assert.equal(parsed[i].name, inputFiles[i].name);
        assert.equal(parsed[i].dataOffset % 64, 0);
        assert.deepEqual(parsed[i].bytes, inputFiles[i].bytes, `bajty pliku ${i} zgodne z wejściem`);
    }

    // Sprawdzenie bezpośrednie extraLen = 0 (gdy 30 + 34 = 64 na starcie archiwum) oraz extraLen = 65 (gdy 30 + 33 = 63, pad = 1 -> 65)
    const parsedZeroExtra = parseZipArchive(zipStore([{ name: 'a'.repeat(34), bytes: new Uint8Array([7]) }]));
    assert.equal(parsedZeroExtra[0].extraLen, 0);
    assert.equal(parsedZeroExtra[0].dataOffset, 64);

    const parsedPad1 = parseZipArchive(zipStore([{ name: 'a'.repeat(33), bytes: new Uint8Array([7]) }]));
    assert.equal(parsedPad1[0].extraLen, 65);
    assert.equal(parsedPad1[0].dataOffset, 128);

    // meshesToUsdz: pierwszy plik to dom.usda
    const usdz = meshesToUsdz([{
        name: 'kostka',
        positions: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]),
        color: [0.7, 0.7, 0.7]
    }]);
    const usdzFiles = parseZipArchive(usdz);
    assert.equal(usdzFiles.length, 1);
    assert.equal(usdzFiles[0].name, 'dom.usda');
    assert.equal(usdzFiles[0].dataOffset, 64);
    const usdaText = new TextDecoder().decode(usdzFiles[0].bytes);
    assert.ok(usdaText.startsWith('#usda 1.0\n'));
});

test('wydajność: zapis siatki 200 tys. trójkątów (600 tys. wierzchołków wejściowych) do USDZ kończy się poniżej 10 s', () => {
    const cols = 500, rows = 200; // 500 * 200 = 100 000 czworokątów = 200 000 trójkątów = 600 000 wierzchołków bez indices
    const positions = new Float32Array(cols * rows * 18);
    let ptr = 0;
    for (let r = 0; r < rows; r++) {
        const z0 = r * 0.05, z1 = (r + 1) * 0.05;
        for (let c = 0; c < cols; c++) {
            const x0 = c * 0.05, x1 = (c + 1) * 0.05;
            positions[ptr++] = x0; positions[ptr++] = 0; positions[ptr++] = z0;
            positions[ptr++] = x0; positions[ptr++] = 0; positions[ptr++] = z1;
            positions[ptr++] = x1; positions[ptr++] = 0; positions[ptr++] = z0;

            positions[ptr++] = x1; positions[ptr++] = 0; positions[ptr++] = z0;
            positions[ptr++] = x0; positions[ptr++] = 0; positions[ptr++] = z1;
            positions[ptr++] = x1; positions[ptr++] = 0; positions[ptr++] = z1;
        }
    }

    const t0 = performance.now();
    const usdz = meshesToUsdz([{ name: 'teren', positions, color: [0.4, 0.65, 0.3] }]);
    const elapsedMs = performance.now() - t0;

    const parsed = parseZipArchive(usdz);
    assert.equal(parsed.length, 1);
    assert.equal(parsed[0].name, 'dom.usda');
    assert.ok(parsed[0].bytes.length > 1_000_000);
    assert.ok(elapsedMs < 10_000, `czas ${Math.round(elapsedMs)} ms przekroczył 10 s`);
});

test('makieta 1:100 zachowuje milimetry domu', () => {
    const usda = meshesToUsda([{ positions: new Float32Array([0, 0.012, 0, 1, 0.012, 0, 0, 0.012, 1]), color: [1, 1, 1] }], { scale: 0.01 });
    assert.match(usda, /points = \[\(0, 0\.00012, 0\)/);
});

test('tekstura: osobna siatka ze współrzędnymi, obraz w archiwum po pliku USD', () => {
    const quad = { positions: new Float32Array([0, 0, 0, 1, 0, 0, 0, 0, 1]), color: [1, 1, 1] }, texture = { key: 'deski', bytes: new Uint8Array([0xFF, 0xD8, 1, 2, 3]) };
    const meshes = [quad, { ...quad, texture, uvs: new Float32Array([0, 0, 2, 0, 0, 2]) }, { ...quad, texture, uvs: new Float32Array([0.5, 0, 2, 0, 0, 2]) }];
    const merged = mergeByColor(meshes);
    assert.equal(merged.length, 2);
    assert.equal(merged[1].uvs.length / 2, merged[1].positions.length / 3);
    assert.equal(merged[1].positions.length / 3, 4, 'wierzchołek o innych współrzędnych tekstury zostaje osobny');
    const usda = meshesToUsda(meshes);
    assert.match(usda, /asset inputs:file = @tekstury\/wzor_1\.jpg@/);
    assert.match(usda, /primvars:st = \[\(0, 0\), \(2, 0\), \(0, 2\), \(0\.5, 0\)\]/);
    assert.equal(usda.split('UsdUVTexture').length, 2);
    const files = parseZipArchive(meshesToUsdz(meshes));
    assert.deepEqual(files.map(f => f.name), ['dom.usda', 'tekstury/wzor_1.jpg']);
    assert.deepEqual([...files[1].bytes], [...texture.bytes]);
});
