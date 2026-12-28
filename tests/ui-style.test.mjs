// Wygląd interfejsu: kolory tylko w zmiennych, wspólne wielkości liter i zaokrąglenia
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const html = readFileSync(new URL('../StandaloneApp/wwwroot/index.html', import.meta.url), 'utf8');
const script = readFileSync(new URL('../StandaloneApp/wwwroot/app.js', import.meta.url), 'utf8');
const css = html.slice(html.indexOf('<style>') + 7, html.indexOf('</style>'));
const root = css.match(/:root \{[^}]*\}/)[0], lightRoot = css.match(/:root\[data-theme="light"\] \{[^}]*\}/)?.[0] || '';
const rules = css.replace(root, '').replace(lightRoot, '').replace(/@media print \{[\s\S]*?\n        \}/, '').replace(/\/\*[\s\S]*?\*\//g, '');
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

// ---- Wzór okna i napisy ----

const page = html.slice(html.indexOf('</style>'));
const text = markup => markup.replace(/\s*<[^>]*>\s*/g, '|').replace(/\s+/g, ' ').replace(/^\|+|\|+$/g, '').trim();
const dialogs = page.split(/(?=<div id="[\w-]+" class="cad-modal-backdrop"|<dialog )/).slice(1).map(part => ({ id: part.match(/id="([\w-]+)"/)[1], part }));

test('w interfejsie i komunikatach nie ma emotikonów', () => {
    const emoji = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{26FF}\u{2705}\u{2715}\u{2716}\u{2725}\u{274C}\u{2753}-\u{2757}\u{2795}-\u{2797}\u{23E9}-\u{23FF}\u{26F6}\u{27F2}\u{27F3}\u{FE0F}]/u;
    const folder = new URL('../StandaloneApp/', import.meta.url);
    const files = ['wwwroot/', ''].flatMap(dir => readdirSync(new URL(dir, folder)).filter(f => /\.(js|html|cs|xaml)$/.test(f)).map(f => dir + f));
    const found = files.flatMap(f => readFileSync(new URL(f, folder), 'utf8').split('\n').flatMap((l, i) => emoji.test(l) ? [`${f}:${i + 1}`] : []));
    assert.deepEqual(found, []);
});

test('każde okno ma podpisany tytuł bez własnego wyglądu i zamykanie ikoną', () => {
    const wrong = dialogs.filter(({ part }) => {
        const label = part.match(/aria-labelledby="([\w-]+)"/)?.[1], close = part.match(/<button[^>]*class="cad-modal-close"[^>]*>.*?<\/button>/s)?.[0];
        return !label || !part.includes(`id="${label}"`) || /class="cad-modal-(header|title|footer)"[^>]*style="(?!display: none;?")/.test(part) || (close && !(close.includes('#i-x"') && close.includes('aria-label')));
    });
    assert.ok(dialogs.length > 25);
    assert.deepEqual(wrong.map(d => d.id), []);
});

test('przyciski na dole okna: bez własnego wyglądu, główny albo usuwający ostatni', () => {
    const wrong = dialogs.filter(({ part }) => {
        const footer = part.match(/class="cad-modal-footer"[^>]*>(.*?)<\/div>/s)?.[1];
        const buttons = [...(footer || '').matchAll(/<button[^>]*>/g)].map(m => m[0]), main = buttons.findIndex(b => b.includes('primary'));
        return buttons.some(b => /style="(?!display: none;?")/.test(b)) || (main >= 0 && main !== buttons.length - 1);
    });
    assert.deepEqual(wrong.map(d => d.id), []);
});

test('tło za oknem nie jest rozmyte', () => {
    assert.deepEqual(styles.filter(s => s.includes('backdrop-filter')), []);
});

test('napisy: „Utwórz projekt”, a nie „Utwórz Projekt”; nagłówki okien bez dwukropka', () => {
    const captions = [...page.matchAll(/<(button|option|h2|h3|legend)\b[^>]*>(.*?)<\/\1>/gs)].map(m => text(m[2]))
        .concat([...page.matchAll(/class="(?:ribbon-label|cad-modal-title|cad-modal-section|template-card-title)"[^>]*>(.*?)<\/(?:span|div)>/gs)].map(m => text(m[1])));
    assert.deepEqual(captions.filter(c => /\p{Ll} \(?\p{Lu}\p{Ll}{2,}/u.test(c)), []);
    assert.deepEqual([...page.matchAll(/class="cad-modal-(?:title|section)"[^>]*>(.*?)<\/(?:span|div)>/gs)].map(m => text(m[1])).filter(c => c.endsWith(':')), []);
});

// ---- Motywy ----

const palette = block => Object.fromEntries([...block.matchAll(/(--ui-[\w-]+):\s*([^;]+);/g)].map(m => [m[1].slice(5), m[2].trim()]));
const dark = palette(root), light = palette(lightRoot);
const channels = c => c[0] === '#' ? [0, 1, 2].map(i => parseInt(c.length === 4 ? c[i + 1].repeat(2) : c.slice(1 + i * 2, 3 + i * 2), 16)).concat(1) : c.match(/[\d.]+/g).map(Number);
const over = (top, under) => channels(top).slice(0, 3).map((v, i) => v * channels(top)[3] + channels(under)[i] * (1 - channels(top)[3]));
const luminance = rgb => rgb.map(v => v / 255).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

test('jasny motyw zmienia każdy kolor motywu i tylko te kolory', () => {
    assert.deepEqual(Object.keys(light).sort(), Object.keys(dark).sort());
    assert.doesNotMatch(lightRoot, /--(mark|hud|cube|bim|log)-/);
    assert.match(lightRoot, /color-scheme: light/);
});

for (const [name, colors] of [['ciemny', dark], ['jasny', light]]) test(`motyw ${name}: tekst ma kontrast co najmniej 4,5 : 1`, () => {
    const pairs = [...['bg-deep', 'bg', 'bg-raised', 'float'].flatMap(b => ['text', 'strong', 'muted', 'accent'].map(t => [t, b])),
        ['text', 'field'], ['strong', 'field'], ['text', 'hover'], ['strong', 'hover'], ['on-accent', 'accent'], ['danger', 'bg'], ['danger', 'bg-raised'], ['danger', 'danger-bg'], ['strong', 'danger-hover'], ['warning', 'bg'], ['warning', 'bg-deep'], ['ok', 'bg'], ['ok', 'bg-deep'], ['accent', 'accent-soft'], ['text', 'accent-soft'], ['text', 'warning-soft'], ['text', 'ok-soft']];
    const weak = pairs.map(([t, b]) => [`${t} na ${b}`, contrast(channels(colors[t]).slice(0, 3), over(colors[b], colors.bg))]).filter(([, k]) => !(k >= 4.5)).map(([n, k]) => `${n}: ${k.toFixed(2)}`);
    assert.deepEqual(weak, []);
});
