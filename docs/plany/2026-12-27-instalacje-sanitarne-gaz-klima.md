# Gaz, przyłącza, woda i kanalizacja, rekuperacja, klimatyzacja, kino i nagłośnienie

> Zaakceptowane 2026-12-27 (trasy w wariancie A). Stan zadań: `[ ]` do zrobienia, `[~]` w trakcie, `[?]` czeka na odbiór, `[x]` na `main`.

## Cel
Rysunki i zestawienia instalacji czytelne dla projektanta i wykonawcy: urządzenia, trasy z długościami i średnicami, schematy i arkusze PDF. To materiały pomocnicze, nie projekt: gaz, prąd, kanalizację i wentylację muszą sprawdzić osoby z uprawnieniami. Bez cen.

## Stan dziś
- Jest: punkty wody, odpływy, pion, rozdzielacz i źródło ciepła, grzejniki, podłogówka, nawiew, wywiew, rekuperator. Trasy przewodów są tylko elektryczne i niskoprądowe.
- Nie ma: rur i kanałów, gazu, klimatyzacji, skrzynek przy ogrodzeniu, kabla zasilającego dom.
- Płyta w katalogu to jeden rodzaj (bez gazowej); bilans energii ma przełącznik pompy ciepła, który przy kotle gazowym trzeba wyłączyć.

## Trasy rur i kanałów: warianty
- **A (zalecany): automatyczne z punktami pośrednimi.** Program prowadzi rury od rozdzielacza, pionu albo skrzynki rozdzielczej po zasadach branży; trasę można przeciągnąć przez dodany punkt. Trasy idą za zmianami ścian.
- **B: tylko automatyczne.** Mniej pracy, ale kanałów i kanalizacji nie da się poprawić, a tam automat najczęściej się myli.
- **C: ręczne rysowanie.** Pełna kontrola, dużo klikania, trasy nie idą za ścianami.

## Etapy
Kolejność: S0 → S1 → S2 → S3 → S4 → S5 → S6. Każdy etap kończy się sprawdzeniem w aplikacji, obejrzeniem PDF i wpisem w `CLAUDE.md`.

### S0. Wspólna baza rur i tras
Rodzaje przewodów (materiał, średnica, kolor, linia na rzucie), trasa od źródła do punktów (gwiazda z rozdzielacza, drzewo z pionu), trasy w ziemi z głębokością i taśmą ostrzegawczą, przejścia przez ściany i stropy, długości z zapasem i kształtki, warstwy w 3D i na rzucie, arkusz z legendą i tabelą.
- [x] S0a Gemini: `pipes.js` + testy
- [x] S0b Claude: punkty pośrednie, rysowanie w 3D i na planie, arkusze

### S1. Przyłącza: prąd i gaz
**Prąd:** złącze kablowo-pomiarowe (ZK-P) przy ogrodzeniu lub na ścianie, kabel ziemny do rozdzielnicy głównej. Domyślnie **YKY 5×10 mm²** (miedź); przekrój do zmiany, program liczy spadek napięcia. O kablu i układzie żył (4 czy 5) decydują warunki przyłączenia operatora i elektryk.

**Gaz:** skrzynka gazowa (kurek główny, reduktor, gazomierz; domyślnie ok. 60×60×25 cm) przy ogrodzeniu lub na ścianie; przy ogrodzeniu dalej niż 10 m dodatkowy zawór na ścianie domu. W ziemi rura PE z żółtą taśmą, przed budynkiem przejście PE/stal. W domu rura do kotła i do płyty w kuchni roboczej, z zaworami odcinającymi i przejściami w tulejach. Nowe elementy: kocioł gazowy z zamkniętą komorą i przewodem powietrzno-spalinowym, płyta gazowa, czujnik gazu.

**Kontrole:** skrzynka min. 0,5 m od okien, drzwi i terenu; pomieszczenie z płytą min. 8 m³, z kotłem min. 6,5 m³, wysokość min. 2,2 m; wywiew w kuchni z płytą gazową 70 m³/h; odstępy kabel–gaz w ziemi.

**Arkusze:** przyłącza na planie działki, rzut instalacji gazowej, aksonometria gazu.
- [x] S1a: `supply.js` + testy (zrobione przez Claude: moduł mały, a limit Gemini na wyczerpaniu)
- [x] S1b Claude: złącze, kabel, płyta gazowa (bez zasilania 400 V), kocioł, narzędzia i arkusze

### S2. Woda, ciepła woda i kanalizacja
**Woda:** przyłącze i wodomierz, rozdzielacze zimnej i ciepłej na kondygnacjach, osobne rury do punktów, zasobnik c.w.u., cyrkulacja, średnice podejść, rury od kotła do rozdzielaczy ogrzewania i grzejników.
**Kanalizacja:** podejścia ze spadkiem (min. 2%), piony z wywiewką i rewizją, poziom pod posadzką z rzędnymi, wyjście z budynku i studzienka.
**Arkusze:** rzut wody, rzut kanalizacji, rozwinięcia obu, zestawienie rur i kształtek.
- [x] S2a `plumbing.js` (średnice, spadki, rzędne, kontrole) + testy (napisał Claude, bo limit Gemini był na wyczerpaniu)
- [x] S2b Claude: rozdzielacze, trasy w aplikacji, rozwinięcia, arkusze

### S3. Rekuperacja
Bilans powietrza z pokoi (kuchnia 70, łazienka 50, WC 30, bez okna 15 m³/h) z równowagą nawiewu i wywiewu, propozycja anemostatów, skrzynki rozdzielcze, kanały 75/90 mm z kontrolą prędkości, tłumiki, czerpnia (min. 2 m nad terenem) i wyrzutnia (min. 1,5 m od czerpni na tej samej ścianie), dobór wydajności centrali, odpływ skroplin.
**Arkusze:** rzut kanałów, schemat, tabela strumieni i długości.
- [x] S3a `ventilation.js` + testy (napisał Claude, limit Gemini na wyczerpaniu)
- [x] S3b Claude: trasy, kanały w 3D, okno bilansu, arkusze

### S4. Klimatyzacja
Jednostki wewnętrzne (ścienne, kasetonowe) i zewnętrzna (split i multi), dobór mocy z powierzchni i okien pokoju, rury ciecz/gaz, przewód komunikacyjny, osobny obwód zasilania, skropliny ze spadkiem do kanalizacji przez syfon, limity długości i przewyższenia (z karty urządzenia, do wpisania), miejsce serwisowe. Zużycie prądu trafia do bilansu energii.
**Arkusze:** rzut klimatyzacji, schemat połączeń.
- [x] S4a `aircon.js` + testy (napisał Claude, limit Gemini na wyczerpaniu)
- [x] S4b Claude: urządzenia, trasy, obwód, arkusze

### S5. Kino domowe i nagłośnienie
**Kino:** wybór pokoju i miejsca widza, układ 5.1, 7.1 lub 5.1.4 (kolumny przednie, centralna, boczne, tylne, sufitowe, subwoofer), amplituner, telewizor albo projektor z ekranem (rzut i rozmiar ekranu z odległości widza), szafka sprzętu lub rack.
**Nagłośnienie pomieszczeń:** głośniki sufitowe w strefach, wzmacniacz w racku, regulatory lub panele w pokojach.
**Okablowanie:** przewody głośnikowe OFC (domyślnie 2×2,5 mm², do zmiany), koncentryczny do subwoofera, HDMI do projektora w peszlu z możliwością wymiany, LAN, obwód 230 V dla sprzętu, odstęp od przewodów zasilających, trasy w strefach jak w elektryce.
**Kontrole:** kąty i wysokości głośników względem miejsca widza, kąt widzenia ekranu, długość przewodu a przekrój, wypełnienie peszli, wiązka projektora bez przeszkód.
**Arkusze:** rzut kina z kątami, przekrój przez widownię i ekran, schemat połączeń, tabela przewodów i peszli.
- [x] S5a `audio.js` (układy, kąty, przewody, kontrole) + testy (napisał Claude, limit Gemini na wyczerpaniu)
- [x] S5b Claude: głośniki, ekran i projektor w 3D, narzędzia, trasy, arkusze

### S6. Koordynacja i komplet dokumentacji
Kolizje tras (rury, kanały, przewody) i odstępy w ziemi, zestawienie przepustów przez fundament, ściany i stropy, wydruk kompletu instalacji jednym plikiem, CSV materiałów.
- [x] S6a `clashes.js` + testy (napisał Claude, limit Gemini na wyczerpaniu)
- [x] S6b Claude: znaczniki w aplikacji, komplet PDF, CSV

## Uwagi z odbioru
- S0a: `applySlope` nie sprawdza, czy spadek nie podnosi przewodu ponad przybór; kontrola należy do `plumbing.js` (S2a).
- S0b: automatyczna trasa to prosta łamana pod kątem prostym i może wyjść poza obrys domu (np. przez ganek); na razie poprawia się ją punktami trasy. Do poprawy przy S2: trasy trzymające się obrysu.
- S0a: punkt pośredni w `routeTree` może poprowadzić gałąź wzdłuż istniejącego przewodu; sprawdzić przy S2b.

- S1: kocioł nie ma przewodu powietrzno-spalinowego w 3D ani obwodu 230 V; średnice gazu są stałe (kocioł 22, płyta 18), bez obliczeń przepływu.

## Poza zakresem
Pętle ogrzewania podłogowego, obliczenia hydrauliczne i cieplne na poziomie projektu, instalacja odgromowa, deszczówka, fotowoltaika (już zrobiona).

## Orkiestracja
- Gemini dostaje czyste moduły z testami (S0a–S6a); `app.js`, `index.html`, C# i odbiór robi Claude według `docs/orkiestracja.md`. Scala tylko Claude.
- Przed zleceniem commit: Gemini widzi tylko zatwierdzone pliki. S0a idzie pierwsze, bo reszta korzysta z jego interfejsu; po odbiorze S0 moduły S1a–S5a mogą powstawać równolegle.
- Limit Gemini: skrypt odmawia, gdy zużycie tygodniowe albo pięciogodzinne przekroczy 95% (stan 2026-12-27: tygodniowe 85%, odnowienie 2026-12-29 ok. 9:14).
- Jeden etap na jedną nową rozmowę.
- S2: wywiewka i rewizja są tylko w zestawieniu, nie ma ich w 3D ani na dachu; cyrkulacja ma własną trasę, niekoniecznie obok rur ciepłej wody; rozwinięcia pokazują wysokości w skali, a odcinki poziome schematycznie; średnice są typowe, bez obliczeń przepływu.
- S2: trasa zostaje w obrysie domu, o ile źródło i cel stoją w domu (rozdzielacz postawiony na zewnątrz wyciąga rury za ścianę i nic o tym nie ostrzega).
- S3: strumienie wynikają z nazw pomieszczeń i nie da się ich poprawić ręcznie; tłumiki i syfon są tylko w zestawieniu; kanały do jednego anemostatu leżą na rzucie i w 3D jeden na drugim; brak obliczeń oporów i sprawdzenia kolizji z innymi rurami; liczy się tylko pierwsza centrala.
- S4: moc pokoju to przybliżenie (80 W na m² podłogi i 150 W na m² szyb, bez stron świata i rolet); rury wchodzą przez ścianę naprzeciw jednostki zewnętrznej i nie omijają okien; każda jednostka wewnętrzna łączy się z najbliższą zewnętrzną; syfon jest tylko w zestawieniu.
- S5: liczy się jedno kino (pierwsze miejsce widza i najbliższy ekran); trasy przewodów to proste łamane w posadzce albo suficie, bez stref instalacyjnych i bez sprawdzania odstępu od przewodów zasilających; wypełnienie peszli nie jest liczone; głośniki zawsze mają przewód od amplitunera (kino) albo z racka (pokoje); nagłośnienie nie wchodzi do bilansu energii.
- S6: kolizje liczone są tylko dla rur, kanałów i przewodów w peszlu o średnicy od 32 mm, które się przecinają (biegnące obok siebie i kable elektryczne są pomijane); znaczniki to czerwone okręgi z kontroli projektu; przepusty nie obejmują kabli elektrycznych w domu ani przejść przez dach; komplet PDF zaznacza arkusze jednym przyciskiem, a skalę i format dobiera się jak dotąd.

## Do potwierdzenia przed budową
- Warunki przyłączenia prądu i gazu (miejsce skrzynek, przekrój kabla, moc).
- Płyta gazowa razem z rekuperacją: dopuszczalność i sposób wywiewu z okapu (projektant wentylacji i instalator gazowy).
- Aktualne brzmienie warunków technicznych: liczby powyżej pochodzą z wyszukiwarki i ogólnej praktyki, a przepisy zmieniały się w 2026 r.

## Źródła
- Układy głośników: https://dolby.com/us/en/guide/speaker-setup-guides/5.1.4-hybrid-atmos-overhead-speaker-setup-guide.html i instrukcje amplitunerów (np. https://manuals.denon.com/AVCX4700H/EU/PL/DRDZSYpvilxnds.php)
- Warunki techniczne, instalacja gazowa: https://lexlege.pl/tech-war-budynkow/rozdzial-7-instalacja-gazowa-na-paliwa-gazowe/3070/ i https://lexlege.pl/tech-war-budynkow/paragraf-172
- Czerpnie i wyrzutnie: https://arslege.pl/czerpnie-powietrza/k218/a23299/
- Złącza pomiarowe (przykładowy operator): https://www.operator.enea.pl/sites/operator/files/2025-06/Szafy%20kablowe%20oraz%20z%C5%82%C4%85cza%20kablowe%20nn%20z%20uk%C5%82adem%20pomiarowo%20-%20rozliczeniowym%20energii%20elektrycznej%20-%20obowi%C4%85zuje%20od%2001.02.2024.pdf
