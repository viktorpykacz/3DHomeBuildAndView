# Zlecenie wn6-a: układy desek, kamień, lastryko i zestawy kolorów pokoju

Plan: `docs/plany/2026-12-29-wykonczenie-wnetrz.md`, etap 6. Claude podłączy wynik do aplikacji; `app.js`, `index.html` i `CLAUDE.md` nie ruszasz.

**Pracuj do końca w jednym przebiegu.** Odpowiedź bez użycia narzędzia kończy zlecenie, więc nie opisuj zamiarów: od razu zapisz test, potem kod, uruchom testy i dopiero wtedy napisz raport.

Rozszerz `StandaloneApp/wwwroot/materials.js`. Wykończenie bez nowych pól ma dawać z `readFinish`, `finishKey`, `finishName` i `patternTile` to samo co dziś.

## Układy desek
W `planks` dopisz `laying: ['DECK', 'HERRINGBONE', 'CHEVRON']`. **Nie używaj `layouts`**: to pole oznacza płytki z fugą i włącza liczenie płytek.
- Wykończenie ma pole `laying`; `DECK` jest domyślne i nie trafia do wyniku. `LAYING_NAMES`: „Deska przesunięta”, „Jodełka klasyczna”, „Jodełka francuska”. `finishKey` i `finishName` uwzględniają pole; klucz bez niego jest taki jak dziś.
- Dodaj rozmiary `9x54` i `12x60` na końcu `sizes`.
- `HERRINGBONE`: istniejąca funkcja `herringbone`, szczelina 2 mm, komórki z `part: 'wood'`. Bok nie musi dzielić się bez reszty przez drugi: zaokrąglij długość do wielokrotności szerokości.
- `CHEVRON`: kolumny równoległoboków pochylonych na przemian o ±45°. Komórka ma `points: [[x, y] × 4]` i prostokąt obejmujący w `x, y, w, h`. Kafel powtarza się bez szwu; element wychodzący za kafel jest powtórzony z drugiej strony jak w funkcji `add`. `turn` zamienia osie także w `points`.

## Nowe materiały (dopisz za `concrete`, grupa „Kamień i ceramika”)
- `marble` „Marmur”: podłogi i ściany, `pattern: 'marble'`, rozmiary `60x60`, `120x60`, `120x260`; płyty jak `slabs` ze szczeliną 2 mm, a na każdej 3–5 żyłek jako cienkich komórek z `points` i `part: 'vein'`, ciągłych na brzegu kafla.
- `terrazzo` „Lastryko”: podłogi i ściany, `pattern: 'terrazzo'`, bez rozmiaru; kafel 1,2 m, 500–900 okruchów z `part: 'grain'`, wielkość 4–25 mm, jasność 0,65–1,2.
- `microcement` „Mikrocement”: podłogi i ściany, bez wzoru, chropowatość 0,6.
Losowość tylko przez istniejącą funkcję `noise`.

## Zestawy kolorów pokoju
`ROOM_SCHEMES`: 8 zestawów `{ id, name, finishes: { walls, floors }, accent, textile, metal }`, `accent` i `textile` to kolory `#rrggbb`, `metal` to `black`, `brass`, `steel` albo `white`. Nazwy opisowe po polsku (np. „Jasny dąb i biel”), bez nazw marek. Każde wykończenie przechodzi przez `readFinish` bez zmian.

## Testy (dopisz w `tests/materials.test.mjs`)
Zamrożone wyniki obecnych materiałów (suma kontrolna `patternTile` dla każdego rozmiaru i `turn`, policzona przed zmianą); pokrycie kafla dla obu jodełek (suma pól z obcięciem do kafla równa polu kafla bez szczelin, tolerancja 3%); powtarzalność na brzegach; równoległoboki o równych polach; liczba komórek lastryka; zestawy kolorów.

Wspólne sprawdzenia: argumenty się nie zmieniają, wynik nie zawiera `NaN` ani `undefined`, puste dane nie powodują błędu. Wszystkie dotychczasowe testy przechodzą bez zmian w ich treści.
