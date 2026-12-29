// Drzewo „Przeglądarki projektu”: widoki, przekroje, zestawienia, arkusze i warianty z danych projektu.
// Czyste funkcje (tests/browser-tree.test.mjs); rysowanie i otwieranie pozycji jest w app.js.

const REPORTS = [['rooms', 'Pomieszczenia'], ['stats', 'Statystyki'], ['energy', 'Energia'], ['shopping', 'Lista zakupów'], ['journal', 'Dziennik budowy']];
const OWN = ['rename', 'delete'];

/**
 * Gałęzie drzewa: [{ key, name, items: [{ kind, id, name, active, actions }] }].
 * current = { kind: 'floor' | 'model' | 'section', id } – to, co widać na ekranie; sheets = null, gdy arkuszy nie liczono.
 */
export function browserTree({ floors, views = [], sections = [], sheets, variants, activeVariantId, hasJoinery = false, current }) {
    const item = (kind, id, name, actions = [], active = current?.kind === kind && current.id === id) => ({ kind, id, name, actions, active });
    const saved = isWalk => views.filter(v => (v.mode === 'WALK') === isWalk).map(v => item('view', v.id, v.name, OWN));
    return [
        { key: 'plans', name: 'Rzuty', items: [...floors].reverse().map(f => item('floor', f.id, f.name, ['floors'])) },
        { key: 'models', name: 'Widoki 3D', items: [item('model', undefined, 'Model'), ...saved(false)] },
        { key: 'walks', name: 'Spacery', items: saved(true) },
        { key: 'sections', name: 'Przekroje', items: sections.map(s => item('section', s.id, `${s.name}–${s.name}`, OWN)) },
        { key: 'reports', name: 'Zestawienia', items: [...REPORTS, ...(hasJoinery ? [['context-joiner', 'Dla stolarza']] : [])].map(([id, name]) => item('report', id, name)) },
        { key: 'sheets', name: 'Arkusze', items: (sheets || []).map(s => item('sheet', s.id, s.name)) },
        { key: 'variants', name: 'Warianty', items: variants.map(v => item('variant', v.id, v.name, v.id === activeVariantId ? ['rename'] : OWN, v.id === activeVariantId)) }
    ];
}

const fold = text => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replaceAll('ł', 'l');

/** Zawęża drzewo do pozycji pasujących do szukanego tekstu; pasująca nazwa gałęzi zostawia ją całą. */
export function filterTree(tree, text) {
    const wanted = fold(text.trim());
    if (!wanted) return tree;
    return tree.map(g => fold(g.name).includes(wanted) ? g : { ...g, items: g.items.filter(i => fold(i.name).includes(wanted)) })
        .filter(g => g.items.length);
}
