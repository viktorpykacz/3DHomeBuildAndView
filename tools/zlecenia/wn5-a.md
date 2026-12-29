# Zlecenie wn5-a: nowe meble i części z własnym kolorem

Plan: `docs/plany/2026-12-29-wykonczenie-wnetrz.md`, etap 5. Claude podłączy wynik do aplikacji; `app.js`, `index.html` i `CLAUDE.md` nie ruszasz.

**Pracuj do końca w jednym przebiegu.** Odpowiedź bez użycia narzędzia kończy zlecenie, więc nie opisuj zamiarów: od razu zapisz test, potem kod, uruchom testy i dopiero wtedy napisz raport.

Rozszerz `StandaloneApp/wwwroot/furniture.js`. Bryły istniejących mebli nie mogą się zmienić: zapisz w teście sumę kontrolną (`node:crypto`) wyników `furnitureParts` dla wszystkich dotychczasowych pozycji, policzoną przed zmianą kodu.

## Części mebla
`furnitureSlots(assetId, size)` → `[{ mat, name }]`: materiały, które użytkownik może zmienić, wzięte z brył modelu, w stałej kolejności: `fabric` „Obicie i tkanina”, `linen` „Tkanina jasna”, `wood` „Drewno i blat”, `white` „Korpus”, `front` „Fronty”, `metal` „Nogi i metal”, `dark` „Elementy ciemne”, `ceramic` „Ceramika”. Dla `curtains`, `roller_blind`, `rug`, `rug_round` i `picture` nazwy mają być dopasowane (np. „Zasłona”, „Brzeg dywanu”, „Rama”, „Obraz”). `[]` dla mebli z własnym oknem wyglądu: `isCabinet`, `isWardrobe`, `wc_hung` i pozostałej kuchni (`kitchen_*`) oraz dla sprzętów (`washer`, `tv_wall`).
`cleanColors(assetId, colors)`: `colors` to `{ [mat]: '#rrggbb' | id materiału }`; zostawia tylko części tego mebla i poprawne wartości (kolor albo tekst z małych liter, cyfr, `_` i `-`), pusty wynik to null.

## Nowe modele
Styl i układ jak istniejące (`box`, `tube`, `legs`), wymiar wypełniony przy każdym rozmiarze, z podziałem na sensowne części. Wymiary x, y, z:
- LIVING: `sofa_straight` „Sofa” (2,20; 0,82; 0,95), `armchair` „Fotel” (0,80; 0,85; 0,82), `pouf` „Pufa” (0,55; 0,42; 0,55; wolnostojąca), `dining_table_round` „Stół okrągły” (1,20; 0,76; 1,20; wolnostojący), `dining_bench` „Ławka do stołu” (1,40; 0,46; 0,38; wolnostojąca), `side_table` „Stolik pomocniczy” (0,45; 0,55; 0,45; wolnostojący), `console_table` „Konsola” (1,10; 0,80; 0,35).
- BEDROOM: `bed_upholstered` „Łóżko tapicerowane” (1,80; 1,15; 2,15), `nightstand` „Szafka nocna” (0,45; 0,50; 0,40), `dressing_table` „Toaletka z lustrem” (1,00; 1,40; 0,42).
- STORAGE: `wall_shelf` „Półka ścienna” (0,90; 0,04; 0,22; `mountY: 1.4`), `shoe_cabinet` „Szafka na buty” (0,80; 1,10; 0,25).
- DECOR: `table_lamp` „Lampa stołowa” (0,30; 0,50; 0,30; wolnostojąca, klosz `linen` o wysokości 0,2 m u góry), `vase` „Wazon z gałązkami” (0,25; 0,70; 0,25; wolnostojący), `mirror_round` „Lustro okrągłe” (0,80; 0,80; 0,03; `mountY: 1.0`; koło w płaszczyźnie ściany złóż z najwyżej 24 pasów `box`, bo `tube` stoi pionowo), `picture_set` „Zestaw obrazów” (1,50; 0,70; 0,03; `mountY: 1.2`; trzy ramy).

## Testy (dopisz w `tests/furniture.test.mjs`)
Obecny test „model wypełnia podany wymiar” obejmie nowe pozycje sam; jeśli któraś wymaga wyjątku (np. jedna bryła półki), zrób raczej model z dwóch brył. Dalej: suma kontrolna dawnych modeli, części każdego mebla występują w jego bryłach, `cleanColors` z błędnymi danymi.

Wspólne sprawdzenia: argumenty się nie zmieniają, wynik nie zawiera `NaN` ani `undefined`, puste dane nie powodują błędu. Wszystkie dotychczasowe testy przechodzą bez zmian w ich treści.
