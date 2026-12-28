import test from 'node:test';
import assert from 'node:assert/strict';
import { chooseTab, contextCommands, editBlocks, followSelection, menuGroups, START_TAB } from '../StandaloneApp/wwwroot/ribbon-context.js';

const wall = { type: 'WALL', canCopy: true }, sofa = { type: 'FURNITURE', canCopy: true }, door = { type: 'OPENING', canCopy: false };
const enabled = state => Object.entries(editBlocks({ items: [], ...state })).filter(([, reason]) => !reason).map(([id]) => id).sort().join(' ');

test('bez zaznaczenia działa tylko wklejanie, i to z pełnym schowkiem', () => {
    assert.equal(enabled({}), '');
    assert.equal(enabled({ hasClipboard: true }), 'PASTE');
    assert.match(editBlocks({ items: [] }).PASTE, /Schowek/);
    assert.match(editBlocks({ items: [] }).MIRROR, /zaznacz/i);
});

test('jedna ściana: wszystko poza wyrównaniem, dwa elementy: także wyrównanie', () => {
    assert.equal(enabled({ items: [wall] }), 'ARRAY COPY DELETE MIRROR MOVE ROTATE');
    assert.match(editBlocks({ items: [wall] }).ALIGN, /dwa/);
    assert.equal(enabled({ items: [wall, sofa] }), 'ALIGN ARRAY COPY DELETE MIRROR MOVE ROTATE');
});

test('drzwi i punkt na ścianie: przesuwanie wzdłuż ściany, reszta razem ze ścianą', () => {
    assert.equal(enabled({ items: [door] }), 'DELETE MOVE');
    assert.match(editBlocks({ items: [door] }).ROTATE, /ścian/);
    assert.equal(enabled({ items: [{ type: 'MEP', canCopy: false }] }), 'DELETE MOVE');
    assert.equal(enabled({ items: [{ type: 'MEP', canCopy: true }] }), 'ARRAY COPY DELETE MIRROR MOVE ROTATE');
    assert.equal(enabled({ items: [door, door] }), 'DELETE'); // grupa samych otworów nie ma czego przesunąć
});

test('elementy, które się nie przesuwają pojedynczo', () => {
    for (const type of ['STAIR', 'BALCONY', 'SLAB_OPENING']) assert.equal(enabled({ items: [{ type, canCopy: true }] }), 'ARRAY COPY DELETE MIRROR ROTATE');
    for (const type of ['ROOF', 'GATE', 'MOULDING', 'CEILING']) assert.equal(enabled({ items: [{ type }] }), 'DELETE');
    for (const type of ['ROOF_WINDOW', 'DORMER', 'SECTION']) assert.equal(enabled({ items: [{ type }] }), 'DELETE MOVE');
    assert.equal(enabled({ items: [{ type: 'PAVING', canCopy: false, isStrip: true }] }), 'DELETE');
    assert.equal(enabled({ items: [{ type: 'CHIMNEY' }] }), 'DELETE MIRROR MOVE ROTATE');
});

test('dach w grupie nie blokuje reszty', () => {
    assert.equal(enabled({ items: [{ type: 'ROOF' }, wall] }), 'ARRAY COPY DELETE MIRROR MOVE ROTATE');
});

test('przekrój: tylko polecenia, które w nim działają', () => {
    assert.equal(enabled({ items: [wall], isSection: true, hasClipboard: true }), 'COPY DELETE MOVE PASTE');
    assert.equal(enabled({ items: [wall, sofa], isSection: true }), 'COPY DELETE');
    assert.match(editBlocks({ items: [wall], isSection: true }).MIRROR, /plan/);
});

test('w spacerze nic nie działa', () => {
    assert.equal(enabled({ items: [wall, sofa], isWalk: true, hasClipboard: true }), '');
});

// ---- Polecenia zależne od zaznaczenia ----

const commands = state => contextCommands(state).join(' ');

test('polecenia dla każdego rodzaju elementu', () => {
    assert.equal(commands({ type: 'WALL' }), 'WINDOW DOOR ELEVATION PAINT');
    assert.equal(commands({ type: 'OPENING' }), 'ELEVATION PAINT');
    assert.equal(commands({ type: 'OPENING', isSliding: true }), 'OPENING_FLIP ELEVATION PAINT');
    assert.equal(commands({ type: 'SLAB_OPENING' }), 'VOID_RAIL');
    assert.equal(commands({ type: 'GATE' }), 'GATE_FLIP');
    assert.equal(commands({ type: 'MOULDING' }), 'MOULDING_ROOM MOULDING_HOUSE');
    assert.deepEqual(['ROOM', 'BAND', 'LED', 'BEAMS'].map(kind => commands({ type: 'CEILING', kind })), ['CEILING_HOUSE', 'CEILING_ROOM', 'CEILING_ROOM', 'CEILING_HOUSE']);
    assert.equal(commands({ type: 'CEILING_FIELD' }), '');
    assert.equal(commands({ type: 'DIMENSION' }), 'DIMENSION_POINTS');
    assert.equal(commands({ type: 'SECTION' }), 'SECTION_VIEW SECTION_FLIP SECTION_PRINT');
});

test('rodzaje bez własnych poleceń mają pustą część zależną', () => {
    for (const type of ['COLUMN', 'STAIR', 'BALCONY', 'CHIMNEY', 'NOTE', 'HEATING_FIELD', 'ROOF_WINDOW', 'DORMER']) assert.equal(commands({ type }), '');
    assert.equal(commands({}), '');
});

test('meble: fronty tylko dla szafek kuchennych', () => {
    assert.equal(commands({ type: 'FURNITURE' }), '');
    assert.equal(commands({ type: 'FURNITURE', hasFronts: true }), 'FRONTS');
    assert.equal(commands({ type: 'FURNITURE', hasFronts: true, hasCabinet: true, hasOpening: true, hasKitchen: true, hasJoinery: true }), 'KITCHEN JOINER CABINET OPEN_FRONTS FRONTS');
    assert.equal(commands({ type: 'FURNITURE', hasWardrobe: true, hasOpening: true }), 'WARDROBE OPEN_FRONTS');
    assert.equal(commands({ type: 'FURNITURE', count: 2, hasWardrobe: true, hasOpening: true }), 'WARDROBE OPEN_FRONTS HIDE ISOLATE');
});

test('dach płaski nie ma okien dachowych ani lukarn', () => {
    assert.equal(commands({ type: 'ROOF', isPitched: true, isGable: true }), 'ROOF_WINDOW DORMER PV PAINT');
    assert.equal(commands({ type: 'ROOF', isPitched: true }), 'ROOF_WINDOW PV PAINT');
    assert.equal(commands({ type: 'ROOF' }), 'PV PAINT');
});

test('punkt instalacji: trasa tylko z rurą, prosta trasa tylko po zmianie, łączenie tylko dla lamp i włączników', () => {
    assert.equal(commands({ type: 'MEP' }), '');
    assert.equal(commands({ type: 'MEP', hasRun: true }), 'PIPE_VIA');
    assert.equal(commands({ type: 'MEP', hasRun: true, hasVia: true }), 'PIPE_VIA PIPE_STRAIGHT');
    assert.equal(commands({ type: 'CEILING_LIGHT', canLink: true }), 'LINK');
});

test('teren: płot, działka, linia zabudowy i nawierzchnia', () => {
    assert.equal(commands({ type: 'PAVING', kind: 'FENCE' }), 'GATE_SWING GATE_SLIDING GATE_WICKET');
    assert.equal(commands({ type: 'PAVING', kind: 'PLOT' }), 'PLOT_DIALOG PLOT_FENCE');
    assert.equal(commands({ type: 'PAVING', kind: 'LIMIT' }), 'PLOT_DIALOG');
    assert.equal(commands({ type: 'PAVING', kind: 'AREA', canRaise: true }), 'PAVING_TOP');
    assert.equal(commands({ type: 'PAVING', kind: 'AREA' }), '');
});

test('kilka elementów: ukrywanie, a dla samych szafek także fronty', () => {
    assert.equal(commands({ type: 'WALL', count: 3 }), 'HIDE ISOLATE');
    assert.equal(commands({ type: 'FURNITURE', count: 2, hasFronts: true }), 'FRONTS HIDE ISOLATE');
});

// ---- Otwieranie karty „Modyfikuj” ----

const follow = (state, keys, more) => followSelection(state, { keys, isSelecting: true, isAuto: true, ...more });

test('zaznaczenie otwiera kartę, odznaczenie wraca do poprzedniej', () => {
    const open = follow(chooseTab('tab-interior', []), ['a']);
    assert.equal(open.tab, 'tab-modify');
    assert.equal(follow(open, ['b']).tab, 'tab-modify');
    assert.equal(follow(follow(open, ['b']), []).tab, 'tab-interior');
});

test('karta wybrana ręcznie zostaje do końca tego zaznaczenia', () => {
    const chosen = chooseTab('tab-mep', ['a']);
    assert.equal(follow(chosen, ['a']).tab, 'tab-mep');
    assert.equal(follow(follow(chosen, ['a', 'b']), ['b']).tab, 'tab-mep'); // to samo zaznaczenie, tylko zmieniane
    assert.equal(follow(chosen, ['c']).tab, 'tab-modify');
    const cleared = follow(chosen, []);
    assert.equal(cleared.tab, 'tab-mep');
    assert.equal(follow(cleared, ['a']).tab, 'tab-modify');
});

test('„Modyfikuj” otwarta ręcznie nie zamyka się po odznaczeniu', () => {
    assert.equal(follow(follow(chooseTab('tab-modify', []), ['a']), []).tab, 'tab-modify');
});

test('w trakcie rysowania i w spacerze karta się nie zmienia', () => {
    const open = follow(START_TAB, ['a']);
    assert.equal(follow(open, [], { isSelecting: false }), open);
    assert.equal(follow(START_TAB, ['a'], { isSelecting: false }), START_TAB);
});

test('wyłączone otwieranie: karta zostaje, a otwarta wcześniej sama jeszcze wraca', () => {
    assert.equal(follow(START_TAB, ['a'], { isAuto: false }).tab, START_TAB.tab);
    assert.equal(follow(follow(START_TAB, ['a']), [], { isAuto: false }).tab, START_TAB.tab);
});

// ---- Menu pod prawym przyciskiem ----

const menu = (types, commands, more) => menuGroups({ commands, blocks: editBlocks({ items: types.map(type => ({ type, canCopy: type !== 'ROOF' && type !== 'OPENING' })) }), canHide: true, ...more }).map(g => g.join(' '));

test('menu ściany: jej polecenia, edycja, ukrywanie, właściwości i usuwanie', () => {
    assert.deepEqual(menu(['WALL'], ['WINDOW', 'DOOR', 'ELEVATION', 'PAINT']), ['WINDOW DOOR ELEVATION PAINT', 'MOVE COPY DUPLICATE', 'HIDE ISOLATE', 'PROPERTIES DELETE']);
});

test('menu pomija polecenia, które nie działają, i puste grupy', () => {
    assert.deepEqual(menu(['ROOF'], ['PV']), ['PV', 'HIDE ISOLATE', 'PROPERTIES DELETE']);
    assert.deepEqual(menu(['OPENING'], [], { canHide: false }), ['MOVE', 'PROPERTIES DELETE']);
});

test('menu mebla ma obrót', () => {
    assert.deepEqual(menu(['FURNITURE'], [], { canTurn: true })[0], 'MOVE TURN COPY DUPLICATE');
});

test('menu kilku elementów nie powtarza ukrywania', () => {
    assert.deepEqual(menu(['WALL', 'STAIR'], ['HIDE', 'ISOLATE']), ['MOVE COPY DUPLICATE', 'HIDE ISOLATE', 'PROPERTIES DELETE']);
});
