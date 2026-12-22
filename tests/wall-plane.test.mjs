import test from 'node:test';
import assert from 'node:assert/strict';
import { planeFaces, splitAcross } from '../StandaloneApp/wwwroot/wall-plane.js';

const near = (a, b, eps = 1e-4) => assert.ok(Math.abs(a - b) <= eps, `${a} != ${b}`);

function makeFace({
    x1, z1, x2, z2, side = 1, half = 0.2,
    from = 0, to = null, y0 = 0, y1 = 2.75, ranges = [[-Infinity, Infinity]]
}) {
    const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz);
    const dir = { x: dx / len, z: dz / len };
    const normal = { x: (-dir.z * side) || 0, z: (dir.x * side) || 0 };
    return { start: { x: x1, z: z1 }, dir, normal, half, from, to: to ?? len, y0, y1, ranges };
}

const facePoint = (f, u) => ({
    x: f.start.x + f.dir.x * u + f.normal.x * f.half,
    z: f.start.z + f.dir.z * u + f.normal.z * f.half
});

function deepFreeze(obj) {
    if (obj && typeof obj === 'object' && !Object.isFrozen(obj)) {
        Object.freeze(obj);
        for (const v of Object.values(obj)) deepFreeze(v);
    }
    return obj;
}

test('dwa piętra przesunięte o 4 mm łączą się w jedną płaszczyznę, bez duplikatów i zawsze z target na początku', () => {
    const ground = makeFace({ x1: 0, z1: 0, x2: 10, z2: 0, from: -0.2, to: 10.2, y0: 0, y1: 2.75 });
    const upper = makeFace({ x1: 0.004, z1: 0.004, x2: 10.004, z2: 0.004, from: -0.2, to: 10.2, y0: 3.05, y1: 5.8 });

    // target nieobecny w faces
    const m1 = planeFaces(ground, [upper]);
    assert.deepEqual(m1.map(m => m.face), [ground, upper]);
    assert.deepEqual([m1[0].sign, m1[0].shift], [1, 0]);
    assert.equal(m1[1].sign, 1);
    near(m1[1].shift, 0.004);

    // duplikaty w faces (w tym target na końcu) nie powtarzają się w wyniku
    const m2 = planeFaces(ground, [upper, ground, upper]);
    assert.deepEqual(m2.map(m => m.face), [ground, upper]);
});

test('ściany narysowane w przeciwne strony dostają te same miejsca w świecie', () => {
    const ground = makeFace({ x1: 0, z1: 0, x2: 10, z2: 0, side: 1, y0: 0, y1: 2.75 });
    const upperRev = makeFace({ x1: 10, z1: 0, x2: 0, z2: 0, side: -1, y0: 3.05, y1: 5.8 });

    const members = planeFaces(ground, [upperRev]);
    assert.equal(members.length, 2);
    assert.deepEqual([members[1].sign, members[1].shift], [-1, 10]);

    const parts = splitAcross({ s0: 1.5, s1: 4.2, y0: 0, y1: 5.8 }, members);
    assert.deepEqual(parts, [
        { face: ground, u0: 1.5, u1: 4.2, y0: 0, y1: Infinity },
        { face: upperRev, u0: 5.8, u1: 8.5, y0: 0, y1: Infinity }
    ]);

    // Punkty początkowe i końcowe kawałków pokrywają ten sam odcinek x ∈ [1.5, 4.2] na z = 0.2
    const gA = facePoint(ground, parts[0].u0), gB = facePoint(ground, parts[0].u1);
    const uA = facePoint(upperRev, parts[1].u1), uB = facePoint(upperRev, parts[1].u0);
    near(gA.x, 1.5); near(uA.x, 1.5);
    near(gB.x, 4.2); near(uB.x, 4.2);
    near(gA.z, 0.2); near(uA.z, 0.2);
});

test('dwa odcinki w linii o różnych grubościach, ale wspólnym licu', () => {
    // Oś grubszej ściany (0.44 m) na z = 0 → lico na z = 0.22; oś cieńszej (0.24 m) na z = 0.10 → lico też na z = 0.22
    const thick = makeFace({ x1: 0, z1: 0, x2: 5, z2: 0, half: 0.22, from: -0.22, to: 5 });
    const thin = makeFace({ x1: 5, z1: 0.10, x2: 9, z2: 0.10, half: 0.12, from: 0, to: 4.12 });

    const members = planeFaces(thick, [thin]);
    assert.deepEqual(members, [
        { face: thick, sign: 1, shift: 0 },
        { face: thin, sign: 1, shift: 5 }
    ]);

    const parts = splitAcross({ s0: 2, s1: 7.5, y0: 0.5, y1: 2.0 }, members);
    assert.deepEqual(parts, [
        { face: thick, u0: 2, u1: 5, y0: 0.5, y1: 2 },
        { face: thin, u0: 0, u1: 2.5, y0: 0.5, y1: 2 }
    ]);
});

test('połączenie przechodnie i brak połączenia przez dużą przerwę lub niewidoczne lico', () => {
    const left = makeFace({ x1: 0, z1: 0, x2: 3, z2: 0 });
    const bridge = makeFace({ x1: 3.25, z1: 0, x2: 5.75, z2: 0 });
    const right = makeFace({ x1: 6, z1: 0, x2: 9, z2: 0 });
    const far = makeFace({ x1: 10.5, z1: 0, x2: 13, z2: 0 });
    const hiddenBridge = makeFace({ x1: 9, z1: 0, x2: 10.5, z2: 0, ranges: [[20, 30]] });

    // Przechodnio przez bridge (nawet gdy right występuje wcześniej w tablicy), ale bez far i bez hiddenBridge
    const transitive = planeFaces(left, [far, right, hiddenBridge, bridge]);
    assert.deepEqual(transitive.map(m => m.face), [left, right, bridge]);

    // Bez łącznika przerwa 3 m > gap (0.35 m) rozłącza right
    assert.deepEqual(planeFaces(left, [right]).map(m => m.face), [left]);

    // Przechodnio w pionie przez trzy kondygnacje i brak połączenia po usunięciu środkowej (odstęp > rise = 1 m)
    const f0 = makeFace({ x1: 0, z1: 0, x2: 5, z2: 0, y0: 0, y1: 2.75 });
    const f1 = makeFace({ x1: 0, z1: 0, x2: 5, z2: 0, y0: 3.05, y1: 5.8 });
    const f2 = makeFace({ x1: 0, z1: 0, x2: 5, z2: 0, y0: 6.1, y1: 8.85 });
    assert.deepEqual(planeFaces(f0, [f2, f1]).map(m => m.face), [f0, f2, f1]);
    assert.deepEqual(planeFaces(f0, [f2]).map(m => m.face), [f0]);
    assert.deepEqual(planeFaces(f0, [f2], { rise: 3.5 }).map(m => m.face), [f0, f2]);
    assert.deepEqual(planeFaces(left, [right], { gap: 3 }).map(m => m.face), [left, right]);

    // Gdy samo target nie ma widocznej części, i tak wraca na pierwszym miejscu (samo)
    const emptyTarget = makeFace({ x1: 0, z1: 0, x2: 3, z2: 0, ranges: [] });
    assert.deepEqual(planeFaces(emptyTarget, [left, bridge]), [{ face: emptyTarget, sign: 1, shift: 0 }]);
});

test('ściana cofnięta o 20 cm i lico po drugiej stronie tej samej ściany odpadają', () => {
    const front = makeFace({ x1: 0, z1: 0, x2: 8, z2: 0, side: 1, half: 0.2 });
    const backSameWall = makeFace({ x1: 0, z1: 0, x2: 8, z2: 0, side: -1, half: 0.2 });
    const recessed20cm = makeFace({ x1: 0, z1: -0.2, x2: 8, z2: -0.2, side: 1, half: 0.2 });
    const alignedToBack = makeFace({ x1: 0, z1: -0.4, x2: 8, z2: -0.4, side: 1, half: 0.2 });

    assert.deepEqual(
        planeFaces(front, [backSameWall, recessed20cm, alignedToBack]),
        [{ face: front, sign: 1, shift: 0 }]
    );
});

test('ściana pod kątem 30°: dwa piętra, odwrócony odcinek o innej grubości i odrzucenie cofniętej', () => {
    const angle = Math.PI / 6;
    const cos = Math.cos(angle), sin = Math.sin(angle);
    const nx = -sin, nz = cos;

    // Parter: od 0 do 6 m wzdłuż kąta 30°, half = 0.20
    const target = makeFace({ x1: 0, z1: 0, x2: 6 * cos, z2: 6 * sin, half: 0.2, y0: 0, y1: 2.75 });

    // Piętro narysowane w przeciwną stronę (od 6 do 0 m), przesunięte o 4 mm na zewnątrz, half = 0.14 (wspólne lico + 4 mm)
    const shiftNormal = 0.2 + 0.004 - 0.14;
    const upperRev = makeFace({
        x1: 6 * cos + nx * shiftNormal, z1: 6 * sin + nz * shiftNormal,
        x2: nx * shiftNormal, z2: nz * shiftNormal,
        side: -1, half: 0.14, y0: 3.05, y1: 5.8
    });

    // Drugi odcinek na parterze od 6 do 10 m, wspólne lico, half = 0.12
    const dn = 0.2 - 0.12;
    const ext = makeFace({
        x1: 6 * cos + nx * dn, z1: 6 * sin + nz * dn,
        x2: 10 * cos + nx * dn, z2: 10 * sin + nz * dn,
        half: 0.12, y0: 0, y1: 2.75
    });

    // Ściana cofnięta o 20 cm prostopadle do lica
    const recessed = makeFace({
        x1: -nx * 0.2, z1: -nz * 0.2,
        x2: 6 * cos - nx * 0.2, z2: 6 * sin - nz * 0.2,
        half: 0.2, y0: 0, y1: 2.75
    });

    const members = planeFaces(target, [upperRev, ext, recessed]);
    assert.deepEqual(members.map(m => m.face), [target, upperRev, ext]);
    assert.equal(members[1].sign, -1);
    near(members[1].shift, 6);
    near(members[2].shift, 6);

    const parts = splitAcross({ s0: 2, s1: 8.5, y0: 0, y1: 4.45 }, members);
    assert.deepEqual(parts, [
        { face: target, u0: 2, u1: 6, y0: 0, y1: Infinity },
        { face: upperRev, u0: 0, u1: 4, y0: 0, y1: 1.4 },
        { face: ext, u0: 0, u1: 2.5, y0: 0, y1: Infinity }
    ]);

    // Koniec na górnym piętrze (u0 = 0 → s = 6, u1 = 4 → s = 2) leży dokładnie nad target (o 4 mm wzdłuż normalnej)
    const pTarget2 = facePoint(target, 2), pUpper4 = facePoint(upperRev, 4);
    near(Math.hypot(pUpper4.x - pTarget2.x, pUpper4.z - pTarget2.z), 0.004);
});

test('ranges z nieskończonością, stykające się (do 1 mm), nakładające i rozłączne', () => {
    const face = makeFace({
        x1: 0, z1: 0, x2: 10, z2: 0, from: -0.2, to: 10.2,
        ranges: [
            [7, Infinity],        // rozłączny z poprzednimi, wychodzi w +Infinity poza to = 10.2
            [2, 3.5],             // nakłada się z [1, 2.2]
            [3.5008, 5],          // styka się z poprzednim w granicach 0.8 mm <= 1 mm
            [-Infinity, 1],       // wychodzi w -Infinity poza from = -0.2 i styka się z [1, 2.2]
            [1, 2.2]
        ]
    });

    const members = planeFaces(face, []);
    const parts = splitAcross({ s0: -1, s1: 12, y0: 0, y1: 2.75 }, members);
    assert.deepEqual(parts, [
        { face, u0: -0.2, u1: 5, y0: 0, y1: Infinity },
        { face, u0: 7, u1: 10.2, y0: 0, y1: Infinity }
    ]);

    // Na ścianie odwróconej kawałki nadal są zwrócone z u rosnąco
    const rev = makeFace({
        x1: 10, z1: 0, x2: 0, z2: 0, side: -1,
        ranges: [[6, 9], [1, 4]]
    });
    const revParts = splitAcross({ s0: 0, s1: 10, y0: 0.4, y1: 2.0 }, planeFaces(face, [rev]));
    const onRev = revParts.filter(p => p.face === rev);
    assert.deepEqual(onRev, [
        { face: rev, u0: 1, u1: 4, y0: 0.4, y1: 2 },
        { face: rev, u0: 6, u1: 9, y0: 0.4, y1: 2 }
    ]);
});

test('wysokości prostokąta, zaokrąglenie do 0,1 mm i pomijanie wąskich oraz niskich skrawków (< 2 cm)', () => {
    const ground = makeFace({ x1: 0, z1: 0, x2: 6, z2: 0, y0: 0, y1: 2.75 });
    const upper = makeFace({ x1: 0.004, z1: 0, x2: 6.004, z2: 0, y0: 3.05, y1: 5.8 });
    const side = makeFace({ x1: 6, z1: 0, x2: 10, z2: 0, y0: 0, y1: 2.75 });
    const members = planeFaces(ground, [upper, side]);

    // 1. Prostokąt od ziemi do dachu (także 8 mm przed wierzchem <= 1 cm)
    assert.deepEqual(splitAcross({ s0: 1, s1: 4, y0: -0.3, y1: 5.792 }, members), [
        { face: ground, u0: 1, u1: 4, y0: 0, y1: Infinity },
        { face: upper, u0: 0.996, u1: 3.996, y0: 0, y1: Infinity }
    ]);

    // 2. Tylko górne piętro
    assert.deepEqual(splitAcross({ s0: 1, s1: 4, y0: 3.35, y1: 5.8 }, members), [
        { face: upper, u0: 0.996, u1: 3.996, y0: 0.3, y1: Infinity }
    ]);

    // 3. Kończący się w połowie górnego piętra (5.45 - 3.05 w IEEE 754 daje 2.4000000000000004 → ma być czyste 2.4)
    const halfUpper = splitAcross({ s0: 0.1 + 0.2, s1: 4, y0: 0, y1: 5.45 }, members);
    assert.deepEqual(halfUpper, [
        { face: ground, u0: 0.3, u1: 4, y0: 0, y1: Infinity },
        { face: upper, u0: 0.296, u1: 3.996, y0: 0, y1: 2.4 }
    ]);
    assert.equal(String(halfUpper[1].y1), '2.4');
    assert.equal(String(halfUpper[0].u0), '0.3');

    // 4. Wąski skrawek w poziomie (1,5 cm na side i 4 mm przesunięcia na upper) zostaje pominięty, a 2 cm zostaje
    assert.deepEqual(splitAcross({ s0: 0, s1: 6.015, y0: 0, y1: 2.0 }, members), [
        { face: ground, u0: 0, u1: 6, y0: 0, y1: 2 }
    ]);
    assert.equal(splitAcross({ s0: 0, s1: 6.02, y0: 0, y1: 2.0 }, members).length, 2);

    // 5. Niski skrawek w pionie (zahacza tylko górne 1,5 cm parteru mimo sięgania góry parteru) odpada
    assert.deepEqual(splitAcross({ s0: 1, s1: 3, y0: 2.735, y1: 5.8 }, members), [
        { face: upper, u0: 0.996, u1: 2.996, y0: 0, y1: Infinity }
    ]);
});

test('planeFaces i splitAcross nie zmieniają żadnego z przekazanych argumentów', () => {
    const target = makeFace({ x1: 0, z1: 0, x2: 5, z2: 0, ranges: [[3, 5], [0, 2]] });
    const other = makeFace({ x1: 5, z1: 0, x2: 9, z2: 0, ranges: [[2, 4], [0, 2.0005]] });
    const faces = [other, target];
    const opts = { offset: 0.05, gap: 0.35, rise: 1 };
    const rect = { s0: 1, s1: 8, y0: 0.2, y1: 2.5 };

    const snapshot = structuredClone({ target, other, faces, opts, rect });
    deepFreeze(target);
    deepFreeze(other);
    deepFreeze(faces);
    deepFreeze(opts);
    deepFreeze(rect);

    const members = planeFaces(target, faces, opts);
    deepFreeze(members);
    const pieces = splitAcross(rect, members);

    assert.equal(pieces.length, 3);
    assert.deepEqual({ target, other, faces, opts, rect }, snapshot);
});
