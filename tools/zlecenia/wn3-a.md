# Zlecenie wn3-a: oprawy elewacyjne i smugi światła na ścianie

Plan: `docs/plany/2026-12-29-wykonczenie-wnetrz.md`, etap 3. Claude podłączy wynik do aplikacji; `app.js`, `index.html` i `CLAUDE.md` nie ruszasz.

**Pracuj do końca w jednym przebiegu.** Odpowiedź bez użycia narzędzia kończy zlecenie, więc nie opisuj zamiarów: od razu zapisz test, potem kod, uruchom testy i dopiero wtedy napisz raport.

Nowy czysty moduł `StandaloneApp/wwwroot/facade-lights.js`, bez importów. Światło na elewacji nie jest prawdziwym światłem sceny, tylko świecącą powierzchnią, więc moduł liczy jej kształt i jasność.

## Oprawy
`FACADE_LIGHTS`: klucz → `{ name, mount, lumen, kelvin, beam, linear? }`:
`WALL_DOWN` „Kinkiet w dół” (WALL), `WALL_UP_DOWN` „Kinkiet góra-dół” (WALL), `GROUND_WASH` „Reflektor na elewację” (GROUND), `TREE_SPOT` „Reflektor na drzewo” (GROUND), `BOLLARD` „Słupek” (GROUND), `SOFFIT_SPOT` „Oczko w podbitce” (SOFFIT), `EAVE_LINE` „Linia LED pod okapem” (SOFFIT, linear), `PLINTH_LINE` „Linia LED przy cokole” (WALL, linear), `STEP_LINE` „LED pod stopniem” (WALL, linear), `HOUSE_NUMBER` „Podświetlony numer domu” (WALL). Barwa domyślna 3000 K, kąt 15–60°.
`readFacadeLight(point)` → poprawne `{ fixture, kelvin, lumen, beam, finish, length?, text? }`; barwy 2700, 3000, 4000; `finish`: `black`, `anthracite`, `white`, `steel`, `corten`; `length` 0,2–12 m tylko dla `linear`; `text` numeru najwyżej 5 znaków.
`facadeLightParts(light)` → bryły `{ shape, mat: 'body' | 'glow' | 'metal', x, y, z, w, h, d }` jak `groundParts` w `mep.js` (środek w x i z, `y` to spód), z od ściany; oprawa ścienna środkiem na wysokości 0, na terenie spodem na 0, w podbitce górą na 0. Każda ma `glow`.

## Smuga: `wallWash`
`wallWash({ source: { u, y, d }, aim: { u, y, d }, beam, wall: { u0, u1, y0, y1, top? }, holes = [], cell = 0.1 })` → `{ cells: [{ u0, u1, y0, y1, a: [a00, a10, a11, a01] }], peak }`.
- Układ ściany: `u` w prawo, `y` w górę, `d` odległość przed licem. `aim` to wektor kierunku osi świecenia (nie musi być jednostkowy).
- Jasność w punkcie ściany: wektor od źródła `r`, kąt θ między `r` i `aim`, `I = max(0, cos θ)^m`, `m = ln 0,5 / ln cos(beam / 2)`, a dalej `E = I × d / |r|³` z `|r|` nie mniejszym niż 0,15 m. `a` to E podzielone przez największe E w siatce, w narożnikach (u0,y0), (u1,y0), (u1,y1), (u0,y1).
- Siatka: komórki najwyżej `cell`, z dodatkowymi liniami dokładnie na krawędziach ściany i otworów `{ u0, u1, y0, y1 }`. Bez komórek w otworach i tych, których wszystkie narożniki mają `a < 0,02`. `top`: łamana `[[u, y], ...]` góry ściany pod dachem; komórki, których środek leży nad nią, odpadają.
- Najwyżej 1500 komórek: gdy byłoby więcej, zwiększ `cell`.
`lineWash({ u0, u1, y, dir: 'UP' | 'DOWN', reach = 1.2, wall, holes })` → ten sam format: jasność maleje liniowo od 1 przy linii do 0 w odległości `reach`.
`washesOf(light, place, wall, holes)` składa smugi oprawy: `WALL_UP_DOWN` dwie, `WALL_DOWN` jedną, `SOFFIT_SPOT` w dół, linie przez `lineWash`, `GROUND_WASH` w górę pod kątem do ściany; oprawy bez smugi zwracają `[]`. `place` = `{ u, y, d }`.

## Testy `tests/facade-lights.test.mjs`
Jasność w trzech punktach policzona ręcznie; symetria względem osi pionowej; węższy kąt daje węższą smugę; komórki nie zachodzą na otwory ani na siebie, a bez progu jasności pokrywają ścianę; góra ściany w trójkąt; limit komórek dla ściany 14 × 9 m; odczyt ustawień poza zakresem; bryły każdej oprawy.

Wspólne sprawdzenia: argumenty się nie zmieniają, wynik nie zawiera `NaN` ani `undefined`, puste dane nie powodują błędu. Wszystkie dotychczasowe testy przechodzą bez zmian w ich treści.
