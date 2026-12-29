# Zlecenie wn7-b: lista zakupów

Plan: `docs/plany/2026-12-29-wykonczenie-wnetrz.md`, etap 7. Claude podłączy wynik do aplikacji; `app.js`, `index.html` i `CLAUDE.md` nie ruszasz.

**Pracuj do końca w jednym przebiegu.** Odpowiedź bez użycia narzędzia kończy zlecenie, więc nie opisuj zamiarów: od razu zapisz test, potem kod, uruchom testy i dopiero wtedy napisz raport.

Nowy czysty moduł `StandaloneApp/wwwroot/shopping.js`, bez importów. Lista rzeczy do kupienia zapisana w projekcie. **Bez cen i sum kosztów.**

- Pozycja: `{ id, name, kind, room?, shop?, url?, code?, qty, unit, status, note?, source? }`. `SHOP_KINDS`: `MATERIAL`, `LAMP`, `DEVICE`, `FURNITURE`, `BATH`, `APPLIANCE`, `OTHER`. `SHOP_STATUS`: `TO_BUY` „do kupienia”, `ORDERED` „zamówione”, `DELIVERED` „jest na miejscu”.
- `readShopItem(item)` → poprawna pozycja albo null (bez nazwy). Teksty przycięte (nazwa 120, notatka 500 znaków), `qty` 0–100000 z dwoma miejscami, `url` tylko `http:` albo `https:` sprawdzony przez `new URL`, inaczej pominięty.
- `proposeItems({ materials = [], frames = [], lamps = [], furniture = [] })` → pozycje z projektu z `source` (stały klucz, np. `material|<klucz>|<pokój>`). Wejścia: `materials` `[{ key, name, room, amount, unit, packs? }]` (gdy jest `packs`: ilość w paczkach, a m² w notatce), `frames` `[{ key, name, count }]`, `lamps` i `furniture` `[{ key, name, room, count }]`. Równe klucze się sumują.
- `mergeProposals(items, proposals)` → `{ items, added, changed, orphaned }`: nowe `source` jest dodawane; przy istniejącym zmienia się tylko ilość i tylko przy `TO_BUY`; dla zamówionych różnica trafia do `changed` jako `{ id, from, to }` bez zmiany pozycji; pozycje, których `source` zniknął z projektu, są w `orphaned` i nie są usuwane. Nazwa, sklep, link i notatka użytkownika zostają. Pozycje ręczne bez `source` bez zmian.
- `shopRows(items, { status, room, kind, text })` → przefiltrowane i ułożone: stan, pokój, rodzaj, nazwa (`localeCompare` z `'pl'`). `shopSummary(items)` → liczby pozycji w każdym stanie.
- `SHOP_COLUMNS` i `shopCells(items)` w układzie jak `ROOM_COLUMNS` i `roomCells` w `stats.js`.

## Testy `tests/shopping.test.mjs`
Błędne dane i adresy (`javascript:`, `file:`, tekst); sumowanie; trzy kolejne scalenia bez zmian dają to samo; zmiana ilości przy każdym stanie; zniknięcie i powrót pozycji; filtry i kolejność z polskimi literami.

Wspólne sprawdzenia: argumenty się nie zmieniają, wynik nie zawiera `NaN` ani `undefined`, puste dane nie powodują błędu. Wszystkie dotychczasowe testy przechodzą bez zmian w ich treści.
