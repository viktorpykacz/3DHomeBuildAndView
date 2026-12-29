# Zlecenie wn7-a: karta pokoju z próbkami

Plan: `docs/plany/2026-12-29-wykonczenie-wnetrz.md`, etap 7. Claude podłączy wynik do aplikacji; `app.js`, `index.html` i `CLAUDE.md` nie ruszasz.

**Pracuj do końca w jednym przebiegu.** Odpowiedź bez użycia narzędzia kończy zlecenie, więc nie opisuj zamiarów: od razu zapisz test, potem kod, uruchom testy i dopiero wtedy napisz raport.

Nowy czysty moduł `StandaloneApp/wwwroot/room-card.js`, bez importów. Rysuje fragment SVG w prostokącie `area` `{ x, y, w, h }` w milimetrach, jak `schematicSvg` w `StandaloneApp/wwwroot/diagram.js` (arkusz `figure`; przeczytaj tę funkcję i pomocnicze `svgText`).

`roomCardSvg(area, card)`, gdzie `card` = `{ name, area, height, picture?, swatches, items, lamps, notes }`:
- `picture`: `{ href, ratio }`, obraz pokoju; bez niego zostaje więcej miejsca na próbki;
- `swatches`: `[{ place, name, color, href?, amount }]`, próbki materiałów (`href` to obraz wzoru), najwyżej 12, reszta w dopisku „i jeszcze 3”;
- `items`: `[{ name, size, count, colors: ['#rrggbb'] }]`, meble; `lamps`: `[{ name, count, kelvin, lumen }]`; `notes`: teksty.

Układ: nagłówek z nazwą, powierzchnią i wysokością; obraz z lewej (najwyżej 55% szerokości, zachowane proporcje); próbki w siatce kwadratów 18–32 mm z podpisem w najwyżej trzech wierszach; na dole listy mebli i lamp w dwóch kolumnach. Ma działać w polu 277 × 170 mm i 190 × 250 mm. Teksty najmniej 2 mm, przycięte wielokropkiem do szerokości pola (szerokość litery 0,54 wielkości). Kolor spoza `#rrggbb` zamień na `#cccccc`. `href` przyjmuj tylko zaczynający się od `data:image/`. Teksty przechodzą przez `escape`.
`cardBoxes(area, card)` → `[{ kind, x, y, w, h }]` wszystkich obrazów, próbek i bloków tekstu, używane przez `roomCardSvg` i testy.

## Testy `tests/room-card.test.mjs`
Oba formaty z obrazem i bez, 0, 1, 12 i 15 próbek, 30 mebli: bloki się nie nakładają i mieszczą w polu; `<` i `&` w nazwach; odrzucony `href` z adresem http; długie nazwy.

Wspólne sprawdzenia: argumenty się nie zmieniają, wynik nie zawiera `NaN` ani `undefined`, puste dane nie powodują błędu. Wszystkie dotychczasowe testy przechodzą bez zmian w ich treści.
