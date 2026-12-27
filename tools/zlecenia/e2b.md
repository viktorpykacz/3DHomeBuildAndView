# Zlecenie e2b: trasy przewodów w strefach instalacyjnych

Plan: `docs/plany/2026-12-27-elektryka-pv-energia.md`, etap E2b, wariant A. Claude podłączy to do aplikacji (E2c). Nowy czysty moduł `StandaloneApp/wwwroot/wiring.js`: bez DOM i Three.js, bez zmieniania argumentów, bez importu `app.js`. Styl jak w `circuits.js` i `wall-edit.js`, komentarze po polsku.

## Dane
`routeCircuit({ walls, height, source, points, via = 'WALL', zone = 'BOTTOM', star = false, options = {} })`
- `walls`: `[{ id, start: { x, z }, end: { x, z }, thickness, openings: [{ dist, width, height, sill }] }]` jednej kondygnacji; `dist` to odległość środka otworu od `start` wzdłuż osi. Ściany mogą stać pod dowolnym kątem.
- `height`: wysokość kondygnacji w m.
- `source` (rozdzielnica, szafa rack albo pion) i `points`: `{ id, x, y, z, wallId? }`, `y` nad podłogą. Punkt z `wallId` leży na licu tej ściany.
- `via`: `'WALL'` (w ścianie), `'FLOOR'` (w posadzce, y = 0), `'CEILING'` (w stropie, y = height).
- `zone` (tylko dla `'WALL'`): `'BOTTOM'`, `'TOP'`, `'MIDDLE'`.
- `star: true`: osobny przewód od `source` do każdego punktu (internet, TV, kamery). `false`: łańcuch, w którym zawsze dołączany jest ten niepołączony punkt, do którego jest najkrótsza trasa od `source` albo dowolnego już połączonego punktu.

Stałe w eksportowanym `WIRING_RULES`, nadpisywane przez `options`: `bottom: 0.3`, `top: 0.3` (poniżej sufitu), `middle: 1.15`, `frame: 0.15` (od ościeżnicy), `endReserve: 0.3` (zapas na każdym końcu przewodu), `join: 0.05` (ściany bliżej siebie są połączone).

## Wynik
`{ routes: [{ from, to, path: [[x, y, z], …], length }], length, cable, unreached: [id] }`
- `length` trasy to długość łamanej, `length` całości to ich suma, `cable` to suma plus `2 * endReserve` na każdą trasę.
- W `path` nie ma powtórzonych punktów ani punktów w środku prostego odcinka. Liczby zaokrąglone do mm.
- Kolejność i wynik nie zależą od kolejności `points` i `walls` (remisy rozstrzyga `id`).

## Jak biegnie trasa
- `'WALL'`: z punktu pionowo do wysokości strefy, poziomo po **osiach ścian** (graf ścian: końce, narożniki i połączenia w kształcie T, także gdy jedna ściana dochodzi do środka drugiej), na końcu pionowo do drugiego punktu. Z lica na oś i z powrotem idzie krótki poziomy odcinek na wysokości punktu. Najkrótsza droga (Dijkstra).
- Odcinek poziomy na wysokości `h` nie może przejść przez otwór (`sill < h < sill + height`). Wtedy trasa wznosi się `frame` przed ościeżnicą do górnej strefy, przechodzi nad otworem i schodzi `frame` za nim. Gdy otwór sięga także górnej strefy, ta droga przez ścianę jest zamknięta.
- Odcinek pionowy nie może przechodzić przez otwór (np. gniazdo pod oknem prowadzone do góry): najpierw w bok na wysokości punktu do `frame` od ościeżnicy (w stronę krótszej trasy), potem w pionie.
- Gdy oba punkty są na jednej ścianie i mają między sobą tylko poziomy odcinek na wysokości strefy, trasa nie robi zbędnych pętli.
- `'FLOOR'` i `'CEILING'`: z punktu w pionie do poziomu 0 albo `height` (te same zasady omijania otworów w ścianie), potem po liniach prostych równoległych do osi X i Z (najpierw X, potem Z), w pionie do drugiego punktu. Ściany nie są tu przeszkodą.
- Punkt bez `wallId` (lampa sufitowa, gniazdo w podłodze) przy `via: 'WALL'`: odcinek w stropie (gdy `y > height / 2`) albo w posadzce prostopadle do najbliższej ściany, dalej po ścianach.
- Punkt, do którego nie ma drogi, trafia do `unreached`; reszta liczy się normalnie.

## Testy `tests/wiring.test.mjs`
Liczby policzone ręcznie, co najmniej:
1. dwa gniazda na jednej ścianie, strefa dolna: dokładna łamana, `length` i `cable`;
2. przejście przez narożnik i przez połączenie w T;
3. drzwi na drodze: trasa wznosi się 15 cm przed ościeżnicą i schodzi 15 cm za nią;
4. gniazdo pod oknem przy `zone: 'TOP'` omija okno bokiem;
5. `'FLOOR'` i `'CEILING'`;
6. lampa sufitowa bez `wallId`;
7. łańcuch a `star`;
8. punkt na ścianie niepołączonej z resztą trafia do `unreached`;
9. niezależność od kolejności i brak zmian w argumentach.
