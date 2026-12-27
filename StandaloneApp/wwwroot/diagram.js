// Schemat jednokreskowy rozdzielnicy elektrycznej jako fragment arkusza SVG.
// Czyste funkcje bez DOM i Three.js (testy: tests/diagram.test.mjs).

const INK = '#1b1f27';
const MIN_COL = 9;
const MAX_COL = 16;
const GROUP_GAP = 3;
const MAX_LABEL_H = 52;

const num = v => String(Math.round(v * 1000) / 1000 || 0);
const escapeXml = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const truncate = (text, maxMm, fontSize) => {
    const s = String(text ?? '');
    const limit = Math.max(2, Math.floor(maxMm / Math.max(0.1, fontSize * 0.57)));
    return s.length > limit ? `${s.slice(0, limit - 1).trimEnd()}…` : s;
};

const svgLine = (x1, y1, x2, y2, width = 0.2) =>
    `<line x1="${num(x1)}" y1="${num(y1)}" x2="${num(x2)}" y2="${num(y2)}" stroke="${INK}" stroke-width="${num(width)}" stroke-linecap="round"/>`;

const svgRect = (x, y, w, h, width = 0.2, fill = '#fff') =>
    `<rect x="${num(x)}" y="${num(y)}" width="${num(w)}" height="${num(h)}" fill="${fill}" stroke="${INK}" stroke-width="${num(width)}"/>`;

const svgDot = (cx, cy, r = 0.45) =>
    `<circle cx="${num(cx)}" cy="${num(cy)}" r="${num(r)}" fill="${INK}"/>`;

const svgText = (x, y, text, size, extra = '') =>
    `<text x="${num(x)}" y="${num(y)}" font-size="${num(size)}" fill="${INK}"${extra}>${escapeXml(text)}</text>`;

/**
 * Dzieli obwody na grupy różnicowoprądowe po najwyżej `rcdSize` obwodów (osobno dla każdej wartości `rcd > 0`,
 * w kolejności pierwszego wystąpienia). Obwody bez różnicówki tworzą jedną grupę z `rcd: 0` na końcu.
 */
export function rcdGroups(circuits = [], rcdSize = 6) {
    const limit = Math.max(1, Math.floor(Number(rcdSize) || 6));
    const byRcd = new Map();
    const withoutRcd = [];

    for (const circuit of circuits || []) {
        const rcd = Number(circuit?.rcd);
        if (Number.isFinite(rcd) && rcd > 0) {
            if (!byRcd.has(rcd)) byRcd.set(rcd, []);
            byRcd.get(rcd).push(circuit);
        } else {
            withoutRcd.push(circuit);
        }
    }

    const groups = [];
    for (const [rcd, list] of byRcd) {
        for (let i = 0; i < list.length; i += limit) {
            groups.push({ rcd, circuits: list.slice(i, i + limit) });
        }
    }
    if (withoutRcd.length > 0) {
        groups.push({ rcd: 0, circuits: withoutRcd });
    }
    return groups;
}

/** Układa grupy obwodów w rzędach; grupa jest dzielona tylko wtedy, gdy sama jest szersza niż pusty rząd. */
function packGroupRows(groups, colW, availW0, availW1, groupGap) {
    const rows = [];
    let current = [];
    let usedW = 0;
    const availOf = rowIdx => (rowIdx === 0 ? availW0 : availW1);

    for (const group of groups) {
        let remaining = group.circuits;
        let part = 0;
        while (remaining.length > 0) {
            const avail = availOf(rows.length);
            const gap = current.length > 0 ? groupGap : 0;
            const fullW = remaining.length * colW;
            if (usedW + gap + fullW <= avail + 1e-6) {
                current.push({ rcd: group.rcd, rcdIndex: group.rcdIndex, circuits: remaining, continuation: part > 0 });
                usedW += gap + fullW;
                break;
            }
            if (current.length > 0) {
                rows.push(current);
                current = [];
                usedW = 0;
                continue;
            }
            const take = Math.max(1, Math.floor((avail + 1e-6) / colW));
            current.push({
                rcd: group.rcd,
                rcdIndex: group.rcdIndex,
                circuits: remaining.slice(0, take),
                continuation: part > 0
            });
            rows.push(current);
            current = [];
            usedW = 0;
            remaining = remaining.slice(take);
            part++;
        }
    }
    if (current.length > 0) rows.push(current);
    return rows;
}

/**
 * Generuje fragment SVG (bez znacznika `<svg>`) ze schematem jednokreskowym rozdzielnicy
 * mieszczący się w prostokącie `area` (`{ x, y, w, h }` w mm).
 */
export function schematicSvg({ circuits = [], rcdSize = 6 } = {}, area) {
    const list = Array.isArray(circuits) ? circuits : [];
    if (!list.length) {
        const size = Math.min(3.6, area.h * 0.4, area.w * 0.12);
        const cy = Math.min(area.y + area.h, Math.max(area.y, area.y + area.h / 2 + size * 0.35));
        return svgText(area.x + area.w / 2, cy, 'Brak obwodów', size, ' text-anchor="middle"');
    }

    let rcdCounter = 0;
    const groups = rcdGroups(list, rcdSize).map(g => ({
        rcd: g.rcd,
        rcdIndex: g.rcd > 0 ? ++rcdCounter : 0,
        circuits: g.circuits
    }));

    const sX = Math.min(1, area.w / 70);
    const headW = 44.5 * sX;
    const riserPadW = 8.0 * sX;
    const rightPad = 3.5 * sX;
    const groupGap = GROUP_GAP * sX;
    const availW0 = Math.max(MIN_COL * sX, area.w - headW - rightPad);
    const availW1 = Math.max(MIN_COL * sX, area.w - riserPadW - rightPad);
    const minCol = Math.min(MIN_COL, availW0);
    const maxCol = Math.max(minCol, Math.min(MAX_COL, availW1));

    const pack = w => packGroupRows(groups, w, availW0, availW1, groupGap);
    const minRows = pack(minCol).length;
    let colW = minCol;
    if (pack(maxCol).length <= minRows) {
        colW = maxCol;
    } else {
        let lo = minCol;
        let hi = maxCol;
        for (let i = 0; i < 24; i++) {
            const mid = (lo + hi) / 2;
            if (pack(mid).length <= minRows) lo = mid;
            else hi = mid;
        }
        colW = Math.max(minCol, Math.min(maxCol, Math.floor(lo * 100) / 100));
    }

    const rows = pack(colW);
    const numRows = rows.length;
    const rowH = area.h / numRows;
    const sY = Math.min(1, rowH / 46);
    const s = Math.min(sX, sY);
    const L = area.x;
    const riserX = L + 4.5 * sX;
    const mainBusYOf = r => area.y + r * rowH + 5.5 * sY;
    const rowUsesMainBus = r => r === 0 || rows[r].some(g => g.rcd <= 0 || !g.continuation);

    let lastMainBusRow = 0;
    for (let r = 1; r < numRows; r++) {
        if (rowUsesMainBus(r)) lastMainBusRow = r;
    }

    const out = [];

    // Pion szyny głównej po lewej, gdy kolejne grupy przechodzą do następnych rzędów
    if (lastMainBusRow > 0) {
        const tapX = L + 31.5 * sX;
        const busY0 = mainBusYOf(0);
        const turnY = busY0 + 13.0 * sY;
        const lastBusY = mainBusYOf(lastMainBusRow);
        out.push(
            svgDot(tapX, busY0, 0.45 * s),
            svgLine(tapX, busY0, tapX, turnY, 0.35),
            svgLine(tapX, turnY, riserX, turnY, 0.35),
            svgLine(riserX, turnY, riserX, lastBusY, 0.35)
        );
        for (let r = 1; r < lastMainBusRow; r++) {
            if (rowUsesMainBus(r)) out.push(svgDot(riserX, mainBusYOf(r), 0.45 * s));
        }
    }

    for (let r = 0; r < numRows; r++) {
        const rowGroups = rows[r];
        const rowTop = area.y + r * rowH;
        const rowBottom = rowTop + rowH;
        const mainBusY = mainBusYOf(r);
        const hasRcd = rowGroups.some(g => g.rcd > 0);
        const groupBusY = mainBusY + (hasRcd || r === 0 ? 8.5 : 2.5) * sY;
        const mcbTopY = groupBusY + 2.0 * sY;
        const mcbBotY = mcbTopY + 4.2 * sY;
        const phaseY = mcbBotY + 2.6 * sY;
        const lineEndY = mcbBotY + 6.4 * sY;
        const labelTopY = lineEndY + 1.3 * sY;
        const availLabelH = Math.min(MAX_LABEL_H, Math.max(4, rowBottom - 1.6 * sY - labelTopY));

        const rowCircuits = rowGroups.flatMap(g => g.circuits);
        const shortMaxChars = Math.max(
            4,
            ...rowCircuits.flatMap(c => [
                String(c?.id ?? '').length,
                String(c?.cable ?? '').length,
                `${Math.round(Number(c?.power) || 0)} W`.length
            ])
        );
        const lineStep = Math.min(2.7, Math.max(1.2, (colW - 1.4) / 4));
        const labelFont = Math.min(2.2, lineStep * 0.84, Math.max(0.8, (availLabelH - 0.5) / (shortMaxChars * 0.58)));
        const estLen = val => String(val ?? '').length * labelFont * 0.58 + 1.0;
        const maxNatural = Math.max(
            0,
            ...rowCircuits.flatMap(c => [c?.id, c?.name, c?.cable, `${Math.round(Number(c?.power) || 0)} W`].map(estLen))
        );
        const labelH = Math.min(availLabelH, Math.max(Math.min(availLabelH, 18), maxNatural));

        let busStartX = riserX;
        let mainBusEndX = riserX;

        if (r === 0) {
            const feedX0 = L + 3.0 * sX;
            const feedX1 = L + 23.0 * sX;
            const q0X0 = feedX1;
            const q0X1 = L + 29.0 * sX;
            const spdX = L + 36.5 * sX;
            const feedFont = Math.min(2.0, 2.0 * s);

            // Zasilanie 3x400 V ze strzałką
            out.push(
                svgLine(feedX0, mainBusY, feedX1, mainBusY, 0.28),
                svgLine(feedX0, mainBusY - 0.95 * sY, feedX0 + 2.2 * sX, mainBusY, 0.25),
                svgLine(feedX0, mainBusY + 0.95 * sY, feedX0 + 2.2 * sX, mainBusY, 0.25),
                svgLine(L + 12.3 * sX, mainBusY + 0.8 * sY, L + 13.7 * sX, mainBusY - 0.8 * sY, 0.18),
                svgText((feedX0 + feedX1) / 2, mainBusY - 1.6 * sY, 'Zasilanie 3×400 V', feedFont, ' text-anchor="middle"')
            );

            // Wyłącznik główny Q0 3P
            out.push(
                svgLine(q0X0, mainBusY, q0X1 - 0.4 * sX, mainBusY - 2.1 * sY, 0.28),
                svgLine(q0X1, mainBusY - 0.9 * sY, q0X1, mainBusY + 0.9 * sY, 0.24),
                svgText((q0X0 + q0X1) / 2, mainBusY - 2.6 * sY, 'Q0 3P', feedFont, ' text-anchor="middle" font-weight="600"')
            );

            // Odgałęzienie do ogranicznika przepięć SPD z uziemieniem
            const spdTopY = mainBusY + 2.2 * sY;
            const spdW = 3.0 * sX;
            const spdH = 4.8 * sY;
            const gndY = spdTopY + spdH + 2.2 * sY;
            out.push(
                svgDot(spdX, mainBusY, 0.45 * s),
                svgLine(spdX, mainBusY, spdX, spdTopY, 0.2),
                svgRect(spdX - spdW / 2, spdTopY, spdW, spdH, 0.2),
                svgLine(spdX, spdTopY + 0.9 * sY, spdX, spdTopY + spdH - 1.0 * sY, 0.18),
                svgLine(spdX - 0.65 * sX, spdTopY + spdH - 1.9 * sY, spdX, spdTopY + spdH - 1.0 * sY, 0.18),
                svgLine(spdX + 0.65 * sX, spdTopY + spdH - 1.9 * sY, spdX, spdTopY + spdH - 1.0 * sY, 0.18),
                svgLine(spdX - 0.75 * sX, spdTopY + spdH - 0.85 * sY, spdX + 0.75 * sX, spdTopY + spdH - 0.85 * sY, 0.18),
                svgText(spdX + spdW / 2 + 0.8 * sX, spdTopY + spdH / 2 + 0.65 * sY, 'SPD', Math.min(1.9, feedFont)),
                svgLine(spdX, spdTopY + spdH, spdX, gndY, 0.2),
                svgLine(spdX - 1.7 * sX, gndY, spdX + 1.7 * sX, gndY, 0.22),
                svgLine(spdX - 1.1 * sX, gndY + 0.85 * sY, spdX + 1.1 * sX, gndY + 0.85 * sY, 0.22),
                svgLine(spdX - 0.5 * sX, gndY + 1.7 * sY, spdX + 0.5 * sX, gndY + 1.7 * sY, 0.22)
            );

            busStartX = q0X1;
            mainBusEndX = spdX;
        }

        let groupX = L + (r === 0 ? headW : riserPadW);
        const rowElements = [];

        for (const group of rowGroups) {
            const n = group.circuits.length;
            const colCenter = idx => groupX + (idx + 0.5) * colW;

            if (group.rcd > 0) {
                const rcdX = colCenter(0);
                const rcdFont = Math.min(1.95, 1.95 * s);
                if (!group.continuation) {
                    mainBusEndX = Math.max(mainBusEndX, rcdX);
                    const rcdTopY = mainBusY + 2.2 * sY;
                    const rcdBotY = groupBusY - 2.0 * sY;
                    const rcdLabel = `RCD${group.rcdIndex} ${group.rcd} mA`;

                    rowElements.push(
                        svgDot(rcdX, mainBusY, 0.45 * s),
                        svgLine(rcdX, mainBusY, rcdX, rcdTopY, 0.2),
                        svgRect(rcdX - 0.9 * sX, mainBusY + 0.7 * sY, 1.8 * sX, 0.9 * sY, 0.16),
                        svgLine(rcdX - 0.5 * sX, rcdTopY, rcdX + 0.5 * sX, rcdTopY, 0.2),
                        svgLine(rcdX, rcdBotY, rcdX - 1.5 * sX, rcdTopY + 0.2 * sY, 0.24),
                        svgLine(rcdX - 0.9 * sX, mainBusY + 1.15 * sY, rcdX - 1.5 * sX, mainBusY + 1.15 * sY, 0.13),
                        svgLine(rcdX - 1.5 * sX, mainBusY + 1.15 * sY, rcdX - 0.8 * sX, (rcdTopY + rcdBotY) / 2, 0.13),
                        svgLine(rcdX, rcdBotY, rcdX, groupBusY, 0.2)
                    );

                    if (n >= 2) {
                        rowElements.push(svgText(rcdX + 1.8 * sX, (rcdTopY + rcdBotY) / 2 + 0.65 * sY, rcdLabel, rcdFont));
                    } else {
                        rowElements.push(
                            svgText(
                                rcdX,
                                groupBusY - 0.7 * sY,
                                rcdLabel,
                                Math.min(1.75, rcdFont),
                                ' text-anchor="middle" stroke="#fff" stroke-width="0.55" paint-order="stroke"'
                            )
                        );
                    }
                } else {
                    const contLabel = `RCD${group.rcdIndex} (cd.)`;
                    rowElements.push(
                        svgText(
                            rcdX,
                            groupBusY - 1.0 * sY,
                            contLabel,
                            Math.min(1.75, rcdFont),
                            n >= 2 ? '' : ' text-anchor="middle"'
                        )
                    );
                }

                const gBusX0 = n === 1 ? rcdX - Math.min(2.5, colW * 0.28) : colCenter(0);
                const gBusX1 = n === 1 ? rcdX + Math.min(2.5, colW * 0.28) : colCenter(n - 1);
                rowElements.push(svgLine(gBusX0, groupBusY, gBusX1, groupBusY, 0.28));
            } else {
                mainBusEndX = Math.max(mainBusEndX, colCenter(n - 1));
            }

            const tapY = group.rcd > 0 ? groupBusY : mainBusY;
            const mcbFont = Math.min(2.0, colW * 0.2, 2.0 * sY);
            const phaseFont = Math.min(1.8, colW * 0.185, 1.8 * sY);
            const cross = 0.48 * s;

            for (let i = 0; i < n; i++) {
                const circuit = group.circuits[i];
                const cx = colCenter(i);
                const powerText = `${Math.round(Number(circuit?.power) || 0)} W`;
                const breakerText = String(circuit?.breaker ?? '');
                const phaseText = String(circuit?.phase ?? '');

                rowElements.push(
                    svgDot(cx, tapY, 0.42 * s),
                    svgLine(cx, tapY, cx, mcbTopY, 0.2),
                    svgLine(cx - cross, mcbTopY - cross, cx + cross, mcbTopY + cross, 0.18),
                    svgLine(cx - cross, mcbTopY + cross, cx + cross, mcbTopY - cross, 0.18),
                    svgLine(cx, mcbBotY, cx - 1.35 * sX, mcbTopY + 0.25 * sY, 0.22)
                );
                if (breakerText) {
                    rowElements.push(svgText(cx + 0.65 * sX, (mcbTopY + mcbBotY) / 2 + mcbFont * 0.35, breakerText, mcbFont));
                }
                rowElements.push(svgLine(cx, mcbBotY, cx, lineEndY, 0.2));
                if (phaseText) {
                    rowElements.push(
                        svgLine(cx - 0.7 * sX, phaseY + 0.5 * sY, cx + 0.7 * sX, phaseY - 0.5 * sY, 0.16),
                        svgText(cx + 0.85 * sX, phaseY + phaseFont * 0.35, phaseText, phaseFont)
                    );
                }
                rowElements.push(
                    svgLine(cx - 0.6 * sX, lineEndY - 1.1 * sY, cx, lineEndY, 0.18),
                    svgLine(cx + 0.6 * sX, lineEndY - 1.1 * sY, cx, lineEndY, 0.18)
                );

                const fields = [
                    { text: String(circuit?.id ?? ''), bold: true },
                    { text: truncate(circuit?.name, labelH, labelFont), bold: false },
                    { text: String(circuit?.cable ?? ''), bold: false },
                    { text: powerText, bold: false }
                ];

                for (let f = 0; f < fields.length; f++) {
                    const fx = cx + (f - 1.5) * lineStep + 0.25 * labelFont;
                    const extra = `${fields[f].bold ? ' font-weight="600"' : ''} text-anchor="end" transform="rotate(-90 ${num(fx)} ${num(labelTopY)})"`;
                    rowElements.push(svgText(fx, labelTopY, fields[f].text, labelFont, extra));
                }
            }

            groupX += n * colW + groupGap;
        }

        if (rowUsesMainBus(r)) {
            out.push(svgLine(busStartX, mainBusY, mainBusEndX, mainBusY, 0.35));
        }
        out.push(...rowElements);
    }

    return out.join('');
}
