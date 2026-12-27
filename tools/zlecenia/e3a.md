# Zlecenie e3a: schemat jednokreskowy rozdzielnicy

Plan: `docs/plany/2026-12-27-elektryka-pv-energia.md`, etap E3a. Claude podłączy to do arkusza wydruku. Nowy czysty moduł `StandaloneApp/wwwroot/diagram.js`: bez DOM i Three.js, bez zmieniania argumentów, bez importu `app.js`. Komentarze po polsku. Styl rysowania SVG jak `drawTables` w `drawing.js` (jednostka to milimetr kartki, czarne linie, tekst uciekany przed XML).

## Funkcje
`rcdGroups(circuits, rcdSize = 6)`
- `circuits`: `[{ id, name, phase, cable, breaker, rcd, power }]` (jak w wyniku `planCircuits` z `circuits.js`; `phase` to `'L1'`, `'L2'`, `'L3'` albo `'3F'`, `rcd` to prąd w mA albo 0).
- Wynik: `[{ rcd, circuits }]`. Obwody z `rcd > 0` dzielone w zachowanej kolejności na grupy po najwyżej `rcdSize` (osobno dla każdej wartości `rcd`, wartości w kolejności pierwszego wystąpienia). Obwody bez różnicówki to jedna grupa z `rcd: 0` na końcu.

`schematicSvg({ circuits, rcdSize = 6 }, area)`
- `area`: `{ x, y, w, h }` w mm. Zwraca fragment SVG (bez znacznika `<svg>`), wszystko mieści się w `area`.
- Od lewej: zasilanie (strzałka i napis „Zasilanie 3×400 V”), wyłącznik główny „Q0 3P”, odgałęzienie do ogranicznika przepięć „SPD” z uziemieniem, dalej szyna pozioma.
- Od szyny dla każdej grupy z `rcd > 0` symbol wyłącznika różnicowoprądowego z napisem `RCD1 30 mA` (kolejne numery) i własna szyna grupy; grupa `rcd: 0` wisi wprost na szynie głównej.
- Od szyny grupy w dół kolumna na obwód: symbol wyłącznika nadprądowego z napisem `breaker` (np. „B16”), faza, linia w dół, pod nią obrócone o 90 stopni napisy: `id` (pogrubione), `name`, `cable`, moc w W. Za długi `name` skracany wielokropkiem.
- Kolumna ma co najmniej 9 mm i najwyżej 16 mm. Gdy obwody nie mieszczą się w szerokości, kolejne grupy przechodzą do następnego rzędu (szyna główna schodzi pionem po lewej); grupa nie jest dzielona, chyba że sama jest szersza niż rząd. Rzędy dzielą wysokość `area`.
- Pusta lista obwodów: napis „Brak obwodów”.

## Testy `tests/diagram.test.mjs`
Co najmniej: podział na grupy (7 obwodów z 30 mA daje 6 i 1, obwody bez RCD na końcu); SVG zawiera `id`, `breaker`, `RCD1`, `RCD2`; nazwa z `<` i `&` jest uciekana; wszystkie współrzędne liczbowe atrybutów `x`, `y`, `x1`, `y1`, `x2`, `y2` leżą w `area` dla 30 obwodów na polu 281×170 mm; pusta lista; argumenty niezmienione.
