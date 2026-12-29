# Zlecenie wn4-b: rzut posadzek i pola podłogi

Plan: `docs/plany/2026-12-29-wykonczenie-wnetrz.md`, etapy 4 i 6. Claude podłączy wynik do aplikacji; `app.js`, `index.html` i `CLAUDE.md` nie ruszasz.

**Pracuj do końca w jednym przebiegu.** Odpowiedź bez użycia narzędzia kończy zlecenie, więc nie opisuj zamiarów: od razu zapisz test, potem kod, uruchom testy i dopiero wtedy napisz raport.

Nowy czysty moduł `StandaloneApp/wwwroot/floor-zones.js`. Import wolno tylko z `materials.js` (`patternTile`, `clipToRect`) i `rooms.js`.

## Pola z innego materiału
Pole: `{ id, x0, z0, x1, z1, finish, trim? }`, prostokąt na podłodze pokoju o obrysie `[[x, z], ...]` (może być w kształcie L); późniejsze pole leży na wierzchu.
1. `zonePieces(outline, zones, holes = [])` → `{ main: number, zones: [{ id, polygons, area, visible }] }`. `polygons` to część prostokąta w obrysie, `area` jej powierzchnia, `visible` powierzchnia po odjęciu pól leżących wyżej i otworów, `main` powierzchnia, która zostaje pokojowi. Suma `main` i wszystkich `visible` równa się powierzchni pokoju bez otworów (1e-6).
2. `zoneTrims(outline, zones)` → `[{ a, b, zoneId }]`: odcinki granicy widocznych pól, które nie leżą na obrysie pokoju (tam jest ściana), bez powtórzeń na styku dwóch pól; odcinki w jednej linii połączone. `trimLength(trims)`.
3. `zoneAt(zones, x, z)` → pole leżące na wierzchu albo null.

## Wzór posadzki na rysunek
4. `floorLines({ outline, holes = [], finish, start = null, zones = [], limit = 4000 })` → `{ lines, isDense }`: krawędzie elementów wzoru z `patternTile(finish)` powtórzone w pokoju i przycięte do obrysu, bez pól i otworów. `start` `{ x, z }` to miejsce rogu kafla wzoru, brak = początek układu. Wzór ma leżeć tak jak na modelu 3D, gdzie y kafla rośnie razem z z: z = start.z + y. Wspólna krawędź dwóch elementów ma być jednym odcinkiem (fugi węższej niż 1 cm nie rysuj podwójnie). Element wychodzący za kafel jest w `cells` powtórzony z drugiej strony, więc jego sztuczne cięcie na brzegu kafla nie może dać linii. Gdy odcinków byłoby więcej niż `limit`, zwróć `isDense: true` i co n-ty rząd albo sam obrys. Materiał bez wzoru daje `[]`.
5. `layingMark(outline, finish)` → `{ at: [x, z], angle }`: miejsce w obrysie (użyj `labelPlace`) i kierunek układania dłuższego boku.

## Testy `tests/floor-zones.test.mjs`
Pole w środku, przy ścianie, w rogu kształtu L, wychodzące za pokój, dwa nachodzące, całkiem zakryte; suma powierzchni; listwa bez odcinków przy ścianie; płytki 60×60 w pokoju 3 × 2,4 m z rogiem w rogu pokoju dają dokładnie 4 linie pionowe i 3 poziome (połączone odcinki); przesunięty start; jodełka i cegiełka bez linii na brzegu kafla; każdy odcinek w obrysie; limit.

Wspólne sprawdzenia: argumenty się nie zmieniają, wynik nie zawiera `NaN` ani `undefined`, puste dane nie powodują błędu. Wszystkie dotychczasowe testy przechodzą bez zmian w ich treści.
