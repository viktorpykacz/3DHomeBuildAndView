// Strony elewacji domu i kamery narożnych widoków 3D do wydruku.
// Czyste funkcje bez DOM i Three.js (testy: tests/elevation.test.mjs).

const RAD = Math.PI / 180;

export const SIDES = [
    'północna', 'północno-wschodnia', 'wschodnia', 'południowo-wschodnia',
    'południowa', 'południowo-zachodnia', 'zachodnia', 'północno-zachodnia'
];

export const FROM_SIDES = [
    'północy', 'północnego wschodu', 'wschodu', 'południowego wschodu',
    'południa', 'południowego zachodu', 'zachodu', 'północnego zachodu'
];

/** Indeks 0–7 najbliższego z ośmiu kierunków świata dla wektora { x, z } na rzucie. */
export function compassIndex({ x, z }, north = 0) {
    const azimuth = (((Math.atan2(x, -z) / RAD - north) % 360) + 360) % 360;
    return Math.round(azimuth / 45) % 8;
}

/** Cztery linie elewacji wokół obrysu domu { x0, x1, z0, z1 }, odsunięte o margin przed ściany. */
export function elevationSides({ x0, x1, z0, z1 }, north = null, margin = 1) {
    const sides = [
        ['FRONT', { x: 0, z: 1 }, 'przednia', { x: x0, z: z1 + margin }, { x: x1, z: z1 + margin }],
        ['RIGHT', { x: 1, z: 0 }, 'prawa', { x: x1 + margin, z: z1 }, { x: x1 + margin, z: z0 }],
        ['BACK', { x: 0, z: -1 }, 'tylna', { x: x1, z: z0 - margin }, { x: x0, z: z0 - margin }],
        ['LEFT', { x: -1, z: 0 }, 'lewa', { x: x0 - margin, z: z0 }, { x: x0 - margin, z: z1 }]
    ];
    return sides.map(([id, normal, fallback, a, b]) => {
        const title = `Elewacja ${north == null ? fallback : SIDES[compassIndex(normal, north)]}`;
        return { id, normal, title, file: title.toLowerCase(), section: { a, b } };
    });
}

/** Cztery kamery perspektywiczne z narożników, dobrane dokładnie do 8 narożników prostopadłościanu domu. */
export function cornerViews({ x0, x1, z0, z1 }, { y0, y1, north = null, fov = 35, aspect = 1.4, pitch = 22, margin = 1.1 }) {
    const target = { x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: (z0 + z1) / 2 };
    const offsets = [x0, x1].flatMap(x => [y0, y1].flatMap(y => [z0, z1].map(z => ({ x: x - target.x, y: y - target.y, z: z - target.z }))));
    const sinP = Math.sin(pitch * RAD), cosP = Math.cos(pitch * RAD);
    const tanY = Math.tan(fov * RAD / 2) / margin, tanX = tanY * aspect;
    const views = [
        ['FRONT_LEFT', -1, 1, 'Widok z przodu z lewej'],
        ['FRONT_RIGHT', 1, 1, 'Widok z przodu z prawej'],
        ['BACK_RIGHT', 1, -1, 'Widok z tyłu z prawej'],
        ['BACK_LEFT', -1, -1, 'Widok z tyłu z lewej']
    ];
    return views.map(([id, sx, sz, fallback]) => {
        const hx = sx * Math.SQRT1_2, hz = sz * Math.SQRT1_2;
        const out = { x: hx * cosP, y: sinP, z: hz * cosP };
        const right = { x: hz, y: 0, z: -hx };
        const up = { x: -hx * sinP, y: cosP, z: -hz * sinP };
        const forward = { x: -out.x, y: -out.y, z: -out.z };
        const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
        const distance = Math.max(...offsets.map(d => Math.max(Math.abs(dot(d, right)) / tanX, Math.abs(dot(d, up)) / tanY) - dot(d, forward))) || 1;
        const position = { x: target.x + out.x * distance, y: target.y + out.y * distance, z: target.z + out.z * distance };
        const title = north == null ? fallback : `Widok od ${FROM_SIDES[compassIndex({ x: sx, z: sz }, north)]}`;
        return { id, title, position, target: { ...target }, fov, aspect };
    });
}
