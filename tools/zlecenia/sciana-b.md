# Zlecenie sciana-b: narzędzia ścian (czysta geometria)

Cel: dopisać do `StandaloneApp/wwwroot/wall-edit.js` funkcje dla podziału ściany, przycinania i przedłużania, odsunięcia, prostokąta i długości z klawiatury, z testami w `tests/wall-edit.test.mjs`. Plan: `docs/plany/2026-12-26-narzedzia-scian.md`.

Wzór: istniejące funkcje w tym pliku (czyste, bez DOM i Three.js, nie zmieniają danych wejściowych, punkty `{ x, z }` zaokrąglane przez `point`, komentarze po polsku). Istniejących funkcji i testów nie zmieniaj.

## Dane
Ściana: `{ id, start, end, thickness, height, assembly?, openings: [{ id, type, dist, width }], mep?: [{ id, worldPos: {x,y,z}, normal }], finishes?: [{ side, at?, finish, origin?: {u,y} }], fields?: [{ side, u0?, u1?, y0, y1, finish, origin?: {u,y}, start?: {u,y}, group? }] }`. `dist`, `at`, `u0`, `u1`, `origin.u`, `start.u` to metry od `start` wzdłuż ściany. Inne pola ściany przenoś bez zmian.

## Funkcje (eksportowane)

### `splitWall(walls, id, at, newId)` → `{ walls }` albo `{ error }`
`at` w metrach od `start`. Ściana zostaje zastąpiona dwiema, w tym samym miejscu listy: pierwsza (to samo `id`, od `start` do punktu podziału), druga (`newId`, od punktu podziału do `end`).
- `error: 'SHORT'`, gdy którakolwiek część byłaby krótsza niż `MIN_LENGTH` (albo brak ściany).
- `error: 'OPENING'`, gdy punkt leży wewnątrz otworu (`dist - width/2 < at < dist + width/2`).
- Otwory trafiają do części, w której leżą; w drugiej `dist` i `origin` liczone od nowego początku (odejmij `at`).
- `finishes`: z liczbowym `at` do części, w której `at` leży (w drugiej odjęte); bez `at` do obu (kopie).
- `fields`: bez liczbowego `u0` do obu; z `u0`/`u1` przycięte do części (`u0..u1` przez podział daje dwa pola), przycięte pole węższe niż 0.01 pomiń.
- `origin.u` i `start.u` w drugiej części pomniejszone o `at` (mogą być ujemne).
- `mep`: punkt do części, w której leży jego rzut `worldPos` na oś; `worldPos` bez zmian.

### `trimWalls(walls, firstId, firstAt, secondId, secondAt, { single = false } = {})` → `{ walls }` albo `{ error }`
Przycina lub przedłuża do punktu przecięcia osi. `firstAt`, `secondAt`: miejsca kliknięcia `{ x, z }`, wskazują, którą część ściany zostawić.
- Domyślnie (narożnik) zmieniają się obie ściany: w każdej koniec po przeciwnej stronie przecięcia niż kliknięcie zostaje przesunięty do przecięcia. Gdy przecięcie leży poza odcinkiem, przesuwany jest koniec bliższy przecięciu.
- `single: true`: zmienia się tylko pierwsza ściana (druga jest granicą i nie musi być przycinana).
- Zawartość ściany (otwory, płytki, punkty) zostaje w tym samym miejscu domu: użyj istniejącej `keepContents(before, after)`.
- `error: 'PARALLEL'` dla ścian równoległych, `error: 'SHORT'`, gdy któraś zmieniana ściana byłaby krótsza niż `MIN_LENGTH`, `error: 'OPENING'`, gdy po zmianie któryś otwór nie mieściłby się w całości w ścianie na swoim dotychczasowym miejscu (czyli trzeba by go przesunąć lub usunąć). `error: 'SAME'`, gdy `firstId === secondId`.

### `offsetWall(wall, toward, clear, thickness)` → `{ start, end }`
Oś nowej ściany równoległej, po tej stronie, po której leży punkt `toward`, z odstępem w świetle `clear` metrów: odsunięcie osi = `wall.thickness / 2 + clear + thickness / 2`. Ta sama długość i kierunek.

### `lengthPoint(start, toward, length)` → `{ x, z }`
Punkt w odległości `length` od `start` w kierunku `toward`. Gdy `toward` pokrywa się z `start`, kierunek +X.

### `rectangleWalls(a, b)` → `[{ start, end }, ×4]` albo `null`
Prostokąt o przeciwległych narożnikach `a`, `b` (osie ścian, boki równoległe do X i Z). Zawsze w kolejności: góra (najmniejsze z) od minX do maxX, prawa (maxX) w dół, dół od maxX do minX, lewa od maxZ do minZ. `null`, gdy któryś bok jest krótszy niż `MIN_LENGTH`.

### `rectangleCorner(a, toward, width, depth)` → `{ x, z }`
Przeciwległy narożnik dla wpisanych wymiarów: `width` wzdłuż X, `depth` wzdłuż Z, w stronę, po której leży `toward` (gdy równo, dodatnią).

### `parseSize(text)` → `{ length }`, `{ width, depth }` albo `null`
`'3,5'` i `'3.5'` → `{ length: 3.5 }`; `'6x4'`, `'6 x 4'`, `'6*4'`, `'6,5X4'` → `{ width: 6.5, depth: 4 }`. Wartości muszą być > 0 i ≤ 100; wszystko inne (także `''`, `'3,'` jest poprawne = 3) → `null`.

## Testy
Po co najmniej jednym na każdy punkt powyżej, w stylu istniejących (`wall`, `house`, `line`). Koniecznie: podział ściany z otworem i płytkami po obu stronach; odmowa w otworze; narożnik z dwóch ścian mijających się i z dwóch niedochodzących; `single` do ściany; `error` dla równoległych; kolejność boków prostokąta przy narożnikach podanych na odwrót.

## Czego nie robić
Nie zmieniaj `app.js`, `index.html` ani innych plików.
