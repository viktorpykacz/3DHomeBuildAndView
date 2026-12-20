// Dziennik budowy: wpisy z datą, rodzajem, opisem i zdjęciami, przypięte do miejsca na piętrze.
// Wpis: { id, date: 'RRRR-MM-DD', kind, text, floorId, x, z, room?, photos: [{ dataUrl }] }. Bez DOM (tests/journal.test.mjs).

export const JOURNAL_KINDS = { PROGRESS: 'Postęp prac', DEFECT: 'Usterka', ACCEPTANCE: 'Odbiór', DELIVERY: 'Dostawa', NOTE: 'Notatka' };
export const MAX_PHOTO = 1280; // px dłuższego boku zdjęcia w projekcie

export const isValidDate = text => /^\d{4}-\d{2}-\d{2}$/.test(text || '') && !Number.isNaN(Date.parse(`${text}T12:00:00Z`)) && new Date(`${text}T12:00:00Z`).toISOString().startsWith(text);

/** 2026-12-20 → 20.12.2026 */
export const formatDate = text => isValidDate(text) ? text.split('-').reverse().join('.') : text || '';

/** Wpisy od najnowszego; przy tej samej dacie późniejszy wpis wyżej. Filtr: rodzaj i/lub piętro. */
export function sortedEntries(journal = [], { kind = null, floorId = null } = {}) {
    return journal.map((entry, i) => ({ entry, i }))
        .filter(({ entry }) => (!kind || entry.kind === kind) && (!floorId || entry.floorId === floorId))
        .sort((a, b) => (b.entry.date || '').localeCompare(a.entry.date || '') || b.i - a.i)
        .map(({ entry }) => entry);
}

/** Wymiar zdjęcia zmniejszonego do MAX_PHOTO na dłuższym boku (nigdy nie powiększa). */
export function photoSize(width, height, max = MAX_PHOTO) {
    const k = Math.min(1, max / Math.max(width, height));
    return { width: Math.max(1, Math.round(width * k)), height: Math.max(1, Math.round(height * k)) };
}

/** Liczba wpisów każdego rodzaju i otwarte usterki (usterka bez późniejszego odbioru w tym samym pomieszczeniu). */
export function journalSummary(journal = []) {
    const counts = Object.fromEntries(Object.keys(JOURNAL_KINDS).map(k => [k, 0]));
    journal.forEach(e => { if (counts[e.kind] !== undefined) counts[e.kind]++; });
    const openDefects = journal.filter(d => d.kind === 'DEFECT' && !journal.some(a => a.kind === 'ACCEPTANCE' && a.floorId === d.floorId && (a.room || '') === (d.room || '') && (a.date || '') >= (d.date || '') && a !== d));
    return { counts, openDefects: openDefects.length };
}
