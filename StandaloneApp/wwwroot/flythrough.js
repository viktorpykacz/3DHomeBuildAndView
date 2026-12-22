// Tor kamery do nagrania przelotu i obrotu wokół domu.
// Czyste funkcje bez DOM i Three.js (tests/flythrough.test.mjs). Układ sceny: metry, y w górę, yaw = 0 patrzy na -z, dodatni w lewo.

const TAU = 2 * Math.PI;
const MAX_CORNER_CUT = 0.6;   // maksymalny promień cięcia narożnika [m] (odchylenie od łamanej <= r/4 = 0,15 m)
const MAX_ANGLE_CUT = 0.5;    // maksymalny promień wygładzania zmiany prędkości kątowej [s]
const RAMP_TIME = 0.8;        // docelowy czas łagodnego rozruchu i hamowania [s]
const MAX_RAMP_SHARE = 0.4;   // maksymalny udział rozruchu/hamowania w czasie ruchu (v_max <= 1,67)

/** Kąt równoważny to (różny o wielokrotność 2π), najbliższy from: różnica w zakresie [-π, π]. */
export function unwrapAngle(from, to) {
    let a = to - Math.round((to - from) / TAU) * TAU;
    if (a - from > Math.PI) a -= TAU;
    else if (a - from < -Math.PI) a += TAU;
    return a;
}

const quadBezier = (a, b, c, s) => {
    const u = 1 - s;
    return u * u * a + 2 * u * s * b + s * s * c;
};

/** Łagodny rozruch od zera i hamowanie do zera (profil trapezowy prędkości, symetryczny względem 0,5). */
function easeRamp(u, a) {
    if (a <= 0) return u;
    const v = 1 / (1 - a);
    if (u < a) return 0.5 * v * u * u / a;
    if (u > 1 - a) return 1 - 0.5 * v * (1 - u) * (1 - u) / a;
    return 0.5 + v * (u - 0.5);
}

/**
 * Tor przelotu przez miejsca keys ({ x, y, z, yaw, pitch }).
 * Narożniki łamanej są zaokrąglone krzywą Béziera drugiego stopnia, a kąty rozwijane najkrótszą drogą.
 */
export function flightPath(keys, { speed = 1.2, turnSpeed = 0.9, hold = 0.5 } = {}) {
    if (!Array.isArray(keys) || keys.length < 2) return null;
    const pts = keys.map(k => ({ x: k.x, y: k.y, z: k.z, yaw: k.yaw, pitch: k.pitch }));
    for (let i = 1; i < pts.length; i++) {
        pts[i].yaw = unwrapAngle(pts[i - 1].yaw, pts[i].yaw);
        pts[i].pitch = unwrapAngle(pts[i - 1].pitch, pts[i].pitch);
    }

    const m = pts.length - 1;
    const lengths = new Array(m);
    const dirs = new Array(m);
    const segTimes = new Array(m);
    const yawRates = new Array(m);
    const pitchRates = new Array(m);
    const starts = new Array(m + 1);
    starts[0] = 0;

    for (let i = 0; i < m; i++) {
        const p0 = pts[i], p1 = pts[i + 1];
        const dx = p1.x - p0.x, dy = p1.y - p0.y, dz = p1.z - p0.z;
        const len = Math.hypot(dx, dy, dz);
        lengths[i] = len;
        dirs[i] = len > 0 ? { x: dx / len, y: dy / len, z: dz / len } : { x: 0, y: 0, z: 0 };
        const dYaw = p1.yaw - p0.yaw, dPitch = p1.pitch - p0.pitch;
        const segT = Math.max(len / speed, Math.abs(dYaw) / turnSpeed, Math.abs(dPitch) / turnSpeed, 0.2);
        segTimes[i] = segT;
        yawRates[i] = dYaw / segT;
        pitchRates[i] = dPitch / segT;
        starts[i + 1] = starts[i] + segT;
    }

    const n = pts.length;
    const cuts = new Array(n).fill(0);
    const corners = new Array(n).fill(null);
    const angleCuts = new Array(n).fill(0);
    for (let i = 1; i < n - 1; i++) {
        const r = Math.min(MAX_CORNER_CUT, lengths[i - 1] / 2, lengths[i] / 2);
        cuts[i] = r;
        if (r > 0) {
            const p = pts[i], dPrev = dirs[i - 1], dNext = dirs[i];
            corners[i] = {
                ax: p.x - r * dPrev.x, ay: p.y - r * dPrev.y, az: p.z - r * dPrev.z,
                px: p.x, py: p.y, pz: p.z,
                bx: p.x + r * dNext.x, by: p.y + r * dNext.y, bz: p.z + r * dNext.z
            };
        }
        angleCuts[i] = Math.min(MAX_ANGLE_CUT, segTimes[i - 1] / 2, segTimes[i] / 2);
    }

    const moveDuration = starts[m];
    const h = Math.max(0, hold);
    const duration = moveDuration + 2 * h;
    const rampShare = Math.min(MAX_RAMP_SHARE, RAMP_TIME / moveDuration);
    const first = pts[0], last = pts[n - 1];

    const smoothAngle = (i, alpha, key, rates) => {
        const p0 = pts[i][key], p1 = pts[i + 1][key], segT = segTimes[i];
        const tLeft = alpha * segT, dLeft = angleCuts[i];
        if (alpha <= 0.5 && tLeft < dLeft) {
            const s = 0.5 + tLeft / (2 * dLeft);
            return quadBezier(p0 - dLeft * rates[i - 1], p0, p0 + dLeft * rates[i], s);
        }
        const tRight = (1 - alpha) * segT, dRight = angleCuts[i + 1];
        if (alpha > 0.5 && tRight < dRight) {
            const s = 0.5 - tRight / (2 * dRight);
            return quadBezier(p1 - dRight * rates[i], p1, p1 + dRight * rates[i + 1], s);
        }
        return p0 + alpha * (p1 - p0);
    };

    return {
        duration,
        at(t) {
            const clamped = Number.isFinite(t) ? Math.max(0, Math.min(duration, t)) : 0;
            if (clamped <= h) return { ...first };
            if (clamped >= duration - h) return { ...last };

            const moveT = easeRamp((clamped - h) / moveDuration, rampShare) * moveDuration;
            let lo = 0, hi = m - 1;
            while (lo < hi) {
                const mid = (lo + hi) >> 1;
                if (starts[mid + 1] < moveT) lo = mid + 1;
                else hi = mid;
            }
            const i = lo;
            const alpha = Math.max(0, Math.min(1, (moveT - starts[i]) / segTimes[i]));
            const p0 = pts[i], p1 = pts[i + 1], len = lengths[i];

            let x, y, z;
            const dLeft = alpha * len, rLeft = cuts[i];
            const dRight = (1 - alpha) * len, rRight = cuts[i + 1];
            if (alpha <= 0.5 && dLeft < rLeft) {
                const c = corners[i], s = 0.5 + dLeft / (2 * rLeft);
                x = quadBezier(c.ax, c.px, c.bx, s);
                y = quadBezier(c.ay, c.py, c.by, s);
                z = quadBezier(c.az, c.pz, c.bz, s);
            } else if (alpha > 0.5 && dRight < rRight) {
                const c = corners[i + 1], s = 0.5 - dRight / (2 * rRight);
                x = quadBezier(c.ax, c.px, c.bx, s);
                y = quadBezier(c.ay, c.py, c.by, s);
                z = quadBezier(c.az, c.pz, c.bz, s);
            } else {
                x = p0.x + alpha * (p1.x - p0.x);
                y = p0.y + alpha * (p1.y - p0.y);
                z = p0.z + alpha * (p1.z - p0.z);
            }

            return {
                x, y, z,
                yaw: smoothAngle(i, alpha, 'yaw', yawRates),
                pitch: smoothAngle(i, alpha, 'pitch', pitchRates)
            };
        }
    };
}

const copyTarget = target => Array.isArray(target) ? [...target] : target && typeof target === 'object' ? { ...target } : target;

/** Obrót wokół domu ze stałą prędkością (bez łagodzenia, do zapętlenia filmu). */
export function orbitPath({ target, distance, yaw, pitch }, { duration = 20, turns = 1 } = {}) {
    const dur = duration > 0 ? duration : 20;
    const savedTarget = copyTarget(target);
    return {
        duration: dur,
        at(t) {
            const clamped = Number.isFinite(t) ? Math.max(0, Math.min(dur, t)) : 0;
            const u = clamped / dur;
            return {
                target: copyTarget(savedTarget),
                distance,
                yaw: yaw + TAU * turns * u,
                pitch
            };
        }
    };
}

/** Czasy kolejnych klatek 0, 1/fps, ... mniejsze od duration (bez błędu narastania). */
export function frameTimes(duration, fps) {
    if (!(duration > 0) || !(fps > 0) || !Number.isFinite(duration) || !Number.isFinite(fps)) return [];
    const times = [];
    for (let i = 0; ; i++) {
        const t = i / fps;
        if (t >= duration) break;
        times.push(t);
    }
    return times;
}
