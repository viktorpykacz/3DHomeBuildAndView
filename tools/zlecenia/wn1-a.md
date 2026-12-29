# Zlecenie wn1-a: serie, kolory i ramki osprzętu elektrycznego

Plan: `docs/plany/2026-12-29-wykonczenie-wnetrz.md`, etap 1. Claude podłączy wynik do aplikacji; `app.js`, `index.html` i `CLAUDE.md` nie ruszasz.

**Pracuj do końca w jednym przebiegu.** Odpowiedź bez użycia narzędzia kończy zlecenie, więc nie opisuj zamiarów: od razu zapisz test, potem kod, uruchom testy i dopiero wtedy napisz raport.

Nowy czysty moduł `StandaloneApp/wwwroot/devices-style.js`, bez importów. Przeczytaj najpierw `MEP_TYPES` w `StandaloneApp/wwwroot/mep.js` (wymiary punktów na ścianie) i `fixtureParts` w `StandaloneApp/wwwroot/luminaires.js` (format brył).

## Dane
Punkt: `{ id, category, wallId, side, u, y, style? }`. `u` to położenie środka wzdłuż ściany, rosnące w prawo dla patrzącego na ścianę, `y` wysokość środka (m), `side` to 1 albo -1.
Styl: `{ series?, color?, frame? }`. `color` dotyczy klawiszy i wkładów, `frame` ramki; brak `frame` = ten sam kolor.

## Funkcje
1. `DEVICE_SERIES`: `CLASSIC` „Zaokrąglona”, `SQUARE` „Prosta”, `SLIM` „Cienka”, `GLASS` „Szklana ramka”, każda `{ name, rim, depth }`: szerokość widocznej ramki dookoła wkładu i grubość ramki w metrach (`rim` 0,008–0,014, `depth` 0,006–0,012).
2. `DEVICE_COLORS`: `white`, `cream`, `black`, `anthracite`, `champagne`, `steel`, `brass`; każdy `{ name, color: '#rrggbb', roughness, metalness }`, nazwy po polsku.
3. `readDeviceStyle(...layers)`: warstwy od najbliższej (punkt, pokój, dom), każde pole z pierwszej warstwy, która ma poprawną wartość. Wynik zawsze `{ series, color, frame }`. Bez ustawień: `{ series: 'CLASSIC', color: 'white', frame: 'white' }`. Kolor bez `frame` w tej samej warstwie ustawia też ramkę, chyba że bliższa warstwa już ją podała. `isDefaultStyle(style)`.
4. `DEVICE_MODULES`: rodzaj punktu → `{ insert, gangs }`. `insert` to `SOCKET`, `USB`, `KEY`, `KEY2`, `KEY_CROSS`, `DIMMER`, `BLIND`, `MOTION`, `LAN`, `TV`, `THERMOSTAT`. Istniejące: `SOCKET_230`, `SOCKET_230_DOUBLE` (`gangs: 2`), `SWITCH_SINGLE`, `SWITCH_DOUBLE`, `SWITCH_STAIR`, `LAN`, `TV`. Nowe, które doda Claude: `SOCKET_USB`, `SWITCH_CROSS`, `DIMMER`, `BLIND_SWITCH`, `MOTION_SENSOR`, `THERMOSTAT`. Pozostałe rodzaje nie wchodzą do ramek.
5. `GANG = 0.071` (odstęp pól w metrach), `MAX_GANGS = 5`.
   `deviceFrames(points, styleOf)` → `[{ ids, wallId, side, u, y, gangs, style, modules: [{ id, category, insert, u }] }]`. Punkty tej samej ściany i strony, na tej samej wysokości (±5 mm), o tym samym stylu i odstępie pól `GANG` (±4 mm) tworzą jedną ramkę; `SOCKET_230_DOUBLE` zajmuje dwa pola (dwa wpisy w `modules` z tym samym `id`), a jego `u` to środek całej pary, więc pola leżą w `u ± GANG / 2` i od nich liczy się odstęp do sąsiadów. `u`, `y` to środek ramki, `modules` od lewej. Więcej niż 5 pól: następna ramka. Wynik nie zależy od kolejności wejścia.
6. `snapGang(point, points)` → `{ u, y } | null`: gdy punkt jest bliżej niż 3 cm od wolnego miejsca obok istniejącej ramki na tej samej ścianie i stronie, zwraca to miejsce (odstęp dokładnie `GANG`, ta sama wysokość). Nie proponuje miejsca zajętego ani szóstego pola. Dla gniazda podwójnego potrzebne są dwa wolne pola, a wynik to środek pary.
7. `frameParts(frame)` → bryły `{ shape: 'box' | 'tube', mat: 'frame' | 'insert' | 'detail', x, y, z, w, h, d }`, `x, y, z` to środek bryły, początek w środku ramki na licu ściany, z do pokoju, `tube` ma oś wzdłuż z (jak w `fixtureParts`). Ramka: `GANG × (gangs - 1) + 0.082` na 0,082 m. Każde pole ma własny wkład i rozpoznawalny szczegół: gniazdo okrągłe zagłębienie i dwa otwory, USB dwie szczeliny pod gniazdem, KEY2 podzielony klawisz, ściemniacz pokrętło, rolety dwa klawisze góra i dół, czujnik soczewka, termostat ekran, LAN i TV jak w `createMepFixture`. Bryły pola nie wychodzą poza ramkę, a wkłady nie nachodzą na siebie.
8. `deviceRows(frames)` → `{ frames: [{ series, color, gangs, count }], inserts: [{ insert, name, series, color, count }] }`, kolejność stała: seria, kolor, liczba pól.

## Testy `tests/devices-style.test.mjs`
Dziedziczenie stylu przez trzy warstwy i wartości nieznane; ramka 1, 2 i 5 pól, sześć punktów, gniazdo podwójne obok łącznika, dwie strony tej samej ściany, różne wysokości i style; odwrócona kolejność wejścia; `snapGang` z lewej, z prawej i przy pełnej ramce; bryły w obrysie dla każdej serii i każdego wkładu; suma sztuk w zestawieniu.

Wspólne sprawdzenia: argumenty się nie zmieniają, wynik nie zawiera `NaN` ani `undefined`, puste dane nie powodują błędu. Wszystkie dotychczasowe testy przechodzą bez zmian w ich treści.
