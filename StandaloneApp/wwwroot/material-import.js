// Rozbiór zrzutu ekranu ze sklepu na dane materiału: wymiar, kod, nazwa, prostokąt zdjęcia, średni kolor i skala tekstury.
// Czyste funkcje bez DOM i Three.js (testy: tests/material-import.test.mjs).

/** Słowa i rdzenie (z gwiazdką) z przycisków, nawigacji i opisów sklepu pomijane przy wyborze nazwy produktu. */
export const SHOP_WORDS = [
    'koszyk*', 'dostawa', 'dostaw*', 'wysyłk*', 'odbiór', 'odbior*',
    'dodaj', 'kup', 'kupić', 'opinie', 'opini*', 'ocena', 'ocen*',
    'zaloguj', 'rejestracj*', 'porównaj', 'porównani*', 'schowek', 'schowka',
    'dostępn*', 'magazyn*', 'raty', 'ratach', 'promocj*', 'rabat*',
    'gwarancj*', 'zwrot*', 'płatnoś*', 'zapytaj', 'powiadom', 'sprawdź',
    'zobacz', 'pokaż', 'udostępnij', 'szukaj', 'filtruj', 'sortuj',
    'newsletter*', 'cookies', 'regulamin*'
];

const SHOP_WORD_RE = new RegExp(
    `(?<![\\p{L}])(?:${SHOP_WORDS.map(w => w.endsWith('*') ? `${w.slice(0, -1)}\\p{L}*` : w).join('|')})(?![\\p{L}])`,
    'iu'
);

const DIM_KEYWORD_RE = /(?<![\p{L}])(?:wymiar\p{L}*|format\p{L}*|rozmiar\p{L}*|size\s*s?)(?![\p{L}])/iu;
const DIM_HEADER_RE = /(?<![\p{L}])(?:wymiar\p{L}*|format\p{L}*|rozmiar\p{L}*|size|szerokość|wysokość|długość|grubość)(?![\p{L}])/iu;
const OTHER_UNIT_RE = /^\s*(?:m[²³23]|mm[²³23]|cm[²³23]|szt\.?|op\.?|opak\p{L}*|zł|pln|€|%|kg|g\b|l\b|ml\b|w\b|v\b)/iu;

const NUM_SRC = String.raw`\d+(?:[,.]\d+)?`;
const UNIT_SRC = String.raw`(?:(cm|mm)(?![\p{L}\p{N}²³]))`;
const SEP_SRC = String.raw`\s*[xX×*]\s*`;
const DIM_RE = new RegExp(
    String.raw`(?<![\p{L}\p{N},.])(${NUM_SRC})\s*${UNIT_SRC}?${SEP_SRC}(${NUM_SRC})\s*${UNIT_SRC}?(?:${SEP_SRC}${NUM_SRC}\s*${UNIT_SRC}?)?`,
    'giu'
);

const NON_PRODUCT_KOD_RE = /^\s*kod\s+(?:ean|kreskowy|pocztowy|rabatowy|promocyjny)\b/iu;
const EAN_LINE_RE = /^\s*(?:kod\s+(?:ean|kreskowy)|ean(?:[-\s]*(?:13|8))?|gtin)\b/iu;
const CODE_LABEL_START_RE = /^\s*(nr\.?\s*ref(?:erencyjny|\.)?|kod(?:\s+(?:produktu|producenta|towaru|artykułu))?|indeks(?:\s+(?:produktu|towaru))?|sku|nr\.?\s*art(?:ykułu|\.)?|art\.|art(?=\s*:)|symbol(?:\s+(?:produktu|producenta))?)(\s*:\s*|\s+)(.+)$/iu;
const CODE_LABEL_INLINE_RE = /(?:^|[\s|,;(])(nr\.?\s*ref(?:erencyjny|\.)?|kod(?:\s+(?:produktu|producenta|towaru|artykułu))?|indeks|sku|nr\.?\s*art(?:ykułu|\.)?|art\.|symbol)(\s*:\s*)([^|;]+)$/iu;

const PRICE_CURRENCY_RE = /(?:^|[\s\d.,/])zł(?![\p{L}])|(?<![\p{L}])(?:pln|eur)(?![\p{L}])|€/iu;
const PRICE_DECIMAL_RE = /\d+\s*[,.]\s*\d{2}(?!\d)/;
const LETTER_WORD_RE = /(?<![\p{L}\p{N}])\p{L}{2,}(?![\p{L}\p{N}])/gu;

const round1 = v => Math.round(v * 10) / 10;
const round3 = v => Math.round(v * 1000) / 1000;

/** Sprawdza cyfrę kontrolną kodu EAN-13 albo EAN-8. */
function isValidEan(digits) {
    if ((digits.length !== 13 && digits.length !== 8) || !/^\d+$/.test(digits) || /^0+$/.test(digits)) return false;
    let sum = 0;
    for (let i = 0; i < digits.length; i++) {
        sum += Number(digits[i]) * ((digits.length - 1 - i) % 2 === 1 ? 3 : 1);
    }
    return sum % 10 === 0;
}

function findEanInLine(line, targetLength) {
    const cleaned = line.replace(/\b(?:EAN|GTIN)[-\s]*(?:13|8)\b/gi, 'EAN');
    for (const [raw] of cleaned.matchAll(/(?<!\d[,.][ \t]*)(?<![\d,.])\d(?:[ \t]*\d)*(?![\d,.])(?![ \t]*[,.]\d)/g)) {
        const compact = raw.replace(/\s+/g, '');
        if (compact.length === targetLength && isValidEan(compact)) return compact;
        for (const part of raw.trim().split(/\s+/)) {
            if (part.length === targetLength && isValidEan(part)) return part;
        }
    }
    return null;
}

function readLabeledCode(line) {
    if (NON_PRODUCT_KOD_RE.test(line)) return null;
    const startMatch = line.match(CODE_LABEL_START_RE);
    if (startMatch) {
        const [, label, sep, rest] = startMatch;
        let value = rest.split(/\s+[|;]\s+/)[0].replace(/^:\s*/, '').trim();
        if (!sep.includes(':')) {
            const afterColon = value.match(/^[\p{L}\s().-]+:\s*(.+)$/u);
            if (afterColon) value = afterColon[1].trim();
        }
        if (!value) return null;
        // Bez dwukropka po słowie „Kod” lub „Symbol” odrzucamy zwykłe wielowyrazowe nazwy bez cyfr
        if (!sep.includes(':') && !rest.includes(':') && /^(?:kod|symbol)$/iu.test(label.trim()) && !/\d/.test(value) && /\s/.test(value)) return null;
        return value;
    }
    const inlineMatch = line.match(CODE_LABEL_INLINE_RE);
    if (inlineMatch) {
        const value = inlineMatch[3].trim();
        return value || null;
    }
    return null;
}

/** Naprawia spacje wewnątrz liczb z OCR przed szukaniem wymiaru. */
function prepareDimLine(line) {
    // Spacje wokół przecinka lub kropki dziesiętnej, np. „59, 7” → „59,7”
    let s = line.replace(/(?<![,.\d])\d+\s*[,.]\s*\d+(?![,.\d])/g, m => m.replace(/\s+/g, ''));
    const hasMm = /(?<![\p{L}])mm(?![\p{L}\p{N}²³])/iu.test(s);
    const maxRaw = hasMm ? 4000 : 400;
    const fits = joined => parseFloat(joined.replace(',', '.')) <= maxRaw + 1e-9;

    // Rozbita liczba przed znakiem mnożenia (pomijamy osobne numery po „nr”, „gat.”, „szt.” itp.)
    s = s.replace(
        /(^|[^\p{L}\d,.])(\d+)\s+(\d+(?:[,.]\d+)?)(?=\s*(?:(?:cm|mm)(?![\p{L}\p{N}²³]))?\s*[xX×*])/giu,
        (m, prefix, a, b, offset, str) => {
            const before = str.slice(0, offset + prefix.length);
            if (/(?:^|[^\p{L}])(?:nr|gat|typ|poz|szt|op|opak)\.?\s*$/iu.test(before)) return m;
            return fits(a + b) ? `${prefix}${a}${b}` : m;
        }
    );
    // Rozbita liczba po znaku mnożenia (nie łączymy z ceną ani z inną jednostką stojącą dalej)
    s = s.replace(
        /([xX×*]\s*)(\d+)\s+(\d+(?:[,.]\d+)?)(?![\d,.])(?!\s*(?:[,.]\d|zł|pln|eur|€|szt|op|opak|m[²³23]|%|kg))/giu,
        (m, sep, a, b) => (a.length >= 2 && /[,.]\d{2}$/.test(b)) || !fits(a + b) ? m : `${sep}${a}${b}`
    );
    return s;
}

function scanDimensions(prepared, hasKeyword) {
    const found = [];
    DIM_RE.lastIndex = 0;
    let match;
    while ((match = DIM_RE.exec(prepared)) !== null) {
        const [full, raw1, u1, raw2, u2, u3] = match;
        const unit = (u2 || u1 || u3 || '').toLowerCase();
        const hasUnit = unit !== '';
        const after = prepared.slice(match.index + full.length);
        if (!hasUnit && OTHER_UNIT_RE.test(after)) continue;

        const unit1 = (u1 || unit || 'cm').toLowerCase();
        const unit2 = (u2 || unit || 'cm').toLowerCase();
        const wCm = parseFloat(raw1.replace(',', '.')) * (unit1 === 'mm' ? 0.1 : 1);
        const hCm = parseFloat(raw2.replace(',', '.')) * (unit2 === 'mm' ? 0.1 : 1);
        if (!Number.isFinite(wCm) || !Number.isFinite(hCm)) continue;
        if (wCm < 1 - 1e-9 || wCm > 400 + 1e-9 || hCm < 1 - 1e-9 || hCm > 400 + 1e-9) continue;

        found.push({ widthCm: round1(wCm), heightCm: round1(hCm), hasUnit, hasKeyword });
    }
    return found;
}

const dimensionsInLine = line => scanDimensions(prepareDimLine(line), DIM_KEYWORD_RE.test(line));

const countLetterWords = text => (text.match(LETTER_WORD_RE) || []).length;

function isCodeOrBarcodeLine(line) {
    if (EAN_LINE_RE.test(line) || readLabeledCode(line) !== null) return true;
    const digitsOnly = line.trim().replace(/\s+/g, '');
    return (digitsOnly.length === 13 || digitsOnly.length === 8) && /^\d+$/.test(digitsOnly);
}

/**
 * Wyciąga wymiar (w cm), nazwę i kod produktu z tablicy wierszy odczytanych przez OCR.
 * Pola, których nie udało się ustalić, mają wartość null.
 */
export function parseProductText(lines) {
    if (!Array.isArray(lines) || !lines.length) {
        return { widthCm: null, heightCm: null, name: null, code: null };
    }
    const cleanLines = lines.map(l => typeof l === 'string' ? l.trim() : '').filter(Boolean);

    // 1. Wymiar
    const allDims = [];
    const lineHasDim = new Array(cleanLines.length).fill(false);
    cleanLines.forEach((line, idx) => {
        const dims = dimensionsInLine(line);
        if (dims.length) {
            lineHasDim[idx] = true;
            allDims.push(...dims);
        }
    });
    const dimPool = allDims.some(d => d.hasUnit) ? allDims.filter(d => d.hasUnit) : allDims;
    const chosenDim = dimPool.find(d => d.hasKeyword) || dimPool[0] || null;

    // 2. Kod: najpierw EAN-13, potem EAN-8 (poza wierszami z etykietą innego kodu), na końcu wartość po etykiecie
    let code = null;
    for (const line of cleanLines) {
        if ((code = findEanInLine(line, 13))) break;
    }
    if (!code) {
        for (const line of cleanLines) {
            if (readLabeledCode(line) !== null && !EAN_LINE_RE.test(line)) continue;
            if ((code = findEanInLine(line, 8))) break;
        }
    }
    if (!code) {
        for (const line of cleanLines) {
            if ((code = readLabeledCode(line))) break;
        }
    }

    // 3. Nazwa: najdłuższy wiersz z >= 2 słowami z liter, bez ceny, wymiaru, kodu i słów sklepowych
    const isBaseCandidate = (line, idx) => {
        if (countLetterWords(line) < 2) return false;
        if (PRICE_CURRENCY_RE.test(line) || PRICE_DECIMAL_RE.test(line)) return false;
        if (isCodeOrBarcodeLine(line) || findEanInLine(line, 13) || findEanInLine(line, 8)) return false;
        if (SHOP_WORD_RE.test(line)) return false;
        if (DIM_HEADER_RE.test(line) && (lineHasDim[idx] || line.includes(':'))) return false;
        return true;
    };

    let bestName = null;
    cleanLines.forEach((line, idx) => {
        if (lineHasDim[idx] || !isBaseCandidate(line, idx)) return;
        if (!bestName || line.length > bestName.length) bestName = line;
    });

    // Gdy wymiar wystąpił wyłącznie w samym tytule produktu (bez słów „wymiar/format/rozmiar” i dwukropka)
    if (!bestName) {
        cleanLines.forEach((line, idx) => {
            if (!lineHasDim[idx] || !isBaseCandidate(line, idx) || DIM_HEADER_RE.test(line) || line.includes(':')) return;
            const withoutDims = prepareDimLine(line).replace(DIM_RE, ' ');
            if (countLetterWords(withoutDims) < 2) return;
            if (!bestName || line.length > bestName.length) bestName = line;
        });
    }

    const name = bestName ? bestName.slice(0, 80).trimEnd() : null;
    return {
        widthCm: chosenDim ? chosenDim.widthCm : null,
        heightCm: chosenDim ? chosenDim.heightCm : null,
        name,
        code
    };
}

function perimeterMedian(gray, width, height) {
    const hist = new Uint32Array(256);
    let total = 0;
    for (let x = 0; x < width; x++) {
        hist[gray[x]]++;
        total++;
        if (height > 1) {
            hist[gray[(height - 1) * width + x]]++;
            total++;
        }
    }
    for (let y = 1; y < height - 1; y++) {
        const row = y * width;
        hist[gray[row]]++;
        total++;
        if (width > 1) {
            hist[gray[row + width - 1]]++;
            total++;
        }
    }
    const atRank = rank => {
        let acc = 0;
        for (let v = 0; v < 256; v++) {
            acc += hist[v];
            if (acc > rank) return v;
        }
        return 255;
    };
    return (atRank((total - 1) >> 1) + atRank(total >> 1)) / 2;
}

/**
 * Znajduje prostokąt zdjęcia produktu { x0, y0, x1, y1 } (x1, y1 wyłącznie) na obrazie w skali szarości
 * albo zwraca null, gdy nie ma wyraźnego zdjęcia.
 */
export function findPhotoRect(gray, width, height) {
    if (!gray || !(width > 0) || !(height > 0) || gray.length < width * height) return null;

    const bg = perimeterMedian(gray, width, height);
    const cols = Math.ceil(width / 8), rows = Math.ceil(height / 8);
    const occupied = new Uint8Array(cols * rows);

    for (let by = 0; by < rows; by++) {
        const py0 = by * 8, py1 = Math.min(height, py0 + 8);
        for (let bx = 0; bx < cols; bx++) {
            const px0 = bx * 8, px1 = Math.min(width, px0 + 8);
            const count = (px1 - px0) * (py1 - py0);
            let diffCount = 0, sum = 0, sumSq = 0;
            for (let y = py0; y < py1; y++) {
                const row = y * width;
                for (let x = px0; x < px1; x++) {
                    const v = gray[row + x];
                    if (Math.abs(v - bg) > 18) diffCount++;
                    sum += v;
                    sumSq += v * v;
                }
            }
            const mean = sum / count;
            const variance = Math.max(0, sumSq / count - mean * mean);
            if (diffCount * 2 >= count || variance > 144) occupied[by * cols + bx] = 1;
        }
    }

    const visited = new Uint8Array(cols * rows);
    const stack = [];
    const minArea = 0.04 * width * height;
    let best = null, bestArea = 0;

    for (let startBy = 0; startBy < rows; startBy++) {
        for (let startBx = 0; startBx < cols; startBx++) {
            const startIdx = startBy * cols + startBx;
            if (!occupied[startIdx] || visited[startIdx]) continue;

            visited[startIdx] = 1;
            stack.push(startIdx);
            let minBx = startBx, maxBx = startBx, minBy = startBy, maxBy = startBy;

            while (stack.length) {
                const idx = stack.pop();
                const bx = idx % cols, by = (idx - bx) / cols;
                if (bx < minBx) minBx = bx;
                if (bx > maxBx) maxBx = bx;
                if (by < minBy) minBy = by;
                if (by > maxBy) maxBy = by;

                if (bx > 0 && occupied[idx - 1] && !visited[idx - 1]) { visited[idx - 1] = 1; stack.push(idx - 1); }
                if (bx + 1 < cols && occupied[idx + 1] && !visited[idx + 1]) { visited[idx + 1] = 1; stack.push(idx + 1); }
                if (by > 0 && occupied[idx - cols] && !visited[idx - cols]) { visited[idx - cols] = 1; stack.push(idx - cols); }
                if (by + 1 < rows && occupied[idx + cols] && !visited[idx + cols]) { visited[idx + cols] = 1; stack.push(idx + cols); }
            }

            const x0 = minBx * 8, y0 = minBy * 8;
            const x1 = Math.min(width, (maxBx + 1) * 8), y1 = Math.min(height, (maxBy + 1) * 8);
            const rw = x1 - x0, rh = y1 - y0, area = rw * rh;
            if (area < minArea) continue;
            if (Math.max(rw / rh, rh / rw) > 6) continue;
            if (area > bestArea) {
                bestArea = area;
                best = { x0, y0, x1, y1 };
            }
        }
    }

    return best;
}

/** Średni kolor pikseli prostokąta z bufora RGBA (ImageData) jako '#rrggbb'. */
export function averageColor(rgba, width, rect) {
    if (!rgba || !(width > 0) || rgba.length < 4) return '#000000';
    const height = Math.floor(rgba.length / (width * 4));
    const x0 = Math.max(0, Math.floor(rect ? rect.x0 : 0));
    const y0 = Math.max(0, Math.floor(rect ? rect.y0 : 0));
    const x1 = Math.min(width, Math.floor(rect ? rect.x1 : width));
    const y1 = Math.min(height, Math.floor(rect ? rect.y1 : height));
    if (x1 <= x0 || y1 <= y0) return '#000000';

    let rSum = 0, gSum = 0, bSum = 0;
    for (let y = y0; y < y1; y++) {
        const row = y * width;
        for (let x = x0; x < x1; x++) {
            const i = (row + x) * 4;
            rSum += rgba[i];
            gSum += rgba[i + 1];
            bSum += rgba[i + 2];
        }
    }
    const n = (x1 - x0) * (y1 - y0);
    const toHex = v => Math.max(0, Math.min(255, Math.round(v / n))).toString(16).padStart(2, '0');
    return `#${toHex(rSum)}${toHex(gSum)}${toHex(bSum)}`;
}

/**
 * Wymiar jednego powtórzenia tekstury w metrach { width, height }, zaokrąglony do 1 mm
 * i dopasowany do orientacji wycinka zdjęcia.
 */
export function textureSize(widthCm, heightCm, rect) {
    const hasW = Number.isFinite(widthCm) && widthCm > 0;
    const hasH = Number.isFinite(heightCm) && heightCm > 0;
    if (!hasW && !hasH) return { width: 0.6, height: 0.6 };

    const rw = rect ? rect.x1 - rect.x0 : 0;
    const rh = rect ? rect.y1 - rect.y0 : 0;
    const hasRect = rw > 0 && rh > 0;

    let w = hasW ? widthCm / 100 : null;
    let h = hasH ? heightCm / 100 : null;
    if (w === null) w = hasRect ? h * (rw / rh) : h;
    if (h === null) h = hasRect ? w * (rh / rw) : w;

    if (hasRect && ((rh > rw * 1.2 && w > h) || (rw > rh * 1.2 && h > w))) {
        [w, h] = [h, w];
    }

    return { width: round3(w), height: round3(h) };
}
