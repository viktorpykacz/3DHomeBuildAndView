import test from 'node:test';
import assert from 'node:assert/strict';
import { editBlocks } from '../StandaloneApp/wwwroot/ribbon-context.js';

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
    for (const type of ['ROOF', 'GATE']) assert.equal(enabled({ items: [{ type }] }), 'DELETE');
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
