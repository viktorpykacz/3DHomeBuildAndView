# Zlecenie dach-c: rama szczytu i miejsce rur spustowych (część obliczeniowa)

Do aplikacji podłączy to Claude: `app.js`, `index.html` i `CLAUDE.md` nie ruszasz. Plan: `docs/plany/wyglad-z-wizualizacji.md`, zadanie 1. Czyste funkcje, bez DOM i Three.js, bez zmieniania argumentów. Metry, y w górę.

Rama szczytu to wystający przed ścianę szczytową portal: dwa słupki przy narożnikach i dwa pasy pod połaciami, z dachem wysuniętym nad nim. Dach `GABLE` może mieć `frames: [{ end: 0 | 1, depth, width, band }]`: `end` 0 to szczyt od mniejszej współrzędnej wzdłuż kalenicy (x0 przy `ridge: 'X'`, z0 przy `'Z'`), 1 od większej; `depth` to wysunięcie przed lico, `width` szerokość słupka, `band` szerokość pasa pod połacią mierzona prostopadle do niej.

## `StandaloneApp/wwwroot/roof.js`
1. `ridgeSpan`: szczyt z ramą (`depth > 0`) wysuwa dach o `depth + FRAME_LAP` ponad zwykły okap. `export const FRAME_LAP = 0.04`. Szczyt dociągnięty do poprzecznego dachu (`joinedFrom` / `joinedTo`) i dachy inne niż `GABLE` ignorują ramę. Dach bez `frames` ma dać dokładnie to samo co dotąd.
2. `export function gableEnds(roof, roofs)`: `[bool, bool]`, czy szczyt 0 i 1 jest wolny (niedociągnięty do innego dachu). Użyj wyniku `ridgeSpan`, nie kopiuj jego warunków.
3. `downpipes(runs)`: dziś okap do 10 m ma rurę na końcu q. Ma ją mieć na p, jeśli q leży w narożniku wklęsłym (w koszu), a p nie. Koniec leży w koszu, gdy bliżej niż 0,3 m (także w pionie) jest koniec innego odcinka, który biegnie od tego miejsca na zewnątrz okapu (iloczyn skalarny jego kierunku i normalnej zewnętrznej okapu > 0,1). Normalna zewnętrzna odcinka p→q to `{ x: dz, z: -dx }` (tak jak w `eaveRuns`). Oba końce w koszu: zostaje q. Okapy dłuższe niż 10 m i przerwane oknem bez zmian. Wszystkie dotychczasowe testy mają przejść bez zmian.

## Nowy `StandaloneApp/wwwroot/gable-frame.js`
`readFrame(frame)`: poprawna rama `{ end, depth, width, band }` (oraz `finish`, jeśli była) albo null. `end` tylko 0 lub 1; `depth` przycięte do 0.05–1.5, `width` i `band` do 0.1–2; brak lub nieliczba: `depth` 0.25, `width` 0.6, `band` 0.45; `depth <= 0` daje null.

`frameSolid(roof, frame, base)`: `{ end, axis, from, to, outline, area }` albo null.
- Tylko dach `GABLE`; `axis` to oś wyciągnięcia (`'X'` lub `'Z'`, równa `roof.ridge`), `from < to` to zakres wzdłuż niej: od lica szczytu na zewnątrz o `depth`.
- `outline`: zamknięty wielokąt `[{ s, y }]` w płaszczyźnie szczytu, `s` to współrzędna świata w poprzek kalenicy (z przy `'X'`, x przy `'Z'`), 10 punktów, jeden kierunek obiegu, bez powtórzeń. Krawędź zewnętrzna: od `base` pionowo w górę po obu licach ścian do spodu połaci (`undersideAt` nie jest potrzebne: spód to wierzch minus `verticalThickness`), potem spodem połaci do kalenicy. Krawędź wewnętrzna: słupki szerokości `width`, pasy odsunięte od spodu połaci o `band` prostopadle.
- Null, gdy słupki się stykają (`2 * width` ≥ szerokość szczytu minus 0,2) albo wewnętrzny narożnik słupka wypada niżej niż `base + 0.5`.
- `area`: pole widocznych powierzchni, czyli przód (pole wielokąta), boki zewnętrzne słupków i całe wewnętrzne obejście (słupki i spody pasów); bez góry pod dachem, spodu przy ziemi i styku ze ścianą.

## Testy
`tests/gable-frame.test.mjs`: dach 20 × 8 m, 45°, eave 5, grubość 0,3, w obu kierunkach kalenicy i dla obu szczytów; współrzędne narożników policzone ręcznie; pole wielokąta; `area` policzone ręcznie; przycinanie i wartości domyślne; null dla FLAT, HIP, za wąskiego szczytu i za wysokiej podstawy; brak zmian w argumentach.
`tests/roof.test.mjs` (dopisz): dach z ramą na jednym końcu wysunięty tylko tam o `depth + FRAME_LAP`; szczyt skrzydła dociągnięty do głównego dachu ignoruje ramę; `gableEnds`; dach w kształcie L: okap przy koszu ma rurę na wolnym końcu, w narożniku kosza nie ma żadnej rury od okapów krótszych niż 10 m.
