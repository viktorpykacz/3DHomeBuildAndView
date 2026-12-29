# Zlecenie wn4-a: widoki ścian pokoju

Plan: `docs/plany/2026-12-29-wykonczenie-wnetrz.md`, etap 4. Claude podłączy wynik do aplikacji; `app.js`, `index.html` i `CLAUDE.md` nie ruszasz.

**Pracuj do końca w jednym przebiegu.** Odpowiedź bez użycia narzędzia kończy zlecenie, więc nie opisuj zamiarów: od razu zapisz test, potem kod, uruchom testy i dopiero wtedy napisz raport.

Nowy czysty moduł `StandaloneApp/wwwroot/room-walls.js`. Zwraca elementy rysunku w formacie z nagłówka `StandaloneApp/wwwroot/drawing.js` (przeczytaj go razem z `buildSheet` i `drawItem`). Import wolno tylko z `rooms.js` i `drawing.js`. Nie pisz własnego SVG.

## Funkcje
1. `roomSides(outline, { min = 0.1 })`: obrys pokoju `[[x, z], ...]` w dowolnym kierunku → `[{ mark, a, b, length, normal }]`. Boki w jednej linii są łączone, krótsze niż `min` pomijane. `normal` wskazuje do pokoju, a `a` jest z lewej strony patrzącego z pokoju na ścianę. Kolejność zgodna ze wskazówkami zegara na planie (x w prawo, z w dół), od boku położonego najbardziej na górze planu. `mark`: A, B, C…, po Z idzie AA.
2. `wallView(side, content)` → `{ mark, length, height, items }`. Punkty rysunku to `[u, -y]`, u od 0 do `length`. `content`:
   - `top`: łamana `[[u, y], ...]` góry ściany (skos) albo `height`;
   - `openings`: `[{ u0, u1, y0, y1, kind: 'WINDOW' | 'DOOR' | 'OPEN', mark? }]`;
   - `fields`: `[{ u0, u1, y0, y1, fill, lines?, label }]` (płytki, tapeta, boazeria; `lines` to gotowe odcinki wzoru);
   - `pieces`: `[{ u0, u1, y0, y1, name, depth, lines? }]` (meble; mniejsza `depth` jest dalej od patrzącego i leży pod spodem);
   - `points`: `[{ u, y, name, mark, w, h }]` (gniazda, łączniki, kinkiety, przyłącza);
   - `strips`: `[{ y0, y1, name }]` (listwy), `drop`: obniżenie sufitu w metrach.
   Kolejność rysowania: pola, otwory, listwy, meble, punkty, wymiary. Wszystko jest przycięte do ściany. Wzór pola nie wchodzi na otwór.
   Wymiary (`type: 'dimension'`, `offsetMm`): pod podłogą łańcuch otworów i mebli stojących (7 mm), niżej długość całkowita (14 mm); z prawej wysokości otworów, pól i sufitu (8 i 14 mm); każdy punkt ma wysokość od podłogi i odległość od bliższego narożnika w tekście `rows` obok znaku. Odcinki krótsze niż 1 cm bez wymiaru.
3. `roomSheet(views, { room, scale, width, height })` → `{ items, scale, rows }`: widoki obok siebie w rzędach w kolejności znaków, wspólna skala, pod każdym podpis „Ściana A, 4,20 m”, odstęp z miejscem na wymiary. `scale` null: największa z 1:20, 1:25, 1:50, przy której wszystko mieści się w polu `width × height` mm; gdy nawet 1:50 się nie mieści, zwróć `pages`: podział widoków na kolejne arkusze.

## Testy `tests/room-walls.test.mjs`
Prostokąt i kształt L w obu kierunkach obrysu, bok złożony z trzech kawałków, ściana ukośna; „lewo” i „prawo” sprawdzone dla każdego boku prostokąta; skos; pole przecięte oknem; zakrywające się meble; sumy łańcuchów równe długości ściany; dobór skali i podział na arkusze; wynik przechodzi przez `buildSheet` bez wyjątku.

Wspólne sprawdzenia: argumenty się nie zmieniają, wynik nie zawiera `NaN` ani `undefined`, puste dane nie powodują błędu. Wszystkie dotychczasowe testy przechodzą bez zmian w ich treści.
