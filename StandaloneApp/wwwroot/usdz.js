// Zapis modelu 3D do formatu USDZ (Apple AR Quick Look na iPhonie/iPadzie) przez tekstowy format USDA i nieskompresowany ZIP.
// Czyste funkcje bez DOM, Three.js i zewnętrznych zależności (tests/usdz.test.mjs).
// Wejście jak w model-export.js: [{ name, positions: Float32Array, normals?: Float32Array, indices?: Uint32Array, color: [r, g, b] liniowo 0..1, opacity?,
// uvs?: Float32Array (0..1 na powtórzenie, v w górę), texture?: { key, bytes: Uint8Array JPEG } }], metry, Y w górę.

const CRC_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
        let c = i;
        for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
        table[i] = c >>> 0;
    }
    return table;
})();

function crc32(bytes) {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) c = (c >>> 8) ^ CRC_TABLE[(c ^ bytes[i]) & 0xFF];
    return (c ^ 0xFFFFFFFF) >>> 0;
}

const colorKey = (color, opacity) =>
    `${Math.round(color[0] * 255)},${Math.round(color[1] * 255)},${Math.round(color[2] * 255)},${Math.round(opacity * 100)}`;

function round4(v, unit = 10000) {
    const r = Math.round(v * unit);
    return !Number.isFinite(r) || r === 0 ? 0 : r / unit;
}

function round3(v) {
    const r = Math.round(v * 1000);
    return !Number.isFinite(r) || r === 0 ? 0 : r / 1000;
}

function fmtNum(v, digits = 4) {
    if (v === 0 || !Number.isFinite(v)) return '0';
    return Math.abs(v) < 1e15 ? String(v) : v.toFixed(digits).replace(/\.?0+$/, '');
}

function addVertex(vertexMap, outPos, outNrm, x, y, z, qx, qy, qz, nx, ny, nz, outUvs = null, uvs = null, i = 0) {
    const fnx = Number.isFinite(nx) ? nx + 0 : 0;
    const fny = Number.isFinite(ny) ? ny + 0 : 0;
    const fnz = Number.isFinite(nz) ? nz + 0 : 0;
    const qnx = Math.round(fnx * 100) + 0;
    const qny = Math.round(fny * 100) + 0;
    const qnz = Math.round(fnz * 100) + 0;
    const key = `${qx},${qy},${qz},${qnx},${qny},${qnz}${outUvs ? `,${Math.round(uvs[i * 2] * 10000)},${Math.round(uvs[i * 2 + 1] * 10000)}` : ''}`;
    let idx = vertexMap.get(key);
    if (idx === undefined) {
        idx = outPos.length / 3;
        vertexMap.set(key, idx);
        outPos.push(x + 0, y + 0, z + 0);
        outNrm.push(fnx, fny, fnz);
        if (outUvs) outUvs.push(uvs[i * 2], uvs[i * 2 + 1]);
    }
    return idx;
}

/** Łączy siatki o tym samym kolorze (albo teksturze) i kryciu, spawając wspólne wierzchołki (0,1 mm; normalna 0,01) i pomijając zdegenerowane trójkąty. */
export function mergeByColor(meshes) {
    if (!meshes?.length) return [];
    const groups = new Map();

    for (const m of meshes) {
        const p = m?.positions;
        if (!p || p.length < 3) continue;
        const vertCount = (p.length / 3) | 0;
        const hasIndices = m.indices != null;
        const idx = m.indices;
        const indexCount = hasIndices ? idx.length : vertCount;
        if (indexCount < 3) continue;

        const color = m.color ?? [1, 1, 1];
        const opacity = m.opacity ?? 1;
        const texture = m.texture && m.uvs?.length === vertCount * 2 ? m.texture : null, uvs = texture ? m.uvs : null;
        const key = texture ? `obraz ${texture.key} ${opacity}` : colorKey(color, opacity);
        let group = groups.get(key);
        if (!group) {
            group = {
                color: [color[0], color[1], color[2]],
                opacity,
                positions: [],
                normals: [],
                indices: [],
                ...(texture && { texture, uvs: [] }),
                vertexMap: new Map()
            };
            groups.set(key, group);
        }

        const nrm = m.normals?.length === p.length ? m.normals : null;
        const localMap = hasIndices && nrm ? new Int32Array(vertCount).fill(-1) : null;
        const { positions: outPos, normals: outNrm, indices: outIdx, uvs: outUvs = null, vertexMap } = group;

        for (let t = 0; t + 2 < indexCount; t += 3) {
            const i0 = hasIndices ? idx[t] : t;
            const i1 = hasIndices ? idx[t + 1] : t + 1;
            const i2 = hasIndices ? idx[t + 2] : t + 2;
            if (i0 === i1 || i1 === i2 || i0 === i2) continue;
            if (i0 < 0 || i1 < 0 || i2 < 0 || i0 >= vertCount || i1 >= vertCount || i2 >= vertCount) continue;

            const a = i0 * 3, b = i1 * 3, c = i2 * 3;
            const x0 = p[a], y0 = p[a + 1], z0 = p[a + 2];
            const x1 = p[b], y1 = p[b + 1], z1 = p[b + 2];
            const x2 = p[c], y2 = p[c + 1], z2 = p[c + 2];

            const qx0 = Math.round(x0 * 10000) + 0, qy0 = Math.round(y0 * 10000) + 0, qz0 = Math.round(z0 * 10000) + 0;
            const qx1 = Math.round(x1 * 10000) + 0, qy1 = Math.round(y1 * 10000) + 0, qz1 = Math.round(z1 * 10000) + 0;
            const qx2 = Math.round(x2 * 10000) + 0, qy2 = Math.round(y2 * 10000) + 0, qz2 = Math.round(z2 * 10000) + 0;

            if (!Number.isFinite(qx0 + qy0 + qz0 + qx1 + qy1 + qz1 + qx2 + qy2 + qz2)) continue;
            if ((qx0 === qx1 && qy0 === qy1 && qz0 === qz1) ||
                (qx1 === qx2 && qy1 === qy2 && qz1 === qz2) ||
                (qx0 === qx2 && qy0 === qy2 && qz0 === qz2)) {
                continue;
            }

            if (localMap) {
                let v0 = localMap[i0];
                if (v0 < 0) localMap[i0] = v0 = addVertex(vertexMap, outPos, outNrm, x0, y0, z0, qx0, qy0, qz0, nrm[a], nrm[a + 1], nrm[a + 2], outUvs, uvs, i0);
                let v1 = localMap[i1];
                if (v1 < 0) localMap[i1] = v1 = addVertex(vertexMap, outPos, outNrm, x1, y1, z1, qx1, qy1, qz1, nrm[b], nrm[b + 1], nrm[b + 2], outUvs, uvs, i1);
                let v2 = localMap[i2];
                if (v2 < 0) localMap[i2] = v2 = addVertex(vertexMap, outPos, outNrm, x2, y2, z2, qx2, qy2, qz2, nrm[c], nrm[c + 1], nrm[c + 2], outUvs, uvs, i2);
                outIdx.push(v0, v1, v2);
                continue;
            }

            let nx0, ny0, nz0, nx1, ny1, nz1, nx2, ny2, nz2;
            if (nrm) {
                nx0 = nrm[a]; ny0 = nrm[a + 1]; nz0 = nrm[a + 2];
                nx1 = nrm[b]; ny1 = nrm[b + 1]; nz1 = nrm[b + 2];
                nx2 = nrm[c]; ny2 = nrm[c + 1]; nz2 = nrm[c + 2];
            } else {
                const ux = x1 - x0, uy = y1 - y0, uz = z1 - z0;
                const vx = x2 - x0, vy = y2 - y0, vz = z2 - z0;
                const cx = uy * vz - uz * vy;
                const cy = uz * vx - ux * vz;
                const cz = ux * vy - uy * vx;
                const len = Math.sqrt(cx * cx + cy * cy + cz * cz);
                if (!(len > 1e-12)) continue;
                nx0 = nx1 = nx2 = cx / len;
                ny0 = ny1 = ny2 = cy / len;
                nz0 = nz1 = nz2 = cz / len;
            }

            const v0 = addVertex(vertexMap, outPos, outNrm, x0, y0, z0, qx0, qy0, qz0, nx0, ny0, nz0, outUvs, uvs, i0);
            const v1 = addVertex(vertexMap, outPos, outNrm, x1, y1, z1, qx1, qy1, qz1, nx1, ny1, nz1, outUvs, uvs, i1);
            const v2 = addVertex(vertexMap, outPos, outNrm, x2, y2, z2, qx2, qy2, qz2, nx2, ny2, nz2, outUvs, uvs, i2);
            outIdx.push(v0, v1, v2);
        }
    }

    const result = [];
    for (const g of groups.values()) {
        if (g.indices.length > 0) {
            result.push({
                color: g.color,
                opacity: g.opacity,
                positions: g.positions,
                normals: g.normals,
                indices: g.indices,
                ...(g.texture && { texture: g.texture, uvs: g.uvs })
            });
        }
    }
    return result;
}

/** Zapisuje siatki do tekstu USDA 1.0 z kotwiczeniem poziomym AR Quick Look i materiałami UsdPreviewSurface. */
export const meshesToUsda = (meshes, options) => writeUsda(mergeByColor(meshes), options);

/** Ścieżki obrazów w archiwum: klucz tekstury → { name, bytes }. */
function textureFiles(merged) {
    const files = new Map();
    for (const { texture } of merged) if (texture && !files.has(texture.key)) files.set(texture.key, { name: `tekstury/wzor_${files.size + 1}.jpg`, bytes: texture.bytes });
    return files;
}

function writeUsda(merged, options) {
    const { scale = 1, origin = [0, 0, 0] } = options || {}, files = textureFiles(merged);
    const unit = scale < 0.5 ? 1000000 : 10000; // makieta 1:100 zaokrąglona do 0,1 mm gubiłaby w domu centymetry
    const ox = origin[0] || 0, oy = origin[1] || 0, oz = origin[2] || 0;
    const lines = [
        '#usda 1.0',
        '(',
        '    defaultPrim = "Dom"',
        '    metersPerUnit = 1',
        '    upAxis = "Y"',
        ')',
        '',
        'def Xform "Dom" (',
        '    assetInfo = {',
        '        string name = "Dom"',
        '    }',
        '    kind = "component"',
        '    prepend apiSchemas = ["Preliminary_AnchoringAPI"]',
        ')',
        '{',
        '    token preliminary:anchoring:type = "plane"',
        '    token preliminary:planeAnchoring:alignment = "horizontal"'
    ];

    if (merged.length > 0) {
        lines.push('', '    def Scope "Materialy"', '    {');
        for (let m = 0; m < merged.length; m++) {
            const matName = `Kolor_${m + 1}`;
            const { color, opacity, texture } = merged[m];
            const r = fmtNum(round4(color[0]));
            const g = fmtNum(round4(color[1]));
            const b = fmtNum(round4(color[2]));
            const op = fmtNum(round4(opacity));
            lines.push(
                `        def Material "${matName}"`,
                '        {',
                `            token outputs:surface.connect = </Dom/Materialy/${matName}/PreviewSurface.outputs:surface>`,
                '',
                '            def Shader "PreviewSurface"',
                '            {',
                '                uniform token info:id = "UsdPreviewSurface"',
                texture ? `                color3f inputs:diffuseColor.connect = </Dom/Materialy/${matName}/Obraz.outputs:rgb>` : `                color3f inputs:diffuseColor = (${r}, ${g}, ${b})`,
                '                float inputs:metallic = 0',
                `                float inputs:opacity = ${op}`,
                '                float inputs:roughness = 0.8',
                '                token outputs:surface',
                '            }',
                ...(texture ? [
                    '',
                    '            def Shader "Obraz"',
                    '            {',
                    '                uniform token info:id = "UsdUVTexture"',
                    `                asset inputs:file = @${files.get(texture.key).name}@`,
                    `                float2 inputs:st.connect = </Dom/Materialy/${matName}/Wspolrzedne.outputs:result>`,
                    '                token inputs:sourceColorSpace = "sRGB"',
                    '                token inputs:wrapS = "repeat"',
                    '                token inputs:wrapT = "repeat"',
                    '                float3 outputs:rgb',
                    '            }',
                    '',
                    '            def Shader "Wspolrzedne"',
                    '            {',
                    '                uniform token info:id = "UsdPrimvarReader_float2"',
                    '                string inputs:varname = "st"',
                    '                float2 outputs:result',
                    '            }'
                ] : []),
                '        }'
            );
        }
        lines.push('    }');

        for (let m = 0; m < merged.length; m++) {
            const { positions: pos, normals: nrm, indices: idx, uvs } = merged[m];
            const nVerts = pos.length / 3;
            const nTris = idx.length / 3;
            const pts = new Array(nVerts);
            const nms = new Array(nVerts);
            let minX = Infinity, minY = Infinity, minZ = Infinity;
            let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;

            for (let i = 0, v = 0; v < nVerts; i += 3, v++) {
                const x = round4((pos[i] - ox) * scale, unit);
                const y = round4((pos[i + 1] - oy) * scale, unit);
                const z = round4((pos[i + 2] - oz) * scale, unit);
                if (x < minX) minX = x;
                if (y < minY) minY = y;
                if (z < minZ) minZ = z;
                if (x > maxX) maxX = x;
                if (y > maxY) maxY = y;
                if (z > maxZ) maxZ = z;
                pts[v] = `(${fmtNum(x)}, ${fmtNum(y)}, ${fmtNum(z)})`;
                nms[v] = `(${fmtNum(round3(nrm[i]), 3)}, ${fmtNum(round3(nrm[i + 1]), 3)}, ${fmtNum(round3(nrm[i + 2]), 3)})`;
            }

            const countsStr = nTris > 1 ? '3, '.repeat(nTris - 1) + '3' : '3';
            const extentStr = `[(${fmtNum(minX)}, ${fmtNum(minY)}, ${fmtNum(minZ)}), (${fmtNum(maxX)}, ${fmtNum(maxY)}, ${fmtNum(maxZ)})]`;

            lines.push(
                '',
                `    def Mesh "Siatka_${m + 1}" (`,
                '        prepend apiSchemas = ["MaterialBindingAPI"]',
                '    )',
                '    {',
                '        uniform bool doubleSided = 1',
                `        float3[] extent = ${extentStr}`,
                `        int[] faceVertexCounts = [${countsStr}]`,
                `        int[] faceVertexIndices = [${idx.join(', ')}]`,
                `        rel material:binding = </Dom/Materialy/Kolor_${m + 1}>`,
                `        normal3f[] normals = [${nms.join(', ')}] (`,
                '            interpolation = "vertex"',
                '        )',
                `        point3f[] points = [${pts.join(', ')}]`,
                ...(uvs ? [`        texCoord2f[] primvars:st = [${Array.from({ length: nVerts }, (_, v) => `(${fmtNum(round4(uvs[v * 2]))}, ${fmtNum(round4(uvs[v * 2 + 1]))})`).join(', ')}] (`, '            interpolation = "vertex"', '        )'] : []),
                '        uniform token subdivisionScheme = "none"',
                '    }'
            );
        }
    }

    lines.push('}', '');
    return lines.join('\n');
}

/** Pakuje pliki [{ name, bytes: Uint8Array }] w nieskompresowane archiwum ZIP (metoda 0) z wyrównaniem danych każdego pliku do 64 B. */
export function zipStore(files) {
    const encoder = new TextEncoder();
    const entries = [];
    const dosTime = 0x0000;
    const dosDate = 0x0021; // 1980-01-01

    let offset = 0;
    let cdSize = 0;

    for (const file of files || []) {
        const nameBytes = encoder.encode(file.name);
        const data = file.bytes instanceof Uint8Array ? file.bytes : new Uint8Array(file.bytes);
        let isAscii = true;
        for (let i = 0; i < nameBytes.length; i++) {
            if (nameBytes[i] >= 128) { isAscii = false; break; }
        }
        const flags = isAscii ? 0 : 0x0800;
        const baseEnd = offset + 30 + nameBytes.length;
        const pad = (64 - (baseEnd % 64)) % 64;
        const extraLen = pad > 0 && pad < 4 ? pad + 64 : pad;
        const crc = crc32(data);

        entries.push({ nameBytes, data, flags, localOffset: offset, extraLen, crc });
        offset = baseEnd + extraLen + data.length;
        cdSize += 46 + nameBytes.length;
    }

    const cdOffset = offset;
    const totalSize = cdOffset + cdSize + 22;
    const out = new Uint8Array(totalSize);
    const dv = new DataView(out.buffer);

    for (const e of entries) {
        let p = e.localOffset;
        dv.setUint32(p, 0x04034B50, true);
        dv.setUint16(p + 4, 20, true);
        dv.setUint16(p + 6, e.flags, true);
        dv.setUint16(p + 8, 0, true);
        dv.setUint16(p + 10, dosTime, true);
        dv.setUint16(p + 12, dosDate, true);
        dv.setUint32(p + 14, e.crc, true);
        dv.setUint32(p + 18, e.data.length, true);
        dv.setUint32(p + 22, e.data.length, true);
        dv.setUint16(p + 26, e.nameBytes.length, true);
        dv.setUint16(p + 28, e.extraLen, true);
        p += 30;
        out.set(e.nameBytes, p);
        p += e.nameBytes.length;
        if (e.extraLen >= 4) {
            dv.setUint16(p, 0x1986, true);
            dv.setUint16(p + 2, e.extraLen - 4, true);
        }
        p += e.extraLen;
        out.set(e.data, p);
    }

    let cdPos = cdOffset;
    for (const e of entries) {
        dv.setUint32(cdPos, 0x02014B50, true);
        dv.setUint16(cdPos + 4, 20, true);
        dv.setUint16(cdPos + 6, 20, true);
        dv.setUint16(cdPos + 8, e.flags, true);
        dv.setUint16(cdPos + 10, 0, true);
        dv.setUint16(cdPos + 12, dosTime, true);
        dv.setUint16(cdPos + 14, dosDate, true);
        dv.setUint32(cdPos + 16, e.crc, true);
        dv.setUint32(cdPos + 20, e.data.length, true);
        dv.setUint32(cdPos + 24, e.data.length, true);
        dv.setUint16(cdPos + 28, e.nameBytes.length, true);
        dv.setUint16(cdPos + 30, 0, true);
        dv.setUint16(cdPos + 32, 0, true);
        dv.setUint16(cdPos + 34, 0, true);
        dv.setUint16(cdPos + 36, 0, true);
        dv.setUint32(cdPos + 38, 0, true);
        dv.setUint32(cdPos + 42, e.localOffset, true);
        out.set(e.nameBytes, cdPos + 46);
        cdPos += 46 + e.nameBytes.length;
    }

    dv.setUint32(cdPos, 0x06054B50, true);
    dv.setUint16(cdPos + 4, 0, true);
    dv.setUint16(cdPos + 6, 0, true);
    dv.setUint16(cdPos + 8, entries.length, true);
    dv.setUint16(cdPos + 10, entries.length, true);
    dv.setUint32(cdPos + 12, cdSize, true);
    dv.setUint32(cdPos + 16, cdOffset, true);
    dv.setUint16(cdPos + 20, 0, true);

    return out;
}

/** Zapisuje siatki do pliku USDZ (archiwum ZIP z wyrównanym do 64 B plikiem dom.usda na pierwszym miejscu). */
export function meshesToUsdz(meshes, options) {
    const merged = mergeByColor(meshes);
    return zipStore([{ name: 'dom.usda', bytes: new TextEncoder().encode(writeUsda(merged, options)) }, ...textureFiles(merged).values()]);
}
