// Karty otwartych widoków: [{ key, camera }], każda pamięta ostatnią kamerę swojego widoku.
// Czyste funkcje (tests/view-tabs.test.mjs); klucze i przełączanie widoków są w app.js. Kart nie zapisuje się w projekcie.

/** Zapamiętuje kamerę widoku; widok bez karty dostaje ją na końcu. */
export const rememberTab = (tabs, key, camera) => tabs.some(t => t.key === key)
    ? tabs.map(t => t.key === key ? { key, camera } : t)
    : [...tabs, { key, camera }];

export const tabCamera = (tabs, key) => tabs.find(t => t.key === key)?.camera || null;

/** Zamyka kartę i podaje, który widok ma być potem na ekranie: następny, a na końcu listy poprzedni. Ostatnia karta zostaje. */
export function closeTab(tabs, key, active) {
    const at = tabs.findIndex(t => t.key === key);
    if (at < 0 || tabs.length < 2) return { tabs, active };
    const rest = tabs.filter(t => t.key !== key);
    return { tabs: rest, active: key === active ? rest[Math.min(at, rest.length - 1)].key : active };
}

/** Usuwa karty widoków, których już nie ma w projekcie. */
export const pruneTabs = (tabs, exists) => tabs.every(t => exists(t.key)) ? tabs : tabs.filter(t => exists(t.key));
