/** Faktura materiałów: z mapy wysokości kafla robi mapę normalnych. Same liczby, bez DOM i Three.js. */

const wrap = (v, n) => (v + n) % n;

/** Uśrednia każdy punkt z sąsiadami (3 × 3, z zawijaniem), żeby krawędzie fug nie były ostre jak żyletka. */
export function blurred(height, w, h) {
    const out = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        let sum = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) sum += height[wrap(y + dy, h) * w + wrap(x + dx, w)];
        out[y * w + x] = sum / 9;
    }
    return out;
}

/**
 * Mapa normalnych RGBA (układ OpenGL: zielony w górę obrazu) z wysokości 0..1, wiersze od góry.
 * slopeX, slopeY: nachylenie powierzchni przy różnicy wysokości 1 między sąsiednimi punktami (głębokość / rozmiar punktu).
 */
export function normalsFromHeight(height, w, h, slopeX, slopeY) {
    const out = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const du = (height[y * w + wrap(x + 1, w)] - height[y * w + wrap(x - 1, w)]) / 2 * slopeX;
        const dv = (height[wrap(y - 1, h) * w + x] - height[wrap(y + 1, h) * w + x]) / 2 * slopeY;
        const length = Math.hypot(du, dv, 1);
        out.set([127.5 - du / length * 127.5, 127.5 - dv / length * 127.5, 127.5 + 127.5 / length, 255], (y * w + x) * 4);
    }
    return out;
}

/** Gładki szum 0..1, powtarzalny i bez szwów: cells wartości losowych na bok kafla, między nimi płynne przejście. */
export function smoothNoise(w, h, cells, seed = 1) {
    let state = seed * 2654435761 % 2147483647 || 1;
    const grid = Float32Array.from({ length: cells * cells }, () => (state = (state * 16807) % 2147483647) / 2147483647);
    const ease = t => t * t * (3 - 2 * t), out = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const gx = x / w * cells, gy = y / h * cells, x0 = Math.floor(gx), y0 = Math.floor(gy), tx = ease(gx - x0), ty = ease(gy - y0);
        const value = (i, j) => grid[wrap(j, cells) * cells + wrap(i, cells)];
        const top = value(x0, y0) * (1 - tx) + value(x0 + 1, y0) * tx, bottom = value(x0, y0 + 1) * (1 - tx) + value(x0 + 1, y0 + 1) * tx;
        out[y * w + x] = top * (1 - ty) + bottom * ty;
    }
    return out;
}
