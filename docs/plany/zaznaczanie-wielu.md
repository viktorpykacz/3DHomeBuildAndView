# Zaznaczanie wielu elementów: plan prac

> Wykonanie: zadanie po zadaniu, każde kończy się sprawdzeniem i commitem. Postęp zaznaczaj `- [x]`.

**Cel:** zaznaczanie wielu elementów naraz (Ctrl/Shift+klik, Ctrl+A, prostokąt na rzucie) i działania na grupie (usuwanie, przesuwanie, obracanie, kopiowanie, wklejanie, duplikowanie).

**Projekt:** `docs/superpowers/specs/2026-12-18-zaznaczanie-wielu-design.md`

**Budowa:**
- `selectedItem` zostaje jako element główny, którego opcje pokazuje pasek.
- Obok niego jest nowa tablica `selectedItems`, w której jest zawsze także element główny.
- Czysta logika trafia do nowego `StandaloneApp/wwwroot/selection.js` (bez DOM i Three.js) z testami w `tests/selection.test.mjs`. To zadanie dla Gemini.
- Reszta jest w `app.js` i robi ją Claude.

## Zasady wspólne
- Interfejs, komunikaty i dokumentacja są po polsku.
- Każda zmiana danych idzie przez `executeWithUndo`: jedna operacja na grupie to jeden krok cofania.
- Pojedyncze kliknięcie bez Ctrl i Shift działa jak dziś.
- Nowe skróty nie działają w spacerze, w polach tekstowych ani w trakcie rysowania (`activeTool !== 'SELECT'`).
- Po każdej zmianie `app.js` uruchom `node --input-type=module --check`. Po zmianie `selection.js` uruchom `node --test "tests/*.test.mjs"`.

## Na co uważać przy sprawdzaniu
1. Gdy zaznaczona jest ściana razem z jej oknem, Delete usuwa ścianę raz i nie zgłasza błędu brakującego okna. Test: `withoutCovered` w zadaniu 1, a w aplikacji zadanie 2, krok 4.
2. Ctrl+klik na już zaznaczonym elemencie go ujmuje. Jeśli był elementem głównym, główny staje się ostatni pozostały, a przy pustym zaznaczeniu `null`. Test w zadaniu 1 (`toggleItem`) i sprawdzenie w zadaniu 2.
3. Po przełączeniu piętra zaznaczenie jest czyszczone, bo elementy innego piętra nie są widoczne. Sprawdzenie w zadaniu 2.
4. Wklejenie na piętro o innym poziomie zostawia meble na podłodze tego piętra i nadaje wszystkim kopiom nowe id, także oknom w skopiowanych ścianach. Sprawdzenie w zadaniu 6. `cloneWithNewIds` usunięto: podmieniało też `id` wykończeń, które jest nazwą materiału; nowe id nadaje `pasteEntries`.
5. Prostokąt narysowany od prawej do lewej zaznacza ścianę, którą tylko przecina. Narysowany od lewej do prawej jej nie zaznacza. Testy `rectSelect` w zadaniu 1.

---

### Zadanie 1: moduł `selection.js` (Gemini)
- [x] Zlecenie `tools/zlecenia/zazn-a.md`, dozwolone pliki: `StandaloneApp/wwwroot/selection.js`, `tests/selection.test.mjs`.

**Element** to `{ type, id, wallId? }`, tak jak dziś `selectedItem`.

**Funkcje eksportowane:**

| Funkcja | Co robi |
|---|---|
| `itemKey(item) -> string` | Zwraca `` `${type}:${id}` ``. |
| `hasItem(list, item) -> boolean` | Porównuje po `itemKey`. |
| `toggleItem(list, item) -> Item[]` | Zwraca nową tablicę: dodaje element na koniec albo go usuwa. Nie zmienia wejścia. |
| `withoutCovered(list) -> Item[]` | Usuwa `OPENING`, gdy jego `wallId` jest w liście jako `WALL`. |
| `countByType(list) -> [{ type, count }]` | Liczy rodzaje w kolejności pierwszego wystąpienia. |
| `selectionSummary(list, names) -> string` | Buduje opis zaznaczenia. `names[type] = [jeden, kilka, wiele]`. |
| `dragMode(startX, endX) -> 'WINDOW' \| 'CROSSING'` | `endX >= startX` daje `'WINDOW'`. |
| `rectSelect(shapes, rect, mode) -> string[]` | Zwraca klucze kształtów: dla `'WINDOW'` tych, których wszystkie punkty są w prostokącie; dla `'CROSSING'` tych, które mają punkt w środku, krawędź przecinającą bok prostokąta albo zamknięty obrys zawierający prostokąt. Kształt to `{ key, points: [[x, z], …], closed }`, prostokąt to `{ x0, z0, x1, z1 }` (dowolna kolejność rogów). |
| `cloneWithNewIds(value, newId) -> value` | Robi głęboką kopię i podmienia każde pole `id` na `newId()`. |

**Testy:**
- `toggleItem` dodaje i usuwa, a wejście zostaje bez zmian.
- `withoutCovered([{type:'WALL',id:'w1'},{type:'OPENING',id:'o1',wallId:'w1'},{type:'OPENING',id:'o2',wallId:'w2'}])` daje ścianę `w1` i otwór `o2`.
- `selectionSummary` z `names = { FURNITURE: ['mebel','meble','mebli'], WALL: ['ściana','ściany','ścian'], OPENING: ['otwór','otwory','otworów'] }`:
  - dla 5 mebli, 4 ścian i 1 otworu daje `'Zaznaczono 10: 5 mebli, 4 ściany, 1 otwór'`;
  - dla 22 mebli daje `'Zaznaczono 22: 22 meble'`;
  - dla 12 mebli daje `'Zaznaczono 12: 12 mebli'`.
- `rectSelect`, odcinek `[[0,0],[4,0]]` i prostokąt `{x0:1,z0:-1,x1:2,z1:1}`:
  - w trybie `'CROSSING'` jest zaznaczony;
  - w trybie `'WINDOW'` nie jest;
  - prostokąt `{x0:-1,z0:-1,x1:5,z1:1}` w trybie `'WINDOW'` go zaznacza.
- `rectSelect` z zamkniętym kwadratem `[[0,0],[10,0],[10,10],[0,10]]` i małym prostokątem w środku: w trybie `'CROSSING'` kwadrat jest zaznaczony.
- `cloneWithNewIds({id:'w', openings:[{id:'o'}]}, licznik)` daje nowe id na obu poziomach i nie zmienia oryginału.
- `dragMode(10, 50)` daje `'WINDOW'`, a `dragMode(50, 10)` daje `'CROSSING'`.

Gemini pracuje na gałęzi `agy/zazn-a`. Claude czyta `git diff main...agy/zazn-a` i dopiero wtedy scala.

### Zadanie 2: zaznaczenie wielu elementów w `app.js`
- [x] Zmienna `let selectedItems = []`, a obok funkcje:
  - `setSelection(items, primary)`: ustawia `selectedItems` i `selectedItem = primary ?? items.at(-1) ?? null`;
  - `isItemSelected(type, id) -> boolean`.
- [x] ~~Wszystkie miejsca podświetlania dziś pytają `selectedItem…id === x.id`. Zamień je na `isItemSelected(...)`, z wyjątkiem opcji pokazywanych w pasku. Listę daje `grep -n "selectedItem.*id ===" app.js`: około 20 miejsc w budowie sceny (ściany, słupy, schody, otwory w stropie, balkony, dachy i okna dachowe, punkty instalacji, podłogówka, przekroje, wymiary, nawierzchnie).~~ Zamiast tego przy więcej niż jednym elemencie scena dostaje ramki wokół zaznaczonych (`addSelectionMarks`), a podświetlenia pojedynczego elementu zostały bez zmian.
- [x] Kliknięcie w trybie SELECT:
  - bez modyfikatora działa jak dziś, przez `setSelection([item])`;
  - z Ctrl albo Shift wywołuje `toggleItem`. Modyfikatory trzeba przekazać z obsługi myszy do `handleSelectionByObject(curr, additive)`;
  - kliknięcie w puste miejsce bez modyfikatora czyści zaznaczenie.
- [x] Usuwanie grupy:
  - `deleteSelectedItem` zamień na `deleteSelectedItems()`;
  - pętla po `withoutCovered(selectedItems)` używa dzisiejszej gałęzi dla każdego rodzaju (wydziel ją jako `removeItem(fl, item)`);
  - całość jest w jednym `executeWithUndo`;
  - potwierdzenie w `requestDeleteSelectedItemWithConfirm` pokazuje `selectionSummary`, gdy elementów jest więcej niż jeden.
- [x] Gdy zaznaczonych elementów jest więcej niż jeden, pasek opcji (`updateActiveToolSummary`) pokazuje `selectionSummary` i przycisk każdego rodzaju. Kliknięcie przycisku ujmuje ten rodzaj z zaznaczenia. Polskie nazwy rodzajów są w stałej `SELECTION_NAMES` w `app.js`.
- [x] Esc i przełączenie piętra (`switchFloor`) wywołują `setSelection([])`.
- [x] Sprawdzenie w aplikacji:
  - zaznacz Ctrl+klikiem trzy meble i ścianę z oknem, a potem usuń je Delete;
  - Ctrl+Z przywraca wszystko jednym krokiem;
  - pojedyncze kliknięcie dalej pokazuje opcje elementu.
- [x] Commit „Zaznaczanie wielu elementów: Ctrl/Shift+klik i usuwanie grupy”.

### Zadanie 3: Ctrl+A
- [x] `selectAllOnFloor() -> Item[]` zbiera elementy aktywnego piętra:
  - ściany, otwory, słupy, meble, punkty instalacji, schody, balkony, otwory w stropie, pola podłogówki i wymiary;
  - na piętrze stojącym na terenie także nawierzchnie, płoty i elementy ogrodu;
  - bez dachów, przekrojów i działki, bo nie należą do piętra.
- [x] Ctrl+A w trybie SELECT, poza polami tekstowymi, z `preventDefault`, wywołuje `setSelection(selectAllOnFloor())`.
- [x] Commit.

### Zadanie 4: prostokąt na rzucie
- [x] Shift+wciśnięcie lewego przycisku w trybie SELECT na rzucie (`is2DOrthoMode && !isWallElevation2DMode`) zaczyna prostokąt zamiast przesuwania widoku.
  - Prostokąt jest rysowany jako `div` nad płótnem w kolorze `--ui-accent`.
  - Przy trybie `'WINDOW'` ma ciągłą ramkę, przy `'CROSSING'` przerywaną.
- [x] `selectionShapes(floorIdx) -> shape[]` zwraca kształty w metrach dla tych samych rodzajów co w zadaniu 3:
  - ściana: 4 rogi;
  - otwór: odcinek na osi ściany;
  - mebel: obrys po obrocie;
  - punkt instalacji i słup: kwadrat;
  - nawierzchnia i płot: ich punkty.
- [x] Po puszczeniu przycisku:
  - rogi prostokąta przechodzą przez `getFloorIntersectionXZ`;
  - wynik `rectSelect` z trybem `dragMode` jest dodawany do zaznaczenia, bo Shift działa addytywnie;
  - przeciągnięcie krótsze niż 4 px liczy się jak Shift+klik.
- [x] Commit.

### Zadanie 5: przesuwanie i obracanie grupy
- [x] Przy więcej niż jednym zaznaczonym elemencie M zaczyna przesuwanie grupy:
  - podgląd przesuwa wszystkie elementy o wektor od punktu chwytu;
  - kliknięcie zapisuje przesunięcie w jednym `executeWithUndo`;
  - przesuwane są punkty ścian (`start`, `end`), `pos` mebli, słupów i punktów instalacji, rogi balkonów, schodów, otworów w stropie i pól podłogówki, punkty nawierzchni i płotów oraz punkty wymiarów;
  - otwory i punkty na ścianach jadą ze ścianą, a same, bez swojej ściany, nie są przesuwane.
- [x] R przy przesuwaniu grupy obraca ją o 90° (nie 45°, bo schody, balkony, otwory w stropie i pola podłogówki są prostokątami osi) wokół środka ramki zaznaczenia.
- [x] Commit.

### Zadanie 6: schowek
- [x] `let clipboard = null`. Ctrl+C zapisuje `{ floorElevation, items: [kopie danych] }` z `withoutCovered(selectedItems)`. Otwory jadą w swoich ścianach.
- [x] Ctrl+X to Ctrl+C plus `deleteSelectedItems()`.
- [x] Ctrl+V:
  - wkleja na aktywne piętro kopie z `cloneWithNewIds` w tym samym miejscu planu;
  - nowe elementy zostają zaznaczone i od razu zaczyna się przesuwanie grupy z zadania 5, więc Esc zostawia je na miejscu;
  - meble stoją na podłodze piętra docelowego.
- [x] Ctrl+D działa jak Ctrl+C i Ctrl+V, ale nie zmienia schowka.
- [x] Commit.

### Zadanie 7: dokumentacja i sprawdzenie całości
- [x] W `CLAUDE.md`:
  - punkt o `selectedItems` (element główny, `isItemSelected`, `withoutCovered`);
  - nowe skróty;
  - `selection.js` na liście modułów i testów.
- [x] W `README.md`: krótki punkt o skrótach. Na wstążce dodaj wskazówkę w pasku stanu: „Ctrl/Shift+klik: dodaj, Ctrl+A: wszystko”.
- [x] Na kopii projektu w osobnej instancji Debug przejdź punkty 1–5 z „Na co uważać przy sprawdzaniu”.
- [x] Commit. Wypchnięcie tylko na prośbę użytkownika.
