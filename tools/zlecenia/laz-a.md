# Zlecenie laz-a: wzory płytek z fugą, liczenie płytek i wyposażenie łazienki

Etap 5 „Łazienka i płytki” z `docs/plany/mapa-rozwoju.md`. Do aplikacji podłączy to Claude, więc `app.js` i `index.html` nie ruszasz.

Wolno zmieniać tylko te pliki:
- `StandaloneApp/wwwroot/materials.js`
- `StandaloneApp/wwwroot/tiles.js` (nowy)
- `StandaloneApp/wwwroot/furniture.js`
- `tests/materials.test.mjs`
- `tests/tiles.test.mjs` (nowy)
- `tests/furniture.test.mjs`

Wszystkie obecne testy muszą przechodzić.

## 1. Wzory płytek w `materials.js`

Materiał `tiles` (Płytki) dostaje trzy nowe, opcjonalne pola wykończenia:
- `layout`: `'GRID'` (domyślny, prosto), `'BRICK'` (cegiełka, przesunięcie o 1/2), `'THIRD'` (przesunięcie o 1/3) albo `'HERRINGBONE'` (jodełka; sensowna dla płytek wyraźnie podłużnych);
- `joint`: szerokość fugi w mm, liczba 0–10, domyślnie 2;
- `jointColor`: kolor fugi `'#rrggbb'`, domyślnie `'#d9d9d9'`.

Zmiany:
- W specyfikacji `tiles` dopisz `layouts: ['GRID', 'BRICK', 'THIRD', 'HERRINGBONE']` i wyeksportuj `LAYOUT_NAMES = { GRID: 'Prosto', BRICK: 'Cegiełka 1/2', THIRD: 'Przesunięcie 1/3', HERRINGBONE: 'Jodełka' }`.
- `readFinish` zachowuje te pola tylko dla materiałów z `layouts`:
  - nieznany `layout` i brak pola znaczą `GRID`; `GRID` nie trafia do wyniku;
  - `joint` przycinaj do 0–10, a wartość 2 nie trafia do wyniku;
  - poprawny `jointColor` różny od domyślnego zapisuj małymi literami.
- `finishKey` uwzględnia te pola.
- `finishName` dopisuje układ (gdy nie `GRID`) i fugę, np. `Płytki 60×30 cm, biały, cegiełka 1/2, fuga 3 mm`.
- `patternTile` dla `tiles`:
  - szczelina między płytkami (`gap`) to `joint / 1000` m;
  - wynik ma dodatkowe pole `jointColor` (kolor fugi; dziś fugę rysuje się jako `joint`, czyli jasność względem koloru, i to pole też zostaw);
  - `layout` zmienia przesunięcie rzędów (BRICK o 1/2, THIRD o 1/3);
  - `HERRINGBONE` korzysta z tej samej logiki co obecny wzór `herringbone`, tylko z wymiarem płytki.
  - Kafel musi dalej powtarzać się bez szwu (testy w `materials.test.mjs` mają to sprawdzać dla każdego układu).

## 2. `tiles.js`: liczenie płytek (nowy czysty moduł)

### `tileEstimate({ area, perimeter, width, height, joint = 2, layout = 'GRID', packArea = null })`
- `area`: m² powierzchni do pokrycia;
- `perimeter`: m obwodu tej powierzchni (krawędzie, przy których płytki się docina, łącznie z obwodami otworów);
- `width`, `height`: wymiar płytki w m;
- `joint`: szerokość fugi w mm.

Zwraca `{ tiles, cutTiles, wastePercent, packs, jointLength }`:
- `module = (width + joint/1000) × (height + joint/1000)`; `base = area / module`.
- `cutTiles`: przybliżona liczba płytek docinanych przy obwodzie, `ceil(perimeter / (2 × średnia boków))` dla GRID, BRICK i THIRD, a dla `HERRINGBONE` × 1,5. Nie więcej niż `ceil(base)`.
- `wastePercent`:
  - bazowo 10 dla GRID, 12 dla BRICK i THIRD, 15 dla HERRINGBONE;
  - +5, gdy płytka ma bok co najmniej 0,9 m (wielki format);
  - wynik całkowity.
- `tiles` = `ceil(base × (1 + wastePercent/100))`.
- `packs` = `ceil(area × (1 + wastePercent/100) / packArea)` albo `null`, gdy brak `packArea`.
- `jointLength`: metry fugi, `area × (1/(width+j) + 1/(height+j))` dla `j = joint/1000`, zaokrąglone do 0,1.
- Gdy `area <= 0` albo wymiar jest niepoprawny, zwróć zera (`packs: null`).

### `TILE_PACKS`
Typowa powierzchnia paczki w m² dla rozmiarów z `MATERIALS.tiles.sizes`, np. `'60x60': 1.44`, `'120x60': 1.44`, `'120x120': 1.44`, `'80x80': 1.28`, `'60x30': 1.08`, `'30x30': 1.0`, `'20x20': 1.0`, `'30x10': 0.54`. Dla rozmiaru spoza tabeli `packFor(size)` zwraca `null`.

Testy: przypadki liczone ręcznie, zakresy, wielki format, jodełka, brak paczki.

## 3. Wyposażenie łazienki w `furniture.js` (grupa `'BATH'`)

Modele w stylu istniejących (`box`, `tube`), rozmiar domyślny w nawiasach (x, y, z):
- `shower_tray`, „Brodzik” (0,90; 0,05; 0,90): płaski, materiał `'ceramic'`;
- `shower_walkin`, „Kabina walk-in” (1,20; 2,00; 0,05): szklana ścianka `'glass'` na całą szerokość i wysokość oraz cienka listwa `'metal'` u góry; `snapWall: false`;
- `shower_sliding`, „Kabina z drzwiami przesuwnymi” (1,20; 2,00; 0,90):
  - brodzik `'ceramic'` na dole;
  - dwie szklane tafle z przodu, jedna przesunięta za drugą o 2 cm;
  - boczna szyba `'glass'` po jednej stronie;
  - profile `'metal'`;
- `linear_drain`, „Odpływ liniowy” (0,80; 0,01; 0,06): `'inox'`, `snapWall: true`;
- `wc_frame`, „Zabudowa stelaża WC” (0,60; 1,20; 0,20): pełna bryła `'white'` (obudowa z płyt) i przycisk spłukiwania `'metal'` na froncie, na wysokości ok. 1 m;
- `wall_niche`, „Wnęka w ścianie (półka)” (0,60; 0,40; 0,12): ramka `'white'` (góra, dół, boki) i ciemne wnętrze `'dark'`, `mountY: 1.10`.

Dla nowych pozycji muszą przechodzić istniejące testy w `furniture.test.mjs` (model wypełnia wymiar, także zmieniony). Jeśli jakiś test wymaga wyjątku, dopisz go jak dla `kitchen_countertop`.

## Czego nie robić
- Nie zmieniaj innych plików.
- Nie dodawaj zależności.
- Komentarze i nazwy pisz po polsku.
