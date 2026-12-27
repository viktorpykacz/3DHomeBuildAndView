# Zlecenie stolarka-a: typy i kształty okien i drzwi (czysta logika)

Cel: moduł `StandaloneApp/wwwroot/joinery.js` (czyste funkcje, bez DOM i Three.js, komentarze po polsku) z testami `tests/joinery.test.mjs` oraz obsługa nowych pól w `schedules.js` i `drawing.js`.

## Dane
Otwór: `{ type: 'WINDOW'|'DOOR'|'GARAGE_DOOR', width, height, sill, dist, flip, style?, shape?, balconyDoor?, knee? }`. Brak `style` i `shape` = dotychczasowe zachowanie.
- `style` okna: `FIXED`, `SINGLE`, `DOUBLE`, `TRIPLE`, `SLIDING`. `style` drzwi: `DOUBLE`, `SLIDING`, `GLASS`.
- `shape` (okna i drzwi): `ARCH`, `ROUND` (`ROUND` tylko okna).

## `joinery.js`
- `export const STYLES = { WINDOW: { FIXED: 'Stałe', SINGLE: 'Jednoskrzydłowe', DOUBLE: 'Dwuskrzydłowe', TRIPLE: 'Trójdzielne', SLIDING: 'Przesuwne' }, DOOR: { DOUBLE: 'Dwuskrzydłowe', SLIDING: 'Przesuwne', GLASS: 'Przeszklone' } }`
- `export const SHAPES = { WINDOW: { ARCH: 'Łukowe', ROUND: 'Okrągłe' }, DOOR: { ARCH: 'Łukowe' } }`
- `styleOf(op)` i `shapeOf(op)`: wartość z otworu, gdy jest w tabeli dla jego typu, inaczej `null`. Dla okna z `balconyDoor` albo `knee` obie zwracają `null`.
- `leavesOf(op, innerWidth)` → `[{ x0, x1, hinge, opens }]`, współrzędne względem środka otworu (od `-innerWidth/2` do `innerWidth/2`), skrzydła równe i przylegające. `FIXED`: jedno, `hinge: 0, opens: false`. `SINGLE`, `GLASS`: jedno, `hinge: op.flip ? 1 : -1`, otwierane. `DOUBLE`: dwa, zawiasy na zewnątrz (-1, 1), oba otwierane. `TRIPLE`: trzy, boczne jak w `DOUBLE`, środkowe stałe. Brak stylu albo `SLIDING`: `[]`.
- `openingOutline(op, segments = 16)` → `[{ u, y }]` albo `null` bez kształtu. `u` od początku ściany (`op.dist ± op.width/2`), przeciwnie do ruchu wskazówek w (u, y), pierwszy punkt lewy dolny, wielokąt wypukły, punkty zaokrąglone do 4 miejsc. `ARCH`: boki pionowe do `sill + height - r`, gdzie `r = min(width/2, height/2)`, nad nimi pół elipsy o promieniach `width/2` i `r` (`segments` odcinków). `ROUND`: elipsa wpisana w `width × height` (`2 * segments` punktów); wtedy pierwszym punktem jest najniższy.
- `shapeBottom(shape, u)`: dolna krawędź wypukłego wielokąta `[{u,y}]` w punkcie `u` (odpowiednik `shapeTop` z `roof.js`, ale minimum); `Infinity` poza wielokątem.

## `schedules.js`
`joineryKind(o)`: styl i kształt dopisane do rodzaju: `'okno stałe'`, `'okno jednoskrzydłowe'`, `'okno dwuskrzydłowe'`, `'okno trójdzielne'`, `'okno przesuwne'`, `'drzwi dwuskrzydłowe'`, `'drzwi przesuwne'`, `'drzwi przeszklone'`; z kształtem na końcu `', łukowe'` / `', okrągłe'` (np. `'okno, łukowe'`, `'drzwi przeszklone, łukowe'`). Dzięki temu różne typy dostają osobne oznaczenia. Bez nowych pól wynik jak dotąd.

## `drawing.js`, `openingItems`
Dwa nowe rodzaje (`kind`), istniejące bez zmian:
- `DOUBLE_DOOR`: dwa skrzydła o szerokości `width/2` z łukami, zawiasy na obu końcach otworu (użyj istniejącej wewnętrznej `leaf`).
- `SLIDE_DOOR`: skrzydło odsunięte w połowie wzdłuż lica ściany po stronie `swing`: gruba linia od `u = 0` do `u = hinge*-1 * width` na `v = swing*(t + 0.04)`, czyli od środka otworu poza jego krawędź po stronie przeciwnej do `hinge`; do tego cienka przerywana? Nie: tylko ta gruba linia i dwie cienkie kreski ościeży w poprzek ściany na końcach otworu.

## Testy
Każdy punkt powyżej; `openingOutline` sprawdź na wypukłość, orientację i skrajne wartości. W `tests/schedules.test.mjs` i `tests/drawing.test.mjs` po teście nowych zachowań.

## Czego nie robić
Nie zmieniaj `app.js`, `index.html`, `roof.js` ani istniejących testów.
