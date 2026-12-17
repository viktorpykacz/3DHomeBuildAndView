import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SnapshotStore } from '../StandaloneApp/wwwroot/project-snapshot.js';

const image = char => `data:image/svg+xml;base64,${char.repeat(5000)}`;
const makeStore = () => { let n = 0; return new SnapshotStore(() => `img${++n}`); };
const makeProject = () => ({
    name: 'Dom', roofs: [],
    floors: [
        { id: 'a', walls: [{ id: 'w' }], blueprint: { dataUrl: image('A'), offsetX: 1 } },
        { id: 'b', walls: [], blueprint: { dataUrl: image('B'), offsetX: 2 } },
        { id: 'c', walls: [], blueprint: { dataUrl: null } },
        { id: 'd', walls: [] }
    ]
});

test('migawka jest mała, a po odtworzeniu projekt jest identyczny', () => {
    const store = makeStore(), project = makeProject(), json = store.pack(project);
    assert.ok(json.length < 1000);
    assert.deepEqual(store.unpack(json), makeProject());
    assert.deepEqual(project, makeProject(), 'pack nie zmienia projektu');
});

test('ten sam obraz jest trzymany raz, a niezmieniony projekt daje tę samą migawkę', () => {
    const store = makeStore(), project = makeProject();
    const first = store.pack(project);
    assert.equal(store.pack(store.unpack(first)), first);
    assert.equal(store.images.size, 2);
});

test('podmiana podkładu: starsza migawka oddaje stary obraz', () => {
    const store = makeStore(), project = makeProject(), before = store.pack(project);
    project.floors[0].blueprint.dataUrl = image('Z');
    const after = store.pack(project);
    assert.notEqual(before, after);
    assert.equal(store.unpack(before).floors[0].blueprint.dataUrl, image('A'));
    assert.equal(store.unpack(after).floors[0].blueprint.dataUrl, image('Z'));
});

test('odtworzenie w nowym programie z obrazów zapisanych osobno', () => {
    const store = makeStore(), json = store.pack(makeProject());
    assert.deepEqual(SnapshotStore.imageIds(json), ['img1', 'img2']);
    const other = makeStore();
    for (const id of SnapshotStore.imageIds(json)) other.addImage(store.images.get(id), id);
    assert.deepEqual(other.unpack(json), makeProject());
});

test('brak obrazu nie blokuje odzyskania reszty projektu', () => {
    const restored = makeStore().unpack(makeStore().pack(makeProject()));
    assert.equal(restored.floors[0].blueprint.dataUrl, null);
    assert.equal(restored.floors[0].walls.length, 1);
});

test('mapa działki jest trzymana jak podkład piętra', () => {
    const store = makeStore(), project = { ...makeProject(), outdoor: { ground: 0, areas: [], map: { dataUrl: image('M'), metersPerPixel: 0.1 } } };
    const json = store.pack(project);
    assert.ok(json.length < 1200);
    assert.deepEqual(SnapshotStore.imageIds(json).length, 3);
    assert.deepEqual(store.unpack(json), project);
    assert.deepEqual(store.unpack(store.pack({ ...makeProject(), outdoor: { areas: [] } })).outdoor, { areas: [] });
});
