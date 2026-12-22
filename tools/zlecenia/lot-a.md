# Zlecenie lot-a: tor kamery do nagrania przelotu

Etap 7 z `docs/plany/mapa-rozwoju.md`. Do aplikacji podłączy to Claude, więc `app.js` i `index.html` nie ruszasz.

Tworzysz czysty moduł `StandaloneApp/wwwroot/flythrough.js` (bez DOM, Three.js i zależności) i testy `tests/flythrough.test.mjs`. Styl jak w `StandaloneApp/wwwroot/panorama.js` i `tests/panorama.test.mjs`: komentarze i nazwy testów po polsku.

Układ: metry, y w górę. `yaw` i `pitch` w radianach, yaw = 0 patrzy na -z, dodatni skręca w lewo.

## `unwrapAngle(from, to)`
Kąt równoważny `to` (różny o wielokrotność 2π), najbliższy `from`: różnica w zakresie [-π, π].

## `flightPath(keys, { speed = 1.2, turnSpeed = 0.9, hold = 0.5 } = {})`
- `keys`: co najmniej dwa miejsca `{ x, y, z, yaw, pitch }`. Przy mniejszej liczbie zwróć `null`. Nie zmieniaj tablicy wejściowej.
- Zwraca `{ duration, at(t) }`, a `at` zwraca `{ x, y, z, yaw, pitch }`; `t` w sekundach, obcięte do [0, duration].
- Położenie: krzywa przez wszystkie miejsca, która nie odchodzi od łamanej dalej niż 0,3 m (kamera przechodzi przez drzwi, więc nie może ścinać ani wybrzuszać toru). Zalecane: łamana z narożnikami zaokrąglonymi krzywą Béziera drugiego stopnia o promieniu cięcia min(0,6 m, połowa krótszego odcinka). Punkty pośrednie nie muszą być wtedy trafione dokładnie, ale pierwszy i ostatni tak. Miejsca w tym samym punkcie (sam obrót) muszą działać.
- Kąty: najkrótszą drogą (`unwrapAngle` kolejno), płynnie, bez skoku. W połowie drogi między miejscami kąt jest pośredni.
- Czas odcinka: max(długość / speed, |zmiana yaw| / turnSpeed, |zmiana pitch| / turnSpeed, 0.2).
- Start i koniec są łagodne: prędkość rośnie od zera i maleje do zera. `hold` to postój na początku i na końcu (wliczony w `duration`).
- Położenie jest ciągłe: dla dt = 1/30 s przesunięcie nie przekracza 2,5 × speed × dt.

## `orbitPath({ target, distance, yaw, pitch }, { duration = 20, turns = 1 } = {})`
- Obrót wokół domu ze stałą prędkością (bez łagodzenia, żeby film dało się zapętlić).
- Zwraca `{ duration, at(t) }`, `at` zwraca `{ target, distance, yaw: yaw + 2π·turns·t/duration, pitch }`.

## `frameTimes(duration, fps)`
Tablica czasów klatek 0, 1/fps, … mniejszych od `duration` (bez błędu narastania: licz `i / fps`).

## Testy
- `unwrapAngle`: 3 → -3 daje około 3,283; różnica nigdy nie przekracza π dla kilkudziesięciu par.
- Dwa miejsca: `at(0)` i `at(duration)` to dokładnie pierwsze i ostatnie; w środku czasu położenie w połowie.
- Trzy miejsca pod kątem prostym: każdy próbkowany punkt leży nie dalej niż 0,3 m od łamanej.
- Ciągłość położenia i kątów przy próbkowaniu 1/30 s (kąt: nie więcej niż 2,5 × turnSpeed × dt).
- Sam obrót w miejscu; miejsca powtórzone nie dają NaN.
- Jedno miejsce → `null`. Wejście nie jest zmieniane.
- `orbitPath`: po całym czasie yaw większy dokładnie o 2π.
- `frameTimes(2, 30)` ma 60 elementów.
