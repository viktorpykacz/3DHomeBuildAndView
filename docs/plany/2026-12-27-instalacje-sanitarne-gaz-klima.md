# Gaz, przyłącza, woda i kanalizacja, rekuperacja, klimatyzacja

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
Kolejność: S0 → S1 → S2 → S3 → S4 → S5. Każdy etap kończy się sprawdzeniem w aplikacji, obejrzeniem PDF i wpisem w `CLAUDE.md`.

### S0. Wspólna baza rur i tras
Rodzaje przewodów (materiał, średnica, kolor, linia na rzucie), trasa od źródła do punktów (gwiazda z rozdzielacza, drzewo z pionu), trasy w ziemi z głębokością i taśmą ostrzegawczą, przejścia przez ściany i stropy, długości z zapasem i kształtki, warstwy w 3D i na rzucie, arkusz z legendą i tabelą.
- [~] S0a Gemini: `pipes.js` + testy (`agy/s0a`)
- [ ] S0b Claude: punkty pośrednie, rysowanie w 3D i na planie, arkusze

### S1. Przyłącza: prąd i gaz
**Prąd:** złącze kablowo-pomiarowe (ZK-P) przy ogrodzeniu lub na ścianie, kabel ziemny do rozdzielnicy głównej. Domyślnie **YKY 5×10 mm²** (miedź); przekrój do zmiany, program liczy spadek napięcia. O kablu i układzie żył (4 czy 5) decydują warunki przyłączenia operatora i elektryk.

**Gaz:** skrzynka gazowa (kurek główny, reduktor, gazomierz; domyślnie ok. 60×60×25 cm) przy ogrodzeniu lub na ścianie; przy ogrodzeniu dalej niż 10 m dodatkowy zawór na ścianie domu. W ziemi rura PE z żółtą taśmą, przed budynkiem przejście PE/stal. W domu rura do kotła i do płyty w kuchni roboczej, z zaworami odcinającymi i przejściami w tulejach. Nowe elementy: kocioł gazowy z zamkniętą komorą i przewodem powietrzno-spalinowym, płyta gazowa, czujnik gazu.

**Kontrole:** skrzynka min. 0,5 m od okien, drzwi i terenu; pomieszczenie z płytą min. 8 m³, z kotłem min. 6,5 m³, wysokość min. 2,2 m; wywiew w kuchni z płytą gazową 70 m³/h; odstępy kabel–gaz w ziemi.

**Arkusze:** przyłącza na planie działki, rzut instalacji gazowej, aksonometria gazu.
- [ ] S1a Gemini: `gas.js` (bryły skrzynek, kotła, czujnika, dobór średnic, kontrole) + testy
- [ ] S1b Claude: złącze, kabel, płyta gazowa (bez zasilania 400 V), kocioł, narzędzia i arkusze

### S2. Woda, ciepła woda i kanalizacja
**Woda:** przyłącze i wodomierz, rozdzielacze zimnej i ciepłej na kondygnacjach, osobne rury do punktów, zasobnik c.w.u., cyrkulacja, średnice podejść, rury od kotła do rozdzielaczy ogrzewania i grzejników.
**Kanalizacja:** podejścia ze spadkiem (min. 2%), piony z wywiewką i rewizją, poziom pod posadzką z rzędnymi, wyjście z budynku i studzienka.
**Arkusze:** rzut wody, rzut kanalizacji, rozwinięcia obu, zestawienie rur i kształtek.
- [ ] S2a Gemini: `plumbing.js` (średnice, spadki, rzędne, kontrole) + testy
- [ ] S2b Claude: rozdzielacze, trasy w aplikacji, rozwinięcia, arkusze

### S3. Rekuperacja
Bilans powietrza z pokoi (kuchnia 70, łazienka 50, WC 30, bez okna 15 m³/h) z równowagą nawiewu i wywiewu, propozycja anemostatów, skrzynki rozdzielcze, kanały 75/90 mm z kontrolą prędkości, tłumiki, czerpnia (min. 2 m nad terenem) i wyrzutnia (min. 1,5 m od czerpni na tej samej ścianie), dobór wydajności centrali, odpływ skroplin.
**Arkusze:** rzut kanałów, schemat, tabela strumieni i długości.
- [ ] S3a Gemini: `ventilation.js` + testy
- [ ] S3b Claude: trasy, kanały w 3D, okno bilansu, arkusze

### S4. Klimatyzacja
Jednostki wewnętrzne (ścienne, kasetonowe) i zewnętrzna (split i multi), dobór mocy z powierzchni i okien pokoju, rury ciecz/gaz, przewód komunikacyjny, osobny obwód zasilania, skropliny ze spadkiem do kanalizacji przez syfon, limity długości i przewyższenia (z karty urządzenia, do wpisania), miejsce serwisowe. Zużycie prądu trafia do bilansu energii.
**Arkusze:** rzut klimatyzacji, schemat połączeń.
- [ ] S4a Gemini: `aircon.js` + testy
- [ ] S4b Claude: urządzenia, trasy, obwód, arkusze

### S5. Koordynacja i komplet dokumentacji
Kolizje tras (rury, kanały, przewody) i odstępy w ziemi, zestawienie przepustów przez fundament, ściany i stropy, wydruk kompletu instalacji jednym plikiem, CSV materiałów.
- [ ] S5a Gemini: `clashes.js` + testy
- [ ] S5b Claude: znaczniki w aplikacji, komplet PDF, CSV

## Poza zakresem
Pętle ogrzewania podłogowego, obliczenia hydrauliczne i cieplne na poziomie projektu, instalacja odgromowa, deszczówka, fotowoltaika (już zrobiona).

## Orkiestracja
- Gemini dostaje czyste moduły z testami (S0a–S5a); `app.js`, `index.html`, C# i odbiór robi Claude według `docs/orkiestracja.md`. Scala tylko Claude.
- Przed zleceniem commit: Gemini widzi tylko zatwierdzone pliki. S0a idzie pierwsze, bo reszta korzysta z jego interfejsu; po odbiorze S0 moduły S1a–S4a mogą powstawać równolegle.
- Limit Gemini: skrypt odmawia, gdy zużycie tygodniowe albo pięciogodzinne przekroczy 95% (stan 2026-12-27: tygodniowe 85%, odnowienie 2026-12-29 ok. 9:14).
- Jeden etap na jedną nową rozmowę.

## Do potwierdzenia przed budową
- Warunki przyłączenia prądu i gazu (miejsce skrzynek, przekrój kabla, moc).
- Płyta gazowa razem z rekuperacją: dopuszczalność i sposób wywiewu z okapu (projektant wentylacji i instalator gazowy).
- Aktualne brzmienie warunków technicznych: liczby powyżej pochodzą z wyszukiwarki i ogólnej praktyki, a przepisy zmieniały się w 2026 r.

## Źródła
- Warunki techniczne, instalacja gazowa: https://lexlege.pl/tech-war-budynkow/rozdzial-7-instalacja-gazowa-na-paliwa-gazowe/3070/ i https://lexlege.pl/tech-war-budynkow/paragraf-172
- Czerpnie i wyrzutnie: https://arslege.pl/czerpnie-powietrza/k218/a23299/
- Złącza pomiarowe (przykładowy operator): https://www.operator.enea.pl/sites/operator/files/2025-06/Szafy%20kablowe%20oraz%20z%C5%82%C4%85cza%20kablowe%20nn%20z%20uk%C5%82adem%20pomiarowo%20-%20rozliczeniowym%20energii%20elektrycznej%20-%20obowi%C4%85zuje%20od%2001.02.2024.pdf
