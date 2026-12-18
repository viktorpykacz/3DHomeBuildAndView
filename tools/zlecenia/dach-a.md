# Zlecenie dach-a: dach kopertowy i naczółkowy, komin, rynny

Etap 2 „Dachy” z `docs/plany/mapa-rozwoju.md`. Do aplikacji podłączy to Claude, więc `app.js` i `index.html` nie ruszasz.

Wolno zmieniać tylko:
- `StandaloneApp/wwwroot/roof.js`
- `tests/roof.test.mjs`

Wszystkie obecne testy muszą przechodzić (`node --test "tests/*.test.mjs"`). Komentarze i nazwy pisz po polsku, bez zależności.

## 1. Nowe typy dachu: `HIP` (kopertowy) i `HALF_HIP` (naczółkowy)

Dach ma dziś `type: 'GABLE' | 'FLAT'`. Dochodzą:
- `'HIP'`: cztery połacie o tym samym kącie `pitch`. Kalenica biegnie wzdłuż `ridge`, a jej końce są cofnięte od szczytów o połowę szerokości (narożniki w rzucie pod 45°). Gdy dach jest kwadratowy, wychodzi namiot (kalenica w punkt).
- `'HALF_HIP'`: dwuspadowy, ale górna część obu szczytów jest ścięta połacią. `hipRatio` (0–1, domyślnie 0,4) to ułamek wysokości od okapu do kalenicy, który zajmuje naczółek, licząc od góry. Naczółek ma ten sam kąt co połacie boczne. Dolna część szczytu zostaje pionową ścianą szczytową, jak w `GABLE`.

### Wymagania
- `slope(roof)` jest niezerowy dla `GABLE`, `HIP` i `HALF_HIP`. Dodaj eksport `isPitched(roof)`, który zwraca true dla tych trzech typów.
- `ridgeHeight`: wzór bez zmian (połowa szerokości razy spadek).
- `roofFaces` dla `HIP` i `HALF_HIP` zwraca wypukłe wielokąty w rzucie, z okapem `overhang` dookoła:
  - połacie boczne (trapezy) mają `side: 'LOW'` i `'HIGH'` jak dziś;
  - połacie szczytowe (trójkąty, a w naczółku trójkąt na górze) mają `side: 'END0'` i `'END1'` (od mniejszej i większej współrzędnej wzdłuż kalenicy);
  - płaszczyzna każdej połaci przechodzi przez okap na wysokości `eave` nad licem ściany, tak jak dziś dla połaci bocznych.
- Łączenie z innymi dachami (`ridgeSpan`) dotyczy tylko końców bez połaci szczytowej, czyli w praktyce `GABLE`. `HIP` nie przedłuża się do cudzej kalenicy.
- `visibleRoofPieces`, `undersideAt`, `roofBreaks`, `wallTopProfile` i `roofLines` muszą działać z połaciami, które nie są prostokątami. Dziś `coverage` / `covers` biorą przeciwległe narożniki `polygon[0]` i `polygon[2]`; zamień to na test punktu w wielokącie wypukłym (z tolerancją `EDGE_TOLERANCE`). Daszek lukarny zachowuje dzisiejsze zachowanie.
- `roofLines` dla kopertowego zwraca okapy, kalenicę i cztery narożniki (krawędzie między połaciami).
- Okna dachowe (`roofWindowFits`, `cutRoofWindows`, `pointOnRoof`, `locateOnRoof`, `roofWindowRect`) działają na `HIP` i `HALF_HIP` tylko na stronach `LOW` i `HIGH`. Okno musi leżeć w całości na wolnej części tej połaci (`isFree` już to liczy po kawałkach). Lukarny i okna kolankowe zostają tylko dla `GABLE`.

### Testy
- `HIP` 10 × 8 m, `pitch` 30, `overhang` 0: 2 trapezy i 2 trójkąty, suma rzutów = 80 m², kalenica od x = 4 do x = 6, wysokości narożników równe `eave`.
- Kwadratowy `HIP`: namiot, cztery trójkąty.
- `HALF_HIP` z `hipRatio` 0,5: kalenica krótsza niż w `GABLE` o tyle samo z obu końców, szczyty mają pionową część na dole.
- `undersideAt` w środku i przy narożniku `HIP`.
- `wallTopProfile` ściany szczytowej pod `HIP`: ściana nie dochodzi do kalenicy, ma stałą wysokość okapu.
- `roofLines` `HIP`: 4 linie narożne plus kalenica plus okap.

## 2. Komin

Komin: `{ id, x, z, width, depth, top? }`. Środek i wymiary w rzucie w metrach, `top` to wysokość wierzchu czapy (absolutna, jak `eave`).
- `chimneyTop(faces, chimney)`: najwyższy punkt dachu nad prostokątem komina plus 0,6 m, zaokrąglony w górę do 0,05 m. Gdy nic go nie przykrywa, zwraca `null`.
- `cutChimneys(pieces, chimneys)`: wycina prostokąty kominów z widocznych kawałków połaci (jak `cutRoofWindows`).

Testy: komin w środku połaci, komin na kalenicy (najwyższy punkt to kalenica), wycięcie zmniejsza pole o pole komina.

## 3. Rynny i rury spustowe

- `eaveRuns(pieces)`: poziome dolne krawędzie połaci, czyli okapy. Krawędź jest okapem, gdy wysokość na niej jest stała i równa najniższemu punktowi kawałka, a po drugiej stronie nie ma innej połaci. Współliniowe odcinki stykające się końcami łącz w jeden.
  - Zwraca `[{ p: {x, z}, q: {x, z}, y, length }]`, gdzie `y` to wysokość wierzchu dachu na okapie.
  - Dach płaski (`FLAT`) nie ma rynien.
- `downpipes(runs)`: punkty `{ x, z, y }` rur spustowych:
  - jedna na końcu `q` każdego odcinka do 10 m;
  - dwie (na obu końcach) dla dłuższych;
  - punkty bliżej niż 0,3 m łącz w jeden (narożnik).

Testy: dwuspadowy ma 2 odcinki rynny, kopertowy 4 tworzące obwód; rury na narożnikach się łączą.
