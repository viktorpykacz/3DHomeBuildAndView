# Zlecenie kuch-b: kuchnia w kształcie L i lista elementów

Ciąg dalszy `kuch-a`. Rozszerzasz `StandaloneApp/wwwroot/kitchen.js` i `tests/kitchen.test.mjs`. Do aplikacji podłączy to Claude, więc `app.js` i `index.html` nie ruszasz. `planKitchen` ma działać i wyglądać tak jak dziś: wszystkie obecne testy muszą przechodzić.

## 1. `planKitchenL(lengthA, lengthB, options)`

Zabudowa na dwóch ścianach, które stykają się w narożniku wewnętrznym.
- **Ramię A** biegnie od wolnego końca (`u = 0`) do narożnika (`u = lengthA`).
- **Ramię B** biegnie od narożnika (`u = 0`) do wolnego końca (`u = lengthB`).
- Obie długości mierzy się po licu ściany do samego narożnika.

`options` są takie jak w `planKitchen` (`sink`, `dishwasher`, `hob`, `hood`, `wallCabinets`, `fridge`), z dwiema różnicami:
- `gapsA` i `gapsB` zastępują `gaps`, osobno dla każdego ramienia;
- `fridge` przyjmuje `'NONE'`, `'A'` (słupek na wolnym końcu A, czyli `u = 0`) albo `'B'` (słupek na wolnym końcu B, czyli `u = lengthB - 0,6`).

Zwraca `{ a, b, error? }`. Pola `a` i `b` mają ten sam kształt co wynik `planKitchen` (`base`, `tall`, `wall`, `fillers`, `worktop`), każde we współrzędnych własnego ramienia. Przy `error` oba ramiona są puste, a `worktop` to `null`.

### Zasady narożnika
- Na ramieniu A ostatnie 0,90 m przy narożniku zajmuje szafka `{ kind: 'CORNER', u0: lengthA - 0.9, width: 0.9 }`: narożna z martwym rogiem.
- Na ramieniu B pierwsze 0,60 m to strefa pod blatem ramienia A. Nie stoi tam żadna szafka ani blenda, a dolny rząd B zaczyna się od `u = 0.6`.
- Blaty:
  - A: `{ u0: start strefy dolnej A, u1: lengthA }`;
  - B: `{ u0: 0.6, u1: koniec strefy dolnej B }`.
- Szafki wiszące:
  - na A nad szafką `CORNER` wisi zwykła szafka `CABINET` 0,60 m przy narożniku, czyli `u0 = lengthA - 0.6`; nad pozostałymi 0,30 m szafki narożnej nie ma szafki;
  - na B rząd wiszący zaczyna się od `u = 0.35` (głębokość szafek wiszących A). Między 0,35 a początkiem pierwszej szafki dolnej (0,6) nic nie wisi. Szafki wiszące B leżą dokładnie nad szafkami dolnymi B, tak jak w `planKitchen`.

### Urządzenia
- Zlew i zmywarka stoją na ramieniu A, płyta na ramieniu B.
- Na A zmywarka stoi przy zlewie po stronie wolnego końca. Od zlewu do szafki narożnej musi być co najmniej 0,30 m szafek.
- Na B od strefy narożnej (0,6) do płyty musi być co najmniej 0,40 m szafek, a od płyty do końca strefy dolnej co najmniej 0,30 m.
- Wyłączone urządzenia znikają razem z wymaganymi przy nich odstępami, tak jak w `planKitchen`.
- Moduły, blendy (co najwyżej 0,15 m), `'DRAWERS'` przy płycie, `'HOB'` pod płytą i `'HOOD'` nad nią działają jak w `planKitchen`. Blendy stawiaj tylko przy wolnych końcach, nigdy przy narożniku.
- Gdy coś się nie mieści, zwróć `error` w stylu: `'Za krótka ściana A: potrzeba co najmniej 2,90 m.'`.

Wspólną logikę wydziel z `planKitchen` (np. pakowanie odcinka z rezerwą na końcu), zamiast ją kopiować.

## 2. `kitchenList(plan)`
Przyjmuje wynik `planKitchen` albo `planKitchenL`. Zwraca zestawienie do tabeli:
```js
[{ group, kind, width, count }]   // group: 'Szafki dolne' | 'Słupki' | 'Szafki wiszące' | 'Blendy' | 'Blat'
```
- Pozycje są łączone po `group`, `kind` i `width`.
- Każdy blat to pozycja `{ group: 'Blat', kind: 'WORKTOP', width: długość, count: 1 }`, osobno dla każdego ramienia.
- Kolejność: grupy w podanej wyżej kolejności, w grupie malejąco po `width`.

## Testy (co najmniej)
- Dla `lengthA` i `lengthB` od 1,8 m do 4,0 m co 0,1 m i każdego `fridge`, przy każdym ramieniu:
  - dolne moduły, blendy, słupek i strefa narożna (na B) pokrywają całą długość, bez dziur i bez nakładania się;
  - szerokości modułów pochodzą tylko z `MODULES` albo to 0,9 dla `CORNER`.
- Odstępy wymagane przy urządzeniach są zachowane.
- Na B nie ma szafek wiszących poniżej `u = 0.35`, a na A szafka nad narożnikiem ma `u0 = lengthA - 0.6`.
- Okap leży dokładnie nad płytą. Nad przerwami (`gapsA`, `gapsB`) nie wiszą szafki.
- Za krótkie ramię daje `error`.
- `kitchenList` poprawnie łączy pozycje i liczy blaty.

## Czego nie robić
- Nie zmieniaj innych plików.
- Nie dodawaj zależności.
- Komentarze i komunikaty pisz po polsku.
