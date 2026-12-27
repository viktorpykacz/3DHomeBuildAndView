import test from 'node:test';
import assert from 'node:assert/strict';
import { closeTab, pruneTabs, rememberTab, tabCamera } from '../StandaloneApp/wwwroot/view-tabs.js';

const open = keys => keys.reduce((tabs, key) => rememberTab(tabs, key, { name: key }), []);
const keys = tabs => tabs.map(t => t.key);

test('karty: widok ma jedną kartę, a powrót daje jego ostatnią kamerę', () => {
    let tabs = open(['model', 'plan:p']);
    tabs = rememberTab(tabs, 'model', { distance: 7 });
    assert.deepEqual(keys(tabs), ['model', 'plan:p']);
    assert.deepEqual(tabCamera(tabs, 'model'), { distance: 7 });
    assert.deepEqual(tabCamera(tabs, 'plan:p'), { name: 'plan:p' });
    assert.equal(tabCamera(tabs, 'section:a'), null);
});

test('karty: zamknięcie bieżącej przechodzi do sąsiedniej, innej nie zmienia widoku, ostatnia zostaje', () => {
    const tabs = open(['model', 'plan:p', 'section:a']);
    assert.equal(closeTab(tabs, 'plan:p', 'plan:p').active, 'section:a');
    assert.equal(closeTab(tabs, 'section:a', 'section:a').active, 'plan:p');
    assert.deepEqual([keys(closeTab(tabs, 'model', 'plan:p').tabs), closeTab(tabs, 'model', 'plan:p').active], [['plan:p', 'section:a'], 'plan:p']);
    const last = open(['model']);
    assert.deepEqual(closeTab(last, 'model', 'model'), { tabs: last, active: 'model' });
    assert.deepEqual(closeTab(tabs, 'brak', 'model'), { tabs, active: 'model' });
});

test('karty: znikają widoki usuniętych kondygnacji i przekrojów', () => {
    const tabs = open(['model', 'plan:p', 'plan:g']);
    assert.deepEqual(keys(pruneTabs(tabs, key => key !== 'plan:g')), ['model', 'plan:p']);
    assert.equal(pruneTabs(tabs, () => true), tabs);
});
