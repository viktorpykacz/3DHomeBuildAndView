// Karta „Modyfikuj”: które polecenia edycji działają dla zaznaczenia i dlaczego pozostałe są wyszarzone.
// Czyste funkcje, bez DOM i Three.js.

const FIXED = new Set(['ROOF', 'SECTION', 'ROOF_WINDOW', 'DORMER', 'GATE']); // te same rodzaje zostają na miejscu w moveItems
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
