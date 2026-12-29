# Zlecenie wn8-a: szacunek natężenia światła w pokoju

Plan: `docs/plany/2026-12-29-wykonczenie-wnetrz.md`, etap 8. Claude podłączy wynik do aplikacji; `app.js`, `index.html` i `CLAUDE.md` nie ruszasz.

**Pracuj do końca w jednym przebiegu.** Odpowiedź bez użycia narzędzia kończy zlecenie, więc nie opisuj zamiarów: od razu zapisz test, potem kod, uruchom testy i dopiero wtedy napisz raport.

Nowy czysty moduł `StandaloneApp/wwwroot/illuminance.js`, bez importów. Prosta metoda strumienia: to podpowiedź, nie projekt oświetlenia.

- `LUX_RULES`: jedyne miejsce z progami. `rooms`: `[{ match: /…/, name, lux, task? }]` w stylu `ROOM_ROLES` z `StandaloneApp/wwwroot/ventilation.js`: kuchnia 200 (blat 500), łazienka i WC 200 (lustro 300), salon 150, jadalnia 200, sypialnia 100, pokój dziecka 200, gabinet 300 (biurko 500), korytarz, hol i schody 100, garderoba 150, pralnia i kotłownia 200, garaż 100, inne 150. Nazwy pokoi po polsku, także bez polskich liter; „pokój dziecka” nie może trafić do ogólnego „pokój”. Poza tym `maintenance: 0.8`, `low: 0.7`, `high: 2.5`, `plane: 0.75` (m nad podłogą).
- `LUX_NOTE`: jedno zdanie, że to szacunek z typowych wartości i nie zastępuje projektu oświetlenia.
- `roomTarget(name)` → `{ name, lux, task }`.
- `utilisation({ area, perimeter, height, direct, reflectance = 0.6 })`: wskaźnik pomieszczenia `k = 2 × area / (perimeter × max(0.5, height − plane))`; baza `0.25 + 0.45 × k / (k + 1)`; dla światła odbitego (`direct: false`) × 0,7; × `(0.7 + 0.5 × reflectance)`; wynik 0,1–0,9.
- `roomLux({ name, area, perimeter, height, lamps, reflectance })`, `lamps` = `[{ lumen, direct, isOn }]` → `{ lux, target, ratio, state, missing }`: `lux = Σ(lumen × utilisation) × maintenance / area` zapalonych lamp, zaokrąglone do 5; `state` `NONE` (brak lamp), `LOW`, `OK`, `HIGH` według progów; `missing` to brakujące lumeny do celu, w górę do 100, albo 0.
- `luxIssues(rooms)` → `[{ room, kind, text }]` tylko dla `NONE` i `LOW`, w kolejności wejścia, np. „Salon: ok. 90 lx, zwykle 150 lx. Brakuje ok. 1500 lm.” Pokoje poniżej 1 m² pomijane.
- `LUX_COLUMNS`, `luxCells(rows)` do tabeli.

## Testy `tests/illuminance.test.mjs`
Pokój 4 × 5 × 2,6 m z jedną i trzema lampami policzony ręcznie; więcej lamp zawsze daje więcej; granice stanów; dopisanie `missing` lumenów osiąga cel; nazwy pokoi z polskimi literami i bez; pole i wysokość równe 0.

Wspólne sprawdzenia: argumenty się nie zmieniają, wynik nie zawiera `NaN` ani `undefined`, puste dane nie powodują błędu. Wszystkie dotychczasowe testy przechodzą bez zmian w ich treści.
