// Obracanie odczytanego rzutu o ćwierć obrotu: gdy arkusz zapisano w PDF inaczej niż rzuty pozostałych pięter.
// Współrzędne rzutu mają oś y w górę; `turns` to liczba ćwiartek zgodnie z zegarem.

const quarter = turns => ((turns % 4) + 4) % 4;

export function rotatePoint(x, y, turns) {
    const [a, b] = [[x, y], [y, -x], [-x, -y], [-y, x]][quarter(turns)];
    return [a || 0, b || 0];
}

/** Obraca prostokąt podany nazwami czterech pól (min/max x i y) i zapisuje go pod tymi samymi nazwami. */
function rotateBox(target, names, turns) {
    const [minX, maxX, minY, maxY] = names.map(name => target[name]);
    if (minX === undefined) return;
    const a = rotatePoint(minX, minY, turns), b = rotatePoint(maxX, maxY, turns);
    [Math.min(a[0], b[0]), Math.max(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[1], b[1])]
        .forEach((value, i) => { target[names[i]] = value; });
}

function rotatePair(target, x, y, turns) {
    if (target[x] !== undefined) [target[x], target[y]] = rotatePoint(target[x], target[y], turns);
}

/** Kopia danych z PdfCadParser po obrocie; `Turns` pamięta łączny obrót. Pola dopisane później przez okno importu odpadają. */
export function rotatePlan(data, turns) {
    const out = { ...data, Turns: quarter((data.Turns || 0) + turns) };
    for (const key of ['buildingMinX', 'buildingMaxX', 'buildingMinY', 'buildingMaxY', 'buildingCenterX', 'buildingCenterY']) delete out[key];
    rotateBox(out, ['BoundsMinX', 'BoundsMaxX', 'BoundsMinY', 'BoundsMaxY'], turns);
    rotateBox(out, ['BuildingMinX', 'BuildingMaxX', 'BuildingMinY', 'BuildingMaxY'], turns);
    rotatePair(out, 'BuildingCenterX', 'BuildingCenterY', turns);
    rotatePair(out, 'SheetCenterX', 'SheetCenterY', turns);
    out.Layers = (data.Layers || []).map(layer => {
        const turned = {
            ...layer,
            Segments: (layer.Segments || []).map(s => {
                const [X1, Y1] = rotatePoint(s.X1, s.Y1, turns), [X2, Y2] = rotatePoint(s.X2, s.Y2, turns);
                return { ...s, X1, Y1, X2, Y2 };
            }),
            TextItems: (layer.TextItems || []).map(t => {
                const [X, Y] = rotatePoint(t.X, t.Y, turns);
                return { ...t, X, Y };
            })
        };
        rotateBox(turned, ['MinX', 'MaxX', 'MinY', 'MaxY'], turns);
        return turned;
    });
    return out;
}

/** Podkład SVG (data:) obrócony tak jak rzut: ta sama treść w obróconej grupie. */
export function rotateUnderlay(dataUrl, turns) {
    const t = quarter(turns), prefix = 'data:image/svg+xml;base64,';
    if (!t || !dataUrl?.startsWith(prefix)) return dataUrl;
    const svg = atob(dataUrl.slice(prefix.length)), open = svg.indexOf('>') + 1, close = svg.lastIndexOf('</svg>');
    const [, w, h] = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/).map(Number);
    const [width, height] = t === 2 ? [w, h] : [h, w];
    const matrix = [null, `0 1 -1 0 ${h} 0`, `-1 0 0 -1 ${w} ${h}`, `0 -1 1 0 0 ${w}`][t];
    return prefix + btoa(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">`
        + `<g transform="matrix(${matrix})">${svg.slice(open, close)}</g></svg>`);
}
