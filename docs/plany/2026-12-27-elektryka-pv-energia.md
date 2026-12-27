# Elektryka, niskie prądy, fotowoltaika i bilans energii

> Zaakceptowane 2026-12-27 (trasy w wariancie A). Stan zadań: `[ ]` do zrobienia, `[~]` w trakcie, `[?]` czeka na odbiór, `[x]` na `main`.

## Cel
Rysunki instalacji elektrycznej i niskoprądowej czytelne dla elektryka (trasy pionowo i poziomo, obwody, rozdzielnica), brakujące urządzenia (fotowoltaika, falownik, magazyn energii, rack, kamery IP) i roczny bilans energii. To rysunki i szacunki pomocnicze, nie projekt: obwody i zabezpieczenia musi sprawdzić elektryk z uprawnieniami. Bez cen.

## Trasy przewodów: warianty
- **A (zalecany): automatyczne w strefach instalacyjnych.** Pionowo przy ościeżnicach i narożnikach (ok. 15 cm), poziomo ok. 30 cm pod sufitem, 30 cm nad podłogą i ok. 115 cm przy blatach (zasady N SEP-E-002 / DIN 18015-3, wartości do potwierdzenia w E2). Przy obwodach gniazd wybór w projekcie: w ścianie, w posadzce albo pod sufitem. Trasy liczą się z danych, więc po przesunięciu ściany są od razu poprawne.
- **B: najkrótsze trasy pod kątem prostym przez posadzkę i strop.** Prostsze, mniej kabla, ale na rysunku mniej przypomina projekt.
- **C: ręczne rysowanie tras.** Pełna kontrola, dużo klikania, trasy nie idą za zmianami ścian.

## Etapy
Kolejność: E1 → E2 → E3 → E4 → E5. E4 i E5 nie zależą od E2 i E3, więc ich moduły mogą powstawać u Gemini równolegle.

### E1. Urządzenia
Falownik 3-fazowy, modułowy magazyn energii (liczba modułów), rozdzielnica główna i podrozdzielnice (dziś `SWITCHBOARD` to tylko skrzynka: dojdą moduły i nazwa), szafa rack (wysokość w U, w niej rejestrator, switch PoE, mały komputer), kamery IP (kąt i zasięg widzenia rysowane na planie). Nowe typy w `mep.js`, bryły w widoku 3D, zestawienie.
- [x] E1a Gemini: `equipment.js` (bryły i symbole), testy
- [x] E1b Claude: `mep.js`, `app.js`, ikony, menu (sprawdzone w aplikacji 2026-12-27)

### E2. Obwody i trasy
Każdy punkt należy do obwodu (przydział automatyczny, do zmiany ręcznie): światło 3×1,5 B10, gniazda 3×2,5 B16, osobne obwody dla płyty, piekarnika, zmywarki, pralki, pompy ciepła, ładowarki, 400 V. Internet, TV i kamery: osobny przewód z każdego punktu do racka. Trasy w wariancie A, długości kabli z zapasem, przejścia między kondygnacjami jednym pionem, kable na zewnątrz zamiast dzisiejszej prostej linii.
- [x] E2a Gemini: `circuits.js` (przydział, przekroje, zabezpieczenia, liczba modułów), testy (testy dopisał Claude)
- [x] E2b Claude: `wiring.js` (trasy po ścianach wokół otworów), testy (napisał Claude, bo limit Gemini był wyczerpany)
- [x] E2c Claude: podłączenie, edycja obwodu w pasku opcji, podgląd tras w 3D i na planie

### E3. Wydruki PDF
Arkusze: gniazda i siła, oświetlenie (z powiązaniem włączników), niskoprądowa i monitoring, schemat jednokreskowy rozdzielnicy, tabela obwodów i kabli. Równoległe przewody obok siebie, numery obwodów, legenda, tabliczka.
- [x] E3a Gemini: `diagram.js` (schemat jednokreskowy i tabele jako elementy arkusza), testy
- [x] E3b Claude: arkusze w `mepDrawing` i oknie wydruku, ocena na podglądzie PDF

### E4. Fotowoltaika na dachu
Klik w połać wypełnia ją modułami (domyślnie 450 Wp, 1,13 × 1,76 m, do zmiany) z marginesami, omija okna dachowe, lukarny i komin; pojedynczy moduł można wyłączyć. Widać je w 3D i na elewacjach; moc instalacji w statystykach.
- [x] E4a Gemini: `pv.js` (rozkład na połaci), testy
- [x] E4b Claude: narzędzie, bryły, zapis, wydruk

### E5. Bilans energii
Produkcja po miesiącach: nasłonecznienie typowe dla Polski (tabela w programie, bez internetu), kierunek i nachylenie połaci, zacienienie liczone promieniami jak godziny słońca w pokojach. Zużycie: lista odbiorników z domyślnymi wartościami do zmiany, pompa ciepła z orientacyjnych strat ciepła, ciepła woda, samochód (km rocznie). Wynik: wykres 12 miesięcy, autokonsumpcja z magazynem i bez, sprawdzenie mocy falownika i przyłącza.
- [x] E5a Gemini: `energy.js`, testy
- [ ] E5b Claude: okno kalkulatora, zacienienie, arkusz wydruku

Każdy etap kończy się sprawdzeniem w działającej aplikacji i wpisem w `CLAUDE.md`.

## Oszczędzanie limitów
- Stan 2026-12-27: Gemini zużyte 26%, Claude 62% (okno do 13:30).
- Przed 13:30: tylko opisy zleceń i uruchomienie Gemini dla E1a, E2a, E4a, E5a (różne pliki, mogą iść naraz). Potrzebny commit z tym planem i opisami, bo Gemini widzi tylko zatwierdzone pliki.
- Po 13:30: odbiór zleceń i praca w `app.js`, jeden etap na nową rozmowę.

## Uwagi z odbioru (2026-12-27)
- E1b: `RACK` na ścianie ma symbol wyśrodkowany, więc `symbolLines` musi go odsunąć o połowę głębokości; `BATTERY` i `RACK` na podłodze mają `size` `{ w, h: głębokość, d: wysokość }`.
- E2c: `circuits.js` bierze punkty `{ id, category, floor, room, circuit? }` i urządzenia z mebli jako `devices`.
- E4b: `layoutPanels` rozkłada jedną stronę połaci; na dachu `POLY` współpłaszczyznowe części mają osobne strony. Panele leżą w płaszczyźnie wierzchu dachu, przy rysowaniu trzeba je unieść.
- E5b: `production` przyjmuje `isShaded(indeks połaci, kierunek, miesiąc)`.
- E2c: urządzenia z E1b to punkty instalacji (`floorPoints`), nie meble. Pole widzenia kamery obcinają osie ścian, także w miejscu okien i drzwi.
- E2c: `routeCircuit` liczy jedną kondygnację (`source` na innej to pion), internet, TV i kamery z `star: true`, oświetlenie ze strefą `TOP`, blaty `MIDDLE`. Otwory w `FLOOR` i `CEILING` liczą się tylko przy pionach; punkty na terenie dostają trasę w domu do ściany i prosty odcinek po terenie.
