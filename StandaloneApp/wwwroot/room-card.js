// Karta pokoju: obraz, próbki materiałów, meble i lampy na jednym arkuszu jako fragment SVG w milimetrach.
// Czysty moduł bez DOM i importów (testy: tests/room-card.test.mjs).

const INK = '#1f2933', MUTED = '#5c6670', FRAME = '#8a939c';
const LETTER = 0.54; // szerokość litery względem wielkości pisma
const HEAD = 13, GAP = 4;
const SWATCH = { min: 18, max: 32, limit: 12, gapX: 3, gapY: 3, maxColumn: 46, size: 2.2, line: 2.9, more: 4 };
const CAPTION = 1 + 3 * SWATCH.line;
const LIST = { title: 5.2, size: 2.5, line: 3.8, chip: 2.4, chips: 4 };

const num = v => String(Math.round(v * 100) / 100 + 0);
const escape = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const textOf = v => (typeof v === 'string' || Number.isFinite(v) ? String(v).replace(/\s+/g, ' ').trim() : '');
const listOf = v => (Array.isArray(v) ? v.filter(x => x && typeof x === 'object') : []);
const colorOf = v => (/^#[0-9a-f]{6}$/i.test(v) ? v : '#cccccc');
const imageOf = v => (typeof v === 'string' && /^data:image\//i.test(v) ? v : null);
const decimal = (v, digits) => v.toFixed(digits).replace('.', ',');

const fits = (width, size) => Math.max(1, Math.floor(width / (size * LETTER) + 1e-9));
const cut = (text, width, size) => { const max = fits(width, size), all = [...text]; return all.length > max ? `${all.slice(0, max - 1).join('').trimEnd()}…` : text; };

/** Dzieli tekst na najwyżej `rows` wierszy; za długi kończy się wielokropkiem. */
function wrap(text, width, size, rows) {
    const max = fits(width, size), out = [];
    let rest = text;
    while (rest && out.length < rows - 1 && [...rest].length > max) {
        const space = rest.slice(0, max + 1).lastIndexOf(' '), at = space > 0 ? space : max;
        out.push(rest.slice(0, at).trimEnd());
        rest = rest.slice(at).trimStart();
    }
    return rest ? [...out, cut(rest, width, size)] : out;
}

const amountText = count => (Number.isFinite(count) && count > 0 ? `${count} szt.` : '');
const joinText = parts => parts.filter(Boolean).join(', ');

/** Największa siatka próbek w polu w × h; gdy nie mieszczą się wszystkie, pokazuje mniej. */
function swatchGrid(total, w, h) {
    for (let count = Math.min(total, SWATCH.limit); count > 0; count--) {
        const free = h - (count < total ? SWATCH.more : 0);
        for (let side = SWATCH.max; side >= SWATCH.min; side--) {
            const columns = Math.min(count, Math.floor((w + SWATCH.gapX) / (side + SWATCH.gapX))), rows = Math.ceil(count / columns);
            if (columns < 1 || rows * (side + CAPTION) + (rows - 1) * SWATCH.gapY > free + 1e-9) continue;
            return { count, side, columns, width: Math.min(SWATCH.maxColumn, (w - (columns - 1) * SWATCH.gapX) / columns) };
        }
    }
    return { count: 0 };
}

const listHeight = rows => (rows.length ? LIST.title + rows.length * LIST.line : 0);
/** Blok listy nie wyższy niż `h`; rows to [{ text, colors? }], a to, co się nie mieści, zastępuje dopisek. */
function listBlock(kind, title, rows, x, y, w, h) {
    const room = Math.floor((h - LIST.title) / LIST.line + 1e-9);
    if (!rows.length || room < 1) return [];
    const shown = rows.length > room ? [...rows.slice(0, room - 1), { text: `i jeszcze ${rows.length - room + 1}` }] : rows;
    return [{ kind, x, y, w, h: listHeight(shown), title, rows: shown }];
}

function layout(area, card) {
    const W = Math.max(0, Number(area?.w) || 0), H = Math.max(0, Number(area?.h) || 0), X = Number(area?.x) || 0, Y = Number(area?.y) || 0;
    const { name, area: size, height, picture, swatches, items, lamps, notes } = card && typeof card === 'object' ? card : {};
    const boxes = [{
        kind: 'header', x: X, y: Y, w: W, h: Math.min(HEAD - 1, H), title: textOf(name) || 'Pokój',
        text: joinText([size > 0 && Number.isFinite(size) && `powierzchnia ${decimal(size, 1)} m²`, height > 0 && Number.isFinite(height) && `wysokość ${decimal(height, 2)} m`])
    }];

    // Dół: meble z lewej, lampy i uwagi z prawej; bez lamp i uwag meble zajmują obie kolumny
    const half = Math.max(0, (W - 2 * GAP) / 2), right = X + half + 2 * GAP;
    const furniture = listOf(items).map(i => ({ text: joinText([textOf(i.name) || 'Mebel', textOf(i.size), amountText(i.count)]), colors: (Array.isArray(i.colors) ? i.colors : []).slice(0, LIST.chips).map(colorOf) }));
    const lights = listOf(lamps).map(l => ({ text: joinText([textOf(l.name) || 'Lampa', amountText(l.count), l.kelvin > 0 && Number.isFinite(l.kelvin) && `${l.kelvin} K`, l.lumen > 0 && Number.isFinite(l.lumen) && `${l.lumen} lm`]) }));
    const remarks = (Array.isArray(notes) ? notes : [notes]).map(textOf).filter(Boolean).flatMap(n => wrap(n, half, LIST.size, 3).map(text => ({ text })));
    const sideNeed = listHeight(lights) + listHeight(remarks) + (lights.length && remarks.length ? GAP : 0), isWide = !sideNeed && furniture.length > 1;
    const need = Math.max(isWide ? listHeight(furniture.slice(0, Math.ceil(furniture.length / 2))) : listHeight(furniture), sideNeed);
    const bottom = Math.min(need, H * 0.3), low = Y + H - bottom;
    if (isWide) {
        const rows = Math.max(1, Math.floor((bottom - LIST.title) / LIST.line + 1e-9));
        boxes.push(...listBlock('items', 'Meble', furniture.slice(0, rows), X, low, half, bottom), ...listBlock('items', 'Meble, c.d.', furniture.slice(rows), right, low, half, bottom));
    } else {
        boxes.push(...listBlock('items', 'Meble', furniture, X, low, half, bottom));
        const lampRoom = remarks.length && lights.length ? Math.max(bottom / 2, bottom - listHeight(remarks) - GAP) : bottom;
        const lampBlock = listBlock('lamps', 'Oświetlenie', lights, right, low, half, lampRoom), used = lampBlock.length ? lampBlock[0].h + GAP : 0;
        boxes.push(...lampBlock, ...listBlock('notes', 'Uwagi', remarks, right, low + used, half, bottom - used));
    }

    // Środek: obraz z lewej, próbki obok
    const top = Y + HEAD, middle = Math.max(0, H - HEAD - (bottom ? bottom + GAP : 0)), href = imageOf(picture?.href);
    const samples = listOf(swatches);
    let x = X;
    if (href && middle > 0 && W > 0) {
        const ratio = picture.ratio > 0 && Number.isFinite(picture.ratio) ? picture.ratio : 1.5, w = Math.min(W * 0.55, middle * ratio);
        boxes.push({ kind: 'picture', x, y: top, w, h: w / ratio, href });
        x += w + GAP;
    }
    const grid = swatchGrid(samples.length, Math.max(0, X + W - x), middle);
    samples.slice(0, grid.count).forEach((s, i) => {
        const cx = x + i % grid.columns * (grid.width + SWATCH.gapX), cy = top + Math.floor(i / grid.columns) * (grid.side + CAPTION + SWATCH.gapY);
        const lines = [cut(joinText([textOf(s.place), textOf(s.amount)]), grid.width, SWATCH.size), ...wrap(textOf(s.name), grid.width, SWATCH.size, 2)].filter(Boolean);
        boxes.push({ kind: 'swatch', x: cx, y: cy, w: grid.side, h: grid.side, color: colorOf(s.color), href: imageOf(s.href), id: i });
        if (lines.length) boxes.push({ kind: 'caption', x: cx, y: cy + grid.side + 1, w: grid.width, h: lines.length * SWATCH.line, lines });
    });
    if (samples.length > grid.count && middle >= SWATCH.more && X + W > x) {
        const rows = grid.count ? Math.ceil(grid.count / grid.columns) : 0, y = top + (rows ? rows * (grid.side + CAPTION) + (rows - 1) * SWATCH.gapY : 0);
        boxes.push({ kind: 'more', x, y, w: X + W - x, h: SWATCH.more, text: `i jeszcze ${samples.length - grid.count}` });
    }
    return boxes;
}

/** Prostokąty wszystkich obrazów, próbek i bloków tekstu: [{ kind, x, y, w, h }]. */
export const cardBoxes = (area, card) => layout(area, card).map(({ kind, x, y, w, h }) => ({ kind, x, y, w, h }));

const svgText = (x, y, text, size, extra = '') => `<text x="${num(x)}" y="${num(y)}" font-size="${num(size)}" fill="${INK}"${extra}>${escape(text)}</text>`;
const svgRect = (b, fill) => `<rect x="${num(b.x)}" y="${num(b.y)}" width="${num(b.w)}" height="${num(b.h)}" fill="${fill}" stroke="${FRAME}" stroke-width="0.15"/>`;
const svgImage = (b, fit) => `<image x="${num(b.x)}" y="${num(b.y)}" width="${num(b.w)}" height="${num(b.h)}" preserveAspectRatio="xMidYMid ${fit}" href="${escape(b.href)}"/>`;

const DRAW = {
    header: b => [svgText(b.x, b.y + 5.4, cut(b.title, b.w, 6), 6), b.text ? svgText(b.x, b.y + 10.4, cut(b.text, b.w, 3), 3, ` fill-opacity="0.75"`) : ''],
    picture: b => [svgImage(b, 'meet'), svgRect(b, 'none')],
    swatch: b => [svgRect(b, b.color), b.href ? svgImage(b, 'slice') + svgRect(b, 'none') : ''],
    caption: b => b.lines.map((line, i) => svgText(b.x, b.y + (i + 0.8) * SWATCH.line, line, SWATCH.size)),
    more: b => [svgText(b.x, b.y + 3, cut(b.text, b.w, SWATCH.size), SWATCH.size)],
    list: b => [
        svgText(b.x, b.y + 3, cut(b.title, b.w, 3), 3),
        `<line x1="${num(b.x)}" y1="${num(b.y + 4.2)}" x2="${num(b.x + b.w)}" y2="${num(b.y + 4.2)}" stroke="${MUTED}" stroke-width="0.18"/>`,
        ...b.rows.flatMap(({ text, colors = [] }, i) => {
            const y = b.y + LIST.title + i * LIST.line, chips = colors.length * (LIST.chip + 0.6);
            return [
                svgText(b.x, y + 2.8, cut(text, b.w - chips - (chips ? 1 : 0), LIST.size), LIST.size),
                ...colors.map((c, k) => svgRect({ x: b.x + b.w - chips + k * (LIST.chip + 0.6) + 0.6, y: y + 0.7, w: LIST.chip, h: LIST.chip }, c))
            ];
        })
    ]
};

/**
 * Karta pokoju w prostokącie area { x, y, w, h } w mm. card: { name, area, height, picture: { href, ratio }, swatches: [{ place, name, color, href, amount }],
 * items: [{ name, size, count, colors }], lamps: [{ name, count, kelvin, lumen }], notes }.
 */
export const roomCardSvg = (area, card) => layout(area, card).flatMap(b => (DRAW[b.kind] || DRAW.list)(b)).join('');
