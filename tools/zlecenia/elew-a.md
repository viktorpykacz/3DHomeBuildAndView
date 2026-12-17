# Zlecenie elew-a: strony elewacji i kamery widoków

Zadanie A planu `docs/plany/elewacje-i-widoki.md` (przeczytaj „Ustalenia” i „Założenia”). Tworzysz nowy czysty moduł `StandaloneApp/wwwroot/elevation.js` (bez DOM i Three.js) i testy `tests/elevation.test.mjs`. Do aplikacji podłączy to Claude, więc `app.js` nie ruszasz.

## Układ współrzędnych

Metry, Y w górę, X w prawo na rzucie, Z w dół rzutu (góra rzutu to −Z). `north` to kąt w stopniach zgodnie z ruchem wskazówek zegara od góry rzutu (−Z) do kierunku północy; `null` znaczy, że północ nie jest ustawiona. Kierunek na rzucie `{ x, z }` ma azymut `atan2(x, -z)` w stopniach (0 = góra rzutu, 90 = prawo, +X), a azymut geograficzny to ten kąt minus `north`, sprowadzony do [0, 360).

Linia elewacji ma postać `{ a: { x, z }, b: { x, z } }` jak przekrój w `StandaloneApp/wwwroot/section.js`: `sectionFrame(section)` daje `right` (od a do b) i `look` (kierunek patrzenia, `{ x: right.z, z: -right.x }`). Użyj `sectionFrame` w testach do sprawdzenia kierunków; w module możesz go zaimportować z `./section.js`.

## Do zrobienia w `elevation.js`

1. `export const SIDES = ['północna', 'północno-wschodnia', 'wschodnia', 'południowo-wschodnia', 'południowa', 'południowo-zachodnia', 'zachodnia', 'północno-zachodnia']` i `export const FROM_SIDES = ['północy', 'północnego wschodu', 'wschodu', 'południowego wschodu', 'południa', 'południowego zachodu', 'zachodu', 'północnego zachodu']`.
2. `export function compassIndex(direction, north)`: indeks 0–7 najbliższego z ośmiu kierunków dla wektora `{ x, z }` (azymut geograficzny podzielony przez 45, zaokrąglony, modulo 8).
3. `export function elevationSides(box, north = null, margin = 1)`: `box = { x0, x1, z0, z1 }` (obrys domu na rzucie). Zwraca cztery elewacje w kolejności `FRONT`, `RIGHT`, `BACK`, `LEFT`:
   - `FRONT`: ściana zwrócona do +Z (normalna `{ x: 0, z: 1 }`), ogląda się ją z +Z, patrząc w −Z; `RIGHT`: normalna +X; `BACK`: normalna −Z; `LEFT`: normalna −X.
   - każda: `{ id, normal, title, file, section }`. `section = { a, b }` leży w odległości `margin` przed ścianą (np. dla `FRONT` na `z = z1 + margin`), obejmuje całą szerokość obrysu (od narożnika do narożnika) i jest skierowana tak, że `sectionFrame(section).look` jest równe `-normal`, a `a` jest po lewej ręce patrzącego.
   - `title`: z północą `Elewacja ${SIDES[compassIndex(normal, north)]}`; bez północy `Elewacja przednia` (FRONT), `Elewacja prawa`, `Elewacja tylna`, `Elewacja lewa`. `file`: `title` małymi literami.
4. `export function cornerViews(box, { y0, y1, north = null, fov = 35, aspect = 1.4, pitch = 22, margin = 1.1 })`: cztery kamery perspektywiczne patrzące na dom z narożników, w kolejności `FRONT_LEFT` (od −X, +Z), `FRONT_RIGHT` (+X, +Z), `BACK_RIGHT` (+X, −Z), `BACK_LEFT` (−X, −Z).
   - `target`: środek prostopadłościanu `box` × [y0, y1].
   - kierunek od celu do kamery: w poziomie pod 45° (`{ x: ±1, z: ±1 } / √2`), uniesiony o `pitch` stopni nad poziom.
   - odległość: najmniejsza, przy której wszystkie 8 narożników prostopadłościanu mieści się w kadrze o pionowym kącie `fov` stopni i proporcji `aspect` (szerokość / wysokość), z zapasem `margin` (tangensy połówek kątów dzielone przez `margin`). Policz to dokładnie dla każdego narożnika z rzutu na osie kamery (prawo, góra, przód), nie przybliżaj kulą.
   - każda: `{ id, title, position: { x, y, z }, target: { x, y, z }, fov, aspect }`. `title` z północą: `Widok od ${FROM_SIDES[compassIndex(kierunek od domu do kamery, north)]}`; bez północy: `Widok z przodu z lewej`, `Widok z przodu z prawej`, `Widok z tyłu z prawej`, `Widok z tyłu z lewej`.

Wzór stylu: `StandaloneApp/wwwroot/section.js` (krótkie funkcje, komentarze po polsku w jednym zdaniu nad funkcją).

## Czego nie robić

- Nie zmieniaj `section.js` ani innych plików.
- Żadnych zależności od Three.js ani DOM.

## Testy w `tests/elevation.test.mjs`

- `compassIndex`: przy `north = 0` kierunek `{ x: 0, z: -1 }` daje 0 (północ), `{ x: 1, z: 0 }` daje 2, `{ x: 0, z: 1 }` daje 4; przy `north = 90` kierunek `{ x: 1, z: 0 }` daje 0; przy `north = 30` kierunek `{ x: 0, z: 1 }` daje 3 (azymut 150), a przy `north = 30` kierunek `{ x: 1, z: -1 }` daje 0 (azymut 45 − 30 = 15).
- `elevationSides({ x0: -5, x1: 7, z0: -4, z1: 6 }, null, 1)`: kolejność id, tytuły bez północy; dla każdej `sectionFrame(section).look` równe `-normal` (1e-9), `a` po lewej (dla FRONT `a.x < b.x`), linia odsunięta o 1 m od obrysu i długa jak bok obrysu, wszystkie punkty obrysu mają `toSection(...).depth > 0`.
- Z `north = 0` tytuły: FRONT „Elewacja południowa”, RIGHT „Elewacja wschodnia”, BACK „Elewacja północna”, LEFT „Elewacja zachodnia”; z `north = 180` FRONT to „Elewacja północna”; z `north = 45` FRONT to „Elewacja południowo-wschodnia” (azymut 180 − 45 = 135).
- `cornerViews`: cztery widoki w podanej kolejności, kamera FRONT_RIGHT ma `x > target.x` i `z > target.z`, kąt uniesienia równy `pitch` (1e-6), każdy narożnik prostopadłościanu po rzutowaniu mieści się w kadrze (|prawo| / przód ≤ tan(hfov/2), |góra| / przód ≤ tan(fov/2)), a co najmniej jeden narożnik leży na granicy kadru pomniejszonego o `margin` (1e-6), czyli odległość jest najmniejsza. Tytuł z `north = 0` dla FRONT_RIGHT: „Widok od południowego wschodu”.
