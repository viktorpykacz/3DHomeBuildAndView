// Wygląd interfejsu: kolory tylko w zmiennych, wspólne wielkości liter i zaokrąglenia
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../StandaloneApp/wwwroot/index.html', import.meta.url), 'utf8');
const script = readFileSync(new URL('../StandaloneApp/wwwroot/app.js', import.meta.url), 'utf8');
const css = html.slice(html.indexOf('<style>') + 7, html.indexOf('</style>'));
const root = css.match(/:root \{[^}]*\}/)[0];
const rules = css.replace(root, '').replace(/@media print \{[\s\S]*?\n        \}/, '').replace(/\/\*[\s\S]*?\*\//g, '');
const inline = [...html.slice(html.indexOf('</style>')).matchAll(/\sstyle="([^"]*)"/g)].map(m => m[1]);
const styles = [...[...rules.matchAll(/\{([^{}]*)\}/g)].map(m => m[1]), ...inline];
const values = property => [...new Set(styles.flatMap(s => [...s.matchAll(new RegExp(`(?:^|[\\s;])${property}:\\s*([^;]+)`, 'g'))].map(m => m[1].trim())))];

test('kolory są tylko w zmiennych :root', () => {
    assert.deepEqual([...new Set(styles.flatMap(s => s.match(/#[0-9a-f]{3,8}\b|rgba?\([^)]*\)/gi) || []))], []);
});

test('skrypt nie wpisuje kolorów do stylów interfejsu', () => {
    const found = script.split('\n').filter(l => /\.style\.(color|background|borderColor) = '[^']*#|cssText = '[^']*#/.test(l));
    assert.deepEqual(found, []);
});

test('każda użyta zmienna jest zdefiniowana', () => {
    const used = new Set([...(css + inline.join(';') + script).matchAll(/var\((--(?:ui|mark|bim|hud|cube|log)-[\w-]+)/g)].map(m => m[1]));
    assert.deepEqual([...used].filter(name => !root.includes(`${name}:`)), []);
});

test('wielkości liter: 11, 12 i 14 px, a 24 px tylko dla dużych liczb i ikon', () => {
    assert.deepEqual(values('font-size').filter(v => !['11px', '12px', '14px', '24px'].includes(v)), []);
});

test('zaokrąglenia: 3 px pola i przyciski, 5 px okna i menu, koła', () => {
    assert.deepEqual(values('border-radius').filter(v => !['3px', '5px', '50%'].includes(v)), []);
});
