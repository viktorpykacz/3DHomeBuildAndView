// Gdzie w oknie leży rysunek, gdy po lewej stoi kolumna paneli, i przeliczanie między ekranem a sceną.
// Czyste funkcje bez DOM i Three.js (testy: tests/view-rect.test.mjs). Rysunek ma pełną wysokość okna:
// wstążka i pasek stanu go przykrywają, więc zmienia się tylko kierunek poziomy.

export const SIDE = { initial: 280, min: 220, max: 480 };

export const clampSide = (width, windowWidth) =>
    Math.round(Math.min(Math.max(Number.isFinite(width) ? width : SIDE.initial, SIDE.min), SIDE.max, windowWidth * 0.4));

export const viewRect = (windowWidth, windowHeight, side) => ({ left: side, width: windowWidth - side, height: windowHeight });

/** Punkt okna → współrzędne kamery (-1..1, y w górę). */
export const ndcOf = (rect, x, y) => ({ x: (x - rect.left) / rect.width * 2 - 1, y: 1 - y / rect.height * 2 });

/** Współrzędne kamery → punkt okna. */
export const screenOf = (rect, ndc) => ({ x: rect.left + (ndc.x + 1) * rect.width / 2, y: (1 - ndc.y) * rect.height / 2 });
