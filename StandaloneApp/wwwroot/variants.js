// Warianty projektu w jednym pliku: kopie budynku (piętra, dach, otoczenie...) przełączane w miejscu.
// Czyste funkcje na danych projektu (tests/variants.test.mjs). Wspólne dla wszystkich wariantów są tylko SHARED_KEYS
// oraz obrazy podkładów i mapy, których kopie nie trzymają (są duże i nie różnią wariantów).

/** Pola projektu wspólne dla wariantów: nazwa, położenie, widoki i ustawienia widoku. */
export const SHARED_KEYS = ['name', 'variants', 'activeVariant', 'place', 'north', 'sunDate', 'gardenAge', 'views', 'customMaterials', 'journal', 'shopping'];

const clone = value => JSON.parse(JSON.stringify(value));

/** Kopia stanu budynku bez pól wspólnych i bez obrazów podkładów i mapy. */
export function captureVariant(project) {
    const data = clone(Object.fromEntries(Object.entries(project).filter(([k]) => !SHARED_KEYS.includes(k))));
    (data.floors || []).forEach(floor => { delete floor.blueprint; });
    if (data.outdoor?.map) delete data.outdoor.map;
    return data;
}

/** Projekt z danymi wariantu: pola wspólne i obrazy (podkład piętra o tym samym id, mapa) zostają z bieżącego projektu. */
export function applyVariant(project, data) {
    const shared = Object.fromEntries(SHARED_KEYS.filter(k => k in project).map(k => [k, project[k]]));
    const next = { ...clone(data), ...shared };
    const blueprints = new Map((project.floors || []).filter(f => f.blueprint).map(f => [f.id, f.blueprint]));
    (next.floors || []).forEach(floor => { if (blueprints.has(floor.id)) floor.blueprint = blueprints.get(floor.id); });
    if (project.outdoor?.map) next.outdoor = { ...(next.outdoor || {}), map: project.outdoor.map };
    return next;
}

/** Lista wariantów; projekt bez wariantów ma jeden, bieżący. */
export const variantList = project => project.variants?.length ? project.variants : [{ id: 'v1', name: 'Wariant 1' }];
export const activeVariantId = project => project.activeVariant || variantList(project)[0].id;

/** Zapisuje bieżący stan w aktywnym wariancie (bez danych aktywnego: one są w samym projekcie). */
function stored(project) {
    const active = activeVariantId(project);
    return variantList(project).map(v => v.id === active ? { id: v.id, name: v.name } : v);
}

/** Nowy wariant jako kopia bieżącego stanu; staje się aktywny. */
export function addVariant(project, name) {
    const list = stored(project), active = activeVariantId(project);
    const id = `v${Math.max(0, ...list.map(v => Number(String(v.id).slice(1)) || 0)) + 1}`;
    return { ...project, variants: [...list.map(v => v.id === active ? { ...v, data: captureVariant(project) } : v), { id, name }], activeVariant: id };
}

/** Przełącza na wariant id: bieżący stan trafia do aktywnego, dane wybranego do projektu. */
export function switchVariant(project, id) {
    const active = activeVariantId(project), target = variantList(project).find(v => v.id === id);
    if (!target || id === active) return project;
    const list = stored(project).map(v => v.id === active ? { ...v, data: captureVariant(project) } : v.id === id ? { id: v.id, name: v.name } : v);
    return { ...applyVariant(project, target.data), variants: list, activeVariant: id };
}

/** Usuwa wariant inny niż aktywny. Ostatni pozostały wariant znika razem z listą. */
export function removeVariant(project, id) {
    if (id === activeVariantId(project)) return project;
    const variants = stored(project).filter(v => v.id !== id);
    if (variants.length > 1) return { ...project, variants };
    const { variants: _, activeVariant: __, ...rest } = project;
    return rest;
}

export const renameVariant = (project, id, name) => ({ ...project, variants: stored(project).map(v => v.id === id ? { ...v, name } : v), activeVariant: activeVariantId(project) });

/** Dane każdego wariantu jako pełny projekt (do porównania statystyk): [{ id, name, project }]. */
export function variantProjects(project) {
    const active = activeVariantId(project);
    return variantList(project).map(v => ({ id: v.id, name: v.name, active: v.id === active, project: v.id === active ? project : applyVariant(project, v.data) }));
}
