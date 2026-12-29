# Zlecenie skos-a: ścięte formatki i okucia szaf pod skosem

Plan: `docs/plany/2026-12-29-szafy-pod-skosem.md`, krok 4 (dokumenty). Listy dla stolarza podają dziś dla szaf z górą po skosie proste płyty. Mają podawać płyty ścięte, dokładnie takie, jak w modelu. Claude podłączy to do `app.js` i sam zmieni karty (`cardsSvg`, `cardSvg`, `insideMarks`): tych funkcji nie ruszaj.

**Pracuj do końca w jednym przebiegu.** Odpowiedź bez użycia narzędzia kończy zlecenie, więc nie opisuj zamiarów: od razu zapisz test, potem kod, uruchom testy i dopiero wtedy napisz raport.

Przeczytaj najpierw: `StandaloneApp/wwwroot/wardrobe.js` (`lineOver`, `steepness`, `topThickness`, `under`, `cutSide`, `roomUnder`, `zoneParts`, `wardrobeModel`), `StandaloneApp/wwwroot/joiner.js` (`wardrobeBoards`, `wardrobeHardware`, `boardList`, `cardsSvg`) i testy `tests/wardrobe-slope.test.mjs`, `tests/wardrobe-fall.test.mjs`, `tests/joiner-fitted.test.mjs`.

## Dane
`size` szafy może mieć jedno z dwóch pól: `slope` `[[u0, y0, u1, y1], ...]` (góra opada wzdłuż szerokości, u od środka szafy) albo `fall` `[[z0, y0, z1, y1], ...]` (góra opada do tyłu, z od tylnej ściany). `size.y` to najwyższe miejsce. Bez obu pól góra jest pozioma.

**Zasada nadrzędna: bez `slope` i `fall` wyniki `wardrobeBoards`, `wardrobeHardware`, `boardList`, `cardsSvg` i bryły `wardrobeModel` zostają co do znaku takie same jak dziś.** Także ze skosem bryły `wardrobeModel` (body, shell, moving) się nie zmieniają: do `frame` wolno tylko dodać pola potrzebne listom.

## 1. `wardrobe.js`: tylko to, czego potrzebują listy
- Wyeksportuj `lineOver`, `steepness`, `topThickness` (bez zmiany działania).
- `frame.cells[i].isTight` (true dla kolumny z pustym trójkątem za stałym panelem), `frame.still` (stałe panele zamiast drzwi) i to, co naprawdę powstało w każdej strefie: głębokości półek i półek na buty, głębokości półek stałych, fronty stałe (panel z wieszakami, front siedziska, front bez szuflady w `DRAWERS`), czy jest drążek, haczyki i poduszka. Kształt tych pól wybierz sam. Nie odtwarzaj w `joiner.js` obliczeń z `zoneParts`: mają pochodzić z tego samego miejsca co bryły.

## 2. `joiner.js`: `wardrobeBoards` ze skosem
Formatka może mieć dwa nowe pola:
- `shape`: zamknięty wielokąt `[[p, q], ...]` bez powtórzonego pierwszego punktu, p wzdłuż `a`, q wzdłuż `b`, najmniejsze p i q równe 0. `a` i `b` to wtedy prostokąt, z którego się ją wycina (największe p i q).
- `bevel`: `{ on: 'a' | 'b', angle }`: brzeg na końcu tego wymiaru jest ścięty na grubości płyty, `angle` w stopniach, zaokrąglony do 0,1.

Płyty (T = 0,018, HDF = 0,003, `depth = inner - HDF`, kąt = nachylenie odcinka skosu od poziomu):
- **Wieniec górny, `slope`**: osobna płyta na każdy odcinek. Końce są pionowe, więc długość to `hypot(du, dy) + T * tan(kąt)`, `bevel: { on: 'a', angle }`; odcinek poziomy: długość `du`, bez `bevel`. `b = depth`, oklejanie `[a]`.
- **Wieniec górny, `fall`**: `a = size.x`, `b` liczone tak samo z odcinków `fall` między `HDF` a `inner`, `bevel: { on: 'b', angle }`. Oklejany `[a]` tylko odcinek najbliżej frontu.
- Odcinek krótszy niż 5 mm nie jest osobną płytą: jego długość dolicza się do sąsiedniego (np. 0,9 mm równej góry przy froncie).
- **Bok, Bok widoczny, Przegroda pionowa, `slope`**: każda ma własną wysokość: najwyższe miejsce skosu nad jej grubością minus `topThickness` nad nią minus `PLINTH + T`; pod skosem `bevel: { on: 'a', angle }`. Położenia przegród jak w `wardrobeModel`: lewy bok `-w/2 … -w/2 + T`, prawy `w/2 - T … w/2`, przegrody po T na granicach kolumn, środkiem na granicy. `sides` to `''` albo `'LR'`, ale obsłuż też `'L'` i `'R'` (który bok jest widoczny, ten ma nazwę „Bok widoczny” i materiał `FRONT`).
- **Bok, przegroda, `fall`**: wszystkie jednakowe, `shape` ze ściętym tylnym rogiem: q od tyłu (`HDF`) do frontu (`inner`), górna krawędź = skos minus `topThickness`. `a` = wysokość z przodu, `b = depth`. Oklejana jest przednia krawędź.
- **Plecy, `slope`**: na kolumnę, `shape` od `PLINTH` do skosu (p = wysokość, q = szerokość). **Plecy, `fall`**: prostokąt o wysokości `fall[0][1] - PLINTH`.
- **Drzwi pod skosem** (`p.front[0].shape === 'prism'`): `shape` z `points`, oklejane dookoła, czyli `edges` to długości wszystkich boków wielokąta. **Panel stały** (`frame.still`): nazwa „Panel stały”, jak drzwi, materiał `FRONT`. **Lustro** na takim skrzydle ma ten sam `shape`.
- **Półka, Półka na buty, Półka stała**: prawdziwa głębokość z modelu; ta, której model nie rysuje, nie trafia na listę. **Panel z wieszakami, Front siedziska**: ze skosem wymiary z bryły modelu. **Front stały** (nowa nazwa): front w strefie szuflad, za którym szuflada się nie mieści.
- Kolumna `isTight` nie ma w środku żadnych półek ani wnętrza.
- Wielokąt oczyść: usuń punkty bliższe niż 1 mm od sąsiada i leżące na prostej. Pionowe uskoki skosu zostają.

`boardKey` musi rozróżniać `shape` i `bevel` (kształty w mm), żeby różne płyty się nie zsumowały. Pole powierzchni w `edgeTotals` dalej liczy się z prostokąta `a × b`.

## 3. `wardrobeHardware` ze skosem
Tor drzwi przesuwnych ma długość `slidingRun(...)`, nie całej szafy. Drążek, haczyki, poduszka, podpórki półek i drążek opuszczany są liczone tylko wtedy, gdy są w modelu; w kolumnie `isTight` nie ma nic.

## 4. Zapis na liście
Nowy eksport `sizeText(board)` → `[długość, szerokość]` jako teksty w mm, używany w `boardList`:
- bez nowych pól: jak dziś, `['2222', '497']`;
- `shape`: przy długości `'2212 / 1752, 45°'`: `a`, potem krótszy z dwóch boków równoległych do `a` (brzeg q = 0 i brzeg q = b; długość odcinka, który na nim leży, 0 gdy to sam róg), potem kąt nachylenia skosu. Gdy skośne odcinki mają różne kąty (więcej niż jeden po zaokrągleniu do stopnia): `'2212 / 1752, wg karty'`;
- `bevel`: przy wymiarze z `on` `'1234, skos 45°'`. Kąty w tekście w całych stopniach.

## 5. Uwaga
`fittedNotes` dla szafy z `slope` albo `fall` dodaje: „Wymiary pod skosem zmierz na budowie: model nie zna grubości wykończenia ani krzywizn. Drugi wymiar i kąt przy długości to krótszy bok i nachylenie skosu.”

## Testy `tests/joiner-slope.test.mjs` (najpierw testy, potem kod)
Skos w bok weź tak jak `tests/wardrobe-slope.test.mjs`, do tyłu jak `tests/wardrobe-fall.test.mjs`. Co najmniej:
1. Skos 45°, `size { x: 1.8, y: 2.3, z: 0.6 }`, `slope [[-0.9, 1.8, -0.4, 2.3], [-0.4, 2.3, 0.9, 2.3]]`, bez drzwi, przegroda na -0,4: ręcznie policzone wymiary i kąty wieńców, boków, przegrody i pleców.
2. Skos do tyłu: boki z trzema albo czterema prostymi rogami i jednym ściętym, wysokość z tyłu, pleców i wieńców policzone ręcznie.
3. Dla wszystkich `WARDROBE_PRESETS`, wszystkich `WARDROBE_ZONES`, trzech rodzajów drzwi i obu skosów: brak NaN, `a`, `b` > 0, `shape` mieści się w `a × b` i go dotyka, liczba formatek półek i szuflad zgadza się z bryłami modelu, suma szerokości pleców to szerokość szafy.
4. Każda pionowa płyta postawiona na swoim miejscu mieści się pod skosem pomniejszonym o górną płytę.
5. Kolumna ze stałym panelem nie ma półek, drążka ani okuć; tor ma długość odcinka pełnej wysokości.
6. `sizeText` w każdym z wariantów; dwie płyty o tym samym prostokącie i innym `shape` nie sumują się.

Sumy kontrolne szaf bez skosu sprawdza Claude, nie musisz ich liczyć.

Dwa testy w całym zestawie nie przechodzą już teraz i nie są Twoje: „RZUT PARTERU: 8 drzwi, 1 brama, 5 okien, 1 słup” i „RZUT PARTERU: meble”. Nie zmieniaj ich.
Nie zmieniaj istniejących testów. Bez cen, producentów i numerów katalogowych. Teksty po polsku.
