// Strzałka od prostokąta notatki do wskazywanego punktu.
// Czyste funkcje bez DOM i Three.js (testy: tests/notes.test.mjs).

const pt = (x, y) => [x + 0, y + 0];

/**
 * Linia odniesienia i trójkątny grot od brzegu prostokąta `box` ({ width, height }) o środku `center` do punktu `tip`.
 * Wszystkie wielkości w jednej jednostce; zwraca `null`, gdy `tip` leży w prostokącie albo na jego brzegu.
 */
export function noteLeader(center, box, tip, head) {
    const [cx, cy] = center, [tx, ty] = tip;
    const hx = Math.max(0, box.width / 2), hy = Math.max(0, box.height / 2);
    const x0 = cx - hx, x1 = cx + hx, y0 = cy - hy, y1 = cy + hy;
    if (tx >= x0 && tx <= x1 && ty >= y0 && ty <= y1) return null;

    const dx = tx - cx, dy = ty - cy;
    const txExit = dx !== 0 ? hx / Math.abs(dx) : Infinity;
    const tyExit = dy !== 0 ? hy / Math.abs(dy) : Infinity;
    const start = txExit <= tyExit
        ? pt(dx > 0 ? x1 : x0, Math.min(y1, Math.max(y0, cy + dy * txExit)))
        : pt(Math.min(x1, Math.max(x0, cx + dx * tyExit)), dy > 0 ? y1 : y0);

    const dist = Math.hypot(tx - start[0], ty - start[1]), len = Math.hypot(dx, dy);
    if (!(dist > 0) || !(len > 0)) return null;

    const ux = dx / len, uy = dy / len, nx = -uy, ny = ux;
    const h = Math.max(0, Math.min(head, dist)), half = h * 0.3, lineLen = Math.max(0, dist - head);
    const base = pt(start[0] + ux * lineLen, start[1] + uy * lineLen);
    return {
        line: [start, base],
        head: [pt(tx, ty), pt(base[0] + nx * half, base[1] + ny * half), pt(base[0] - nx * half, base[1] - ny * half)]
    };
}
