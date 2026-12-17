# Plan: autozapis, płynność, wymiary, słońce, instalacje, przekrój, wydruk, materiały

Status: wszystkie etapy zrobione (2026-12-16). Następny plan: [otoczenie-domu.md](otoczenie-domu.md).
Poza zakresem: kosztorys, działka z Geoportalu, warianty projektu, dziennik budowy.

Każdy etap kończy się działającym programem, testami i krótkim raportem. Nowe pola w projekcie są dodatkowe: starsze pliki mają się wczytywać bez zmian.

## Etap 1. Autozapis i kopie zapasowe (zrobione)
Stan: projekt z dwoma rzutami ma ok. 23 MB, z czego prawie wszystko to obrazy podkładów. Każda czynność odkłada do cofania dwie pełne kopie, więc długa praca zajmuje gigabajty pamięci i sama może wywołać awarię.
- **Cofanie bez kopiowania podkładów:** obrazy trzymane raz, w migawkach tylko odwołania do nich.
- **Autozapis:** 15 sekund po niezapisanej zmianie. Może być tak częsty, bo obrazy podkładów zapisują się tylko raz, a reszta ma ok. 30 KB. Trafia do osobnego pliku w danych programu, nigdy do pliku użytkownika. Gwiazdka przy nazwie zostaje.
- **Odzyskiwanie:** po awarii program przy starcie pyta „Odzyskaj / Usuń autozapis / Zapytaj później” i podaje nazwę oraz godzinę. Zwykły zapis albo świadome porzucenie zmian kasuje autozapis.
- **Kopie:** przed nadpisaniem pliku poprzednia wersja trafia do folderu kopii, po 10 ostatnich na projekt. Lista kopii jest w oknie programu.
- **Bezpieczny zapis:** najpierw plik tymczasowy, potem podmiana. Przerwany zapis nie niszczy starego pliku.

Gotowe, gdy: po zabiciu procesu w trakcie pracy wraca stan sprzed kilkunastu sekund, a pamięć nie rośnie o rozmiar podkładów z każdą czynnością.

Wynik: po zabiciu procesu i po awarii samej strony odzyskany projekt jest identyczny. 30 zmian na domu z rzutów zajęło ok. 50 MB pamięci zamiast ponad 1 GB. Zapis, kopie i zablokowany plik sprawdzone w programie testowym; samo kliknięcie „Zapisz” w oknie Windows do ręcznego sprawdzenia.

## Etap 2. Płynność działania (zrobione)
Zgłoszenie użytkownika: spacer na ekranie zewnętrznym się zacina. Komputer ma zintegrowaną grafikę Intel Iris Xe i ekran 2880×1920, 120 Hz.

Podejrzenia z przeglądu kodu, jeszcze niezmierzone:
- **Ekran zewnętrzny:** gęstość pikseli jest odczytywana raz, przy starcie. Po przeniesieniu okna z ekranu laptopa na ekran o mniejszym skalowaniu program może rysować nawet cztery razy więcej pikseli, niż widać.
- **Szyby:** materiał szkła (`transmission`) każe w każdej klatce narysować scenę dodatkowy raz.
- **Cienie:** mapa 2048×2048 powstaje w każdej klatce, choć dom i słońce stoją.
- **Liczba elementów:** każda część mebla jest rysowana osobno.
- **Obliczenia w każdej klatce:** `isIndoors` zamienia wszystkie ściany na tekst, a wskazywanie drzwi sprawdza wszystkie obiekty.
- **Pamięć grafiki:** przebudowa sceny usuwa obiekty bez `dispose()`, więc po dłuższej edycji pamięć rośnie.
- Program rysuje bez przerwy, także gdy nic się nie zmienia.

Prace:
1. **Pomiar** na domu z rzutów w stałych punktach i na stałej trasie: czas klatki, liczba rysowanych elementów, pamięć. W oknie na ekranie laptopa i na zewnętrznym. Licznik klatek zostaje w programie jako opcja.
2. **Poprawki od największego zysku**, po każdej ten sam pomiar. Te, które nic nie dają, nie wchodzą.
3. **Jakość „Automatyczna / Wysoka / Szybka”:** automatyczna obniża rozdzielczość w ruchu, gdy brakuje płynności, a w bezruchu wraca do pełnej.
4. Sprawdzenie edycji: ile trwa przebudowa sceny po jednej zmianie.

Gotowe, gdy: spacer po domu z rzutów ma co najmniej 60 klatek na sekundę w trybie automatycznym na obu ekranach, wygląd w bezruchu się nie pogarsza, a pamięć po 100 zmianach nie rośnie. Jeśli ta grafika tego nie udźwignie, raport poda osiągnięty wynik.

Wynik na domu z rzutów, w klatkach na sekundę (ekran zewnętrzny wyświetla najwyżej 60):

| Miejsce | Przed | Po |
|---|---|---|
| Salon, ekran zewnętrzny 1720×1440 | 19 | 60 |
| Salon, laptop | 30 | 80 |
| Poddasze, laptop | 31 | 72 |
| Ogród, laptop | 64 | 112 |

- Ekran zewnętrzny: program nie znał osobnego skalowania ekranów i rysował cztery razy więcej pikseli, niż widać. Naprawia to manifest.
- Szyby bez `transmission`, cienie liczone tylko po zmianie, rysowanie tylko wtedy, gdy coś się dzieje.
- Jedna zmiana w projekcie: od ok. 0,4 s lub więcej do ok. 0,1 s, bo niezmienione bryły są używane ponownie.
- Pamięć grafiki po 100 przebudowach nie rośnie; wcześniej przybywało ok. 340 brył na zmianę.
- Podejrzane `isIndoors` i wskazywanie drzwi nie kosztowały prawie nic, więc zostały bez zmian.

## Etap 3. Miarka i linie wymiarowe (zrobione)
- **Miarka:** dwa kliknięcia na planie, w 3D albo w widoku ściany. Pokazuje odległość, a w 3D także osobno poziom i pion. Przyciąga do narożników, lic ścian, krawędzi otworów i mebli. Niczego nie zapisuje.
- **Linia wymiarowa:** trzy kliknięcia (początek, koniec, odsunięcie). Zapisana w projekcie (`floor.dimensions[]`), z cofaniem, przesuwaniem i usuwaniem. Podaje zmierzoną długość i nie da się wpisać innej.
- **Wymiary pokoju:** po wskazaniu pokoju szerokość i długość w świetle ścian.
- Linia ma stałe punkty. Po przesunięciu ściany trzeba ją poprawić.
- Nowy moduł `measure.js` (przyciąganie i obliczenia, z testami).

Gotowe, gdy: wymiary na modelu z rzutu zgadzają się z wymiarami architekta do 1 cm.

Wynik: wymiary kilkunastu pomieszczeń na obu piętrach zgadzają się z rzutami co do centymetra. Linie wymiarowe widać tylko na rzucie. Przy dużym oddaleniu narożnik i ościeże drzwi dzieli kilka pikseli, więc do dokładnego wskazania trzeba przybliżyć.

## Etap 4. Prawdziwe słońce (zrobione)
- Nowy moduł `sun.js`: wysokość i azymut słońca z daty, godziny i współrzędnych, z czasem letnim i zimowym. Testy na znanych wartościach z tablic.
- W projekcie: współrzędne (do wpisania, domyślnie środek Polski), kąt północy i data. Lokalizacja zostaje w pliku projektu, program niczego nie wysyła.
- Suwak godziny dostaje datę i skróty: 21 grudnia, 21 marca, 21 czerwca. Obok wschód i zachód.
- Kompas pokazuje prawdziwą północ. Dziś zakłada, że północ to góra rzutu. Rzuty architekta nie mają tego kierunku w postaci, którą program czyta, więc ustawia go użytkownik.
- **Słońce w pokoju:** dla wybranego dnia godziny, w których słońce wpada do pokoju, z uwzględnieniem dachu, balkonu i lukarny. Bez drzew i sąsiednich domów.

Gotowe, gdy: położenie słońca zgadza się z tablicami do 0,5°, a godziny w pokojach z cieniami w widoku 3D.

Wynik: położenie słońca zgadza się z opublikowanym przykładem NREL do 0,05°, a wschód i zachód w Warszawie z kalendarzem do 3 minut. Godziny w pokojach porównano z niezależną mapą cieni tego samego modelu: 1131 sprawdzeń w czterech układach daty i północy, bez różnic. Przy okazji poprawiono szyby, które w zwykłych oknach rzucały pełny cień i nie wpuszczały słońca do środka. Ramy okien, drzwi i meble nie liczą się jako cień. Współrzędne są ograniczone do Polski, bo godziny to polski czas zegarowy.

## Etap 5. Instalacje w pełnym zakresie (zrobione)
Stan: są gniazda 230 i 400 V, pojedynczy włącznik, lampa sufitowa, woda zimna i ciepła oraz odpływ 50 mm. Punkty można stawiać tylko na ścianie i suficie.
- **Prąd:** gniazda podwójne i zewnętrzne, włączniki podwójne i schodowe, kinkiet, rozdzielnica.
- **Internet:** gniazdo sieciowe, antenowe, punkt Wi-Fi.
- **Kanalizacja:** odpływ 110 mm, odpływ w podłodze, pion.
- **Ogrzewanie:** grzejnik, pętla podłogówki jako pole w pokoju, rozdzielacz, miejsce na pompę ciepła lub kocioł.
- **Wentylacja:** nawiew, wywiew, rekuperator.
- Stawianie także na podłodze. Warstwy włączane osobno na planie, każda z własnym symbolem.
- **Zestawienie punktów** w „Statystykach”: według pokoju i rodzaju, z wysokością i odległością od narożnika, eksport do CSV.
- Punkty wstawia użytkownik. Program nie dobiera przekrojów, mocy ani zabezpieczeń i nie rysuje tras przewodów i rur.

Gotowe, gdy: każdy rodzaj da się wstawić, przesunąć, usunąć i policzyć, a suma w zestawieniu zgadza się z planem.

Wynik: 26 rodzajów punktów w 37 połączeniach rodzaju z miejscem wstawiono, przesunięto i usunięto kliknięciami na domu z rzutów; zestawienie pokazało 37 z 37. Ponowny import parteru zachował wszystkie 53 punkty. Przy okazji: świeci najwyżej 8 najbliższych lamp, bo 40 lamp wydłużało klatkę z 17 do 74 ms, a każda z pierwszych ośmiu zatrzymywała program na 2–3 s. Podłogówka nie omija schodów ani mebli, pole trzeba narysować mniejsze.

## Etap 6. Przekrój pionowy (zrobione)
- Linia cięcia rysowana na planie, ze strzałką kierunku patrzenia. Zapisana w projekcie (`sections[]`), można mieć kilka.
- Widok 2D: przecięte ściany, stropy, schody i dach wypełnione, reszta widoczna za nimi.
- Poziomy: podłogi, kalenica, okap, wysokość pomieszczeń i linia 1,90 m pod skosem. Miarka i linie wymiarowe działają też tutaj.
- Przesuwanie linii od razu zmienia przekrój.
- Nowy moduł `section.js`, który liczy obrysy z tych samych danych co widok 3D (z testami).
- Fundamentów i warstw stropu nie ma w modelu, więc przekrój ich nie pokaże.

Gotowe, gdy: przekrój przez pustkę, schody i lukarnę ma poziomy takie jak model, a wysokości zgadzają się ze schematem elewacji architekta.

Wynik: przekroje przez pustkę, schody, lukarnę i ukośny mają poziomy zgodne z modelem. Elewacja frontowa architekta, odczytana z pliku, daje te same liczby co do centymetra: piętro 3,24, okap 4,97, kalenice 8,41 i 8,86, a elewacja ogrodowa dach lukarny 6,51. Przesunięcie linii suwakiem odświeża przekrój w najwyżej 12 ms. Wypełnienia powstają z brył widoku 3D, więc nie mogą się z nim rozejść. Przy okazji: w widoku ściany działa przesuwanie obrazu, wcześniej nic nie robiło.

## Etap 7. Wydruk do PDF w skali (zrobione)
- Okno wydruku: co (rzut piętra, instalacje, przekrój), skala (1:50, 1:100, 1:200), format (A4, A3) i podgląd. Gdy rysunek się nie mieści, program proponuje mniejszą skalę lub większy arkusz.
- Rysunek liniowy (wektorowy), a nie zrzut ekranu: ściany, okna, drzwi z łukiem, meble, pokoje z powierzchnią, wymiary, północ.
- Tabelka: nazwa projektu, piętro, skala, data, podziałka liniowa i napis „Rysunek pomocniczy, nie zastępuje projektu budowlanego”.
- PDF zapisuje WebView2 (`PrintToPdfAsync`), bez nowych bibliotek.
- Nowy moduł `drawing.js` tworzący rysunek SVG (z testami).

Gotowe, gdy: odcinek 5 m ma na stronie PDF w skali 1:100 dokładnie 50 mm.

Wynik: w pliku zapisanym z programu odcinek 5 m ma 50,00 mm, a dom o długości 19,05 m ma 190,5 mm. Rysunki są w całości liniowe, bez obrazów. Do jednego pliku można dać kilka rysunków. Dom testowy w skali 1:100 wymaga A3, na A4 mieści się w 1:200, i to program podpowiada. Wymiary zewnętrzne powstają same. Na rzucie instalacji jest legenda z liczbą punktów i wysokością, a warstwy można wybrać, np. tylko prąd dla elektryka. Strzałka północy pojawia się dopiero po ustawieniu kierunku. Rysunki nie mają wymiarów wewnętrznych poza liniami dodanymi ręcznie. Skala na papierze zależy od drukarki: trzeba drukować w rozmiarze rzeczywistym.

## Etap 8. Materiały i kolory (zrobione)
- **Gdzie:** elewacja i ściany wewnętrzne osobno, podłoga i ściany w każdym pokoju, dach, ramy okien, drzwi. Najpierw ustawienie dla całego domu, potem wyjątki dla pokoju lub jednej strony ściany.
- **Co:** tynk w dowolnym kolorze, farba, drewno, panele, płytki, beton, cegła, dachówka, blacha. Wzory rysuje program w prawdziwych wymiarach, np. płytka 60×60.
- Ściana dostaje osobny materiał na każdą stronę. Dziś ma jeden na całość.
- **Zestawienie:** powierzchnia każdego materiału w „Statystykach” i CSV. Przyda się w kosztorysie.

Gotowe, gdy: dom da się pokolorować tak jak na wizualizacjach elewacji od architekta, a suma powierzchni zgadza się ze statystykami.

Wynik: dom testowy ma biały parter, grafitowe piętro, ciemne krawędzie dachu, blachę na rąbek i deski tylko na części ścian, jak na wizualizacjach. Doszły dwie rzeczy, których wymagały wizualizacje: osobna elewacja każdego piętra i prostokąt z innego materiału na części ściany. Podłogi i dach zgadzają się ze statystykami co do 0,01 m², ściany pokoi z różnicą ok. 0,2% (wąskie paski przy narożnikach). Glify okien i wierzchy ścian nie są liczone. Balkon, słupy, schody i sufity nie mają wyboru materiału. Przekrój i wydruk są rysowane bez granic materiałów na ścianach.

## Etap 9. Sprawdzenie całości (zrobione)
Testy automatyczne i pełne przejście na domu z rzutów: autozapis, płynność, wymiary, słońce, instalacje, przekrój, wydruk, materiały, zapis i wczytanie. Wczytanie projektu sprzed zmian. Dokumentacja.

Wynik: projekt domu po zapisie i wczytaniu jest identyczny, projekt sprzed zmian otwiera się bez błędów, a po przerwaniu programu autozapis go odzyskuje. Na monitorze zewnętrznym spacer ma 60 klatek na sekundę, także z materiałami. Poprawione usterki:
- Import rzutu do przykładowego domu zostawiał w nim przykładowe meble, lampy i gniazdka.
- Ponowny import gubił „do dachu” okna szczytowego, stronę otwierania drzwi i kolor bramy.
- Ściany przy schodach nie należały do żadnego pokoju, więc brakowało ich w zestawieniu materiałów.

## Kolejność
Autozapis jest pierwszy, bo chroni dalszą pracę. Płynność jest druga, bo przeszkadza już dziś, a następne etapy dokładają elementy do sceny. Wydruk jest po wymiarach, instalacjach i przekroju, bo je wszystkie drukuje. Materiały są ostatnie, bo nic innego od nich nie zależy.

## Następnie
Otoczenie domu ma własny plan: [otoczenie-domu.md](otoczenie-domu.md).
