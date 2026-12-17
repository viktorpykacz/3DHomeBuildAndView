// Zlecenie zadania dla Antigravity CLI (agy, Gemini) w osobnym git worktree. Zasady: docs/orkiestracja.md
// node tools/zlec-gemini.mjs --zadanie 5a --opis tools/zlecenia/5a.md --pliki "a.js,tests/a.test.mjs"
//   [--model gemini-4-carbon-high] [--poprawki 1] [--limit 30m] [--min-limit 15]
// node tools/zlec-gemini.mjs --zadanie 5a --sprzataj   (po odbiorze)
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync, appendFileSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, basename } from 'node:path';

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) =>
    a.startsWith('--') ? [...acc, [a.slice(2), all[i + 1]?.startsWith('--') || all[i + 1] === undefined ? 'tak' : all[i + 1]]] : acc, []));
const fail = msg => { console.error('BŁĄD: ' + msg); process.exit(1); };
for (const k of args.sprzataj ? ['zadanie'] : ['zadanie', 'opis', 'pliki']) if (!args[k]) fail(`brak --${k}`);
if (!/^[\w.-]+$/.test(args.zadanie)) fail('nazwa zadania: tylko litery, cyfry, kropka, myślnik');

const run = (cmd, argv, opts = {}) => {
    const r = spawnSync(cmd, argv, { encoding: 'utf8', maxBuffer: 64 << 20, shell: false, ...opts });
    return { code: r.status ?? 1, out: (r.stdout || '') + (r.stderr || ''), error: r.error };
};
const git = (cwd, ...a) => run('git', ['-c', 'safe.directory=*', '-C', cwd, ...a]);
const root = git('.', 'rev-parse', '--show-toplevel').out.trim();
if (!root) fail('to nie jest repozytorium git');

// Po odbiorze: --sprzataj usuwa worktree i gałąź. Piaskownica agy zostawia w nich blokadę usuwania (ACL), stąd icacls.
if (args.sprzataj) {
    const wt = join(homedir(), '.agy-worktrees', basename(root), args.zadanie), meta = join(root, '.git', 'worktrees', args.zadanie);
    for (const d of [wt, meta]) if (existsSync(d)) { run('icacls', [d, '/reset', '/T', '/C', '/Q']); run('attrib', ['-R', join(d, '*'), '/S', '/D']); }
    console.log(git(root, 'worktree', 'remove', '--force', wt).out.trim() || 'worktree usunięty');
    if (existsSync(meta)) rmSync(meta, { recursive: true, force: true });
    git(root, 'worktree', 'prune');
    console.log(git(root, 'branch', '-D', `agy/${args.zadanie}`).out.trim());
    process.exit(0);
}

const model = args.model || 'gemini-4-carbon-high', minLimit = +(args['min-limit'] || 15), retries = +(args.poprawki ?? 1);
const allowed = args.pliki.split(',').map(s => s.trim()).filter(Boolean);
const globRe = g => new RegExp('^' + g.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*/g, '\u0000').replace(/\*/g, '[^/]*').replace(/\u0000/g, '.*') + '$');
const isAllowed = f => allowed.some(g => globRe(g).test(f));

// 1. Limit Gemini
const usage = run('agy', ['usage'], { timeout: 30000 }).out;
const left = [...usage.matchAll(/Gemini Models\s+(?:Weekly|Five Hour) Limit Remaining\s+(\d+)%/g)].map(m => +m[1]);
if (!left.length) fail('nie udało się odczytać limitu z „agy usage”:\n' + usage.slice(0, 400));
if (Math.min(...left) < minLimit) fail(`limit Gemini: zostało ${Math.min(...left)}%, próg ${minLimit}%`);

// 2. Worktree z ostatniego commita
const base = git(root, 'rev-parse', 'HEAD').out.trim(), branch = `agy/${args.zadanie}`;
const dirty = git(root, 'status', '--porcelain', '--untracked-files=no').out.trim();
if (dirty) console.log('UWAGA: niezatwierdzone zmiany w głównym folderze nie trafią do worktree.');
const home = join(homedir(), '.agy-worktrees', basename(root)); mkdirSync(home, { recursive: true });
const wt = join(home, args.zadanie), log = wt + '.zapis.txt', report = wt + '.raport.md';
if (existsSync(wt)) fail(`worktree już istnieje: ${wt}`);
const add = git(root, 'worktree', 'add', '-b', branch, wt, base);
if (add.code) fail(add.out);

// 3. Praca wykonawcy
const rules = readFileSync(join(root, 'tools/agy/zasady-zlecenia.md'), 'utf8');
const task = readFileSync(join(root, args.opis), 'utf8');
// agy dopuszcza polecenia tylko w dokładnym brzmieniu; dostęp poza worktree wyłączony na czas zlecenia
const commands = ['node --test "tests/*.test.mjs"', ...allowed.filter(f => /^tests\/[\w.-]+\.test\.mjs$/.test(f)).map(f => `node --test ${f}`), 'git status', 'git diff'];
const settings = JSON.stringify({ allowNonWorkspaceAccess: false, permissions: { allow: commands.map(c => `command(${c})`) } });
const files = `\n\n## Pliki, które wolno zmienić\n${allowed.map(f => '- `' + f + '`').join('\n')}\n\n## Polecenia, które możesz uruchomić (dokładnie w tym brzmieniu, inne zostaną odrzucone)\n${commands.map(c => '- `' + c + '`').join('\n')}\n`;
const agy = (prompt, cont) => {
    const a = ['-p', prompt, '--mode', 'accept-edits', '--sandbox', '--model', model, '--print-timeout', args.limit || '30m', '--settings', settings, ...(cont ? ['--continue'] : [])];
    const t0 = Date.now(), r = run('agy', a, { cwd: wt, timeout: 45 * 60000 });
    appendFileSync(log, `\n===== ${new Date().toISOString()} (${Math.round((Date.now() - t0) / 1000)} s, kod ${r.code})\n${prompt}\n----- odpowiedź\n${r.out}\n`);
    return r.out.trim();
};
const checks = () => {
    git(wt, 'add', '-A');
    const changed = git(wt, 'diff', '--cached', '--name-only', base).out.split('\n').filter(Boolean);
    const syntax = changed.filter(f => /\.(m?js)$/.test(f) && existsSync(join(wt, f))).map(f => {
        const r = run('node', ['--input-type=module', '--check'], { input: readFileSync(join(wt, f), 'utf8') });
        return r.code ? `${f}: ${r.out.split('\n').slice(0, 4).join(' ')}` : null;
    }).filter(Boolean);
    const t = run('node', ['--test', '--test-reporter=tap', 'tests/*.test.mjs'], { cwd: wt, timeout: 10 * 60000 }).out;
    const num = k => +(t.match(new RegExp(`^# ${k} (\\d+)`, 'm'))?.[1] ?? NaN);
    const failed = [...t.matchAll(/^not ok \d+ - (.*)$/gm)].map(m => m[1]).slice(0, 15);
    return { changed, outside: changed.filter(f => !isAllowed(f)), syntax, pass: num('pass'), fail: num('fail'), failed, tail: t.split('\n').filter(l => /not ok|Error|expected|actual|at .*test\.mjs/.test(l)).slice(0, 40).join('\n') };
};

let answer = agy(rules + '\n\n' + task + files), c = checks();
for (let i = 0; i < retries && (c.fail > 0 || c.syntax.length) && !c.outside.length; i++) {
    answer = agy(`Sprawdzenie po Twojej pracy nie przeszło. Popraw tylko pliki z listy i zakończ raportem.\n\nBłędy składni:\n${c.syntax.join('\n') || 'brak'}\n\nNieudane testy:\n${c.failed.join('\n')}\n\n${c.tail}`, true);
    c = checks();
}

// 4. Commit na gałęzi wykonawcy i raport
const ok = !c.outside.length && !c.syntax.length && c.fail === 0 && c.changed.length > 0;
if (c.changed.length) git(wt, '-c', 'user.name=Antigravity (Gemini)', '-c', 'user.email=agy@localhost', 'commit', '-q', '--no-verify', '-m', `agy ${args.zadanie}: ${ok ? 'do odbioru' : 'NIEUDANE'}`);
const summary = [
    `# Zlecenie ${args.zadanie}: ${ok ? 'DO ODBIORU' : 'NIEUDANE'}`,
    `gałąź ${branch}, worktree ${wt}, model ${model}`,
    `zmienione pliki: ${c.changed.join(', ') || 'brak'}`,
    ...(c.outside.length ? [`POZA LISTĄ: ${c.outside.join(', ')}`] : []),
    ...(c.syntax.length ? ['składnia: ' + c.syntax.join('; ')] : []),
    `testy: ${c.pass} przechodzi, ${c.fail} nie` + (c.failed.length ? ` (${c.failed.join('; ')})` : ''),
    `odbiór: git diff main...${branch}`,
    '', '## Raport wykonawcy', answer.split('\n').slice(-25).join('\n').slice(0, 3000)
].join('\n');
writeFileSync(report, summary);
console.log(summary + `\n\npełny zapis: ${log}`);
process.exit(ok ? 0 : 2);
