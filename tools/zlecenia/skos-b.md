# Zlecenie skos-b: mebel zasłania okno dachowe

Plan: `docs/plany/2026-12-29-szafy-pod-skosem.md`, krok 4 (sprawdzanie). Nowa czysta funkcja w `StandaloneApp/wwwroot/checks.js`, obok `checkWindows`. Claude podłączy ją do `app.js`.

`checkRoofWindows(windows, furniture)` → `[{ kind: 'WINDOW', key, window, message }]`, po jednym wpisie na parę mebel–okno.
- `windows`: `[{ key, rect, under }]`: `rect` to okno w rzucie z góry (kształt jak w `rectCorners`: `{ cx, cz, w, d, angle }`), `under(x, z)` to wysokość spodu dachu nad punktem, w tym samym układzie co wysokości mebli.
- `furniture`: `[{ key, name, rect, y0, y1, topAt? }]`; `topAt(x, z)` to wysokość mebla w danym miejscu (szafa z górą po skosie), brak znaczy `y1`.
- Mebel zasłania okno, gdy jego rzut nachodzi na rzut okna, a w części wspólnej, w miejscach, gdzie do dachu zostaje mniej niż `CHECK_RULES.roofWindow` (nowy próg: 0.5 m), leży co najmniej 5% pola okna. Mebel stojący niżej pod oknem nie przeszkadza.
- Część wspólną policz na siatce próbek w układzie okna (co najwyżej co 5 cm, co najmniej 8 × 8), bo meble i okna mogą być obrócone.
- Tekst: `${name} zasłania okno dachowe (${procent}% okna)`, procent zaokrąglony do 5, najmniej 5, najwyżej 100.
- Nie zmieniaj argumentów ani istniejących funkcji.

Testy dopisz na końcu `tests/checks.test.mjs`, najpierw testy, potem kod: szafa tuż pod oknem; niska komoda pod oknem (brak uwagi); szafa obok okna i stykająca się z nim brzegiem (brak uwagi); szafa zakrywająca dokładnie połowę okna daje 50%; szafa obrócona o 90° i o 30°; `topAt` ze ściętą górą tuż pod dachem; jeden mebel pod dwoma oknami daje dwa wpisy.

Dwa testy w całym zestawie nie przechodzą już teraz i nie są Twoje: „RZUT PARTERU: 8 drzwi, 1 brama, 5 okien, 1 słup” i „RZUT PARTERU: meble”. Nie zmieniaj ich.
