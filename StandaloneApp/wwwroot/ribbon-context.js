// Karta „Modyfikuj”: które polecenia edycji działają dla zaznaczenia i dlaczego pozostałe są wyszarzone.
// Czyste funkcje, bez DOM i Three.js.

const FIXED = new Set(['ROOF', 'SECTION', 'ROOF_WINDOW', 'DORMER', 'GATE', 'MOULDING', 'CEILING']); // te same rodzaje zostają na miejscu w moveItems
const NOT_ALONE = new Set(['STAIR', 'BALCONY', 'SLAB_OPENING', 'ROOF']);     // startMovingSelectedItem nie przesuwa ich pojedynczo
const GROUP_MOVE = new Set(['NOTE', 'CHIMNEY']);                              // pojedyncze, ale przesuwane jak grupa

const NONE = 'Najpierw zaznacz element';
const ON_WALL = 'Okna, drzwi i punkty na ścianie zmienia się razem ze ścianą: zaznacz ją';
const FROM_PLAN = 'Przejdź na plan albo widok 3D';

/** Okna, drzwi i punkty na ścianach nie mają własnego miejsca na planie; punktu ze ściany nie da się skopiować. */
const isOnWall = i => i.type === 'OPENING' || (i.type === 'MEP' && !i.canCopy);
const canTransform = i => !FIXED.has(i.type) && !isOnWall(i) && !i.isStrip;

function moveBlock(items, isSection) {
    const [item] = items;
    if (!item) return NONE;
    if (items.length > 1 || GROUP_MOVE.has(item.type)) return isSection ? FROM_PLAN : items.some(canTransform) ? '' : 'Tych elementów nie przesuwa się w grupie';
    if (item.type === 'GATE') return 'Bramę przeciąga się myszą wzdłuż płotu';
    if (item.type === 'MOULDING') return 'Listwy i boazeria trzymają się ściany: usuń i kliknij inną ścianę';
    if (item.type === 'CEILING') return 'Ten sufit wynika z pokoju albo ściany: usuń go i kliknij inne miejsce';
    if (item.isStrip) return 'Opaska zawsze biegnie wzdłuż ścian';
    return NOT_ALONE.has(item.type) ? 'Tego elementu nie przesuwa się pojedynczo' : '';
}

/**
 * Powód wyszarzenia każdego polecenia; pusty tekst oznacza, że działa.
 * items: zaznaczenie bez elementów jadących z innymi, [{ type, canCopy, isStrip }].
 */
export function editBlocks({ items, isSection = false, isWalk = false, hasClipboard = false }) {
    const movable = items.filter(canTransform), canCopy = items.some(i => i.canCopy);
    const transform = !items.length ? NONE : isSection ? FROM_PLAN : movable.length ? '' : items.some(isOnWall) ? ON_WALL : 'Ten element zostaje na swoim miejscu';
    const copy = !items.length ? NONE : canCopy ? '' : items.some(isOnWall) ? ON_WALL : 'Tego elementu nie da się skopiować';
    const blocks = {
        MOVE: moveBlock(items, isSection),
        DELETE: items.length ? '' : NONE,
        COPY: copy,
        PASTE: hasClipboard ? '' : 'Schowek jest pusty: najpierw skopiuj elementy',
        MIRROR: transform,
        ROTATE: transform,
        ARRAY: transform || copy,
        ALIGN: transform || (movable.length > 1 ? '' : 'Zaznacz co najmniej dwa elementy')
    };
    return isWalk ? Object.fromEntries(Object.keys(blocks).map(id => [id, 'Najpierw wyjdź ze spaceru'])) : blocks;
}

const SINGLE = {
    WALL: () => ['WINDOW', 'DOOR', 'ELEVATION', 'PAINT'],
    OPENING: s => [s.isSliding && 'OPENING_FLIP', 'ELEVATION', 'PAINT'],
    FURNITURE: s => [s.hasKitchen && 'KITCHEN', s.hasJoinery && 'JOINER', s.hasCabinet && 'CABINET', s.hasWardrobe && 'WARDROBE', s.hasOpening && 'OPEN_FRONTS', s.hasFronts && 'FRONTS', s.hasWc && 'WC'],
    MEP: s => [s.hasRun && 'PIPE_VIA', s.hasRun && s.hasVia && 'PIPE_STRAIGHT', s.canLink && 'LINK'],
    ROOF: s => [s.isPitched && 'ROOF_WINDOW', s.isGable && 'DORMER', 'PV', 'PAINT'],
    SLAB_OPENING: () => ['VOID_RAIL'],
    PAVING: s => ({ FENCE: ['GATE_SWING', 'GATE_SLIDING', 'GATE_WICKET'], PLOT: ['PLOT_DIALOG', 'PLOT_FENCE'], LIMIT: ['PLOT_DIALOG'] }[s.kind] || [s.canRaise && 'PAVING_TOP']),
    GATE: () => ['GATE_FLIP'],
    MOULDING: () => ['MOULDING_ROOM', 'MOULDING_HOUSE'],
    CEILING: s => [s.kind === 'ROOM' || s.kind === 'BEAMS' ? 'CEILING_HOUSE' : 'CEILING_ROOM'],
    SECTION: () => ['SECTION_VIEW', 'SECTION_FLIP', 'SECTION_PRINT'],
    DIMENSION: () => ['DIMENSION_POINTS']
};
SINGLE.CEILING_LIGHT = SINGLE.MEP;

/** Polecenia (data-context przycisków) dla zaznaczenia: type, count i cechy elementu; bez nich pusta lista. */
export function contextCommands(s) {
    if (s.count > 1) return [s.hasKitchen && 'KITCHEN', s.hasJoinery && 'JOINER', s.hasCabinet && 'CABINET', s.hasWardrobe && 'WARDROBE', s.hasOpening && 'OPEN_FRONTS', s.hasFronts && 'FRONTS', 'HIDE', 'ISOLATE'].filter(Boolean);
    return (SINGLE[s.type]?.(s) || []).filter(Boolean);
}

/**
 * Menu pod prawym przyciskiem: grupy poleceń od góry. commands z contextCommands, blocks z editBlocks.
 * Inaczej niż na wstążce polecenia, które nie działają, w menu nie ma.
 */
export function menuGroups({ commands, blocks, canTurn = false, canHide = false }) {
    return [
        commands.filter(c => c !== 'HIDE' && c !== 'ISOLATE'),
        [!blocks.MOVE && 'MOVE', canTurn && 'TURN', !blocks.COPY && 'COPY', !blocks.COPY && 'DUPLICATE'].filter(Boolean),
        canHide ? ['HIDE', 'ISOLATE'] : [],
        ['PROPERTIES', !blocks.DELETE && 'DELETE'].filter(Boolean)
    ].filter(group => group.length);
}

const MODIFY = 'tab-modify';

/** Stan kart: tab otwarta, back karta sprzed samego otwarcia „Modyfikuj”, kept zaznaczenie, przy którym użytkownik wybrał inną kartę. */
export const START_TAB = { tab: 'tab-arch', back: null, kept: [] };

/** Kartę wybrał użytkownik; keys to klucze zaznaczonych elementów. */
export const chooseTab = (tab, keys) => ({ tab, back: null, kept: tab === MODIFY ? [] : keys });

/** Karta po zmianie zaznaczenia. Narzędzia i spacer (isSelecting = false) niczego nie przełączają. */
export function followSelection(state, { keys, isSelecting, isAuto }) {
    if (!isSelecting) return state;
    if (!keys.length) return { tab: state.back ?? state.tab, back: null, kept: [] };
    if (state.kept.some(k => keys.includes(k))) return { ...state, kept: keys };
    if (!isAuto || state.tab === MODIFY) return state.kept.length ? { ...state, kept: [] } : state;
    return { tab: MODIFY, back: state.tab, kept: [] };
}
