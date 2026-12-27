# Zlecenie s0a: rodzaje rur i trasy instalacji

Plan: `docs/plany/2026-12-27-instalacje-sanitarne-gaz-klima.md`, etap S0, wariant A (trasy automatyczne z punktami pośrednimi). Claude podłączy to do aplikacji (S0b). Nowy czysty moduł `StandaloneApp/wwwroot/pipes.js`: bez DOM i Three.js, bez zmieniania argumentów, bez importu `app.js`. Wolno importować `routeCircuit` z `./wiring.js` (nie zmieniaj tego pliku). Styl jak w `wiring.js`, komentarze i nazwy po polsku.

## Układ
Metry, Y w górę, plan to X i Z. Punkt trasy to `[x, y, z]`, `y` nad podłogą kondygnacji (w ziemi ujemne względem terenu). Liczby w wynikach zaokrąglone do mm, `-0` jako `0`. Wynik nie zależy od kolejności tablic wejściowych (remisy rozstrzyga `id`).

## `PIPE_KINDS`
Obiekt: klucz → `{ name, material, diameter, color, dash, system }`. `diameter` w mm (zewnętrzna albo nominalna), `color` jako liczba 0xRRGGBB, `dash` to tablica długości kresek w mm papieru (pusta = linia ciągła). Klucze, `system`, średnica domyślna:
- `POWER_BURIED` (`POWER`, kabel YKY 5×10, 20), `GAS_BURIED` (`GAS`, PE, 32), `GAS` (`GAS`, stal, 22);
- `WATER_COLD` (`WATER`, PEX, 16), `WATER_HOT` (`WATER`, PEX, 16), `WATER_CIRC` (`WATER`, PEX, 16), `HEATING_SUPPLY` i `HEATING_RETURN` (`HEATING`, PEX, 20);
- `SEWAGE_50` (`SEWAGE`, PVC, 50), `SEWAGE_110` (`SEWAGE`, PVC, 110), `CONDENSATE` (`SEWAGE`, PVC, 32);
- `DUCT_SUPPLY` i `DUCT_EXHAUST` (`VENT`, PE karbowany, 90);
- `REFRIGERANT_LIQUID` (`AIRCON`, miedź, 6.35), `REFRIGERANT_GAS` (`AIRCON`, miedź, 9.52).

## Funkcje
1. `routeStar({ walls, height, source, targets, via = 'FLOOR', waypoints = {} })` — osobna rura od `source` do każdego punktu. `walls` jak w `routeCircuit`; `source` i `targets`: `{ id, x, y, z, wallId? }`. Wynik `{ runs: [{ from, to, path, length }], unreached: [id] }`.
   - `via: 'WALL'`: wynik z `routeCircuit({ ..., star: true })`; `waypoints` są ignorowane.
   - `via: 'FLOOR'` albo `'CEILING'` (poziom `0` albo `height`): pion z punktu do poziomu, potem odcinki równoległe do osi (najpierw X, potem Z) kolejno przez `waypoints[targetId]` (`[{ x, z }]`), potem pion do celu. Ściany nie są przeszkodą, otworów tu nie omijamy.
2. `routeTree({ outlet, targets, level = 0, waypoints = {} })` — drzewo w płaszczyźnie (kanalizacja, skropliny): wszystko spływa do `outlet` `{ id, x, z }`. Cele po kolei od najbliższego (odległość miejska |dx|+|dz|) do już poprowadzonej sieci; nowa gałąź dołącza do **najbliższego miejsca na dowolnym odcinku** sieci (trójnik w środku odcinka), a gdy sieć jest pusta, do `outlet`. Gałąź idzie najpierw X, potem Z, przez `waypoints[targetId]`. Cel ma `y`: gałąź zaczyna się pionem od `y` do `level`. Wynik `{ runs: [{ from, to, path, length }], tees: [[x, y, z]] }`, `to` to `id` celu albo `outlet`, do którego gałęzi dołącza.
3. `applySlope(runs, { slope = 0.02, outletY })` — zwraca nową tablicę przebiegów z `routeTree`, w której poziome odcinki wznoszą się od odpływu w górę ze spadkiem `slope` (m na m, licząc długość w rzucie po sieci od odpływu); w miejscu trójnika gałąź ma tę samą wysokość co przewód, do którego dołącza. Pion na końcu gałęzi skraca się odpowiednio. `length` przeliczone.
4. `trenchRun({ points, depth = 0.8, groundAt = () => 0, step = 1 })` — trasa w ziemi przez `points` `[{ x, z }]`: co najwyżej co `step` metrów punkt na głębokości `depth` pod `groundAt(x, z)`, narożniki zachowane. Wynik `{ path, length, tape }`, `tape` to ta sama łamana 0,3 m wyżej.
5. `penetrations(path, walls, height)` — przejścia łamanej przez ściany i stropy: `[{ kind: 'WALL'|'FLOOR'|'CEILING', wallId?, at: [x, y, z] }]`. Ściana: odcinek przecina jej oś (nie liczy się odcinek biegnący wzdłuż ściany ani kończący się na niej). Strop i podłoga: odcinek pionowy przechodzi na drugą stronę `y = 0` albo `y = height` (samo dojście do poziomu nie jest przejściem).
6. `fittings(runs, tees = [])` — `{ elbows, tees }`: `elbows` to liczba zmian kierunku w łamanych (kąt większy niż 1°), `tees` to liczba trójników.
7. `pipeSchedule(items, { reserve = 0.1 })` — `items`: `[{ kind, diameter?, runs, tees? }]`. Wynik: wiersze `{ kind, name, material, diameter, length, elbows, tees }` zsumowane po `kind` i średnicy, `length` z zapasem `reserve` (ułamek), w kolejności kluczy `PIPE_KINDS`, potem rosnąco po średnicy.

## Testy `tests/pipes.test.mjs`
Liczby policzone ręcznie, co najmniej po jednym teście na funkcję, a do tego: `routeStar` z punktem pośrednim; `routeTree` z trójnikiem w środku odcinka; `applySlope` sprawdza wysokości w trójniku i na końcach; `trenchRun` na pochyłym terenie; `penetrations` przez dwie ściany i strop; niezależność od kolejności i brak zmian w argumentach.
