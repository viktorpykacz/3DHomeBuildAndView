// Kostka widoku: ściany i pola kostki, kamera po kliknięciu, napisy stron i pierścień z północą.
// Czyste funkcje (tests/view-cube.test.mjs); rysowana jest w HTML i CSS 3D, więc nie obciąża sceny.
// Kostka stoi równolegle do osi domu (X w prawo, Y w górę, Z do patrzącego od frontu), północ pokazuje pierścień.

/** Obrót ściany w CSS (stopnie), po którym odsuwa się ją od środka o pół boku. Spodu nie ma, bo nie patrzy się spod ziemi. */
export const SIDES_OF_CUBE = {
    FRONT: { rx: 0, ry: 0 }, RIGHT: { rx: 0, ry: 90 }, BACK: { rx: 0, ry: 180 }, LEFT: { rx: 0, ry: -90 }, TOP: { rx: 90, ry: 0 }
};

const AT = {
    FRONT: (c, r) => [c, -r, 1], RIGHT: (c, r) => [1, -r, -c], BACK: (c, r) => [-c, -r, -1], LEFT: (c, r) => [-1, -r, c], TOP: (c, r) => [c, 1, r]
};

/** Dziewięć pól ściany: środek, krawędzie i narożniki, z kierunkiem, z którego się potem patrzy. */
export const cubeCells = face => [-1, 0, 1].flatMap(row => [-1, 0, 1].map(col => ({ col, row, dir: AT[face](col, row) })));

const LOWEST = 0.2, HIGHEST = 1.48; // te same granice, co przy obracaniu myszą

/** Kamera patrząca z kierunku dir = [x, y, z]. */
export function cubeView([x, y, z]) {
    const flat = Math.hypot(x, z);
    if (!flat) return { yaw: 0, pitch: HIGHEST };
    return { yaw: Math.atan2(x, z), pitch: Math.min(HIGHEST, Math.max(LOWEST, Math.atan2(y, flat))) };
}

const POINTS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
const BEARING = { BACK: 0, RIGHT: 90, FRONT: 180, LEFT: 270 }; // strona domu od góry rzutu, w prawo

/** Napisy na bokach: strony świata przy ustawionej północy (stopnie w prawo od góry rzutu), inaczej strony domu. */
export function sideLabels(north) {
    if (north == null) return { FRONT: 'Przód', RIGHT: 'Prawo', BACK: 'Tył', LEFT: 'Lewo' };
    return Object.fromEntries(['FRONT', 'RIGHT', 'BACK', 'LEFT'].map(side => [side, POINTS[((Math.round((BEARING[side] - north) / 45) % 8) + 8) % 8]]));
}

/** Obrót płaskiego pierścienia w stopniach: na rzucie (look = null) góra to góra rzutu, z boku kierunek patrzenia {x, z}. */
export const ringTurn = (north, look) => north - (look ? Math.atan2(look.x, -look.z) * 180 / Math.PI : 0);

/** Kąt równoważny `to`, do którego z `from` jest najbliżej. */
export const turnTo = (from, to) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from));
