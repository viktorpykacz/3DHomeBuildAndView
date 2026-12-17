// Katalog wyposażenia ogrodu i działki oraz ich modele złożone z prostych brył.
// Moduł bez zależności (DOM, Three.js), testy: node --test "tests/*.test.mjs"
//
// Układ lokalny elementu: początek w środku tylnej krawędzi na ziemi, x w szerokość (-w/2..w/2),
// y w górę (0..h; dla sunk: -h+0.1..0.1), z od tyłu do przodu (0..d).

const JACUZZI_SERVICE = { front: 0.9, back: 0.6, left: 0.6, right: 0.6 };
const SAUNA_SERVICE = { front: 1.0, back: 0.5, left: 0.5, right: 0.5 };
const COOK_SERVICE = { front: 1.0, back: 0, left: 0, right: 0 };
const CAR_SERVICE = { front: 0.5, back: 0.5, left: 0.8, right: 0.8 };

const item = (group, name, x, y, z, extra = {}) => ({
    group, name, size: { x, y, z }, sunk: false, solid: false, service: null, ...extra
});

export const GARDEN_GROUPS = {
    WATER: 'Woda i sauna',
    REST: 'Wypoczynek',
    COOK: 'Gotowanie',
    BUILD: 'Budynki ogrodowe',
    KIDS: 'Dla dzieci',
    UTIL: 'Gospodarcze',
    CAR: 'Samochód'
};

/** id → opis wyposażenia ogrodu w katalogu aplikacji. */
export const GARDEN = {
    jacuzzi_stand: item('WATER', 'Jacuzzi stojące', 2.2, 0.9, 2.2, { solid: true, service: JACUZZI_SERVICE }),
    jacuzzi_sunk: item('WATER', 'Jacuzzi zagłębione', 2.2, 0.9, 2.2, { sunk: true, service: JACUZZI_SERVICE }),
    sauna_barrel: item('WATER', 'Sauna beczka', 2.0, 2.1, 2.4, { solid: true, service: SAUNA_SERVICE }),
    sauna_cabin: item('WATER', 'Sauna domek', 2.4, 2.4, 2.0, { solid: true, service: SAUNA_SERVICE }),

    lounge_set: item('REST', 'Zestaw wypoczynkowy', 2.6, 0.8, 2.2),
    garden_table: item('REST', 'Stół ogrodowy z 6 krzesłami', 2.0, 0.9, 2.2),
    lounger: item('REST', 'Leżak', 0.7, 0.9, 1.9),
    parasol: item('REST', 'Parasol', 3.0, 2.5, 3.0),
    fire_pit: item('REST', 'Palenisko', 1.0, 0.4, 1.0),

    swing: item('KIDS', 'Huśtawka', 2.4, 2.0, 1.6),
    sandbox: item('KIDS', 'Piaskownica', 1.5, 0.3, 1.5),

    grill: item('COOK', 'Grill', 1.3, 1.2, 0.6, { service: COOK_SERVICE }),
    outdoor_kitchen: item('COOK', 'Kuchnia ogrodowa', 2.4, 0.95, 0.7, { service: COOK_SERVICE }),

    gazebo: item('BUILD', 'Altana', 3.0, 2.6, 3.0, { solid: true }),
    carport: item('BUILD', 'Wiata na samochód', 3.2, 2.5, 5.5, { solid: true }),
    tool_shed: item('BUILD', 'Domek narzędziowy', 2.0, 2.2, 1.6, { solid: true }),

    trash_bins: item('UTIL', 'Kosze na śmieci 3 szt.', 2.1, 1.1, 0.8),

    car: item('CAR', 'Samochód osobowy', 1.85, 1.5, 4.7, { solid: true, service: CAR_SERVICE })
};

/** Prostopadłościan: środek w x i z, spód na wysokości y. */
const box = (mat, x, y, z, w, h, d) => ({ shape: 'box', mat, x, y, z, w, h, d });
/** Walec pionowy o podstawie eliptycznej: rx i rz to promienie. */
const tube = (mat, x, y, z, rx, h, rz = rx) => ({ shape: 'tube', mat, x, y, z, w: rx * 2, h, d: rz * 2 });

const steps = (from, to, size) => {
    const n = Math.max(1, Math.round((to - from) / size)), step = (to - from) / n;
    return Array.from({ length: n }, (_, i) => ({ at: from + step * (i + 0.5), size: step }));
};

const legs = (mat, w, d, h, inset = 0.05, size = 0.05, z0 = 0) => [-1, 1].flatMap(sx =>
    [z0 + inset, z0 + d - inset].map(z => box(mat, sx * (w / 2 - inset), 0, z, size, h, size))
);

/** Wanna jacuzzi z drewnianą obudową, siedziskami i taflą wody (glass). */
function jacuzzi(w, h, d, y0 = 0) {
    const baseH = 0.06, rimH = 0.05, wallT = Math.min(0.10, w * 0.12, d * 0.12);
    const rimW = Math.min(0.14, w * 0.18, d * 0.18), bodyH = Math.max(0.1, h - baseH - rimH);
    const seatW = Math.min(0.36, (w - 2 * wallT) * 0.28, (d - 2 * wallT) * 0.28), seatH = bodyH * 0.44;
    return [
        box('dark', 0, y0, d / 2, w, baseH, d),
        box('wood', 0, y0 + baseH, wallT / 2, w, bodyH, wallT),
        box('wood', 0, y0 + baseH, d - wallT / 2, w, bodyH, wallT),
        box('wood', -w / 2 + wallT / 2, y0 + baseH, d / 2, wallT, bodyH, d - 2 * wallT),
        box('wood', w / 2 - wallT / 2, y0 + baseH, d / 2, wallT, bodyH, d - 2 * wallT),
        box('white', 0, y0 + h - rimH, rimW / 2, w, rimH, rimW),
        box('white', 0, y0 + h - rimH, d - rimW / 2, w, rimH, rimW),
        box('white', -w / 2 + rimW / 2, y0 + h - rimH, d / 2, rimW, rimH, d - 2 * rimW),
        box('white', w / 2 - rimW / 2, y0 + h - rimH, d / 2, rimW, rimH, d - 2 * rimW),
        box('ceramic', 0, y0 + baseH, d / 2, w - 2 * wallT, 0.06, d - 2 * wallT),
        box('ceramic', 0, y0 + baseH + 0.06, wallT + seatW / 2, w - 2 * wallT, seatH, seatW),
        ...[-1, 1].map(s => box('ceramic', s * (w / 2 - wallT - seatW / 2), y0 + baseH + 0.06, (d + seatW) / 2, seatW, seatH, d - 2 * wallT - seatW)),
        box('glass', 0, y0 + h - rimH - 0.07, d / 2, w - 2 * wallT, 0.05, d - 2 * wallT),
        ...[-1, 1].map(s => box('dark', s * w * 0.22, y0 + h - rimH + 0.005, rimW + 0.025, Math.min(0.26, w * 0.2), rimH - 0.005, 0.05)),
        box('inox', 0, y0 + h - rimH + 0.005, d - rimW - 0.02, Math.min(0.22, w * 0.2), rimH - 0.005, 0.04)
    ];
}

/** Pojedynczy mebel siedziskowy (sofa lub fotel) w zestawie ogrodowym: dir to strona oparcia. */
function gardenSeat(cx, cz, sw, sh, sd, dir) {
    const legH = 0.14, deckH = 0.05, seatH = 0.10, backT = 0.12, armT = 0.07;
    const lowY = legH + deckH + seatH, backH = Math.max(0.1, sh - lowY);
    const legPts = [-1, 1].flatMap(sx => [-1, 1].map(sz =>
        box('metal', cx + sx * (sw / 2 - 0.025), 0, cz + sz * (sd / 2 - 0.025), 0.04, legH, 0.04)
    ));
    const base = [
        ...legPts,
        box('wood', cx, legH, cz, sw, deckH, sd),
        box('linen', cx, legH + deckH, cz, sw - 0.02, seatH, sd - 0.02)
    ];
    if (dir === 'back') {
        return [
            ...base,
            box('wood', cx, lowY, cz - sd / 2 + backT / 2, sw, backH, backT),
            box('fabric', cx, lowY, cz - sd / 2 + backT + 0.04, sw - 2 * armT - 0.02, backH * 0.85, 0.08),
            ...[-1, 1].map(s => box('wood', cx + s * (sw / 2 - armT / 2), lowY, cz + backT / 2, armT, backH * 0.45, sd - backT))
        ];
    }
    const sx = dir === 'left' ? -1 : 1;
    return [
        ...base,
        box('wood', cx + sx * (sw / 2 - backT / 2), lowY, cz, backT, backH, sd),
        box('fabric', cx + sx * (sw / 2 - backT - 0.04), lowY, cz, 0.08, backH * 0.85, sd - 2 * armT - 0.02),
        ...[-1, 1].map(sz => box('wood', cx - sx * backT / 2, lowY, cz + sz * (sd / 2 - armT / 2), sw - backT, backH * 0.45, armT))
    ];
}

const MODELS = {
    jacuzzi_stand: (w, h, d) => jacuzzi(w, h, d, 0),
    jacuzzi_sunk: (w, h, d) => jacuzzi(w, h, d, -h + 0.1),

    sauna_barrel: (w, h, d) => {
        const bands = 15, bandT = 0.012, endT = 0.05, doorOut = 0.01, staveD = d - doorOut - 2 * endT;
        const ryOut = (h - 0.08) / 2, cy = 0.08 + ryOut, rxOut = w / 2;
        const rx = rxOut - bandT, ry = ryOut - bandT, bandH = (2 * ry) / bands;
        const staveZ = endT + staveD / 2, frontZ = d - doorOut - endT / 2;
        const doorW = Math.min(0.68, w * 0.40), dy = cy - ry + bandH, doorH = Math.min(1.62, bandH * 12);
        const frame = 0.05, doorT = endT + doorOut, doorZ = d - doorT / 2;
        const ring = i => {
            const u = -1 + (2 * i + 1) / bands;
            return { y0: cy - ry + i * bandH, bw: 2 * rx * Math.sqrt(1 - u * u) };
        };
        const staves = Array.from({ length: bands }, (_, i) => {
            const { y0, bw } = ring(i);
            return box('wood', 0, y0, staveZ, bw, bandH, staveD);
        });
        const backWall = Array.from({ length: bands }, (_, i) => {
            const { y0, bw } = ring(i);
            return box('front', 0, y0, endT / 2, bw, bandH, endT);
        });
        const frontWall = Array.from({ length: bands }, (_, i) => {
            const { y0, bw } = ring(i), y1 = y0 + bandH;
            if (y1 <= dy + 1e-6 || y0 >= dy + doorH - 1e-6) return [box('front', 0, y0, frontZ, bw, bandH, endT)];
            const sideW = (bw - doorW) / 2;
            const sides = sideW > 0.002 ? [-1, 1].map(sx => box('front', sx * (doorW / 2 + sideW / 2), y0, frontZ, sideW, bandH, endT)) : [];
            const topH = y1 - (dy + doorH);
            const lintel = topH > 0.002 ? [box('front', 0, dy + doorH, frontZ, Math.min(bw, doorW), topH, endT)] : [];
            return [...sides, ...lintel];
        }).flat();
        const hoopZs = [Math.min(0.22, d * 0.14), (d - doorOut) / 2, d - doorOut - Math.min(0.22, d * 0.14)];
        const hoops = hoopZs.flatMap(hz => Array.from({ length: bands }, (_, i) => {
            const u = -1 + (2 * i + 1) / bands, k = Math.sqrt(1 - u * u);
            return box('metal', 0, cy - ryOut + (2 * ryOut * i) / bands, hz, 2 * rxOut * k, (2 * ryOut) / bands, 0.05);
        }));
        const legOff = Math.min(0.30, d * 0.18);
        return [
            box('wood', 0, 0, legOff, w * 0.86, 0.14, 0.14),
            box('wood', 0, 0, d - doorOut - legOff, w * 0.86, 0.14, 0.14),
            ...backWall,
            ...staves,
            ...frontWall,
            ...hoops,
            box('dark', -doorW / 2 + frame / 2, dy, doorZ, frame, doorH, doorT),
            box('dark', doorW / 2 - frame / 2, dy, doorZ, frame, doorH, doorT),
            box('dark', 0, dy + doorH - frame, doorZ, doorW - 2 * frame, frame, doorT),
            box('dark', 0, dy, doorZ, doorW - 2 * frame, frame * 0.6, doorT),
            box('glass', 0, dy + frame * 0.6, frontZ, doorW - 2 * frame, doorH - frame * 1.6, 0.014),
            box('wood', doorW * 0.28, dy + doorH * 0.48, d - 0.004, 0.03, 0.16, 0.008),
            tube('inox', 0, h - 0.26, Math.min(0.22, d * 0.14), 0.055, 0.26)
        ];
    },

    sauna_cabin: (w, h, d) => {
        const overhang = 0.05, wallT = 0.08, baseH = 0.08, floorH = 0.04, roofH = 0.12;
        const cw = w - 2 * overhang, cd = d - 2 * overhang, wallY = baseH + floorH, wallH = h - wallY - roofH;
        const inW = cw - 2 * wallT, solidW = inW * 0.28, glassW = inW - solidW;
        const bench1Y = Math.min(0.45, wallY + wallH * 0.22), bench2Y = Math.min(0.85, wallY + wallH * 0.44);
        const benchD = Math.min(0.45, (cd - 2 * wallT) * 0.34);
        return [
            box('dark', 0, 0, d / 2, cw, baseH, cd),
            box('wood', 0, baseH, d / 2, cw, floorH, cd),
            box('wood', 0, wallY, overhang + wallT / 2, cw, wallH, wallT),
            ...[-1, 1].map(s => box('wood', s * (cw / 2 - wallT / 2), wallY, d / 2, wallT, wallH, cd - 2 * wallT)),
            box('wood', -inW / 2 + solidW / 2, wallY, d - overhang - wallT / 2, solidW, wallH, wallT),
            box('wood', inW / 2 - glassW / 2, wallY + wallH - 0.06, d - overhang - wallT / 2, glassW, 0.06, wallT),
            box('glass', inW / 2 - glassW / 2, wallY, d - overhang - wallT / 2, glassW, wallH - 0.06, 0.02),
            box('dark', -inW / 2 + solidW + glassW * 0.48, wallY, d - overhang - wallT / 2, 0.03, wallH - 0.06, 0.04),
            box('wood', 0, bench2Y, overhang + wallT + benchD / 2, inW, 0.05, benchD),
            box('wood', 0, bench1Y, overhang + wallT + benchD * 1.35, inW, 0.05, benchD * 0.8),
            box('dark', -inW / 2 + 0.20, wallY, d - overhang - wallT - 0.20, 0.30, Math.min(0.55, wallH * 0.35), 0.28),
            box('ceramic', -inW / 2 + 0.20, wallY + Math.min(0.55, wallH * 0.35), d - overhang - wallT - 0.20, 0.24, 0.04, 0.22),
            box('dark', 0, h - roofH, d / 2, w, roofH, d)
        ];
    },

    lounge_set: (w, h, d) => {
        const seatD = Math.min(0.72, d * 0.34, w * 0.28), chairW = Math.min(0.82, d - seatD - 0.12);
        const sofaW = w * 0.74, tableW = Math.max(0.4, w - 2 * seatD - 0.24), tableD = Math.min(0.60, chairW * 0.76);
        const tableH = Math.min(0.40, h * 0.52), tableZ = d - chairW / 2;
        return [
            ...gardenSeat(0, seatD / 2, sofaW, h, seatD, 'back'),
            ...gardenSeat(-w / 2 + seatD / 2, d - chairW / 2, seatD, h, chairW, 'left'),
            ...gardenSeat(w / 2 - seatD / 2, d - chairW / 2, seatD, h, chairW, 'right'),
            box('wood', 0, tableH - 0.03, tableZ, tableW, 0.03, tableD),
            ...legs('metal', tableW, tableD, tableH - 0.03, 0.04, 0.035, tableZ - tableD / 2)
        ];
    },

    garden_table: (w, h, d) => {
        const tableW = w * 0.52, tableH = Math.min(0.76, h * 0.84), chairD = Math.min(0.48, w * 0.26);
        const seatY = Math.min(0.44, tableH - 0.22), slots = steps(0.08, d - 0.08, (d - 0.16) / 3);
        const chairW = Math.min(0.46, slots[0].size - 0.06);
        const chairs = [-1, 1].flatMap(sx => slots.flatMap(({ at }) => {
            const cx = sx * (w / 2 - chairD / 2), backX = sx * (w / 2 - 0.02);
            return [
                ...[-1, 1].flatMap(lx => [-1, 1].map(lz =>
                    box('metal', cx + lx * (chairD / 2 - 0.02), 0, at + lz * (chairW / 2 - 0.02), 0.03, seatY, 0.03)
                )),
                box('wood', cx, seatY, at, chairD, 0.04, chairW),
                box('wood', backX, seatY + 0.04, at, 0.04, h - seatY - 0.04, chairW)
            ];
        }));
        return [
            box('wood', 0, tableH - 0.04, d / 2, tableW, 0.04, d),
            ...legs('metal', tableW, d, tableH - 0.04, 0.06, 0.06),
            ...chairs
        ];
    },

    lounger: (w, h, d) => {
        const rail = 0.04, bedY = Math.min(0.32, h * 0.36), backD = d * 0.34, rise = h - bedY - 0.05;
        return [
            ...[-1, 1].map(s => box('wood', s * (w / 2 - rail / 2), bedY - 0.04, d / 2, rail, 0.04, d)),
            ...[-1, 1].flatMap(s => [0.10, d - 0.10].map(z => box('wood', s * (w / 2 - rail / 2), 0, z, rail, bedY - 0.04, 0.06))),
            box('wood', 0, bedY - 0.02, (backD + d) / 2, w - 2 * rail, 0.02, d - backD),
            box('linen', 0, bedY, (backD + d) / 2, w - 0.02, 0.05, d - backD),
            box('linen', 0, bedY + 0.05, backD * 0.82, w - 0.02, rise * 0.34, backD * 0.36),
            box('linen', 0, bedY + 0.05 + rise * 0.33, backD * 0.49, w - 0.02, rise * 0.34, backD * 0.36),
            box('linen', 0, bedY + 0.05 + rise * 0.66, backD * 0.18, w - 0.02, rise * 0.34, backD * 0.36),
            box('fabric', 0, h - 0.09, backD * 0.16, w * 0.56, 0.06, 0.18)
        ];
    },

    parasol: (w, h, d) => {
        const baseW = Math.min(0.65, w * 0.25), baseD = Math.min(0.65, d * 0.25), rise = Math.min(0.38, h * 0.16);
        return [
            box('dark', 0, 0, d / 2, baseW, 0.05, baseD),
            tube('metal', 0, 0.05, d / 2, 0.03, h - 0.08),
            box('metal', 0, h - rise - 0.02, d / 2, w * 0.90, 0.02, 0.025),
            box('metal', 0, h - rise - 0.02, d / 2, 0.025, 0.02, d * 0.90),
            tube('linen', 0, h - rise, d / 2, w / 2, 0.04, d / 2),
            tube('linen', 0, h - rise * 0.72, d / 2, w * 0.37, rise * 0.30, d * 0.37),
            tube('linen', 0, h - rise * 0.44, d / 2, w * 0.23, rise * 0.30, d * 0.23),
            tube('linen', 0, h - rise * 0.18, d / 2, w * 0.10, rise * 0.15, d * 0.10),
            tube('metal', 0, h - 0.03, d / 2, 0.04, 0.03)
        ];
    },

    fire_pit: (w, h, d) => {
        const bowlY = Math.min(0.10, h * 0.28), fireH = 0.04, bowlH = h - bowlY - fireH;
        return [
            box('metal', 0, 0, d / 2, w * 0.64, bowlY, 0.05),
            box('metal', 0, 0, d / 2, 0.05, bowlY, d * 0.64),
            tube('dark', 0, bowlY, d / 2, w * 0.34, bowlH * 0.42, d * 0.34),
            tube('dark', 0, bowlY + bowlH * 0.40, d / 2, w / 2, bowlH * 0.60, d / 2),
            box('wood', 0, h - fireH, d / 2, w * 0.46, 0.032, 0.07),
            box('wood', 0, h - fireH, d / 2, 0.07, 0.032, d * 0.46),
            box('glow', 0, h - fireH, d / 2, w * 0.22, fireH, d * 0.22)
        ];
    },

    swing: (w, h, d) => {
        const post = 0.08, beamH = 0.09, n = 5, legH = (h - beamH) / n, segD = (d / 2) / n + 0.04;
        const frames = [-1, 1].flatMap(sx => {
            const px = sx * (w / 2 - post / 2);
            const sides = Array.from({ length: n - 1 }, (_, i) => {
                const t = i / (n - 1), zOff = t * (d / 2 - segD / 2) + segD / 2;
                return [box('wood', px, i * legH, zOff, post, legH, segD), box('wood', px, i * legH, d - zOff, post, legH, segD)];
            }).flat();
            const braceD = Math.max(0.1, d - 2 * (0.5 * (d / 2 - segD / 2) + segD));
            return [...sides, box('wood', px, (n - 1) * legH, d / 2, post, legH, segD * 1.2), box('wood', px, 2 * legH, d / 2, post, 0.06, braceD)];
        });
        const seatY = Math.min(0.46, h * 0.25), seatW = Math.min(0.42, w * 0.22), seatD = Math.min(0.24, d * 0.20);
        const seats = [-1, 1].flatMap(sx => {
            const cx = sx * w * 0.22;
            return [
                box('front', cx, seatY, d / 2, seatW, 0.035, seatD),
                ...[-1, 1].map(cs => box('metal', cx + cs * (seatW / 2 - 0.02), seatY + 0.035, d / 2, 0.015, h - beamH - seatY - 0.035, 0.015))
            ];
        });
        return [...frames, box('wood', 0, h - beamH, d / 2, w, beamH, 0.10), ...seats];
    },

    sandbox: (w, h, d) => {
        const wallT = 0.04, seatH = 0.03, seatW = Math.min(0.14, w * 0.18, d * 0.18), wallH = Math.max(0.05, h - seatH);
        return [
            box('wood', 0, 0, wallT / 2, w, wallH, wallT),
            box('wood', 0, 0, d - wallT / 2, w, wallH, wallT),
            box('wood', -w / 2 + wallT / 2, 0, d / 2, wallT, wallH, d - 2 * wallT),
            box('wood', w / 2 - wallT / 2, 0, d / 2, wallT, wallH, d - 2 * wallT),
            box('wood', 0, wallH, seatW / 2, w, seatH, seatW),
            box('wood', 0, wallH, d - seatW / 2, w, seatH, seatW),
            box('wood', -w / 2 + seatW / 2, wallH, d / 2, seatW, seatH, d - 2 * seatW),
            box('wood', w / 2 - seatW / 2, wallH, d / 2, seatW, seatH, d - 2 * seatW),
            box('linen', 0, 0, d / 2, w - 2 * wallT, h * 0.65, d - 2 * wallT)
        ];
    },

    grill: (w, h, d) => {
        const bodyW = w * 0.56, shelfW = (w - bodyW) / 2, workY = h * 0.72, hoodH = h - workY, legH = 0.08;
        const bodyD = d - 0.03;
        return [
            ...[-1, 1].flatMap(sx => [0.04, bodyD - 0.04].map(z => box('dark', sx * (bodyW / 2 - 0.03), 0, z, 0.04, legH, 0.04))),
            box('dark', 0, legH, bodyD / 2, bodyW, workY - legH, bodyD - 0.02),
            ...[-1, 1].map(sx => box('inox', sx * (bodyW / 4), legH + 0.02, bodyD - 0.005, bodyW / 2 - 0.015, workY - legH - 0.14, 0.02)),
            box('inox', 0, workY - 0.11, d - 0.015, bodyW, 0.10, 0.03),
            ...[-1, 1].map(sx => box('inox', sx * (bodyW / 2 + shelfW / 2), workY - 0.035, bodyD / 2, shelfW, 0.035, bodyD * 0.88)),
            box('dark', 0, workY, bodyD * 0.46, bodyW, hoodH * 0.58, bodyD * 0.92),
            box('dark', 0, workY + hoodH * 0.58, bodyD * 0.44, bodyW - 0.04, hoodH * 0.42, bodyD * 0.74),
            box('inox', 0, workY + hoodH * 0.32, d - 0.012, bodyW * 0.65, 0.025, 0.024)
        ];
    },

    outdoor_kitchen: (w, h, d) => {
        const plinth = 0.08, topH = 0.04, addonH = 0.05, cabH = Math.max(0.2, h - plinth - topH - addonH), t = 0.02;
        const fronts = steps(-w / 2, w / 2, 0.6).map(({ at, size }) =>
            box('inox', at, plinth + 0.004, d - t / 2, size - 0.008, cabH - 0.008, t)
        );
        return [
            box('dark', 0, 0, (d - 0.04) / 2, w - 0.02, plinth, d - 0.04),
            box('dark', 0, plinth, (d - t) / 2, w, cabH, d - t),
            ...fronts,
            box('ceramic', 0, plinth + cabH, d / 2, w, topH, d),
            box('inox', -w * 0.22, h - addonH, d * 0.50, Math.min(0.72, w * 0.34), addonH, d * 0.74),
            box('dark', -w * 0.22, h - 0.008, d * 0.50, Math.min(0.64, w * 0.30), 0.008, d * 0.64),
            box('dark', w * 0.24, h - addonH - 0.002, d * 0.54, Math.min(0.48, w * 0.22), 0.006, d * 0.56),
            box('inox', w * 0.24, h - addonH, d * 0.16, 0.03, addonH, 0.03),
            box('inox', w * 0.24, h - 0.018, d * 0.16 + 0.06, 0.025, 0.018, 0.14)
        ];
    },

    gazebo: (w, h, d) => {
        const post = 0.14, overhang = 0.06, roofH = 0.14, postH = h - roofH, railY = Math.min(0.95, h * 0.38);
        const px = w / 2 - overhang - post / 2, z0 = overhang + post / 2, z1 = d - overhang - post / 2;
        return [
            ...[-1, 1].flatMap(sx => [z0, z1].flatMap(z => [
                box('dark', sx * px, 0, z, post + 0.02, 0.04, post + 0.02),
                box('wood', sx * px, 0.04, z, post, postH - 0.04, post)
            ])),
            box('wood', 0, postH - 0.10, z0, 2 * px - post, 0.10, 0.08),
            box('wood', 0, postH - 0.10, z1, 2 * px - post, 0.10, 0.08),
            ...[-1, 1].map(sx => box('wood', sx * px, postH - 0.10, d / 2, 0.08, 0.10, z1 - z0 - post)),
            box('wood', 0, railY - 0.05, z0, 2 * px - post, 0.05, 0.05),
            box('wood', 0, railY * 0.5, z0, 2 * px - post, 0.04, 0.04),
            ...[-1, 1].flatMap(sx => [
                box('wood', sx * px, railY - 0.05, d / 2, 0.05, 0.05, z1 - z0 - post),
                box('wood', sx * px, railY * 0.5, d / 2, 0.04, 0.04, z1 - z0 - post)
            ]),
            box('dark', 0, h - roofH, d / 2, w, roofH * 0.65, d),
            box('wood', 0, h - roofH * 0.35, d / 2, w - 0.04, roofH * 0.35, d - 0.04)
        ];
    },

    carport: (w, h, d) => {
        const post = 0.12, overhang = 0.08, roofH = 0.12, beamH = 0.14, postH = h - roofH;
        const px = w / 2 - overhang - post / 2, postZs = [0.25, d / 2, d - 0.25];
        return [
            ...[-1, 1].flatMap(sx => postZs.map(z => box('dark', sx * px, 0, z, post, postH, post))),
            ...[-1, 1].map(sx => box('dark', sx * px, postH - beamH, d / 2, 0.10, beamH, d - 0.16)),
            ...steps(0.25, d - 0.25, 0.9).map(({ at }) => box('wood', 0, postH - 0.10, at, 2 * px - post, 0.10, 0.06)),
            box('dark', 0, h - roofH, d / 2, w, roofH, d)
        ];
    },

    tool_shed: (w, h, d) => {
        const overhang = 0.04, baseH = 0.06, eaveH = 0.08, ridgeH = Math.min(0.20, h * 0.11);
        const bodyH = h - baseH - eaveH - ridgeH, cw = w - 2 * overhang, cd = d - 2 * overhang;
        const doorW = Math.min(1.10, cw * 0.60), doorH = Math.min(1.75, bodyH * 0.88);
        return [
            box('dark', 0, 0, d / 2, cw, baseH, cd),
            box('wood', 0, baseH, (d - 0.02) / 2, cw, bodyH, cd - 0.02),
            ...[-1, 1].map(sx => box('front', sx * (doorW / 4 + 0.004), baseH + 0.02, d - overhang - 0.01, doorW / 2 - 0.008, doorH, 0.02)),
            ...[-1, 1].map(sx => box('inox', sx * 0.04, baseH + doorH * 0.52, d - overhang + 0.005, 0.02, 0.10, 0.015)),
            box('glass', cw / 2 + 0.005, baseH + bodyH * 0.62, d * 0.45, 0.01, Math.min(0.32, bodyH * 0.2), Math.min(0.55, cd * 0.36)),
            box('dark', 0, h - eaveH - ridgeH, d / 2, w, eaveH, d),
            box('dark', 0, h - ridgeH, d / 2, w * 0.72, ridgeH * 0.35, d),
            box('dark', 0, h - ridgeH * 0.65, d / 2, w * 0.44, ridgeH * 0.35, d),
            box('dark', 0, h - ridgeH * 0.30, d / 2, w * 0.18, ridgeH * 0.30, d)
        ];
    },

    trash_bins: (w, h, d) => {
        const gap = Math.min(0.08, w * 0.04), binW = (w - 2 * gap) / 3, lidH = 0.07, wheelD = Math.min(0.20, d * 0.28, h * 0.22);
        const lids = ['dark', 'metal', 'front'];
        return [0, 1, 2].flatMap(i => {
            const cx = -w / 2 + binW / 2 + i * (binW + gap);
            return [
                ...[-1, 1].map(sx => box('dark', cx + sx * (binW / 2 - 0.025), 0, 0.02 + wheelD / 2, 0.05, wheelD, wheelD)),
                box('dark', cx, 0, d - 0.12, binW * 0.72, 0.06, 0.12),
                box('dark', cx, 0.06, d / 2, binW - 0.04, h - lidH - 0.06, d - 0.08),
                box(lids[i], cx, h - lidH, d / 2, binW, lidH, d)
            ];
        });
    },

    car: (w, h, d) => {
        const wheelW = Math.min(0.20, w * 0.20), wheelD = Math.min(0.65, h * 0.55, d * 0.22);
        const clearY = Math.min(0.18, wheelD * 0.28), beltY = clearY + (h - clearY) * 0.52, roofT = 0.05;
        const bumpD = 0.08, bodyH = beltY - clearY, cabH = h - beltY - roofT;
        const wheels = [-1, 1].flatMap(sx => [d * 0.20, d * 0.80].flatMap(wz => [
            box('dark', sx * (w / 2 - wheelW / 2), 0, wz, wheelW, wheelD, wheelD),
            box('inox', sx * (w / 2 - 0.008), wheelD * 0.24, wz, 0.016, wheelD * 0.52, wheelD * 0.52)
        ]));
        return [
            ...wheels,
            box('dark', 0, clearY, bumpD / 2, w - 0.06, bodyH * 0.55, bumpD),
            box('metal', 0, clearY + bodyH * 0.55, bumpD / 2, w - 0.08, bodyH * 0.45, bumpD),
            box('dark', 0, clearY, d - bumpD / 2, w - 0.06, bodyH * 0.55, bumpD),
            box('metal', 0, clearY + bodyH * 0.55, d - bumpD / 2, w - 0.08, bodyH * 0.35, bumpD),
            ...[-1, 1].map(sx => box('glow', sx * w * 0.33, clearY + bodyH * 0.56, d - 0.01, w * 0.16, bodyH * 0.22, 0.02)),
            box('metal', 0, clearY, d / 2, w - 0.04, bodyH, d - 2 * bumpD),
            box('metal', 0, clearY + 0.06, d / 2, w, bodyH - 0.06, d - 0.24),
            box('glass', 0, beltY, d * 0.45, w * 0.84, cabH * 0.48, d * 0.54),
            box('glass', 0, beltY + cabH * 0.48, d * 0.43, w * 0.80, cabH * 0.52, d * 0.42),
            box('metal', 0, h - roofT, d * 0.42, w * 0.78, roofT, d * 0.36)
        ];
    }
};

/** Bryły modelu o podanym wymiarze albo null dla nieznanego id. */
export function gardenParts(id, size) {
    const def = GARDEN[id];
    if (!def || !MODELS[id]) return null;
    const { x: w, y: h, z: d } = size || def.size;
    return MODELS[id](w, h, d).filter(p => Math.min(p.w, p.h, p.d) > 0.0005);
}

/** Pas wolnego miejsca potrzebny do obsługi { front, back, left, right } w metrach albo null. */
export function serviceZone(id, size) {
    void size;
    const s = GARDEN[id]?.service;
    return s ? { ...s } : null;
}

// ---- Symbole na rzut ----

const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1], [x0, z0]];

const ellipse = (cx, cz, rx, rz = rx, n = 20) => {
    const pts = Array.from({ length: n }, (_, i) => {
        const a = (2 * Math.PI * i) / n;
        return [cx + rx * Math.cos(a), cz + rz * Math.sin(a)];
    });
    return [...pts, pts[0]];
};

const roundRect = (x0, z0, x1, z1, r, cornerSteps = 4) => {
    const cr = Math.min(r, (x1 - x0) * 0.45, (z1 - z0) * 0.45);
    const corners = [
        [x1 - cr, z1 - cr, 0],
        [x0 + cr, z1 - cr, Math.PI / 2],
        [x0 + cr, z0 + cr, Math.PI],
        [x1 - cr, z0 + cr, 1.5 * Math.PI]
    ];
    const pts = corners.flatMap(([cx, cz, a0]) => Array.from({ length: cornerSteps + 1 }, (_, i) => {
        const a = a0 + (Math.PI / 2) * (i / cornerSteps);
        return [cx + cr * Math.cos(a), cz + cr * Math.sin(a)];
    }));
    return [...pts, pts[0]];
};

function jacuzziSymbol(w, d) {
    const rim = Math.min(0.15, w * 0.10, d * 0.10);
    const x1 = w / 2 - rim, z0 = rim, z1 = d - rim;
    const s = Math.min(0.38, (w - 2 * rim) * 0.28, (d - 2 * rim) * 0.28);
    const seats = [-1, 1].flatMap(sx => [
        [[sx * x1, z0 + s], [sx * (x1 - s), z0 + s], [sx * (x1 - s), z0]],
        [[sx * x1, z1 - s], [sx * (x1 - s), z1 - s], [sx * (x1 - s), z1]]
    ]);
    return [rect(-w / 2, 0, w / 2, d), rect(-x1, z0, x1, z1), ...seats];
}

const SYMBOLS = {
    jacuzzi_stand: (w, d) => jacuzziSymbol(w, d),
    jacuzzi_sunk: (w, d) => jacuzziSymbol(w, d),

    sauna_barrel: (w, d) => {
        const off = Math.min(0.22, d * 0.15), doorW = Math.min(0.68, w * 0.40), out = Math.min(0.25, d * 0.15);
        return [
            rect(-w / 2, 0, w / 2, d),
            ...[off, d / 2, d - off].map(hz => [[-w / 2, hz], [w / 2, hz]]),
            [[-doorW / 2, d], [-doorW / 2 + Math.min(doorW * 0.75, out * 1.2), d + out]]
        ];
    },

    sauna_cabin: (w, d) => {
        const t = Math.min(0.09, w * 0.06, d * 0.06), inW = w - 2 * t;
        const gx0 = -w / 2 + t + inW * 0.28, gx1 = w / 2 - t;
        const ps = Math.min(0.32, inW * 0.22, (d - 2 * t) * 0.22), gap = Math.min(0.04, t * 0.5);
        const px0 = -w / 2 + t + gap, pz1 = d - t - gap;
        const benchD = Math.min(0.45, (d - 2 * t) * 0.34);
        const dx0 = (gx0 + gx1) / 2, out = Math.min(0.22, d * 0.14);
        return [
            rect(-w / 2, 0, w / 2, d),
            [[gx0, d], [gx0, d - t], [-w / 2 + t, d - t], [-w / 2 + t, t], [w / 2 - t, t], [w / 2 - t, d - t], [gx1, d - t], [gx1, d]],
            [[gx0, d - t * 0.35], [gx1, d - t * 0.35]],
            [[gx0, d - t * 0.65], [gx1, d - t * 0.65]],
            [[dx0, d], [Math.min(gx1, dx0 + out), d + out]],
            rect(px0, pz1 - ps, px0 + ps, pz1),
            ellipse(px0 + ps / 2, pz1 - ps / 2, ps * 0.30, ps * 0.30, 16),
            [[-w / 2 + t, t + benchD], [w / 2 - t, t + benchD]]
        ];
    },

    lounge_set: (w, d) => {
        const seatD = Math.min(0.72, d * 0.34, w * 0.28);
        const chairW = Math.min(0.82, d * 0.52, d - seatD - Math.min(0.12, d * 0.08));
        const sofaW = w * 0.74, backT = Math.min(0.12, seatD * 0.22);
        const tableW = Math.max(w * 0.16, Math.min(0.85, w - 2 * seatD - Math.min(0.24, w * 0.12)));
        const tableD = Math.min(0.60, chairW * 0.76), tableZ = d - chairW / 2;
        return [
            rect(-sofaW / 2, 0, sofaW / 2, seatD),
            [[-sofaW / 2, backT], [sofaW / 2, backT]],
            rect(-w / 2, d - chairW, -w / 2 + seatD, d),
            [[-w / 2 + backT, d - chairW], [-w / 2 + backT, d]],
            rect(w / 2 - seatD, d - chairW, w / 2, d),
            [[w / 2 - backT, d - chairW], [w / 2 - backT, d]],
            rect(-tableW / 2, tableZ - tableD / 2, tableW / 2, tableZ + tableD / 2)
        ];
    },

    garden_table: (w, d) => {
        const tableW = w * 0.52, chairD = Math.min(0.44, w * 0.21);
        const pad = Math.min(0.08, d * 0.05), slotH = (d - 2 * pad) / 3, chairW = Math.min(0.46, slotH * 0.84);
        const chairs = [-1, 1].flatMap(sx => [0, 1, 2].map(i => {
            const cz = pad + slotH * (i + 0.5), xA = sx * (w / 2), xB = sx * (w / 2 - chairD);
            return rect(Math.min(xA, xB), cz - chairW / 2, Math.max(xA, xB), cz + chairW / 2);
        }));
        return [rect(-tableW / 2, 0, tableW / 2, d), ...chairs];
    },

    lounger: (w, d) => {
        const backD = d * 0.34;
        return [
            rect(-w / 2, 0, w / 2, d),
            [[-w / 2, backD], [w / 2, backD]],
            rect(-w * 0.28, d * 0.05, w * 0.28, backD * 0.55)
        ];
    },

    parasol: (w, d) => [
        ellipse(0, d / 2, w / 2, d / 2, 16),
        ...Array.from({ length: 8 }, (_, i) => {
            const a = (i * Math.PI) / 4;
            return [[0, d / 2], [(w / 2) * Math.cos(a), d / 2 + (d / 2) * Math.sin(a)]];
        })
    ],

    fire_pit: (w, d) => [
        ellipse(0, d / 2, w / 2, d / 2, 20),
        ellipse(0, d / 2, w * 0.32, d * 0.32, 20)
    ],

    swing: (w, d) => {
        const beamD = Math.min(0.10, d * 0.08), seatW = Math.min(0.42, w * 0.20), seatD = Math.min(0.26, d * 0.22);
        return [
            rect(-w / 2, 0, w / 2, d),
            rect(-w / 2, d / 2 - beamD / 2, w / 2, d / 2 + beamD / 2),
            ...[-1, 1].map(sx => rect(sx * w * 0.22 - seatW / 2, d / 2 - seatD / 2, sx * w * 0.22 + seatW / 2, d / 2 + seatD / 2))
        ];
    },

    sandbox: (w, d) => {
        const seatW = Math.min(0.14, w * 0.14, d * 0.14), inX = w / 2 - seatW;
        const c = Math.min(0.22, inX * 0.36, (d - 2 * seatW) * 0.18);
        return [
            rect(-w / 2, 0, w / 2, d),
            rect(-inX, seatW, inX, d - seatW),
            [[-inX, seatW + c], [-inX + c, seatW]],
            [[inX, seatW + c], [inX - c, seatW]],
            [[-inX, d - seatW - c], [-inX + c, d - seatW]],
            [[inX, d - seatW - c], [inX - c, d - seatW]]
        ];
    },

    grill: (w, d) => {
        const bodyW = w * 0.56, r = Math.min(0.09, bodyW * 0.13, d * 0.15);
        return [
            rect(-w / 2, 0, w / 2, d),
            [[-bodyW / 2, 0], [-bodyW / 2, d]],
            [[bodyW / 2, 0], [bodyW / 2, d]],
            ...[-1, 1].flatMap(sx => [-1, 1].map(sz => ellipse(sx * bodyW * 0.23, d * (0.5 + sz * 0.22), r, r, 16)))
        ];
    },

    outdoor_kitchen: (w, d) => {
        const hobX = -w * 0.22, hobW = Math.min(0.72, w * 0.34), hobD = d * 0.68;
        const r = Math.min(0.09, hobW * 0.15, hobD * 0.16);
        const sinkX = w * 0.24, sinkW = Math.min(0.48, w * 0.22), sinkD = d * 0.56;
        return [
            rect(-w / 2, 0, w / 2, d),
            rect(hobX - hobW / 2, (d - hobD) / 2, hobX + hobW / 2, (d + hobD) / 2),
            ...[-1, 1].flatMap(sx => [-1, 1].map(sz => ellipse(hobX + sx * hobW * 0.24, d * 0.5 + sz * hobD * 0.23, r, r, 16))),
            rect(sinkX - sinkW / 2, d * 0.24, sinkX + sinkW / 2, d * 0.24 + sinkD),
            [[sinkX, d * 0.12], [sinkX, d * 0.32]]
        ];
    },

    gazebo: (w, d) => {
        const post = Math.min(0.14, w * 0.07, d * 0.07), off = Math.min(0.06, w * 0.03, d * 0.03);
        const px = w / 2 - off - post / 2, z0 = off + post / 2, z1 = d - off - post / 2;
        return [
            rect(-w / 2, 0, w / 2, d),
            [[-w / 2, 0], [w / 2, d]],
            [[-w / 2, d], [w / 2, 0]],
            ...[-1, 1].flatMap(sx => [z0, z1].map(cz => rect(sx * px - post / 2, cz - post / 2, sx * px + post / 2, cz + post / 2)))
        ];
    },

    carport: (w, d) => {
        const post = Math.min(0.12, w * 0.06, d * 0.05), off = Math.min(0.08, w * 0.04);
        const px = w / 2 - off - post / 2, zEnd = Math.min(0.25, d * 0.10);
        return [
            rect(-w / 2, 0, w / 2, d),
            [[-w / 2, 0], [w / 2, d]],
            [[-w / 2, d], [w / 2, 0]],
            ...[-1, 1].flatMap(sx => [zEnd, d / 2, d - zEnd].map(cz => rect(sx * px - post / 2, cz - post / 2, sx * px + post / 2, cz + post / 2)))
        ];
    },

    tool_shed: (w, d) => {
        const off = Math.min(0.05, w * 0.04, d * 0.04), post = Math.min(0.10, w * 0.07, d * 0.07);
        const px = w / 2 - off - post / 2, z0 = off + post / 2, z1 = d - off - post / 2;
        return [
            rect(-w / 2, 0, w / 2, d),
            [[-w / 2, 0], [w / 2, d]],
            [[-w / 2, d], [w / 2, 0]],
            rect(-w / 2 + off, off, w / 2 - off, d - off),
            ...[-1, 1].flatMap(sx => [z0, z1].map(cz => rect(sx * px - post / 2, cz - post / 2, sx * px + post / 2, cz + post / 2)))
        ];
    },

    trash_bins: (w, d) => {
        const gap = Math.min(0.08, w * 0.04), binW = (w - 2 * gap) / 3;
        return [0, 1, 2].map(i => {
            const x0 = -w / 2 + i * (binW + gap);
            return rect(x0, 0, x0 + binW, d);
        });
    },

    car: (w, d) => {
        const mirrorW = Math.min(0.045, w * 0.03), bx = w / 2 - mirrorW;
        const r = Math.min(0.28, bx * 0.34, d * 0.12), cw = bx * 0.84, rw = bx * 0.74;
        return [
            roundRect(-bx, 0, bx, d, r),
            [[-cw, d * 0.69], [0, d * 0.72], [cw, d * 0.69], [rw, d * 0.57], [-rw, d * 0.57], [-cw, d * 0.69]],
            [[-rw, d * 0.24], [rw, d * 0.24], [cw, d * 0.15], [0, d * 0.13], [-cw, d * 0.15], [-rw, d * 0.24]],
            [[-rw, d * 0.24], [-rw, d * 0.57]],
            [[rw, d * 0.24], [rw, d * 0.57]],
            ...[-1, 1].map(sx => [[sx * bx, d * 0.68], [sx * (w / 2), d * 0.66], [sx * (w / 2), d * 0.62], [sx * bx, d * 0.63]])
        ];
    }
};

/** Symbol rzutu jako tablica łamanych [[x, z], ...] w metrach albo null dla nieznanego id. */
export function gardenSymbol(id, size) {
    const def = GARDEN[id];
    if (!def || !SYMBOLS[id]) return null;
    const { x: w, z: d } = size || def.size;
    return SYMBOLS[id](w, d);
}
