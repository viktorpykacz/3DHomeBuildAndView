# Zlecenie kuch-a: układ zabudowy kuchennej i modele szafek

Etap „Kreator kuchni” z `docs/plany/mapa-rozwoju.md`. Do aplikacji podłączy to Claude, więc `app.js` i `index.html` nie ruszasz.

Robisz dwie rzeczy:
1. nowy czysty moduł `StandaloneApp/wwwroot/kitchen.js` (bez DOM i Three.js) z testami `tests/kitchen.test.mjs`;
2. nowe modele szafek w `StandaloneApp/wwwroot/furniture.js`; istniejące testy `tests/furniture.test.mjs` muszą przechodzić także dla nich.

## 1. `kitchen.js`

Ciąg kuchenny leży wzdłuż jednej ściany. Położenie mierzy się współrzędną `u` w metrach od początku ciągu (0) do jego końca (`length`).

### `planKitchen(length, options)`
`options` (brak pola = wartość domyślna):
- `sink` (true): zlew 0,80 m;
- `dishwasher` (true): zmywarka 0,60 m, zawsze tuż obok zlewu;
- `hob` (true): płyta 0,60 m;
- `fridge` (`'NONE'`): słupek z lodówką 0,60 m na początku (`'START'`) albo końcu (`'END'`) ciągu;
- `wallCabinets` (true): szafki wiszące;
- `hood` (true): okap 0,60 m nad płytą zamiast szafki wiszącej;
- `gaps` ([]): odcinki `{ u0, u1 }`, nad którymi nie może wisieć szafka (okno, drzwi).

Zwraca:
```js
{
  base: [{ kind, u0, width }],   // kind: 'CABINET' | 'DRAWERS' | 'SINK' | 'DISHWASHER' | 'HOB'
  tall: [{ kind: 'FRIDGE', u0, width }],
  wall: [{ kind, u0, width }],   // kind: 'CABINET' | 'HOOD'
  fillers: [{ row, u0, width }], // row: 'BASE' | 'WALL'; blendy wyrównujące
  worktop: { u0, u1 } | null,    // jeden blat nad całym rzędem dolnym (bez słupka)
  error: string | undefined      // np. 'Za krótka ściana: potrzeba co najmniej 2,40 m.'
}
```
Wszystkie liczby zaokrąglone do 1 mm (`Math.round(v * 1000) / 1000`). Przy `error` pozostałe listy są puste, a `worktop` to `null`.

### Zasady
- Szerokości szafek dolnych i wiszących to tylko `MODULES = [0.8, 0.6, 0.5, 0.45, 0.4, 0.3]` (wyeksportuj stałą).
- Słupek z lodówką zajmuje 0,60 m na wskazanym końcu; strefa dolna to reszta długości.
- Kolejność w strefie dolnej, licząc od strony lodówki (bez lodówki od `u = 0`): szafki, zlew, zmywarka, szafki (co najmniej 0,40 m), płyta, szafki (co najmniej 0,30 m). Wyłączone urządzenia znikają z tej kolejności razem z wymaganymi przy nich odstępami.
- Szafka pod płytą to `'HOB'` (szuflady pod płytą), a pozostałe moduły to `'CABINET'`. Moduł 0,30–0,45 m przy płycie może być `'DRAWERS'`; to Twój wybór, opisz go w komentarzu.
- Wolne odcinki wypełnij modułami tak, żeby zostało jak najmniej, a przy równej reszcie użyj mniejszej liczby szafek. Reszta mniejsza niż 0,30 m staje się blendami `row: 'BASE'` na skrajach strefy dolnej. Żadna blenda nie może być szersza niż 0,15 m. Gdy się nie da, dołóż moduł 0,30 m i zmniejsz inne, tak żeby to warunek spełnić.
- Jeśli wymagane elementy się nie mieszczą, zwróć `error` z minimalną długością.
- Rząd wiszący leży nad strefą dolną, ale nie nad słupkiem. Szafki wiszące mają te same `u0` i `width` co szafki dolne pod nimi, a blendy `row: 'WALL'` te same co dolne.
  - nad płytą: `'HOOD'` (gdy `hood`), w przeciwnym razie zwykła szafka;
  - szafka, która choć trochę zachodzi na odcinek z `gaps`, znika;
  - przy `wallCabinets: false` zostaje tylko okap.
- Kolejność elementów w każdej liście: rosnąco po `u0`.

### Testy (`tests/kitchen.test.mjs`), co najmniej:
- dla długości od 2,4 m do 5,0 m co 0,05 m i wszystkich `fridge`: dolne moduły, blendy dolne i słupek pokrywają całą długość bez nakładania się i bez dziur (suma szerokości = `length`, z tolerancją 1 mm);
- szerokości szafek tylko z `MODULES`, blendy co najwyżej 0,15 m;
- zmywarka przylega do zlewu; między zmywarką a płytą co najmniej 0,40 m; od płyty do końca strefy co najmniej 0,30 m;
- okap jest dokładnie nad płytą; brak szafek wiszących nad słupkiem i nad `gaps`;
- `fridge: 'START'` daje lustrzany porządek względem `'END'`;
- za krótka ściana daje `error` i puste listy.

## 2. Modele w `furniture.js` (grupa `'KITCHEN'`)
Dopisz pozycje do `FURNITURE` i ich modele do `MODELS`, w stylu istniejących (`cabinet`, `box`, `steps`). Wymiary domyślne w nawiasach (x, y, z):
- `kitchen_base`, „Szafka dolna” (0,60; 0,86; 0,58): cokół 0,10 i jeden front, **bez blatu**;
- `kitchen_drawers`, „Szafka z szufladami” (0,60; 0,86; 0,58): jak wyżej, trzy szuflady (`rows: 3`);
- `kitchen_countertop`, „Blat” (1,80; 0,04; 0,62): sama płyta w materiale `'wood'`, z `mountY: 0.86`;
- `kitchen_dishwasher`, „Zmywarka w zabudowie” (0,60; 0,86; 0,58): cokół i jeden pełny front;
- `kitchen_fridge`, „Słupek z lodówką” (0,60; 2,10; 0,60): cokół i dwa fronty (`rows: 2`);
- `kitchen_hood`, „Okap” (0,60; 0,50; 0,50), `mountY: 1.55`: płaski korpus `'inox'` przy spodzie i komin `'inox'` do góry przy tylnej ścianie;
- `kitchen_filler`, „Blenda” (0,05; 0,86; 0,58): cienki pionowy panel `'front'` na całą wysokość.

Materiały frontów nazywaj `'front'`, bo Claude podmieni ich kolor dla całej kuchni.

## Czego nie robić
- Nie zmieniaj innych plików niż `kitchen.js`, `furniture.js`, `tests/kitchen.test.mjs` i `tests/furniture.test.mjs` (ten ostatni tylko jeśli naprawdę trzeba).
- Nie dodawaj zależności.
- Komentarze i komunikaty po polsku, styl jak w `section.js`.
