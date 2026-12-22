# Zlecenie not-a: strzałki przy notatkach i lustro względem dowolnej osi (część obliczeniowa)

Dokończenie braków z `docs/plany/mapa-rozwoju.md`. Do aplikacji podłączy to Claude: `app.js`, `index.html` i `CLAUDE.md` nie ruszasz.

Notatka na planie to `{ id, x, z, text, size, arrow?: { x, z } }`: `x, z` to środek tekstu, `arrow` to wskazywany punkt (brak = notatka bez strzałki).

## 1. Nowy moduł `StandaloneApp/wwwroot/notes.js`
`noteLeader(center, box, tip, head)`:
- `center: [x, y]`, `box: { width, height }` (rozmiar tekstu, prostokąt równoległy do osi), `tip: [x, y]`, `head` = długość grotu; wszystko w jednej jednostce (metry albo milimetry).
- Zwraca `{ line: [[x, y], [x, y]], head: [[x, y], [x, y], [x, y]] }`: linia od punktu, w którym odcinek środek → `tip` wychodzi z prostokąta, do środka podstawy grotu; grot to trójkąt z pierwszym wierzchołkiem dokładnie w `tip`, podstawą prostopadłą do linii i szerokością `head * 0.6`.
- Zwraca `null`, gdy `tip` leży w prostokącie albo na jego brzegu. Gdy od brzegu do `tip` jest mniej niż `head`, grot skraca się proporcjonalnie do tej odległości (linia ma wtedy zerową długość, ale bez `NaN`).

## 2. `StandaloneApp/wwwroot/drawing.js`
- Element `text` dostaje opcjonalne pole `arrow: [x, y]` (metry, jak `x, y`). Rysuj linię (0,18 mm) i wypełniony grot (2 mm) z `noteLeader`, w kolorze tekstu, **pod** tekstem. Prostokąt tekstu policz w milimetrach z rzeczywistej wielkości liter (`textWidth`, odstęp wierszy jak w `drawText`) plus 0,8 mm z każdej strony. Uwzględnij `shift`; tekst obrócony (`angle`) ze strzałką się nie zdarza.
- Uzupełnij komentarz z opisem elementów i liczenie obszaru rysunku: `arrow` musi się zmieścić na kartce (dziś tekst nie jest liczony do obszaru; dolicz sam punkt `arrow`).
- Bez `arrow` wynik ma być identyczny jak dotąd, co do znaku.

## 3. `StandaloneApp/wwwroot/dxf.js`
Tekst z `arrow`: linia i trzy boki grotu na warstwie tekstu, wielkości na papierze jak wyżej, przeliczone przez `paper`. Szerokość tekstu przybliż jak w `drawing.js` (0,54 wysokości na znak).

## 4. `StandaloneApp/wwwroot/selection.js`
- `mirrorAcross(a, b)`: ruch dla `itemsTransform`/`moveItems`, który odbija plan względem prostej przez punkty `a` i `b` (`{ x, z }`). Zwraca `{ mirror: 'Z', angle, c: { x, z } }` z `c = a`; kąt wyprowadź z definicji w `itemsTransform` (najpierw odbicie, potem obrót) i zapisz w stopniach zaokrąglony do 1e-6, żeby osie poziome, pionowe i pod 45° dawały dokładną wielokrotność 90°. `null`, gdy punkty są bliżej niż 1 cm.
- `moveItems`: notatka z `arrow` przekształca też `arrow`. Wyjątek: gdy `move.pinArrows` jest prawdą, grot zostaje na miejscu. Nie zmieniaj wspólnego obiektu `arrow` w miejscu, przypisz nowy.
- Bez innych zmian w `moveItems`.

## Testy
- `tests/notes.test.mjs`: strzałka w prawo, w górę i na ukos (wyjście bokiem i górą prostokąta), grot w punkcie `tip`, punkty linii poza wnętrzem prostokąta, `tip` w środku → `null`, bardzo krótka strzałka bez `NaN`.
- `tests/drawing.test.mjs`: tekst z `arrow` ma linię i grot przed tekstem; bez `arrow` nie ma ich wcale; `arrow` daleko poza rysunkiem powiększa obszar.
- `tests/dxf.test.mjs`: tekst z `arrow` daje 4 linie na warstwie OPISY, a grot kończy się w `tip` (milimetry, y w górę).
- `tests/selection.test.mjs`: `mirrorAcross` dla osi poziomej, pionowej, 45° i 30°: punkty osi zostają na miejscu, środek odcinka punkt–obraz leży na osi i odcinek jest do niej prostopadły, dwukrotne odbicie oddaje punkt; oś 45° przechodzi przez `canTurn` dla schodów, 30° nie; dla ściany odbitej względem osi 30° drzwi (`dist`) lądują w odbitym punkcie, a normalna ściany po właściwej stronie; mebel odbity względem osi 45° ma front w odbitym kierunku; `pinArrows` zostawia grot, bez niego grot idzie z notatką.
