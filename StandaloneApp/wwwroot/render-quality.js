// Dobór rozdzielczości rysowania. Czyste funkcje, bez DOM i Three.js.

export const QUALITIES = ['AUTO', 'HIGH', 'FAST'];
const MIN_RATIO = 0.75;      // niżej obraz jest już wyraźnie rozmyty
const SLOW_MS = 20;          // poniżej 50 klatek na sekundę
const SAMPLE = 20;           // klatek na jedną ocenę
const STEP = 0.8;
const MIN_GAIN = 0.92;       // obniżenie rozdzielczości ma skrócić klatkę choć o 8%

/** Najwyższa gęstość pikseli dla ustawienia: nigdy ponad gęstość ekranu. */
export function maxRatio(quality, devicePixelRatio) {
    return Math.min(devicePixelRatio, quality === 'FAST' ? 1 : 2);
}

/**
 * Obniża rozdzielczość w ruchu, gdy klatki trwają za długo. Jeśli obniżenie nic nie daje,
 * wąskim gardłem nie są piksele, więc wraca do poprzedniej wartości i więcej nie próbuje.
 */
export class MotionScale {
    constructor() { this.reset(); }

    reset() {
        this.scale = 1;
        this.previous = null; // { scale, ms } sprzed ostatniego obniżenia
        this.locked = false;
        this.samples = [];
    }

    /** Przerwa w ruchu: kolejne klatki nie łączą się z wcześniejszymi. */
    pause() { this.samples = []; }

    /** @param ms czas od poprzedniej klatki, @param ratio najwyższa gęstość pikseli. Zwraca true, gdy skala się zmieniła. */
    frame(ms, ratio) {
        if (this.locked) return false;
        this.samples.push(ms);
        if (this.samples.length < SAMPLE) return false;
        const sorted = this.samples.sort((a, b) => a - b), median = sorted[SAMPLE / 2];
        this.samples = [];
        if (this.previous && median > this.previous.ms * MIN_GAIN) {
            this.scale = this.previous.scale;
            this.locked = true;
            return true;
        }
        if (median <= SLOW_MS) { this.previous = null; return false; }
        const next = Math.max(this.scale * STEP, MIN_RATIO / ratio);
        if (next >= this.scale) return false;
        this.previous = { scale: this.scale, ms: median };
        this.scale = next;
        return true;
    }
}
