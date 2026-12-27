// Rozkład paneli fotowoltaicznych na połaciach dachu spadzistego i płaskiego.
// Czyste funkcje bez DOM i Three.js (testy: tests/pv.test.mjs). Jednostki w metrach, y w górę.

export const PV_DEFAULTS = { width: 1.13, height: 1.76, wp: 450, gap: 0.02, margin: 0.3, portrait: true, flatTilt: 15 };

const RAD = Math.PI / 180;
const FLAT_SUN_ALT = 20; // °, najniższa wysokość słońca bez wzajemnego zacieniania rzędów na dachu płaskim
const EPS = 1e-6;

const cleanZero = v => Math.abs(v) < 1e-12 ? 0 : v;
const round6 = v => cleanZero(Math.round(v * 1e6) / 1e6);

const toNumber = v => typeof v === 'number' && Number.isFinite(v)
    ? v
    : typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v)) ? Number(v) : NaN;

const clamp = (v, min, max, fallback) => {
    const n = toNumber(v);
    return Number.isNaN(n) ? fallback : Math.min(max, Math.max(min, n));
};

const normAzimuth = deg => {
    const a = ((deg % 360) + 360) % 360;
    return a < 1e-9 || a > 360 - 1e-9 ? 0 : round6(a);
};

function readOffList(raw) {
    if (!raw) return [];
    if (Array.isArray(raw)) return [...new Set(raw.filter(k => typeof k === 'string' && k.length > 0))];
    if (raw instanceof Set) return [...new Set([...raw].filter(k => typeof k === 'string' && k.length > 0))];
    if (typeof raw === 'object') return Object.keys(raw).filter(k => k.length > 0 && Boolean(raw[k]));
    return [];
}

/** Uzupełnia brakujące ustawienia PV wartościami domyślnymi i przycina liczby do dopuszczalnych granic. */
export function readPv(pv = {}) {
    const own = pv && typeof pv === 'object' ? pv : {};
    const az = toNumber(own.flatAzimuth);
    return {
        width: clamp(own.width, 0.2, 5, PV_DEFAULTS.width),
        height: clamp(own.height, 0.2, 5, PV_DEFAULTS.height),
        wp: clamp(own.wp, 10, 2000, PV_DEFAULTS.wp),
        gap: clamp(own.gap, 0, 1, PV_DEFAULTS.gap),
        margin: clamp(own.margin, 0, 2, PV_DEFAULTS.margin),
        portrait: typeof own.portrait === 'boolean' ? own.portrait : PV_DEFAULTS.portrait,
        flatTilt: clamp(own.flatTilt, 0, 60, PV_DEFAULTS.flatTilt),
        flatAzimuth: Number.isNaN(az) ? 180 : normAzimuth(az),
        off: readOffList(own.off)
    };
}

const sameRoof = (r1, r2) => {
    if (!r1 || !r2) return false;
    if (r1 === r2) return true;
    const id1 = typeof r1 === 'string' ? r1 : r1.id;
    const id2 = typeof r2 === 'string' ? r2 : r2.id;
    return id1 !== undefined && id1 === id2;
};

const samePlane = (p, q) => Math.abs(p.a - q.a) < 1e-5 && Math.abs(p.b - q.b) < 1e-5 && Math.abs(p.c - q.c) < 1e-4;

function clipAxis(poly, key, limit, keepGreater) {
    const out = [];
    for (let i = 0; i < poly.length; i++) {
        const p = poly[i], q = poly[(i + 1) % poly.length];
        const dp = keepGreater ? p[key] - limit : limit - p[key];
        const dq = keepGreater ? q[key] - limit : limit - q[key];
        if (dp >= 0) out.push(p);
        if ((dp > 0 && dq < 0) || (dp < 0 && dq > 0)) {
            const f = dp / (dp - dq);
            out.push({ u: p.u + (q.u - p.u) * f, t: p.t + (q.t - p.t) * f });
        }
    }
    return out;
}

function areaUT(poly) {
    if (poly.length < 3) return 0;
    let sum = 0;
    for (let i = 0; i < poly.length; i++) {
        const p = poly[i], q = poly[(i + 1) % poly.length];
        sum += p.u * q.t - q.u * p.t;
    }
    return Math.abs(sum) / 2;
}

function clippedArea(item, ru0, ru1, rt0, rt1) {
    if (item.maxU <= ru0 || item.minU >= ru1 || item.maxT <= rt0 || item.minT >= rt1) return 0;
    if (item.minU >= ru0 && item.maxU <= ru1 && item.minT >= rt0 && item.maxT <= rt1) return item.area;
    let poly = clipAxis(item.poly, 'u', ru0, true);
    if (poly.length < 3) return 0;
    poly = clipAxis(poly, 'u', ru1, false);
    if (poly.length < 3) return 0;
    poly = clipAxis(poly, 't', rt0, true);
    if (poly.length < 3) return 0;
    poly = clipAxis(poly, 't', rt1, false);
    return areaUT(poly);
}

/**
 * Rozkłada moduły PV na wybranej połaci { roof, side }.
 * Zwraca { panels, count, kwp, tilt, azimuth }.
 */
export function layoutPanels(pieces, face, pv) {
    const settings = readPv(pv);
    const empty = (tilt = 0, azimuth = 0) => ({ panels: [], count: 0, kwp: 0, tilt, azimuth });
    if (!Array.isArray(pieces) || !face || !face.roof) return empty();

    const targetSide = face.side ?? null;
    const bySide = pieces.filter(p =>
        p && Array.isArray(p.polygon) && p.polygon.length >= 3 &&
        Number.isFinite(p.a) && Number.isFinite(p.b) && Number.isFinite(p.c) &&
        sameRoof(p.roof, face.roof) && (p.side ?? null) === targetSide
    );
    if (!bySide.length) return empty();

    const ref = Number.isFinite(face.a) && Number.isFinite(face.b) && Number.isFinite(face.c) ? face : bySide[0];
    const facePieces = bySide.filter(p => samePlane(p, ref));
    if (!facePieces.length) return empty();

    const g = Math.hypot(ref.a, ref.b);
    const isFlat = g < EPS;
    let tiltRad, tiltDeg, azimuth, up;
    if (isFlat) {
        tiltDeg = round6(settings.flatTilt);
        tiltRad = tiltDeg * RAD;
        azimuth = normAzimuth(settings.flatAzimuth);
        const azRad = azimuth * RAD;
        up = { x: cleanZero(-Math.sin(azRad)), z: cleanZero(Math.cos(azRad)) };
    } else {
        tiltRad = Math.atan(g);
        tiltDeg = round6(tiltRad / RAD);
        azimuth = normAzimuth(Math.atan2(-ref.a, ref.b) / RAD);
        up = { x: cleanZero(ref.a / g), z: cleanZero(ref.b / g) };
    }
    const right = { x: cleanZero(-up.z), z: cleanZero(up.x) };

    let uMin = Infinity, uMax = -Infinity, tMin = Infinity, tMax = -Infinity;
    const projected = [];
    for (const piece of facePieces) {
        let minU = Infinity, maxU = -Infinity, minT = Infinity, maxT = -Infinity;
        const poly = piece.polygon.map(p => {
            const u = p.x * right.x + p.z * right.z;
            const t = p.x * up.x + p.z * up.z;
            if (u < minU) minU = u;
            if (u > maxU) maxU = u;
            if (t < minT) minT = t;
            if (t > maxT) maxT = t;
            return { u, t };
        });
        const area = areaUT(poly);
        if (area <= EPS) continue;
        if (minU < uMin) uMin = minU;
        if (maxU > uMax) uMax = maxU;
        if (minT < tMin) tMin = minT;
        if (maxT > tMax) tMax = maxT;
        projected.push({ poly, area, minU, maxU, minT, maxT });
    }
    if (!projected.length) return empty(tiltDeg, azimuth);

    const w = settings.portrait ? settings.width : settings.height;
    const h = settings.portrait ? settings.height : settings.width;
    const hPlan = h * Math.cos(tiltRad);
    const rise = h * Math.sin(tiltRad);
    const rowStep = isFlat
        ? hPlan + Math.max(settings.gap, rise / Math.tan(FLAT_SUN_ALT * RAD))
        : (h + settings.gap) * Math.cos(tiltRad);

    const availU = (uMax - uMin) - 2 * settings.margin;
    const availT = (tMax - tMin) - 2 * settings.margin;
    if (availU + 1e-9 < w || availT + 1e-9 < hPlan || !(hPlan > EPS) || !(rowStep > EPS)) {
        return empty(tiltDeg, azimuth);
    }

    const cols = Math.floor((availU + settings.gap + 1e-9) / (w + settings.gap));
    const rows = Math.floor((availT - hPlan + 1e-9) / rowStep) + 1;
    const totalW = cols * w + (cols - 1) * settings.gap;
    const uStart = (uMin + uMax - totalW) / 2;
    const tStart = tMin + settings.margin;
    const offSet = new Set(settings.off);

    const pointAt = (u, t, extraY) => {
        const x = cleanZero(right.x * u + up.x * t);
        const z = cleanZero(right.z * u + up.z * t);
        const y = cleanZero(isFlat ? ref.c + extraY : ref.a * x + ref.b * z + ref.c);
        return { x, y, z };
    };

    const panels = [];
    let count = 0;
    for (let r = 0; r < rows; r++) {
        const t0 = tStart + r * rowStep, t1 = t0 + hPlan;
        const rt0 = t0 - settings.margin, rt1 = t1 + settings.margin;
        for (let c = 0; c < cols; c++) {
            const u0 = uStart + c * (w + settings.gap), u1 = u0 + w;
            const ru0 = u0 - settings.margin, ru1 = u1 + settings.margin;
            const targetArea = (ru1 - ru0) * (rt1 - rt0);
            const tol = Math.max(1e-6, targetArea * 1e-5);
            let covered = 0;
            for (const item of projected) covered += clippedArea(item, ru0, ru1, rt0, rt1);
            if (covered < targetArea - tol) continue;

            const key = `${r}:${c}`;
            const off = offSet.has(key);
            if (!off) count++;
            panels.push({
                key,
                corners: [
                    pointAt(u0, t0, 0),
                    pointAt(u1, t0, 0),
                    pointAt(u1, t1, rise),
                    pointAt(u0, t1, rise)
                ],
                off
            });
        }
    }

    return {
        panels,
        count,
        kwp: round6(count * settings.wp / 1000),
        tilt: tiltDeg,
        azimuth
    };
}

function triangleArea3D(a, b, c) {
    const ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z;
    const vx = c.x - a.x, vy = c.y - a.y, vz = c.z - a.z;
    return Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
}

function quadArea3D(corners) {
    if (!Array.isArray(corners) || corners.length !== 4) return 0;
    return triangleArea3D(corners[0], corners[1], corners[2]) + triangleArea3D(corners[0], corners[2], corners[3]);
}

/** Łączna liczba aktywnych modułów, moc [kWp] i powierzchnia modułów [m²] ze wszystkich połaci. */
export function pvTotals(layouts = []) {
    if (!Array.isArray(layouts)) return { count: 0, kwp: 0, area: 0 };
    let count = 0, kwp = 0, area = 0;
    for (const layout of layouts) {
        if (!layout || typeof layout !== 'object') continue;
        if (Array.isArray(layout.panels)) {
            const active = layout.panels.filter(p => p && !p.off);
            count += Number.isFinite(layout.count) ? layout.count : active.length;
            kwp += Number.isFinite(layout.kwp) ? layout.kwp : 0;
            area += active.reduce((s, p) => s + quadArea3D(p.corners), 0);
        } else {
            count += Number(layout.count) || 0;
            kwp += Number(layout.kwp) || 0;
            area += Number(layout.area) || 0;
        }
    }
    return { count, kwp: round6(kwp), area: round6(area) };
}

// ---- Panele w projekcie: roof.pv = [{ side, off }], rozkład liczony z danych ----

const PV_LIFT = 0.08; // m nad wierzchem dachu do spodu modułu
const PV_THICKNESS = 0.035;

function insideXZ(polygon, x, z) {
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
        const a = polygon[i], b = polygon[j];
        if ((a.z > z) !== (b.z > z) && x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x) inside = !inside;
    }
    return inside;
}

/** Widoczny kawałek połaci w punkcie planu, najwyższy gdy kilka się nakłada. */
export function pieceAt(pieces, x, z) {
    let best = null, top = -Infinity;
    for (const piece of pieces) {
        const y = piece.a * x + piece.b * z + piece.c;
        if (y > top && insideXZ(piece.polygon, x, z)) { best = piece; top = y; }
    }
    return best;
}

/** Rozkłady wszystkich połaci z panelami: [{ roof, side, ...wynik layoutPanels }]. */
export function houseLayouts(pieces, roofs, pv) {
    return roofs.flatMap(roof => (roof.pv || []).map(entry => ({
        roof, side: entry.side ?? null,
        ...layoutPanels(pieces, { roof, side: entry.side ?? null }, { ...pv, off: entry.off })
    })));
}

/** Panel, którego obrys na planie zawiera punkt: { layout, panel } albo null. */
export function panelAt(layouts, x, z) {
    for (const layout of layouts) {
        const panel = layout.panels.find(p => insideXZ(p.corners, x, z));
        if (panel) return { layout, panel };
    }
    return null;
}

/** Nowa lista połaci z panelem włączonym albo wyłączonym. */
export function togglePanel(entries, side, key) {
    return entries.map(e => (e.side ?? null) !== side ? e
        : { ...e, off: (e.off || []).includes(key) ? e.off.filter(k => k !== key) : [...(e.off || []), key] });
}

/** Osiem wierzchołków modułu uniesionego nad dach: spód 0–3, wierzch 4–7. */
export function panelSolid(corners, lift = PV_LIFT, thickness = PV_THICKNESS) {
    const [a, b, , d] = corners;
    const u = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z }, v = { x: d.x - a.x, y: d.y - a.y, z: d.z - a.z };
    let n = { x: u.y * v.z - u.z * v.y, y: u.z * v.x - u.x * v.z, z: u.x * v.y - u.y * v.x };
    const length = Math.hypot(n.x, n.y, n.z) * (n.y < 0 ? -1 : 1) || 1;
    n = { x: n.x / length, y: n.y / length, z: n.z / length };
    return [lift, lift + thickness].flatMap(h => corners.map(p => ({ x: p.x + n.x * h, y: p.y + n.y * h, z: p.z + n.z * h })));
}
