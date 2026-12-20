import test from 'node:test';
import assert from 'node:assert/strict';
import { formatDate, isValidDate, journalSummary, photoSize, sortedEntries } from '../StandaloneApp/wwwroot/journal.js';
import { SnapshotStore } from '../StandaloneApp/wwwroot/project-snapshot.js';

test('daty i kolejność wpisów', () => {
    assert.equal(isValidDate('2026-12-20'), true);
    assert.equal(isValidDate('2026-02-30'), false);
    assert.equal(isValidDate('20.12.2026'), false);
    assert.equal(formatDate('2026-12-20'), '20.12.2026');
    const j = [{ id: 'a', date: '2026-05-01', kind: 'NOTE', floorId: 'f0' }, { id: 'b', date: '2026-06-01', kind: 'DEFECT', floorId: 'f1' }, { id: 'c', date: '2026-05-01', kind: 'NOTE', floorId: 'f0' }];
    assert.deepEqual(sortedEntries(j).map(e => e.id), ['b', 'c', 'a']);
    assert.deepEqual(sortedEntries(j, { floorId: 'f0' }).map(e => e.id), ['c', 'a']);
    assert.deepEqual(sortedEntries(j, { kind: 'DEFECT' }).map(e => e.id), ['b']);
});

test('zdjęcia zmniejszane, usterki otwarte do odbioru', () => {
    assert.deepEqual(photoSize(4000, 3000), { width: 1280, height: 960 });
    assert.deepEqual(photoSize(800, 600), { width: 800, height: 600 });
    const j = [
        { kind: 'DEFECT', date: '2026-05-01', floorId: 'f0', room: 'Salon' },
        { kind: 'DEFECT', date: '2026-05-02', floorId: 'f0', room: 'Kuchnia' },
        { kind: 'ACCEPTANCE', date: '2026-05-10', floorId: 'f0', room: 'Salon' }
    ];
    const s = journalSummary(j);
    assert.equal(s.counts.DEFECT, 2);
    assert.equal(s.openDefects, 1);
});

test('zdjęcia dziennika trzymane raz w migawkach', () => {
    let n = 0;
    const store = new SnapshotStore(() => `i${n++}`), photo = 'data:image/jpeg;base64,' + 'A'.repeat(1000);
    const project = { floors: [], journal: [{ id: 'e1', photos: [{ dataUrl: photo }] }] };
    const json = store.pack(project);
    assert.ok(json.length < 300 && !json.includes('AAAA'));
    assert.deepEqual(SnapshotStore.imageIds(json), ['i0']);
    assert.equal(store.unpack(json).journal[0].photos[0].dataUrl, photo);
    assert.equal(store.pack(project), json, 'ten sam obraz, to samo odwołanie');
});
