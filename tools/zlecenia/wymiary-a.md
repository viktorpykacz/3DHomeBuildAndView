# Zlecenie wymiary-a: łańcuchy wymiarów wewnętrznych

Cel: dopisać do `StandaloneApp/wwwroot/drawing.js` czystą funkcję `innerChains` (obok `outerChains`) z testami w `tests/drawing.test.mjs`. Ma wyznaczać wymiary pomieszczeń w świetle ścian na rzucie. Istniejących funkcji i testów nie zmieniaj.

## Sygnatura
`export function innerChains(walls, rooms)` → `[{ axis: 'x' | 'z', a: { x, z }, b: { x, z } }]`
- `walls`: `[{ start: {x,z}, end: {x,z}, thickness }]`, metry; ściany mogą być ukośne.
- `rooms`: `[{ outline: [[x, z], ...] }]`, obrys po licach ścian. `polygonContains(outline, x, z)` jest w `rooms.js`.

## Zachowanie
- Łańcuch `axis: 'x'` to linia `z = const`, mierząca szerokości pokoi wzdłuż X; `axis: 'z'` to linia `x = const`. Liczone niezależnie.
- Przecięcie linii ze ścianą: odcinek, który linia ma w prostokącie ściany (oś przedłużona o pół grubości na obu końcach, szerokość = grubość). Zadziała też dla ścian ukośnych. Nakładające się odcinki ścian scal.
- Odcinki łańcucha to przerwy między kolejnymi ścianami (światło). Grubości ścian nie są osobnymi odcinkami. Odcinek zostaje tylko wtedy, gdy jego środek leży w którymś pokoju i ma co najmniej 0,3 m.
- Linii jest jak najmniej: każdy pokój ma dostać wymiar w każdym z dwóch kierunków (jego „wymiar” to odcinek, którego środek leży w tym pokoju). Kandydaci: dla każdego pokoju 0.2, 0.3, 0.7 i 0.8 rozpiętości jego obrysu w kierunku poprzecznym. Wybór zachłanny: najpierw linia pokrywająca najwięcej jeszcze niepokrytych pokoi; przy remisie ta, która jest dalej od środków (środek prostokąta opisującego) przechodzonych pokoi, bo na środku stoi podpis pokoju.
- Kandydat, który biegnie w ścianie równoległej do niego (odległość od jej osi ≤ grubość/2 + 0,05 i zakresy się pokrywają w obrębie przechodzonego pokoju), jest odrzucany.
- Z wybranej linii wchodzą do wyniku wszystkie jej odcinki w pokojach, ale odcinek pokoju już pokrytego przez wcześniejszą linię w tym samym kierunku o tych samych końcach (tolerancja 0,02) pomiń.
- `a` ma mniejszą współrzędną wzdłuż osi niż `b`; wartości zaokrąglone do 3 miejsc. Kolejność wyniku: najpierw `'x'`, potem `'z'`.
- Brak pokoi albo ścian → `[]`.

## Testy (co najmniej)
- jeden prostokątny pokój z czterech ścian 0,24: po jednym odcinku w X i Z o długości w świetle, linia poza środkiem pokoju;
- dwa pokoje obok siebie z działówką 0,12: jedna linia X daje dwa odcinki w świetle, w Z po jednym wymiarze na pokój albo jeden wspólny kierunek zgodnie z zasadą;
- dom w kształcie L: żaden odcinek nie leży poza domem, każdy pokój ma wymiar w obu kierunkach;
- pusta lista pokoi → `[]`.

## Czego nie robić
Nie zmieniaj `app.js`, `index.html` ani innych plików.
