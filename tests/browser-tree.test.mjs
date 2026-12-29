import test from 'node:test';
import assert from 'node:assert/strict';
import { browserTree, filterTree } from '../StandaloneApp/wwwroot/browser-tree.js';

const project = {
    floors: [{ id: 'p', name: 'Parter' }, { id: 'g', name: 'Poddasze' }],
    views: [{ id: 'v1', name: 'Od ogrodu', mode: 'ORBIT' }, { id: 'v2', name: 'Salon', mode: 'WALK' }],
    sections: [{ id: 's1', name: 'A' }],
    sheets: [{ id: 'plan:p', name: 'Rzut: Parter' }, { id: 'elevation:FRONT', name: 'Elewacja frontowa' }],
    variants: [{ id: 'w1', name: 'Wariant 1' }, { id: 'w2', name: 'Łazienka większa' }],
    activeVariantId: 'w1',
    current: { kind: 'floor', id: 'p' }
};
const group = (tree, key) => tree.find(g => g.key === key);
const names = (tree, key) => group(tree, key).items.map(i => i.name);

test('drzewo: kondygnacje od góry, widoki i spacery osobno, bieżący pogrubiony', () => {
    const tree = browserTree(project);
    assert.deepEqual(tree.map(g => g.name), ['Rzuty', 'Widoki 3D', 'Spacery', 'Przekroje', 'Zestawienia', 'Arkusze', 'Warianty']);
    assert.deepEqual(names(tree, 'plans'), ['Poddasze', 'Parter']);
    assert.deepEqual(names(tree, 'models'), ['Model', 'Od ogrodu']);
    assert.deepEqual(names(tree, 'walks'), ['Salon']);
    assert.deepEqual(names(tree, 'sections'), ['A–A']);
    assert.deepEqual(names(tree, 'reports'), ['Pomieszczenia', 'Statystyki', 'Energia', 'Lista zakupów', 'Dziennik budowy']);
    assert.equal(names(browserTree({ ...project, hasJoinery: true }), 'reports').at(-1), 'Dla stolarza');
    assert.deepEqual(tree.flatMap(g => g.items).filter(i => i.active).map(i => i.name), ['Parter', 'Wariant 1']);
    assert.deepEqual(group(browserTree({ ...project, current: { kind: 'model' } }), 'models').items.map(i => i.active), [true, false]);
});

test('drzewo: nazwę i usuwanie mają tylko rzeczy użytkownika, bieżącego wariantu nie można usunąć', () => {
    const tree = browserTree(project), actions = key => group(tree, key).items.map(i => i.actions);
    assert.deepEqual(actions('models'), [[], ['rename', 'delete']]);
    assert.deepEqual(actions('plans'), [['floors'], ['floors']]);
    assert.deepEqual(actions('sections'), [['rename', 'delete']]);
    assert.deepEqual(actions('variants'), [['rename'], ['rename', 'delete']]);
    assert.deepEqual(actions('sheets'), [[], []]);
});

test('drzewo: nieobliczone arkusze to gałąź bez listy', () => {
    assert.equal(group(browserTree({ ...project, sheets: null }), 'sheets').items.length, 0);
});

test('szukanie: bez polskich znaków i wielkości liter, puste gałęzie znikają, nazwa gałęzi zostawia całą', () => {
    const tree = browserTree(project);
    assert.deepEqual(filterTree(tree, 'lazien').map(g => [g.key, g.items.map(i => i.name)]), [['variants', ['Łazienka większa']]]);
    assert.deepEqual(filterTree(tree, 'PARTER').map(g => g.key), ['plans', 'sheets']);
    assert.equal(filterTree(tree, 'zestawienia')[0].items.length, 5);
    assert.equal(filterTree(tree, '  '), tree);
});
