import test from 'node:test';
import assert from 'node:assert/strict';
import { countHidden, hideItems, isHidden, isolateItems, NOTHING_HIDDEN, projectItems } from '../StandaloneApp/wwwroot/hiding.js';

const project = () => ({
    floors: [
        { walls: [{ id: 'w1', openings: [{ id: 'o1' }], mep: [{ id: 'm1' }] }, { id: 'w2', openings: [{ id: 'o2' }] }], furnitures: [{ id: 'f1' }], ceilingLights: [{ id: 'c1' }], notes: [{ id: 'n1' }] },
        { walls: [{ id: 'w3' }], columns: [{ id: 'k1' }], mepPoints: [{ id: 'm2' }] }
    ],
    roofs: [{ id: 'r1', windows: [{ id: 'rw1' }], dormers: [{ id: 'd1' }] }],
    chimneys: [{ id: 'ch1' }],
    outdoor: { areas: [{ id: 'p1', kind: 'FENCE', gates: [{ id: 'g1' }] }] },
    sections: [{ id: 's1' }]
});
const item = (id, p = project()) => projectItems(p).find(i => i.id === id);
const seen = (state, p = project()) => projectItems(p).filter(i => !isHidden(state, i)).map(i => i.id).sort();

test('projectItems: wszystkie elementy z rodzajem i z tym, na czym wiszą', () => {
    assert.equal(projectItems(project()).length, 18);
    assert.deepEqual(item('o1'), { type: 'OPENING', id: 'o1', host: 'WALL:w1' });
    assert.deepEqual(item('m1'), { type: 'MEP', id: 'm1', host: 'WALL:w1' });
    assert.deepEqual(item('g1'), { type: 'GATE', id: 'g1', host: 'PAVING:p1' });
    assert.deepEqual(item('d1'), { type: 'DORMER', id: 'd1', host: 'ROOF:r1' });
    assert.deepEqual(item('m2'), { type: 'MEP', id: 'm2' });
});

test('pusty projekt nie ma elementów', () => assert.deepEqual(projectItems({ floors: [{ walls: [] }] }), []));

test('na początku nic nie jest ukryte', () => {
    assert.equal(NOTHING_HIDDEN.rest, false);
    assert.equal(countHidden(NOTHING_HIDDEN, project()), 0);
});

test('ukryta ściana zabiera swoje okna i gniazdka, a liczy się jako jeden element', () => {
    const state = hideItems(NOTHING_HIDDEN, [{ type: 'WALL', id: 'w1' }]);
    for (const id of ['w1', 'o1', 'm1']) assert.ok(isHidden(state, item(id)), id);
    for (const id of ['w2', 'o2', 'f1']) assert.ok(!isHidden(state, item(id)), id);
    assert.equal(countHidden(state, project()), 1);
    assert.equal(NOTHING_HIDDEN.hidden.size, 0);
});

test('kolejne ukrycia się dodają', () => {
    const state = hideItems(hideItems(NOTHING_HIDDEN, [{ type: 'WALL', id: 'w1' }]), [{ type: 'ROOF', id: 'r1' }]);
    assert.equal(countHidden(state, project()), 2);
    assert.ok(isHidden(state, item('d1')));
});

test('pokazanie tylko ściany zostawia jej okna i gniazdka', () => {
    const state = isolateItems(project(), [{ type: 'WALL', id: 'w1' }]);
    assert.equal(state.rest, true);
    assert.deepEqual(seen(state), ['m1', 'o1', 'w1']);
});

test('pokazanie tylko okna chowa ścianę, w której siedzi', () => {
    assert.deepEqual(seen(isolateItems(project(), [{ type: 'OPENING', id: 'o1', wallId: 'w1' }])), ['o1']);
    assert.deepEqual(seen(isolateItems(project(), [{ type: 'GATE', id: 'g1' }])), ['g1']);
});

test('ukrycie działa także na element pokazany jako jedyny', () => {
    const state = hideItems(isolateItems(project(), [{ type: 'OPENING', id: 'o1' }, { type: 'FURNITURE', id: 'f1' }]), [{ type: 'OPENING', id: 'o1' }]);
    assert.deepEqual(seen(state), ['f1']);
});

test('element narysowany po ukryciu reszty jest widoczny', () => {
    const later = project(), state = isolateItems(project(), [{ type: 'COLUMN', id: 'k1' }]);
    later.floors[1].walls.push({ id: 'w9', openings: [{ id: 'o9' }] });
    assert.deepEqual(seen(state, later), ['k1', 'o9', 'w9']);
});

test('usunięte elementy nie liczą się jako ukryte', () => {
    const state = hideItems(NOTHING_HIDDEN, [{ type: 'CHIMNEY', id: 'ch1' }]), later = project();
    later.chimneys = [];
    assert.equal(countHidden(state, later), 0);
});

test('listwa wisi na ścianie, a ukryta osobno liczy się w liczniku', () => {
    const moulding = { type: 'MOULDING', id: 'BASE|w1|1|500', host: 'WALL:w1' };
    assert.ok(isHidden(hideItems(NOTHING_HIDDEN, [{ type: 'WALL', id: 'w1' }]), moulding));
    const state = hideItems(NOTHING_HIDDEN, [moulding]);
    assert.ok(isHidden(state, moulding));
    assert.equal(countHidden(state, project()), 1);
});

test('sufity: prostokąt jest na liście elementów, a sufit pokoju liczy się po kluczu', () => {
    const house = { floors: [{ walls: [], ceilings: [{ id: 'cf1' }] }] };
    assert.deepEqual(projectItems(house), [{ type: 'CEILING_FIELD', id: 'cf1' }]);
    assert.equal(countHidden(hideItems(NOTHING_HIDDEN, [{ type: 'CEILING', id: 'ROOM|1|2' }, { type: 'CEILING_FIELD', id: 'cf1' }]), house), 2);
});
