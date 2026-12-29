// Ukrywanie elementów na ekranie: ukryte elementy, element wiszący na innym (okno w ścianie, lukarna na dachu) i licznik.
// Czyste funkcje bez DOM i Three.js (testy: tests/hiding.test.mjs). Stan nie jest zapisywany w projekcie.
//
// Stan: { hidden: Set kluczy, kept: Set kluczy, rest }. `rest` chowa też to, czego nie da się zaznaczyć (strop, podpisy);
// `kept` to elementy pokazane mimo ukrycia tego, na czym wiszą. Element: { type, id, host? }, host to klucz `itemKey`.

import { itemKey } from './selection.js';

export const NOTHING_HIDDEN = Object.freeze({ hidden: new Set(), kept: new Set(), rest: false });

/** Wszystkie elementy projektu, które da się zaznaczyć. */
export function projectItems(project) {
    const items = [], add = (type, list, host) => (list || []).forEach(({ id }) => items.push({ type, id, ...(host && { host }) }));
    for (const floor of project.floors || []) {
        add('WALL', floor.walls);
        for (const wall of floor.walls || []) {
            add('OPENING', wall.openings, `WALL:${wall.id}`);
            add('MEP', wall.mep, `WALL:${wall.id}`);
        }
        for (const [type, list] of [['COLUMN', 'columns'], ['FURNITURE', 'furnitures'], ['CEILING_LIGHT', 'ceilingLights'], ['MEP', 'mepPoints'], ['HEATING_FIELD', 'floorHeating'], ['CEILING_FIELD', 'ceilings'], ['FLOOR_ZONE', 'zones'],
            ['SLAB_OPENING', 'slabOpenings'], ['STAIR', 'stairs'], ['BALCONY', 'balconies'], ['DIMENSION', 'dimensions'], ['NOTE', 'notes']]) add(type, floor[list]);
    }
    add('ROOF', project.roofs);
    for (const roof of project.roofs || []) {
        add('ROOF_WINDOW', roof.windows, `ROOF:${roof.id}`);
        add('DORMER', roof.dormers, `ROOF:${roof.id}`);
    }
    add('CHIMNEY', project.chimneys);
    add('PAVING', project.outdoor?.areas);
    for (const area of project.outdoor?.areas || []) add('GATE', area.gates, `PAVING:${area.id}`);
    add('SECTION', project.sections);
    for (const section of project.sections || []) add('DIMENSION', section.dimensions);
    return items;
}

export function isHidden({ hidden, kept }, item) {
    const key = itemKey(item);
    return hidden.has(key) || (!!item.host && hidden.has(item.host) && !kept.has(key));
}

/** Dokłada elementy do ukrytych. */
export function hideItems(state, items) {
    const keys = items.map(itemKey);
    return { ...state, hidden: new Set([...state.hidden, ...keys]), kept: new Set([...state.kept].filter(k => !keys.includes(k))) };
}

/** Chowa wszystko poza elementami i tym, co na nich wisi. Elementy dodane później są widoczne. */
export function isolateItems(project, items) {
    const kept = new Set(items.map(itemKey));
    return { hidden: new Set(projectItems(project).filter(i => !kept.has(itemKey(i)) && !kept.has(i.host)).map(itemKey)), kept, rest: true };
}

/** Liczba ukrytych elementów; okna ukryte razem ze ścianą się nie liczą. Listew i sufitów pokoi nie ma na liście elementów, bo wynikają ze ścian i pokoi. */
export const countHidden = (state, project) => projectItems(project).filter(i => state.hidden.has(itemKey(i)) && !state.hidden.has(i.host)).length
    + [...state.hidden].filter(key => /^(MOULDING|CEILING):/.test(key)).length;
