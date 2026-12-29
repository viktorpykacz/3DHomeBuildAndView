// Kontrola projektu: reguły na danych (doświetlenie, wysokość, drzwi, meble w polu otwierania drzwi).
// Czyste funkcje bez DOM i Three.js (tests/checks.test.mjs). Progi są tylko w CHECK_RULES.

/** Progi: doświetlenie jako stosunek podłogi do szyb (1:8), wysokość pomieszczeń na pobyt ludzi, szerokości drzwi. */
export const CHECK_RULES = { daylight: 8, height: 2.5, door: 0.8, wetDoor: 0.7, entrance: 0.9, front: 0.6, passage: 0.6, doorPassage: 0.8, sash: 80, window: 0.3, roofWindow: 0.5, legMin: 1.2, legMax: 2.7, triangleMin: 4.0, triangleMax: 7.9 };

const NOT_HABITABLE = /łaz|wc\b|toalet|korytarz|\bhol\b|komunik|schow|spiżar|garderob|kotłown|techn|gospod|pralni|garaż|wiatroł|przedpok|klatk|schod|pustk|antresol|strych/i;
const WET = /łaz|wc\b|toalet|natrysk|prysznic/i;

/** Pomieszczenie na pobyt ludzi (pokój, salon, sypialnia, kuchnia, gabinet). */
export const isHabitable = name => !NOT_HABITABLE.test(name || '');
export const isWet = name => WET.test(name || '');

const fmt = (v, d = 2) => v.toFixed(d).replace('.', ',');

/** rooms: [{ key, name, area, glass, height }] → problemy { kind, key, message }. height: wysokość w świetle (bez skosów). */
export function checkRooms(rooms) {
    const out = [];
    for (const r of rooms) {
        if (!isHabitable(r.name) || r.area < 4) continue;
        const label = r.name || 'pomieszczenie';
        if (!r.glass) out.push({ kind: 'DAYLIGHT', key: r.key, message: `${label}: brak okien` });
        else if (r.area / r.glass > CHECK_RULES.daylight + 1e-9) out.push({ kind: 'DAYLIGHT', key: r.key, message: `${label}: szyby ${fmt(r.glass)} m² na ${fmt(r.area)} m² podłogi to 1:${fmt(r.area / r.glass, 1)}, potrzeba co najmniej 1:${CHECK_RULES.daylight}` });
        if (r.height != null && r.height < CHECK_RULES.height - 1e-9) out.push({ kind: 'HEIGHT', key: r.key, message: `${label}: wysokość ${fmt(r.height)} m, w domu jednorodzinnym co najmniej ${fmt(CHECK_RULES.height)} m` });
    }
    return out;
}

/** doors: [{ key, width, isEntrance, rooms: [nazwy po obu stronach] }] → problemy z szerokością. */
export function checkDoors(doors) {
    const out = [];
    for (const d of doors) {
        const need = d.isEntrance ? CHECK_RULES.entrance : (d.rooms || []).some(isWet) && !(d.rooms || []).some(n => isHabitable(n) && !isWet(n)) ? CHECK_RULES.wetDoor : CHECK_RULES.door;
        if (d.width < need - 1e-9) out.push({ kind: 'DOOR', key: d.key, message: `${d.isEntrance ? 'Drzwi wejściowe' : `Drzwi (${(d.rooms || []).filter(Boolean).join(' – ') || 'wewnętrzne'})`}: ${Math.round(d.width * 100)} cm, potrzeba co najmniej ${Math.round(need * 100)} cm` });
    }
    return out;
}

/** Narożniki obróconego prostokąta { cx, cz, w, d, angle } (angle jak rotY: lokalne z w stronę (sin, cos)). */
export function rectCorners({ cx, cz, w, d, angle = 0 }) {
    const s = Math.sin(angle), c = Math.cos(angle), ux = [c, -s], uz = [s, c];
    return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [cx + ux[0] * a * w / 2 + uz[0] * b * d / 2, cz + ux[1] * a * w / 2 + uz[1] * b * d / 2]);
}

/** Czy dwa obrócone prostokąty zachodzą na siebie (twierdzenie o osi rozdzielającej); styk nie liczy się. */
export function rectsOverlap(a, b, margin = 0.01) {
    const pa = rectCorners(a), pb = rectCorners(b);
    for (const poly of [pa, pb]) {
        for (let i = 0; i < 4; i++) {
            const [x1, z1] = poly[i], [x2, z2] = poly[(i + 1) % 4], axis = [z1 - z2, x2 - x1];
            const proj = p => p.map(([x, z]) => x * axis[0] + z * axis[1]);
            const ra = proj(pa), rb = proj(pb), len = Math.hypot(...axis) || 1;
            if (Math.max(...ra) <= Math.min(...rb) + margin * len || Math.max(...rb) <= Math.min(...ra) + margin * len) return false;
        }
    }
    return true;
}

/** swings: [{ key, rect }] pola otwierania skrzydeł; furniture: [{ key, name, rect }] → meble stojące w polu otwierania. */
export function checkSwings(swings, furniture) {
    const out = [];
    for (const s of swings) for (const f of furniture) {
        if (rectsOverlap(s.rect, f.rect)) out.push({ kind: 'SWING', key: f.key, door: s.key, message: `${f.name} stoi w polu otwierania drzwi` });
    }
    return out;
}

/** Odległość wzdłuż półprostej z punktu p w kierunku dir do obróconego prostokąta albo Infinity. */
export function rayToRect(p, dir, r) {
    const s = Math.sin(r.angle || 0), c = Math.cos(r.angle || 0), ux = [c, -s], uz = [s, c];
    const local = (x, z) => [x * ux[0] + z * ux[1], x * uz[0] + z * uz[1]];
    const [px, pz] = local(p.x - r.cx, p.z - r.cz), [dx, dz] = local(dir.x, dir.z);
    let t0 = 0, t1 = Infinity;
    for (const [o, d, h] of [[px, dx, r.w / 2], [pz, dz, r.d / 2]]) {
        if (Math.abs(d) < 1e-12) { if (o < -h || o > h) return Infinity; continue; }
        let a = (-h - o) / d, b = (h - o) / d;
        if (a > b) [a, b] = [b, a];
        t0 = Math.max(t0, a); t1 = Math.min(t1, b);
        if (t0 > t1) return Infinity;
    }
    return t0;
}

/**
 * Miejsce przed frontem mebli (szafy, szafki, łazienka): pieces [{ key, name, rect }] mają front od strony lokalnego +z.
 * obstacles [{ key, rect }] to inne meble i ściany. Wolne miejsce mierzone środkiem i bokami frontu; liczy się środkowa z trzech wartości.
 */
export function checkFronts(pieces, obstacles) {
    const out = [];
    for (const piece of pieces) {
        const { cx, cz, w, d, angle = 0 } = piece.rect, dir = { x: Math.sin(angle), z: Math.cos(angle) }, side = { x: Math.cos(angle), z: -Math.sin(angle) };
        const others = obstacles.filter(o => o.key !== piece.key);
        const free = [-0.4, 0, 0.4].map(k => {
            const p = { x: cx + dir.x * (d / 2 + 0.005) + side.x * k * w, z: cz + dir.z * (d / 2 + 0.005) + side.z * k * w };
            return Math.min(...others.map(o => rayToRect(p, dir, o.rect)));
        }).sort((a, b) => a - b)[1];
        if (free < CHECK_RULES.front - 1e-9 && free > 0.02) out.push({ kind: 'FRONT', key: piece.key, message: `${piece.name}: przed frontem ${Math.round(free * 100)} cm wolnego miejsca, potrzeba co najmniej ${Math.round(CHECK_RULES.front * 100)} cm` });
    }
    return out;
}

/**
 * Meble zasłaniające okna: windows [{ key, a, b, sill, top, reach }] (odcinek okna na osi ściany, reach = pół grubości ściany + odstęp),
 * furniture [{ key, name, rect, y0, y1 }]. Mebel zasłania okno, gdy stoi przed nim (zachodzi na jego szerokość więcej niż 2 cm),
 * bliżej ściany niż reach, i sięga wyżej niż parapet. Szafka obok okna go nie zasłania.
 */
export function checkWindows(windows, furniture) {
    const out = [];
    for (const win of windows) for (const f of furniture) {
        if (f.y1 < win.sill + 0.05 || f.y0 > win.top) continue;
        const length = Math.hypot(win.b.x - win.a.x, win.b.z - win.a.z), d = { x: (win.b.x - win.a.x) / length, z: (win.b.z - win.a.z) / length };
        const corners = rectCorners(f.rect).map(([x, z]) => [(x - win.a.x) * d.x + (z - win.a.z) * d.z, (z - win.a.z) * d.x - (x - win.a.x) * d.z]);
        const us = corners.map(c => c[0]), vs = corners.map(c => c[1]), isBefore = Math.min(length, Math.max(...us)) - Math.max(0, Math.min(...us)) > 0.02;
        if (isBefore && Math.min(...vs) < win.reach && Math.max(...vs) > -win.reach) out.push({ kind: 'WINDOW', key: f.key, window: win.key, message: `${f.name} zasłania okno (sięga ${Math.round(f.y1 * 100)} cm, parapet na ${Math.round(win.sill * 100)} cm)` });
    }
    return out;
}

/**
 * Meble zasłaniające okna dachowe: windows [{ key, rect, under }], furniture [{ key, name, rect, y0, y1, topAt? }].
 * Na siatce próbek w układzie okna (co najwyżej co 5 cm, co najmniej 8 × 8) liczy część pola okna, gdzie rzut mebla
 * nachodzi na okno i do spodu dachu under(x, z) zostaje mniej niż CHECK_RULES.roofWindow; zgłasza od 5% pola okna.
 */
export function checkRoofWindows(windows, furniture) {
    const out = [], steps = len => Math.max(8, Math.ceil((len - 1e-9) / 0.1) * 2);
    for (const win of windows) {
        const { cx, cz, w, d, angle = 0 } = win.rect;
        if (!(w > 0 && d > 0)) continue;
        let samples = null;
        for (const f of furniture) {
            if (!rectsOverlap(win.rect, f.rect, 0)) continue;
            if (!samples) {
                const nx = steps(w), nz = steps(d), s = Math.sin(angle), c = Math.cos(angle);
                samples = [];
                for (let i = 0; i < nx; i++) {
                    const u = ((i + 0.5) / nx - 0.5) * w;
                    for (let j = 0; j < nz; j++) {
                        const v = ((j + 0.5) / nz - 0.5) * d, x = cx + c * u + s * v, z = cz - s * u + c * v;
                        samples.push([x, z, win.under(x, z)]);
                    }
                }
            }
            let hits = 0;
            for (const [x, z, roofY] of samples) {
                if (roofY == null) continue;
                const [fx, fz] = localPoint(f.rect, x, z);
                if (Math.abs(fx) > f.rect.w / 2 || Math.abs(fz) > f.rect.d / 2) continue;
                const top = f.topAt ? (f.topAt(x, z) ?? f.y1) : f.y1;
                if (roofY - top < CHECK_RULES.roofWindow - 1e-9) hits++;
            }
            const ratio = hits / samples.length;
            if (ratio >= 0.05 - 1e-9) {
                const pct = Math.min(100, Math.max(5, Math.round(ratio * 20) * 5));
                out.push({ kind: 'WINDOW', key: f.key, window: win.key, message: `${f.name} zasłania okno dachowe (${pct}% okna)` });
            }
        }
    }
    return out;
}

/** Trójkąt roboczy kuchni: kitchens [{ key, name, sink, hob, fridge }] (punkty przed frontami). Boki 1,2–2,7 m, razem 4–7,9 m. */
export function checkKitchens(kitchens) {
    const out = [], m = v => fmt(v, 2);
    for (const k of kitchens) {
        const legs = [['zlew–płyta', k.sink, k.hob], ['płyta–lodówka', k.hob, k.fridge], ['lodówka–zlew', k.fridge, k.sink]].map(([label, a, b]) => ({ label, length: Math.hypot(a.x - b.x, a.z - b.z) }));
        const total = legs.reduce((s, l) => s + l.length, 0), bad = legs.filter(l => l.length < CHECK_RULES.legMin || l.length > CHECK_RULES.legMax);
        const problems = [
            ...bad.map(l => `${l.label} ${m(l.length)} m`),
            ...(total < CHECK_RULES.triangleMin || total > CHECK_RULES.triangleMax ? [`razem ${m(total)} m`] : [])
        ];
        if (problems.length) out.push({ kind: 'KITCHEN', key: k.key, message: `${k.name}: trójkąt roboczy ${problems.join(', ')} (boki ${m(CHECK_RULES.legMin)}–${m(CHECK_RULES.legMax)} m, razem ${m(CHECK_RULES.triangleMin)}–${m(CHECK_RULES.triangleMax)} m)` });
    }
    return out;
}

const localPoint = (r, x, z) => {
    const s = Math.sin(r.angle || 0), c = Math.cos(r.angle || 0), dx = x - r.cx, dz = z - r.cz;
    return [dx * c - dz * s, dx * s + dz * c];
};
/** Odległość punktu od obróconego prostokąta (0 w środku). */
const rectDistance = (r, x, z) => {
    const [a, b] = localPoint(r, x, z);
    return Math.hypot(Math.max(0, Math.abs(a) - r.w / 2), Math.max(0, Math.abs(b) - r.d / 2));
};

/**
 * Szerokość przejść na kondygnacji, na siatce co STEP: najszersza droga między dwojgiem drzwi oraz od drzwi do mebla.
 * walls [prostokąty] (także schody i otwory w stropie), furniture [prostokąty] zawężające przejście,
 * doors [{ key, name, x, z, nx, nz, width }] to strony drzwi: punkt na licu ściany i kierunek do pomieszczenia,
 * targets [{ key, name, rect, front }] meble, do których trzeba dojść (front: tylko od przodu, inaczej z dowolnej strony).
 * Komórki dochodzą od najluźniejszych, więc miejsce połączenia dwóch obszarów to najwęższy punkt najszerszej drogi między nimi.
 */
export function checkPassages({ walls, furniture, doors, targets }) {
    const STEP = 0.025, REACH = 0.45, MAX = 0.6, out = [];
    if (!walls.length || !doors.length) return out;
    const corners = walls.flatMap(rectCorners), xs = corners.map(p => p[0]), zs = corners.map(p => p[1]);
    const x0 = Math.min(...xs), z0 = Math.min(...zs), nx = Math.ceil((Math.max(...xs) - x0) / STEP) + 1, nz = Math.ceil((Math.max(...zs) - z0) / STEP) + 1;
    const clear = new Float32Array(nx * nz).fill(MAX), solid = new Uint8Array(nx * nz);
    const at = i => [x0 + (i % nx) * STEP, z0 + Math.floor(i / nx) * STEP];
    const eachNear = (r, reach, fn) => {
        const pts = rectCorners(r), bound = (k, o, n) => [Math.max(0, Math.floor((Math.min(...pts.map(p => p[k])) - reach - o) / STEP)), Math.min(n - 1, Math.ceil((Math.max(...pts.map(p => p[k])) + reach - o) / STEP))];
        const [i0, i1] = bound(0, x0, nx), [j0, j1] = bound(1, z0, nz);
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) fn(j * nx + i, x0 + i * STEP, z0 + j * STEP);
    };
    const block = (r, isWall) => eachNear(r, MAX, (i, x, z) => {
        const d = rectDistance(r, x, z);
        if (d < clear[i]) clear[i] = d;
        if (!d && isWall) solid[i] = 1;
    });
    walls.forEach(r => block(r, true));
    furniture.forEach(r => block(r, false));
    const seen = (x, z, tx, tz) => { // ściana między miejscem stania a meblem
        const n = Math.ceil(Math.hypot(tx - x, tz - z) / STEP);
        for (let k = 1; k < n; k++) {
            const i = Math.round((x + (tx - x) * k / n - x0) / STEP), j = Math.round((z + (tz - z) * k / n - z0) / STEP);
            if (solid[j * nx + i]) return false;
        }
        return true;
    };

    // Miejsca, z których korzysta się z drzwi i mebli: komórka → numery
    const terminals = [...doors.map(door => ({ door })), ...targets.map(target => ({ target }))], spots = new Map();
    const addSpot = (i, t) => { if (!solid[i] && clear[i] > 0) { if (!spots.has(i)) spots.set(i, []); spots.get(i).push(t); } };
    terminals.forEach(({ door, target }, t) => {
        if (door) eachNear({ cx: door.x, cz: door.z, w: 0, d: 0 }, REACH + door.width / 2, (i, x, z) => {
            const dx = x - door.x, dz = z - door.z, ahead = dx * door.nx + dz * door.nz;
            if (ahead > 0 && ahead <= REACH && Math.abs(dx * door.nz - dz * door.nx) <= door.width / 2) addSpot(i, t);
        });
        else eachNear(target.rect, REACH, (i, x, z) => {
            const r = target.rect, [a, b] = localPoint(r, x, z), d = rectDistance(r, x, z);
            if (!d || d > REACH || (target.front && (b < r.d / 2 || Math.abs(a) > r.w / 2))) return;
            const s = Math.sin(r.angle || 0), c = Math.cos(r.angle || 0), ca = Math.max(-r.w / 2, Math.min(r.w / 2, a)), cb = Math.max(-r.d / 2, Math.min(r.d / 2, b));
            if (seen(x, z, r.cx + ca * c + cb * s, r.cz - ca * s + cb * c)) addSpot(i, t);
        });
    });

    const buckets = Array.from({ length: Math.round(MAX * 1000) + 1 }, () => []);
    for (let i = 0; i < clear.length; i++) if (!solid[i]) buckets[Math.round(clear[i] * 1000)].push(i);
    const parent = new Int32Array(nx * nz).fill(-1), groups = new Map(), placed = new Set(), reached = new Set();
    const find = i => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
    const report = (width, i, need, key, text) => {
        const [x, z] = at(i);
        if (width < need - STEP / 2) out.push({ kind: 'PASSAGE', ...key, x, z, width, message: width > 0.05 ? `Przejście ${text} ma ok. ${Math.round(width * 100)} cm, potrzeba co najmniej ${Math.round(need * 100)} cm` : `Meble całkiem zastawiają przejście ${text}` });
    };
    const names = list => { const all = [...new Set(list.map(t => terminals[t].target.name))]; return all.slice(0, 3).join(', ') + (all.length > 3 ? ' i dalej' : ''); };
    // Do mebla można dojść z każdego miejsca przy nim; pierwsze połączenie z drzwiami jest najszersze
    const arrive = (list, width, i) => {
        const fresh = [...list].filter(t => !reached.has(t));
        if (!fresh.length) return;
        fresh.forEach(t => reached.add(t));
        const keys = fresh.map(t => terminals[t].target.key);
        report(width, i, CHECK_RULES.passage, { key: keys[0], keys }, `do: ${names(fresh)}`);
    };
    const join = (a, b, level, i) => {
        a = find(a); b = find(b);
        if (a === b) return;
        const A = groups.get(a), B = groups.get(b), width = level ? level * 0.002 + STEP / 2 : 0;
        parent[b] = a;
        if (!B) return;
        groups.delete(b);
        if (!A) { groups.set(a, B); return; }
        if (A.doors.length && B.doors.length) {
            const [p, q] = [A.doors[0], B.doors[0]].map(t => terminals[t].door);
            report(width, i, CHECK_RULES.doorPassage, { key: p.key, keys: [p.key, q.key] }, `między drzwiami (${p.name} i ${q.name})`);
        }
        for (const [from, to] of [[A, B], [B, A]]) if (from.doors.length && !to.doors.length) arrive(to.targets, width, i);
        const doorsAll = [...A.doors, ...B.doors];
        groups.set(a, { doors: doorsAll, targets: doorsAll.length ? new Set() : new Set([...A.targets, ...B.targets]) });
    };
    for (let level = buckets.length - 1; level >= 0; level--) for (const i of buckets[level]) {
        parent[i] = i;
        const own = (spots.get(i) || []).filter(t => !placed.has(t) && !reached.has(t));
        if (own.length) {
            const doorsHere = own.filter(t => terminals[t].door), targetsHere = own.filter(t => terminals[t].target);
            doorsHere.forEach(t => placed.add(t));
            if (doorsHere.length) arrive(targetsHere, level * 0.002 + STEP / 2, i);
            groups.set(i, { doors: doorsHere, targets: new Set(doorsHere.length ? [] : targetsHere) });
        }
        const cx = i % nx;
        for (const [ok, n] of [[cx > 0, i - 1], [cx < nx - 1, i + 1], [true, i - nx], [true, i + nx]]) {
            if (ok && n >= 0 && n < parent.length && parent[n] >= 0) join(i, n, level, i);
        }
    }
    return out;
}

/**
 * Otwieranie okien do środka: sashes [{ key, hinge {x,z}, along [x,z], inward [x,z], length, sill, top }], skrzydło zamknięte leży
 * wzdłuż along i obraca się w stronę inward. Mebel wyższy niż parapet zatrzymuje je pod kątem mniejszym niż CHECK_RULES.sash.
 */
export function checkSashes(sashes, furniture) {
    const worst = new Map();
    for (const s of sashes) for (const f of furniture) {
        if (f.y1 < s.sill + 0.01 || f.y0 > s.top) continue;
        let angle = 90;
        for (let deg = 5; deg < 90 && angle === 90; deg += 5) {
            const c = Math.cos(deg * Math.PI / 180), k = Math.sin(deg * Math.PI / 180), dir = [s.along[0] * c + s.inward[0] * k, s.along[1] * c + s.inward[1] * k];
            for (let r = 0.05; r <= s.length + 1e-9; r += 0.05) if (rectDistance(f.rect, s.hinge.x + dir[0] * r, s.hinge.z + dir[1] * r) < 0.001) { angle = deg; break; }
        }
        const key = `${s.key}|${f.key}`;
        if (angle < CHECK_RULES.sash && angle < (worst.get(key)?.angle ?? 90)) worst.set(key, { angle, s, f });
    }
    return [...worst.values()].map(({ angle, s, f }) => ({ kind: 'SASH', key: f.key, window: s.key, angle, message: `${f.name} zatrzyma skrzydło okna otwierane do środka przy ok. ${angle}° (sięga ${Math.round(f.y1 * 100)} cm, parapet na ${Math.round(s.sill * 100)} cm)` }));
}
