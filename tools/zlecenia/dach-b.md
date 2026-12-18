# Zlecenie dach-b: dach wielospadowy z obrysu ścian (szkielet prosty)

Etap 2 z `docs/plany/mapa-rozwoju.md`. Do aplikacji podłączy to Claude, więc `app.js` i `index.html` nie ruszasz.

Wolno zmieniać tylko:
- `StandaloneApp/wwwroot/roof-skeleton.js` (nowy)
- `StandaloneApp/wwwroot/roof.js`
- `tests/roof-skeleton.test.mjs` (nowy)
- `tests/roof.test.mjs`

Wszystkie obecne testy muszą przechodzić. Komentarze i nazwy pisz po polsku, bez zależności, bez DOM i Three.js.

## 1. `roof-skeleton.js`

### `outlineFromEdges(edges)`
- Wejście: odcinki `{ x0, z0, x1, z1 }` (obrys kondygnacji z `floorFootprint` w `floors.js`; mogą być pocięte na kawałki i mieć dowolną kolejność).
- Wynik: najdłuższa zamknięta pętla jako lista punktów `{ x, z }`:
  - przeciwnie do wskazówek zegara w układzie x w prawo, z w dół (sprawdź znak pola i opisz konwencję w komentarzu);
  - bez punktów współliniowych i bez powtórzeń;
  - końce odcinków bliższe niż 1 mm traktuj jako ten sam punkt.
- `null`, gdy nie da się zamknąć pętli.

### `straightSkeleton(outline)`
- Szkielet prosty (wszystkie połacie o tym samym kącie) dla wielokąta prostego, także wklęsłego (L, T, U, Z). Wystarczą wielokąty o bokach prostopadłych, ale nie zakładaj tego w nazwach.
- Algorytm: symulacja frontu falowego z zdarzeniami krawędzi i podziału (edge events, split events).
- Wynik: dla każdego boku `i` wielokąta połać `{ edge: i, polygon: [{ x, z }], ... }`. Wielokąt połaci jest prosty, może być wklęsły i zaczyna się od dwóch końców boku `i`. Wysokość punktu nad bokiem w jednostkach „odległości” to `d`, czyli odległość od prostej boku.
- Funkcja pomocnicza `faceHeight(outline, face, point)` zwraca `d` dla punktu połaci.

### `triangulate(polygon)`
- Obcinanie uszu (ear clipping) dla wielokąta prostego.
- Zwraca listę trójkątów `[[p, q, r], ...]` o tej samej orientacji.

### Testy
- Prostokąt 10 × 6:
  - 4 połacie, kalenica długości 4 na wysokości d = 3;
  - suma pól połaci = 60.
- Kwadrat: namiot, cztery trójkąty, wierzchołek w środku.
- L (np. 0..10 × 0..4 plus 0..4 × 4..10):
  - 6 połaci;
  - suma pól = pole L;
  - wysokości ciągłe na wspólnych krawędziach połaci;
  - największe d = 2.
- T i U: suma pól i ciągłość wysokości.
- `outlineFromEdges`: pocięte i pomieszane odcinki prostokąta i L dają poprawną pętlę.

## 2. Dach `POLY` w `roof.js`

Nowy typ dachu: `{ id, type: 'POLY', outline: [{ x, z }], pitch, eave, overhang, thickness, x0, z0, x1, z1, ridge }`.
- `outline` to zewnętrzne lica ścian.
- `x0..z1` to prostokąt otaczający obrys, potrzebny reszcie kodu.
- `ridge` jest bez znaczenia, ale musi być `'X'` albo `'Z'`.

Wymagania:
- `isPitched` jest true także dla `POLY`.
- `ridgeHeight(roof)` dla `POLY` to `eave + (największe d szkieletu obrysu) × tan(pitch)`.
- `roofFaces` dla `POLY`:
  - obrys odsuń na zewnątrz o `overhang`;
  - policz szkielet;
  - każdą połać potnij `triangulate` na trójkąty (bo reszta `roof.js` zakłada wielokąty wypukłe);
  - każdy trójkąt dostaje płaszczyznę swojej połaci, z wysokością `eave` nad licem ściany, czyli o `overhang × tan(pitch)` niżej na krawędzi okapu;
  - `side` to `'E' + numer boku`.
- `roofLines` nie może rysować szwów między trójkątami tej samej połaci (dziś pomija szwy w jednej płaszczyźnie, więc powinno działać samo; sprawdź testem).
- `autoRidge` i `ridgeSpan` pomijają `POLY`. Okna dachowe, lukarny i okna kolankowe nie dotyczą `POLY` (`roofWindowFits` zwraca false).
- `eaveRuns` daje rynny wzdłuż wszystkich boków obrysu (z okapem). `chimneyTop` i `cutChimneys` działają bez zmian.

Testy dachu `POLY` na kształcie L:
- `undersideAt` w środku skrzydła;
- `wallTopProfile` ściany pod dachem: ściany zewnętrzne mają stałą wysokość okapu;
- liczba linii kalenic i koszy z `roofLines`: kosz w narożniku wewnętrznym L;
- `eaveRuns` tworzą obwód L.
