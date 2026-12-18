# Zlecenie zazn-a: moduł zaznaczania wielu elementów

To zadanie 1 planu `docs/plany/zaznaczanie-wielu.md`. Przeczytaj w nim „Budowę” i „Na co uważać przy sprawdzaniu”.

Tworzysz nowy czysty moduł `StandaloneApp/wwwroot/selection.js` (bez DOM i bez Three.js) oraz testy `tests/selection.test.mjs`. Do aplikacji podłączy to Claude, więc `app.js` nie ruszasz.

## Dane
- **Element** to `{ type, id, wallId? }`, gdzie `type` to np. `'WALL'`, `'OPENING'`, `'FURNITURE'`. `wallId` ma tylko `OPENING`.
- **Kształt** to `{ key, points: [[x, z], …], closed }` w metrach. `closed: true` oznacza wielokąt, a `false` łamaną. Jeden punkt oznacza punkt.
- **Prostokąt** to `{ x0, z0, x1, z1 }`, z rogami podanymi w dowolnej kolejności.

## Funkcje do wyeksportowania z `selection.js`

1. **`itemKey(item)`** zwraca `` `${item.type}:${item.id}` ``.
2. **`hasItem(list, item)`** porównuje elementy po `itemKey`.
3. **`toggleItem(list, item)`** zwraca nową tablicę:
   - jeśli element jest w liście, usuwa go;
   - jeśli go nie ma, dopisuje go na koniec;
   - nie zmienia tablicy wejściowej.
4. **`withoutCovered(list)`** pomija każdy `OPENING`, którego `wallId` jest w liście jako `{ type: 'WALL', id: wallId }`. Kolejność pozostałych elementów się nie zmienia.
5. **`countByType(list)`** zwraca `[{ type, count }]` w kolejności pierwszego wystąpienia rodzaju.
6. **`selectionSummary(list, names)`**:
   - `names[type] = [jeden, kilka, wiele]`, np. `['mebel', 'meble', 'mebli']`;
   - wynik ma postać `'Zaznaczono N: '` + części `'${count} ${forma}'` połączone `', '`;
   - forma liczby jak po polsku: 1 → jeden; 2–4 (bez 12–14), też 22–24 itd. → kilka; reszta → wiele;
   - gdy rodzaju brakuje w `names`, użyj samego `type`.
7. **`dragMode(startX, endX)`** zwraca `'WINDOW'`, gdy `endX >= startX`, a w przeciwnym razie `'CROSSING'`.
8. **`rectSelect(shapes, rect, mode)`** zwraca klucze wybranych kształtów:
   - `'WINDOW'` wybiera kształty, których wszystkie punkty leżą w prostokącie (z brzegiem włącznie);
   - `'CROSSING'` wybiera kształty, które spełniają co najmniej jeden warunek:
     - któryś punkt leży w prostokącie;
     - któraś krawędź (dla `closed` także ostatnia, z ostatniego punktu do pierwszego) przecina bok prostokąta;
     - kształt jest `closed` i zawiera środek prostokąta.
9. **`cloneWithNewIds(value, newId)`** robi głęboką kopię (obiekty i tablice) i każde pole o nazwie `id` zastępuje wynikiem `newId()`, na każdym poziomie zagnieżdżenia. Nie zmienia oryginału.

Wzór stylu to `StandaloneApp/wwwroot/section.js`: krótkie funkcje i jednozdaniowy komentarz po polsku nad każdą funkcją.

## Czego nie robić
- Nie zmieniaj innych plików.
- Nie dodawaj zależności.

## Testy w `tests/selection.test.mjs` (`node:test`, `node:assert/strict`)

**Zaznaczanie i liczenie**
- `toggleItem`:
  - dodaje element do pustej listy;
  - drugi raz ten sam element usuwa;
  - tablica wejściowa zostaje bez zmian (porównaj z kopią).
- `withoutCovered([{type:'WALL',id:'w1'},{type:'OPENING',id:'o1',wallId:'w1'},{type:'OPENING',id:'o2',wallId:'w2'}])` daje dokładnie `[{type:'WALL',id:'w1'},{type:'OPENING',id:'o2',wallId:'w2'}]`.
- `countByType`: dla kolejności meble, ściana, mebel wynik to `[{type:'FURNITURE',count:2},{type:'WALL',count:1}]`.

**Opis zaznaczenia** (`selectionSummary`)
- `names = { FURNITURE: ['mebel','meble','mebli'], WALL: ['ściana','ściany','ścian'], OPENING: ['otwór','otwory','otworów'] }`.
- 5 mebli, 4 ściany i 1 otwór dają `'Zaznaczono 10: 5 mebli, 4 ściany, 1 otwór'`.
- 22 meble dają `'Zaznaczono 22: 22 meble'`.
- 12 mebli daje `'Zaznaczono 12: 12 mebli'`.
- 1 mebel daje `'Zaznaczono 1: 1 mebel'`.

**Kierunek przeciągania**
- `dragMode(10, 50)` daje `'WINDOW'`.
- `dragMode(50, 10)` daje `'CROSSING'`.

**Prostokąt** (`rectSelect`)
- Odcinek `{key:'a', points:[[0,0],[4,0]], closed:false}`:
  - z prostokątem `{x0:1,z0:-1,x1:2,z1:1}` w trybie `'CROSSING'` daje `['a']`;
  - z tym samym prostokątem w trybie `'WINDOW'` daje `[]`;
  - z prostokątem `{x0:5,z0:1,x1:-1,z1:-1}` (rogi odwrócone) w trybie `'WINDOW'` daje `['a']`.
- Kwadrat `{key:'k', points:[[0,0],[10,0],[10,10],[0,10]], closed:true}` z prostokątem `{x0:4,z0:4,x1:6,z1:6}`:
  - w trybie `'CROSSING'` daje `['k']`;
  - w trybie `'WINDOW'` daje `[]`.
- Ten sam kwadrat jako `closed:false` w trybie `'CROSSING'` daje `[]`: łamana nie obejmuje środka, a żadna jej krawędź nie przecina prostokąta.
- Punkt `{key:'p', points:[[3,3]], closed:false}` z prostokątem `{x0:0,z0:0,x1:5,z1:5}` daje `['p']` w obu trybach.

**Kopia z nowymi numerami** (`cloneWithNewIds`)
- Dla `{id:'w', start:{x:0}, openings:[{id:'o'}]}` z licznikiem (`n1`, `n2`, …) wynik ma id `n1` na górze i `n2` w otworze.
- Oryginał zostaje bez zmian.
- Obiekty wyniku nie są tymi samymi obiektami co w oryginale (`notStrictEqual`).
