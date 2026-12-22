// Eksport modelu do GLB (glTF 2.0 binarnie) i OBJ z MTL. Wejście to siatki w układzie świata, bez Three.js
// (tests/model-export.test.mjs): [{ name, positions: Float32Array, normals?: Float32Array, indices?: Uint32Array, color: [r, g, b] liniowo 0..1, opacity?,
// uvs?: Float32Array (0..1 na powtórzenie, v w górę), texture?: { key, bytes: Uint8Array JPEG } }]. OBJ zapisuje same kolory.

const pad4 = n => (n + 3) & ~3;
const colorKey = m => [...m.color.map(v => Math.round(v * 255)), Math.round((m.opacity ?? 1) * 100)].join(',');

/** Siatki zebrane w plik GLB; jeden materiał na kolor. */
export function meshesToGlb(meshes) {
    const materials = [], images = [], materialOf = new Map(), chunks = [], bufferViews = [], accessors = [], gltfMeshes = [], nodes = [];
    let offset = 0;
    const view = (array, target) => {
        const bytes = new Uint8Array(array.buffer, array.byteOffset, array.byteLength);
        bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: bytes.length, ...(target && { target }) });
        chunks.push({ offset, bytes });
        offset = pad4(offset + bytes.length);
        return bufferViews.length - 1;
    };
    for (const m of meshes) {
        if (!m.positions?.length) continue;
        const isTextured = m.texture && m.uvs?.length === m.positions.length / 3 * 2;
        const key = isTextured ? `obraz ${m.texture.key} ${m.opacity ?? 1}` : colorKey(m);
        if (!materialOf.has(key)) {
            const opacity = m.opacity ?? 1;
            if (isTextured) images.push({ bufferView: view(m.texture.bytes), mimeType: 'image/jpeg' });
            materials.push({ name: `kolor_${materials.length + 1}`, pbrMetallicRoughness: { baseColorFactor: isTextured ? [1, 1, 1, opacity] : [...m.color, opacity], ...(isTextured && { baseColorTexture: { index: images.length - 1 } }), metallicFactor: 0, roughnessFactor: 0.8 }, ...(opacity < 1 && { alphaMode: 'BLEND' }), doubleSided: true });
            materialOf.set(key, materials.length - 1);
        }
        const p = m.positions, min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
        for (let i = 0; i < p.length; i += 3) for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], p[i + k]); max[k] = Math.max(max[k], p[i + k]); }
        const attributes = { POSITION: accessors.push({ bufferView: view(p, 34962), componentType: 5126, count: p.length / 3, type: 'VEC3', min, max }) - 1 };
        if (m.normals?.length === p.length) attributes.NORMAL = accessors.push({ bufferView: view(m.normals, 34962), componentType: 5126, count: p.length / 3, type: 'VEC3' }) - 1;
        if (isTextured) attributes.TEXCOORD_0 = accessors.push({ bufferView: view(m.uvs.map((v, i) => i % 2 ? 1 - v : v), 34962), componentType: 5126, count: p.length / 3, type: 'VEC2' }) - 1; // w glTF v rośnie w dół
        const primitive = { attributes, material: materialOf.get(key), mode: 4 };
        if (m.indices?.length) primitive.indices = accessors.push({ bufferView: view(m.indices, 34963), componentType: 5125, count: m.indices.length, type: 'SCALAR' }) - 1;
        gltfMeshes.push({ name: m.name || `siatka_${gltfMeshes.length + 1}`, primitives: [primitive] });
        nodes.push({ mesh: gltfMeshes.length - 1, name: m.name || `siatka_${gltfMeshes.length}` });
    }
    const json = {
        asset: { version: '2.0', generator: '3DHomeBuildAndView' }, scene: 0, scenes: [{ nodes: nodes.map((_, i) => i) }],
        nodes, meshes: gltfMeshes, materials, ...(images.length && { images, samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 }], textures: images.map((_, source) => ({ source, sampler: 0 })) }), accessors, bufferViews, buffers: [{ byteLength: offset }]
    };
    const jsonBytes = new TextEncoder().encode(JSON.stringify(json)), jsonLength = pad4(jsonBytes.length), binLength = pad4(offset);
    const total = 12 + 8 + jsonLength + (binLength ? 8 + binLength : 0), out = new ArrayBuffer(total), dv = new DataView(out), u8 = new Uint8Array(out);
    dv.setUint32(0, 0x46546C67, true); dv.setUint32(4, 2, true); dv.setUint32(8, total, true);
    dv.setUint32(12, jsonLength, true); dv.setUint32(16, 0x4E4F534A, true);
    u8.set(jsonBytes, 20); u8.fill(0x20, 20 + jsonBytes.length, 20 + jsonLength);
    if (binLength) {
        const at = 20 + jsonLength;
        dv.setUint32(at, binLength, true); dv.setUint32(at + 4, 0x004E4942, true);
        for (const c of chunks) u8.set(c.bytes, at + 8 + c.offset);
    }
    return out;
}

/** Siatki jako OBJ (y w górę, metry) z biblioteką materiałów MTL o podanej nazwie. */
export function meshesToObj(meshes, mtlName = 'model.mtl') {
    const obj = ['# 3DHomeBuildAndView', `mtllib ${mtlName}`], mtl = ['# 3DHomeBuildAndView'], names = new Map();
    const f = v => (Math.round(v * 10000) / 10000).toString();
    let base = 1, normalBase = 1;
    for (const m of meshes) {
        if (!m.positions?.length) continue;
        const key = colorKey(m);
        if (!names.has(key)) {
            const name = `kolor_${names.size + 1}`;
            names.set(key, name);
            mtl.push(`newmtl ${name}`, `Kd ${m.color.map(f).join(' ')}`, `d ${f(m.opacity ?? 1)}`, 'illum 1');
        }
        const p = m.positions, count = p.length / 3, hasNormals = m.normals?.length === p.length;
        obj.push(`o ${(m.name || 'siatka').replace(/\s+/g, '_')}`, `usemtl ${names.get(key)}`);
        for (let i = 0; i < p.length; i += 3) obj.push(`v ${f(p[i])} ${f(p[i + 1])} ${f(p[i + 2])}`);
        if (hasNormals) for (let i = 0; i < p.length; i += 3) obj.push(`vn ${f(m.normals[i])} ${f(m.normals[i + 1])} ${f(m.normals[i + 2])}`);
        const idx = m.indices?.length ? m.indices : Array.from({ length: count }, (_, i) => i);
        for (let i = 0; i + 2 < idx.length; i += 3) {
            const v = [idx[i], idx[i + 1], idx[i + 2]];
            obj.push(`f ${v.map(k => hasNormals ? `${k + base}//${k + normalBase}` : `${k + base}`).join(' ')}`);
        }
        base += count;
        if (hasNormals) normalBase += count;
    }
    return { obj: obj.join('\n') + '\n', mtl: mtl.join('\n') + '\n' };
}
