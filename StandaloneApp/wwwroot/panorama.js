// Panorama 360°: sześć widoków sześcianu i ich złożenie w obraz równoprostokątny (2:1).
// Czyste funkcje bez DOM i Three.js (tests/panorama.test.mjs). Kierunki w układzie sceny: y w górę, przód kamery to -z.

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Ściany sześcianu: kierunek patrzenia i góra kamery (kamera patrzy wzdłuż -z, w prawo ma przód × góra). */
export const CUBE_FACES = [
    { f: [1, 0, 0], up: [0, 1, 0] }, { f: [-1, 0, 0], up: [0, 1, 0] },
    { f: [0, 1, 0], up: [0, 0, 1] }, { f: [0, -1, 0], up: [0, 0, -1] },
    { f: [0, 0, 1], up: [0, 1, 0] }, { f: [0, 0, -1], up: [0, 1, 0] }
].map(face => ({ ...face, right: cross(face.f, face.up) }));

/** Ściana i współrzędne obrazu (0..1, y w dół) dla kierunku d. */
export function cubeLookup(d) {
    let best = 0, score = -Infinity;
    CUBE_FACES.forEach((face, i) => { const s = dot(d, face.f); if (s > score) { score = s; best = i; } });
    const face = CUBE_FACES[best], u = dot(d, face.right) / score, v = dot(d, face.up) / score;
    return { face: best, x: (u + 1) / 2, y: (1 - v) / 2 };
}

/** Kierunek piksela panoramy (px, py w 0..1) dla kamery obróconej o yaw (radiany, 0 = patrzy na -z, dodatnie w lewo). */
export function panoramaDirection(px, py, yaw = 0) {
    const lon = (px - 0.5) * 2 * Math.PI, lat = (0.5 - py) * Math.PI;
    const x = Math.sin(lon) * Math.cos(lat), y = Math.sin(lat), z = -Math.cos(lon) * Math.cos(lat);
    const c = Math.cos(yaw), s = Math.sin(yaw);
    return [x * c + z * s, y, -x * s + z * c];
}

/**
 * Składa panoramę: faces to sześć tablic RGBA (size × size, kolejność CUBE_FACES), wynik width × width/2 RGBA.
 * Próbkowanie najbliższym pikselem; ściany są renderowane gęściej niż panorama, więc to wystarcza.
 */
export function equirect(faces, size, width, yaw = 0) {
    const height = width / 2, out = new Uint8ClampedArray(width * height * 4);
    for (let j = 0; j < height; j++) {
        for (let i = 0; i < width; i++) {
            const { face, x, y } = cubeLookup(panoramaDirection((i + 0.5) / width, (j + 0.5) / height, yaw));
            const sx = Math.min(size - 1, Math.floor(x * size)), sy = Math.min(size - 1, Math.floor(y * size)), from = (sy * size + sx) * 4, to = (j * width + i) * 4;
            const src = faces[face];
            out[to] = src[from]; out[to + 1] = src[from + 1]; out[to + 2] = src[from + 2]; out[to + 3] = 255;
        }
    }
    return out;
}
