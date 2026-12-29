// Karty rysunków ściętych płyt dla stolarza: podział na karty po 6 sztuk, układ napisów i SVG w stylu cardSvg z joiner.js.
// Czysty moduł bez DOM, Three.js i importów (testy: tests/cut-shapes.test.mjs). Wymiary płyt w metrach, karta w milimetrach papieru.

export const CUTS_PER_CARD = 6;

const COLS = 3, ROWS = 2, HEAD = 7, MAX_FS = 2.2, MIN_FS = 1.7, CHAR_W = 0.54;
const INK = '#1b1f27', THIN = '#5c636e';
const escape = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const n2 = v => Math.round(v * 100) / 100;
const mm = v => Math.round(v * 1000);
const fit = (s, fs, room) => {
    const max = Math.max(1, Math.floor(room / (fs * CHAR_W)));
    return s.length > max ? `${s.slice(0, max - 1)}…` : s;
};

/** Dzieli płyty ze ściętym zarysem (shape) na karty po 6 sztuk, zachowując kolejność wejścia. */
export function cutCards({ numbers, title, boards }) {
    const shaped = (boards || []).filter(b => Array.isArray(b?.shape) && b.shape.length >= 3), out = [];
    for (let i = 0; i < shaped.length; i += CUTS_PER_CARD) {
        out.push({ kind: 'CUTS', numbers: [...(numbers || [])], title: `${title}: ścięte płyty`, boards: shaped.slice(i, i + CUTS_PER_CARD) });
    }
    return out;
}

/** Cztery narożniki obróconego prostokąta napisu o środku (cx, cy), wymiarach w × h i kącie deg (w stopniach CW). */
function makeCorners(cx, cy, w, h, deg) {
    const rad = deg * Math.PI / 180, c = Math.cos(rad), s = Math.sin(rad), hw = w / 2, hh = h / 2;
    return [
        [cx - hw * c + hh * s, cy - hw * s - hh * c],
        [cx + hw * c + hh * s, cy + hw * s - hh * c],
        [cx + hw * c - hh * s, cy + hw * s + hh * c],
        [cx - hw * c - hh * s, cy - hw * s + hh * c]
    ];
}

/** Czy dwa obrócone prostokąty nachodzą na siebie lub są bliżej niż minPad (twierdzenie o osi rozdzielającej). */
function boxesOverlap(a, b, minPad = 0) {
    for (const rect of [a, b]) {
        for (let i = 0; i < 2; i++) {
            const dx = rect[i + 1][0] - rect[i][0], dy = rect[i + 1][1] - rect[i][1], len = Math.hypot(dx, dy);
            if (len < 1e-9) continue;
            const ux = -dy / len, uy = dx / len;
            let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
            for (const [px, py] of a) { const v = px * ux + py * uy; if (v < a0) a0 = v; if (v > a1) a1 = v; }
            for (const [px, py] of b) { const v = px * ux + py * uy; if (v < b0) b0 = v; if (v > b1) b1 = v; }
            if (a1 + minPad <= b0 || b1 + minPad <= a0) return false;
        }
    }
    return true;
}

/** Czy odcinek ab przecina obrócony prostokąt lub zbliża się do niego na mniej niż pad. */
function segHitsBox(a, b, corners, pad = 0.16) {
    const axes = [];
    const sdx = b[0] - a[0], sdy = b[1] - a[1], slen = Math.hypot(sdx, sdy);
    if (slen > 1e-9) axes.push([-sdy / slen, sdx / slen]);
    for (let i = 0; i < 2; i++) {
        const edx = corners[i + 1][0] - corners[i][0], edy = corners[i + 1][1] - corners[i][1], elen = Math.hypot(edx, edy);
        if (elen > 1e-9) axes.push([-edy / elen, edx / elen]);
    }
    for (const [ux, uy] of axes) {
        let r0 = Infinity, r1 = -Infinity;
        for (const [px, py] of corners) { const v = px * ux + py * uy; if (v < r0) r0 = v; if (v > r1) r1 = v; }
        const va = a[0] * ux + a[1] * uy, vb = b[0] * ux + b[1] * uy;
        if (r1 + pad <= Math.min(va, vb) || Math.max(va, vb) + pad <= r0) return false;
    }
    return true;
}

const polyTouchesBox = (poly, corners, pad = 0.16) => poly.some((p, i) => segHitsBox(p, poly[(i + 1) % poly.length], corners, pad));

function insidePoly(px, py, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const [xi, yi] = poly[i], [xj, yj] = poly[j];
        if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
}

/** Kąt napisu wzdłuż wektora (dx, dy) w SVG, zawsze w przedziale [-90°, 90°) — nigdy do góry nogami. */
function textAngle(dx, dy) {
    let deg = Math.atan2(dy, dx) * 180 / Math.PI;
    if (deg >= 90 - 1e-6) deg -= 180;
    else if (deg < -90 - 1e-6) deg += 180;
    return deg;
}

/** Rozmieszcza napisy kątów (wewnątrz) i długości boków (na zewnątrz) wokół wielokąta w skali k. */
function tryPlaceForScale(board, shape, boxA, boxB, edgesMeta, fs, k, plot, reverseOrder = false, boxPad = 0.22, polyPad = 0.16, isStrict = false) {
    const poly = shape.map(([p, q]) => [q * k, -p * k]);
    const rect = [[0, 0], [boxB * k, 0], [boxB * k, -boxA * k], [0, -boxA * k]];
    let area2 = 0, centX = 0, centY = 0;
    for (let i = 0; i < poly.length; i++) {
        const [x0, y0] = poly[i], [x1, y1] = poly[(i + 1) % poly.length];
        area2 += x0 * y1 - x1 * y0;
        centX += x0;
        centY += y0;
    }
    centX /= poly.length;
    centY /= poly.length;
    const sign = area2 < 0 ? 1 : -1;
    const edges = edgesMeta.map(e => {
        const [ax, ay] = poly[e.i], [bx, by] = poly[(e.i + 1) % poly.length];
        const dx = bx - ax, dy = by - ay, lenPx = Math.max(1e-6, Math.hypot(dx, dy));
        const tx = dx / lenPx, ty = dy / lenPx, nx = -sign * ty, ny = sign * tx;
        return { ...e, mx: (ax + bx) / 2, my: (ay + by) / 2, lenPx, tx, ty, nx, ny, deg: textAngle(dx, dy) };
    });

    const placed = [];
    const collides = corners => placed.some(p => boxesOverlap(corners, p.corners, boxPad));

    // 1. Kąty przy skośnych bokach — wewnątrz wielokąta
    const sloped = edges.filter(e => e.angleText).sort((a, b) => a.lenPx - b.lenPx);
    for (const e of sloped) {
        const w = e.angleText.length * CHAR_W * fs, h = fs, inx = -e.nx, iny = -e.ny;
        const r0 = Math.abs(inx) * (w / 2) + Math.abs(iny) * (h / 2);
        const uFracs = [0, -0.18, 0.18, -0.35, 0.35, -0.52, 0.52, -0.68, 0.68];
        let best = null;

        // Najpierw szukamy pozycji mieszczącej cały prostokąt czysto wewnątrz wielokąta
        for (const [deg, dList] of [[0, [r0 + 0.38, r0 + 0.85, r0 + 1.45, r0 + 2.2, r0 + 3.2]], [e.deg, [h / 2 + 0.38, h / 2 + 0.9, h / 2 + 1.6]]]) {
            for (const d of dList) {
                for (const uf of uFracs) {
                    const st = uf * e.lenPx * 0.5;
                    const cx = e.mx + inx * d + e.tx * st, cy = e.my + iny * d + e.ty * st;
                    if (!insidePoly(cx, cy, poly)) continue;
                    const corners = makeCorners(cx, cy, w, h, deg);
                    if (polyTouchesBox(poly, corners, polyPad) || collides(corners)) continue;
                    const cost = d + Math.abs(st) * 0.45 + (deg ? 1.5 : 0);
                    if (!best || cost < best.cost) best = { cx, cy, deg, corners, cost };
                }
            }
            if (best) break;
        }

        // Fallback dla bardzo wąskich płyt (np. 0,1 × 2,6 m), gdzie przekrój na papierze jest węższy niż litera
        if (!best && isStrict) return null;
        if (!best) {
            const toCentLen = Math.max(1e-6, Math.hypot(centX - e.mx, centY - e.my));
            const dirs = [[inx, iny], [(centX - e.mx) / toCentLen, (centY - e.my) / toCentLen], [0, 1], [0, -1], [1, 0], [-1, 0]];
            for (const deg of [0, e.deg]) {
                for (const d of [0.08, 0.2, 0.4, 0.7, 1.15, 1.75, 2.5, 3.5]) {
                    for (const [vx, vy] of dirs) {
                        for (const uf of [0, -0.25, 0.25, -0.45, 0.45, -0.65, 0.65]) {
                            const st = uf * e.lenPx * 0.5;
                            const cx = e.mx + vx * d + e.tx * st, cy = e.my + vy * d + e.ty * st;
                            if (!insidePoly(cx, cy, poly)) continue;
                            const corners = makeCorners(cx, cy, w, h, deg);
                            if (collides(corners)) continue;
                            const cost = Math.hypot(cx - e.mx, cy - e.my) + (deg ? 0.6 : 0);
                            if (!best || cost < best.cost) best = { cx, cy, deg, corners, cost };
                        }
                    }
                    if (best) break;
                }
                if (best) break;
            }
        }
        if (!best) return null;
        placed.push({ board, text: e.angleText, cx: best.cx, cy: best.cy, fs, deg: best.deg, corners: best.corners });
    }

    // 2. Długości boków — na zewnątrz wielokąta, obrócone wzdłuż boku
    const ordered = [...edges].sort((a, b) => reverseOrder ? a.lenPx - b.lenPx : b.lenPx - a.lenPx);
    const vWeight = plot.w > plot.h * 1.4 ? 0.55 : 0.2;
    for (const e of ordered) {
        const w = e.lenText.length * CHAR_W * fs, h = fs, d0 = h / 2 + 0.48;
        const extra = e.lenPx < w ? Math.min(1.1, (w - e.lenPx) * 0.22) : 0; // krótki bok: odsuń dalej od zarysu
        const dBase = d0 + extra;
        const dSteps = [dBase, dBase + 0.55, dBase + 1.15, dBase + 1.85, dBase + 2.7, dBase + 3.7, dBase + 4.9, dBase + 6.3, dBase + 8.0, dBase + 10.0];
        let best = null;

        for (const d of dSteps) {
            let shifts;
            if (e.lenPx > w + 0.8) {
                const span = (e.lenPx - w) * 0.44;
                shifts = [0, -span * 0.45, span * 0.45, -span, span];
            } else if (d < dBase + 0.9) {
                shifts = [0, -0.7, 0.7, -1.4, 1.4];
            } else {
                shifts = [0, -1.0, 1.0, -2.2, 2.2, -3.6, 3.6, -5.2, 5.2, -7.0, 7.0];
            }
            for (const st of shifts) {
                const cx = e.mx + e.nx * d + e.tx * st, cy = e.my + e.ny * d + e.ty * st;
                if (insidePoly(cx, cy, poly)) continue;
                const corners = makeCorners(cx, cy, w, h, e.deg);
                if (polyTouchesBox(poly, corners, polyPad) || collides(corners)) continue;
                const cost = (d - dBase) + Math.abs(st) * 0.35 + Math.abs(cy - e.my) * vWeight;
                if (!best || cost < best.cost) best = { cx, cy, corners, cost };
            }
            if (best && d <= dBase + 0.6) break;
        }
        if (!best) return null;
        placed.push({ board, text: e.lenText, cx: best.cx, cy: best.cy, fs, deg: e.deg, corners: best.corners });
    }

    // Sprawdzenie wspólnego obrysu rysunku i napisów względem dostępnego pola plot
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const [px, py] of [...rect, ...poly, ...placed.flatMap(l => l.corners)]) {
        if (px < minX) minX = px;
        if (px > maxX) maxX = px;
        if (py < minY) minY = py;
        if (py > maxY) maxY = py;
    }
    if (maxX - minX > plot.w || maxY - minY > plot.h) return null;

    const sx = plot.x + plot.w / 2 - (minX + maxX) / 2, sy = plot.y + plot.h / 2 - (minY + maxY) / 2;
    const shift = pts => pts.map(([px, py]) => [px + sx, py + sy]);
    return {
        rect: shift(rect),
        poly: shift(poly),
        labels: placed.map(l => ({ ...l, cx: l.cx + sx, cy: l.cy + sy, corners: shift(l.corners) }))
    };
}

/** Układ pojedynczej płyty w jej komórce siatki. */
function layoutBoard(board, cell) {
    const shape = board.shape;
    const maxP = Math.max(...shape.map(p => p[0])), maxQ = Math.max(...shape.map(p => p[1]));
    const boxA = Math.max(board.a > 0 ? board.a : maxP, maxP, 0.001);
    const boxB = Math.max(board.b > 0 ? board.b : maxQ, maxQ, 0.001);

    const edgesMeta = [];
    for (let i = 0; i < shape.length; i++) {
        const [p0, q0] = shape[i], [p1, q1] = shape[(i + 1) % shape.length];
        const dp = p1 - p0, dq = q1 - q0, lenM = Math.hypot(dp, dq);
        if (lenM < 0.000999) continue; // boki krótsze niż 1 mm bez napisu
        const slopeDeg = Math.round(Math.atan2(Math.abs(dp), Math.abs(dq)) * 180 / Math.PI);
        edgesMeta.push({ i, lenText: `${mm(lenM)}`, angleText: slopeDeg > 0 && slopeDeg < 90 ? `${slopeDeg}°` : null });
    }

    const makeCaption = fs => {
        const capRoom = Math.max(fs * CHAR_W, cell.w - 0.8);
        const capText = fit(`${board.name ?? ''}, ${board.count ?? 1} szt.`, fs, capRoom);
        const capW = capText.length * CHAR_W * fs, capCx = cell.x + cell.w / 2, capCy = cell.y + cell.h - 0.3 - fs / 2;
        return { board, text: capText, cx: capCx, cy: capCy, fs, deg: 0, corners: makeCorners(capCx, capCy, capW, fs, 0) };
    };

    // Najpierw układ z kątem w całości w środku (choćby mniejszą literą), dopiero potem zapasowy
    for (const [boxPad, polyPad, isStrict] of [[0.22, 0.16, true], [0.22, 0.16], [0.08, 0.05]]) {
        const sizes = boxPad > 0.1 ? [MAX_FS, 2.05, 1.9, 1.78, MIN_FS] : [MIN_FS];
        for (const fs of sizes) {
            const caption = makeCaption(fs);
            const plot = { x: cell.x + 0.25, y: cell.y + 0.25, w: cell.w - 0.5, h: cell.h - 1.0 - fs };
            const kBase = Math.min(Math.max(2, plot.w - 2 * (fs + 1.3)) / boxB, Math.max(2, plot.h - 2 * (fs + 1.3)) / boxA);

            for (const mul of isStrict ? [1, 0.88] : [1, 0.88, 0.76, 0.65, 0.54, 0.44, 0.35, 0.26, 0.18]) {
                for (const rev of [false, true]) {
                    const res = tryPlaceForScale(board, shape, boxA, boxB, edgesMeta, fs, kBase * mul, plot, rev, boxPad, polyPad, isStrict);
                    if (res) return { ...res, labels: [...res.labels, caption] };
                }
            }
        }
    }

    const caption = makeCaption(MIN_FS);
    const k = Math.min(Math.max(1, cell.w * 0.4) / boxB, Math.max(1, (cell.h - MIN_FS - 2) * 0.4) / boxA);
    const ox = cell.x + (cell.w - boxB * k) / 2, oy = cell.y + (cell.h - MIN_FS - 1 + boxA * k) / 2;
    return {
        rect: [[ox, oy], [ox + boxB * k, oy], [ox + boxB * k, oy - boxA * k], [ox, oy - boxA * k]],
        poly: shape.map(([p, q]) => [ox + q * k, oy - p * k]),
        labels: [caption]
    };
}

/** Wspólny układ całej karty używany przez labelBoxes i cutsSvg. */
function layoutCard(card, x, y, w, h) {
    const boards = (card?.boards || []).slice(0, CUTS_PER_CARD);
    const gx = x + 1, gy = y + HEAD + 0.8, gw = w - 2, gh = h - HEAD - 1.4;
    const gapX = 1.2, gapY = 0.8, cw = (gw - gapX * (COLS - 1)) / COLS, ch = (gh - gapY * (ROWS - 1)) / ROWS;
    return boards.map((board, idx) => {
        const col = idx % COLS, row = Math.floor(idx / COLS);
        return layoutBoard(board, { x: gx + col * (cw + gapX), y: gy + row * (ch + gapY), w: cw, h: ch });
    });
}

/** Obrócone prostokąty wszystkich napisów z rysunków karty: [{ board, text, corners: [[x, y] × 4] }]. */
export function labelBoxes(card, x, y, w, h) {
    return layoutCard(card, x, y, w, h).flatMap(item => item.labels.map(({ board, text, corners }) => ({ board, text, corners })));
}

/** Tekst SVG jednej karty ze ściętymi płytami w prostokącie (x, y, w, h) w milimetrach papieru. */
export function cutsSvg(card, x, y, w, h) {
    const text = (tx, ty, s, fs, extra = '') => `<text x="${n2(tx)}" y="${n2(ty)}" font-size="${n2(fs)}" fill="${INK}"${extra}>${escape(s)}</text>`;
    const closedPath = (pts, width, color = INK, dash = '') => `<path d="${pts.map(([px, py], i) => `${i ? 'L' : 'M'}${n2(px)} ${n2(py)}`).join('')}Z" fill="none" stroke="${color}" stroke-width="${width}"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
    const numbers = card?.numbers || [], title = card?.title ?? '';
    const headLabel = numbers.length ? `Nr ${numbers.join(', ')}  ${title}` : `${title}`;

    let out = `<rect x="${n2(x)}" y="${n2(y)}" width="${n2(w)}" height="${n2(h)}" fill="none" stroke="${INK}" stroke-width="0.25"/>`;
    out += `<path d="M${n2(x)} ${n2(y + HEAD)}L${n2(x + w)} ${n2(y + HEAD)}" fill="none" stroke="${INK}" stroke-width="0.18"/>`;
    out += text(x + 2, y + 5, fit(headLabel, 3.4, Math.max(4, w - 4)), 3.4, ' font-weight="600"');

    for (const item of layoutCard(card, x, y, w, h)) {
        out += closedPath(item.rect, 0.13, THIN, '1 0.6');
        out += closedPath(item.poly, 0.25, INK);
        for (const l of item.labels) {
            const rot = Math.abs(l.deg) > 1e-4 ? ` transform="rotate(${n2(l.deg)} ${n2(l.cx)} ${n2(l.cy)})"` : '';
            out += text(l.cx, l.cy + l.fs * 0.35, l.text, l.fs, ` text-anchor="middle"${rot}`);
        }
    }
    return out;
}
