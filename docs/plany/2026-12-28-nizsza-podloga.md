# Niższa podłoga w pomieszczeniu

Stan: projekt zaakceptowany 2026-12-28. Wszystkie trzy kroki zrobione 2026-12-28. Moc klimatyzacji liczy się z powierzchni podłogi i szyb, więc wysokość pokoju jej nie zmienia.

## Po co

Rzut parteru podaje różne poziomy podłogi, a program zna jeden na kondygnację:

| Miejsce | Rzut | Program dziś |
|---|---|---|
| Wiatrołap i reszta parteru | ±0,00 | ±0,00 |
| Podest przed wejściem | −0,02 | −0,02 |
| Garaż i kotłownia | −0,15 | ±0,00 |
| Podjazd przy bramie | −0,15 | ±0,00 |
| Koniec podjazdu (teren) | −0,25 | −0,25 |

Skutki w modelu:

- Podjazd ma spadek ok. 5% zamiast 2,5%.
- Wysokość garażu i kotłowni to 2,75 m zamiast 2,90 m.
- Między garażem a wiatrołapem nie ma stopnia 15 cm.
- Brama i drzwi z garażu do ogrodu stoją 15 cm za wysoko. Elewacje architekta rysują je niżej od reszty otworów.
- Meble i urządzenia w garażu i kotłowni stoją na złym poziomie.

## Cele i czego nie robimy

Cele: poziom podłogi wpisany raz dla pomieszczenia; wszystko, co na niej stoi, idzie za nim samo; projekt bez tej wartości wygląda i liczy się dokładnie jak dziś.

Poza tym planem:

- podłoga wyższa niż poziom kondygnacji,
- obniżenie części pokoju i spadek posadzki do kratki,
- obniżenie na piętrze i nad piwnicą, bo zmienia sufit pokoju niżej,
- czytanie poziomów z rzutu przy imporcie. Na rysunku są narysowane kreskami, nie zapisane jako tekst, a tu wystarczy wpisać dwie liczby,
- inny poziom sufitu.

Czego nie zepsuć: układ ścian i ich połączenia, zapisane projekty, wydruki, płynność spaceru.

## 1. Jak to działa dla użytkownika

- W oknie „Pomieszczenia” przy pokoju jest pole „Podłoga (m)” z poziomem względem ±0,00, na przykład −0,15. Puste znaczy: jak kondygnacja.
- Zakres: od poziomu kondygnacji do 45 cm niżej (tyle da się przejść w spacerze jednym krokiem) i nie niżej niż teren.
- Obniżyć można pokój zamknięty ścianami. Pola nie da się użyć dla części otwartej przestrzeni (kuchnia, jadalnia i salon w tym domu) ani dla pokoju, w którym zaczynają się schody; dymek mówi dlaczego.
- Zmiana to jeden krok cofania. Jeśli przed bramą tego pokoju zaczyna się pochylnia na starym poziomie podłogi, jej górny koniec przechodzi na nowy, a komunikat o tym mówi.

## 2. Zasady

| Element | Zasada |
|---|---|
| Strop | w obrysie pokoju płyta leży niżej; bok uskoku ma wykończenie ściany pokoju |
| Ściany | zostają na swoim miejscu; pod ścianą przy niższym pokoju widać bok uskoku |
| Drzwi i bramy | stoją na wyższej z dwóch podłóg po obu stronach; teren się nie liczy. Drzwi garaż–wiatrołap zostają na ±0,00, brama, drzwi do ogrodu i drzwi garaż–kotłownia schodzą na −0,15 |
| Okna | bez zmian, parapet liczy się od poziomu kondygnacji. Tak są narysowane na elewacji: okno 120×240 w garażu zaczyna się na ±0,00 |
| Sufit | bez zmian, więc pokój robi się wyższy o obniżenie |
| Meble, punkty na podłodze i na ścianach | wysokość liczy się od podłogi pokoju, więc schodzą razem z nią. Lampy i anemostaty na suficie zostają |
| Słupy | dół schodzi do podłogi, góra zostaje |
| Kable i rury w podłodze | biegną na poziomie podłogi pokoju, z pionowym odcinkiem przy ścianie |
| Fundamenty | bez zmian: ławy i tak wyznacza głębokość przemarzania |

## 3. Podejścia

**(a) Poziom przy pokoju — *polecane*.** Zapisana jest jedna liczba z punktem wewnątrz pokoju: `floor.roomLevels[] = { x, z, level }`, odnajdywana tak jak wykończenia pokoi. Reszta jest wyliczana przy każdym rysowaniu.
Plus: jedna wartość, działa cofanie, warianty i ponowny import. Minus: każde miejsce, które używa poziomu kondygnacji dla czegoś stojącego w pokoju, musi pytać o poziom w punkcie.

**(b) Garaż jako osobna kondygnacja na −0,15.** Poziomy już są.
Minus: wspólna ściana byłaby podwójna, narożniki by się nie łączyły, a garaż miałby osobny rzut, arkusze, statystyki i pozycję na liście pięter. Kondygnacją stojącą na terenie zostałby garaż zamiast parteru, więc zepsułby się cokół i taras.

**(c) Tylko wygląd: niższa posadzka i pochylnia.** Najszybsze.
Minus: brama, drzwi, meble i gniazda zostałyby na ±0,00, więc wisiałyby 15 cm nad podłogą, a przekrój i instalacje dalej by kłamały.

## 4. Jak to zrobić

- Nowy czysty moduł `floor-levels.js` z testami: odczyt i sprawdzenie wartości, obrys obniżenia z lic ścian, poziom w punkcie, dolna krawędź otworu, prostokąty płyty podzielone na poziomy razem z progami pod drzwiami.
- W `app.js` jedna funkcja `floorDrop(floorIdx, x, z)` (0 albo liczba ujemna). Zapisane wysokości mebli, punktów i otworów się nie zmieniają; obniżenie dodaje się przy odczycie, dla punktów w `floorPoints`, dla otworów w `computeWallShape`.
- Obrys obniżenia bierze się z zamkniętej przestrzeni między ścianami, a nie z obrysu pokoju z rzutu. Ten drugi bywa przesunięty o kilka centymetrów i zostawiłby wąski próg przy ścianie.
- Pod bramą i pod drzwiami między dwoma niższymi pokojami płyta jest obniżona na całej grubości ściany.
- Kawałki płyty zachowują rodzaj `SLAB`, więc przekrój i elewacje tną je bez zmian.

## 5. Kroki

Każdy kończy się sprawdzeniem w programie, testami i osobną zgodą na commit.

1. **Moduł, pole w „Pomieszczeniach”, strop, otwory i pochylnia.**
   Sprawdzian: garaż i kotłownia na −0,15; brama, drzwi do ogrodu i drzwi garaż–kotłownia stoją na −0,15, okno na ±0,00; podjazd schodzi z −0,15 na −0,25; nie ma szpar ani migotania przy progach; cofnięcie przywraca wszystko; projekt bez obniżeń rysuje się tak samo jak przed zmianą.
2. **Rzeczy w pokoju i spacer:** meble, słupy, punkty instalacji, płytki, listwy, boazeria, pola na ścianach, podgląd przy wstawianiu, chodzenie.
   Sprawdzian: nic w garażu nie wisi ani nie wchodzi w podłogę; z podjazdu wchodzi się do garażu i dalej 15 cm w górę do wiatrołapu; meble wstawione przed zmianą i po niej stoją na tym samym poziomie.
3. **Rysunki i liczby:** znaki poziomu w pokojach na wydruku rzutu, poziom i wysokość pokoju w przekroju, elewacje, wysokość w Kontroli, kubatura w stratach ciepła i w klimatyzacji, powierzchnia ścian w zestawieniu materiałów, trasy i długości kabli i rur, przejścia przez ściany.
   Sprawdzian: przekrój przez garaż i wiatrołap pokazuje ±0,00 i −0,15 oraz wysokość 2,90 m; brama na elewacji stoi niżej od okien, jak u architekta; suma powierzchni pomieszczeń bez zmian (139,78 m²); eksport GLB i AR mają niższy garaż.

Do każdego kroku dochodzą wpisy w CLAUDE.md, po ostatnim także w README, a w `otoczenie-domu.md` znika punkt „Do decyzji”.

Moduł z kroku 1 da się zlecić Gemini według `docs/orkiestracja.md`; `app.js` i okno zostają po stronie Claude.

## 6. Ryzyka

- **Progi i narożniki.** Pokrywające się płaszczyzny migoczą. Dlatego płyta jest dzielona na kawałki, a nie nakładana jedna na drugą.
- **Pominięte miejsce.** Poziomu kondygnacji używa ok. 140 wierszy `app.js`. W krokach 2 i 3 przejdę je po kolei, a na końcu porównam model z obniżeniem i bez niego.
- **Skrzydła drzwi garaż–wiatrołap** otwierają się nad niższą podłogą garażu, więc pod otwartym skrzydłem widać 15 cm luzu. Tak będzie też w domu.

## 7. Założenia do potwierdzenia

- Drzwi garaż–wiatrołap mają próg na ±0,00, a stopień jest po stronie garażu. Rzut nie pokazuje, po której stronie jest stopień.
- Gniazda i włączniki w garażu i kotłowni mają wysokość liczoną od tamtejszej podłogi, więc zejdą o 15 cm.
