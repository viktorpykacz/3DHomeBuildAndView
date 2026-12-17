# Plan: otoczenie domu

Status: w toku. Etapy 1–4 zrobione 2026-12-16, każdy następny po zgodzie użytkownika.

**Cel:** urządzić teren wokół domu tak jak wnętrze: podjazd, taras, jacuzzi, sauna, ogród i ogrodzenie. Widać je w 3D, na rzucie, w spacerze, w zestawieniach i na wydruku.

**Ustalenia z użytkownikiem:**
- Teren jest płaski.
- Granice działki dochodzą jako etap zaraz po tarasie (zmiana z 2026-12-16; wcześniej miało ich na razie nie być).
- Ważne są wszystkie cztery grupy: nawierzchnie, wyposażenie z tarasem, rośliny, ogrodzenie.

**Poza zakresem:** pobieranie mapy z Geoportalu, spadki i skarpy, odwodnienie, kosztorys, dobór gatunków roślin do gleby.

Każdy etap kończy się działającym programem, testami i krótkim raportem. Nowe pola w projekcie są dodatkowe: starsze pliki mają się wczytywać i wyglądać jak dotąd.

## Założenia
- Otoczenie należy do budynku, nie do kondygnacji, tak jak dachy. W projekcie jest to jedno pole `outdoor`, a w kodzie osobny moduł z geometrią i testami, np. `outdoor.js`.
- Na wstążce dochodzi zakładka „Otoczenie”. Rysowanie i przesuwanie działa w rzucie parteru i w 3D, z cofaniem, przyciąganiem i wymiarami jak w domu.
- Wysokości liczą się od podłogi parteru (±0,00). Teren leży niżej o wysokość cokołu.
- Na piętrze i w trybie pojedynczej kondygnacji otoczenie da się ukryć jednym przyciskiem.

## Etap 1. Teren i cokół (zrobione)
Stan: dom stoi na siatce, a grunt jest na wysokości podłogi parteru. Na wizualizacjach architekta dom ma cokół, stopnie do tarasu i wjazd do garażu.
- **Poziom terenu:** jedno pole, np. −0,30 m. W starych projektach i bez ustawienia zostaje 0, żeby nic się nie zmieniło.
- **Cokół** pod ścianami zewnętrznymi, z własnym materiałem i kolorem.
- **Trawa** zamiast siatki w widoku 3D i w spacerze, do włączenia i wyłączenia. Niebo w spacerze zamiast jednolitego tła.
- **Spacer:** człowiek staje na terenie, a nie na poziomie podłogi. Zeskok z drzwi wyższy niż 45 cm zatrzymuje, jak dziś przy schodach.
- **Przekrój** pokazuje linię terenu i jej poziom.

Gotowe, gdy: dom testowy stoi na cokole, da się wyjść i wrócić drzwiami przy cokole 30 cm, a stary projekt wygląda i liczy się jak wcześniej.

Wynik:
- Zakładka „Otoczenie” ma pole „Parter nad terenem (cm)” od 0 do 150 oraz przyciski „Trawa” i „Cokół”. Po ustawieniu terenu trawa i niebo włączają się same.
- Przy cokole 30 cm wychodzi się do ogrodu i wraca drzwiami tarasowymi i bramą. Przy 60 cm wejście jest zablokowane w obie strony, a program podpowiada, że potrzebne są stopnie (etap 3).
- Dom testowy bez ustawionego terenu jest identyczny jak przed etapem: statystyki, materiały, godziny słońca, wydruk przekroju i obraz 3D.
- Cokół ma własną pozycję w zestawieniu materiałów, a w statystykach dochodzi „Wysokość od terenu”. Linia terenu jest w widoku przekroju i na wydruku.
- Przy okazji: w spacerze da się zejść do piwnicy, wcześniej grunt był wszędzie na poziomie 0. Pas ściany piwnicy nad ziemią należy do cokołu.
- Trawa i niebo kosztują 1–1,5 ms na klatkę. Laptop: ogród 112, salon 94, poddasze 84 klatki na sekundę. Na ekranie zewnętrznym nie mierzone, bo był odłączony.

## Etap 2. Podjazd i nawierzchnie (zrobione)
- **Pola o dowolnym kształcie** rysowane punkt po punkcie, także prostokątem. Narożniki da się przesuwać, dodawać i usuwać. Krawędź może być zaokrąglona (podjazd, ścieżka).
- **Ścieżka:** linia z podaną szerokością.
- **Opaska wokół domu:** jednym przyciskiem, z podaną szerokością, wzdłuż obrysu ścian.
- **Materiały:** kostka, płyty betonowe, kamień, żwir, deska tarasowa, trawnik, kora. Wzory w prawdziwych wymiarach, tym samym mechanizmem co podłogi. Opcjonalny krawężnik.
- Nawierzchnie nie wchodzą pod dom. Gdy pola zachodzą na siebie, wyżej jest to narysowane później, a powierzchnia liczy się raz.
- **Zestawienie:** m² każdej nawierzchni i metry krawężnika w „Statystykach” i CSV. Osobno suma powierzchni utwardzonej i zielonej, bo urząd o nią pyta. Wskaźnik procentowy wymaga powierzchni działki, więc na razie go nie będzie.

Gotowe, gdy: podjazd do garażu, dojście do drzwi i opaska są narysowane, a suma pól zgadza się z ręcznie policzoną.

Wynik:
- Karta „Otoczenie” ma panel „Nawierzchnie”: „Pole”, „Prostokąt”, „Ścieżka”, „Opaska” i „Pokaż”. Rysuje się na rzucie parteru i w 3D, z przyciąganiem do ścian i innych pól.
- W domu testowym podjazd 9,016 × 4,50 m ma w programie 40,57 m², a dojście do drzwi 1,40 × 1,05 m ma 1,47 m², tak jak policzone ręcznie. Wycinanie pól sprawdzone też na 60 losowych układach po 6 pól.
- Pole można zacząć głębiej pod domem: część pod ścianami jest odcinana i nie wchodzi do powierzchni.
- Na wydruku rzutu nawierzchnie włącza się osobno, domyślnie ich nie ma.
- W 3D podkład PDF znika, gdy widać trawę albo nawierzchnie, bo leżał nad terenem i go rozjaśniał.
- Dom testowy bez nawierzchni jest identyczny jak przed etapem: statystyki, materiały, godziny słońca, wydruk przekroju i obraz 3D. Spacer przed domem na laptopie: 111 klatek na sekundę bez pól, 108 z sześcioma polami.
- Nawierzchnie są płaskie. Na przekroju ich nie widać. Wysokość dostaną tarasy w etapie 3.

## Etap 3. Taras, stopnie i podjazd do garażu (zrobione)
- **Taras** jako pole z własną wysokością: na równi z podłogą albo niżej. Boki widać, materiał jak nawierzchnia.
- **Stopnie** na wybranych krawędziach tarasu i przy drzwiach: podajesz głębokość, a liczba wynika z różnicy wysokości.
- **Pochylnia** przed bramą garażową, ze wskazaniem spadku w procentach. Program ostrzega, gdy spadek wymaga karbowanej nawierzchni (powyżej 15%) albo przekracza dopuszczalne 25%.
- **Balustrada** tam, gdzie taras jest wyższy niż 50 cm nad terenem.
- **Pergola** i zadaszenie tarasu, które rzuca cień.
- **Spacer** prowadzi po tarasie, stopniach i pochylni.

Gotowe, gdy: da się odtworzyć taras ze stopniami z wizualizacji ogrodu i przejść w spacerze z salonu do ogrodu, a z ogrodu do garażu.

Wynik:
- Karta „Otoczenie” ma panel „Taras i wejścia”: „Taras”, „Schody”, „Pochylnia” i „Pergola”. Schody i pochylnię stawia się jednym kliknięciem przy drzwiach albo bramie. Stopnie tarasu włącza się kliknięciem jasnego punktu na jego boku.
- Progi sprawdzone 2026-12-16 w nowych warunkach technicznych (rozporządzenie z 20.11.2026, Dz.U. 2026 poz. 1579): pochylnia do garażu do 25% (§ 65), powyżej 15% nawierzchnia karbowana (§ 333); stopnie zewnętrzne do 15 cm wysokości i od 32 cm głębokości, do 10 w biegu (§ 64); balustrada schodów i pochylni powyżej 0,5 m (§ 324), w domu jednorodzinnym od 0,9 m wysokości (§ 326). Czytane z kopii w serwisie architektura.info, więc architekt powinien je potwierdzić. Przepis o 0,5 m nie wymienia tarasów; program stosuje go do nich z ostrożności.
- Dom testowy, parter 30 cm nad terenem: pochylnia 4,5 × 2,0 m ma spadek 15%, stopnie wychodzą 2 po 15 cm. W spacerze da się przejść z salonu po stopniach do ogrodu i z powrotem oraz po pochylni do garażu. Przy 60 cm balustrada pojawia się sama i zatrzymuje na bokach.
- Zadaszenie wpływa na godziny słońca: pełne przed oknami pokoju 5 skraca je z 7,79 do 2,49 h, lamelowe do 7,12 h. Szkło też liczy się z ramą.
- Taras, stopnie i zadaszenie widać na przekroju oraz zawsze na wydruku rzutu; linie wymiarowe stają dalej. Na elewacjach ścian ich nie ma.
- Dom bez tarasu ma te same statystyki, materiały, godziny słońca i wydruk przekroju co przed etapem.
- Zestawienie podaje powierzchnię tarasu ze stopniami i pochylni. Nie liczy słupów, balustrad, konstrukcji zadaszenia ani podbudowy.

## Etap 4. Działka (zrobione)
- **Granice** z pliku: rzut parteru ma je narysowane razem z linią zabudowy i wymiarami do domu, więc program odczyta je przy imporcie. Bez takiego pliku da się je narysować punktami z podanymi długościami boków. Boki przy drodze zaznacza się osobno; teren pod drogę jest poza obrysem, więc nie liczy się do działki.
- **Dom na działce:** po imporcie stoi tam, gdzie na rysunku. Można go przesunąć i obrócić względem granic, a wyposażenie i nawierzchnie idą razem z nim.
- **Odległości** domu, tarasu, schodów i pochylni od każdej granicy, z ostrzeżeniami. Progi z § 11 rozporządzenia Dz.U. 2026 poz. 1579: 4 m od okna lub drzwi, także okna w dachu, 3 m od ściany, 1,5 m od okapu, balkonu, tarasu, schodów i pochylni. Wobec granicy z drogą te odległości nie obowiązują (§ 11 ust. 7).
- **Linia zabudowy** z ostrzeżeniem, gdy dom ją przekracza.
- **Powierzchnie:** zabudowa, teren utwardzony i zielony w procentach działki. Dopuszczalne wartości z planu miejscowego wpisuje użytkownik, bo ich nie znamy.
- **Północ** z położenia działki, do godzin słońca.

Gotowe, gdy: działka z rzutu parteru zgadza się z wymiarami napisanymi na rysunku, a program podaje odległości i procenty.

Ustalone: rzut parteru od architekta jest aktualny (potwierdzone 2026-12-16), więc ściana z bramą stoi ok. 1,2 m za linią zabudowy.

**Wynik (2026-12-16):**
- Odległości wyliczone z rzutu zgadzają się z napisanymi na nim do 1 cm (5,025; 4,345; 4,77; 4,845; 5,065). Wymiar 4,10 jest przy jednym końcu ściany, a granica biegnie ukośnie: program podaje najmniejszą odległość, 4,05.
- Działka ma 616,9 m², zabudowa zajmuje 183,1 m² (29,7%), a ściana z bramą stoi 1,16 m za linią zabudowy. Wszystkie odległości są zachowane.
- Przesuwanie domu to przesuwanie granic w drugą stronę, więc nic w domu się nie zmienia. Azymut jednego boku ustawia północ.
- Parser czyta teraz nazwy warstw z polskimi literami (były zapisane szesnastkowo).
- Program nie sprawdza wyjątków z § 11, przepisów przeciwpożarowych ani innych ustaleń planu miejscowego.

Do decyzji: rzut podaje podłogę garażu i kotłowni na −0,15, a koniec podjazdu na −0,25 (spadek 2,5%). Program ma jedną wysokość podłogi na kondygnacji, więc pochylnia zaczyna się na poziomie parteru. Osobny poziom podłogi pomieszczenia nie wszedł do tego etapu.

## Etap 5. Jacuzzi, sauna i wyposażenie (zrobione)
- **Katalog** jak meble, w prawdziwych wymiarach, które można zmienić: jacuzzi (stojące i zagłębione w tarasie), sauna ogrodowa (beczka i domek), meble tarasowe, leżaki, parasol, grill i kuchnia ogrodowa, altana, wiata na samochód, domek narzędziowy, palenisko, huśtawka, piaskownica, śmietniki.
- Dopisany samochód, żeby sprawdzić, czy mieści się na podjeździe i w garażu.
- **Wolne miejsce:** po zaznaczeniu jacuzzi lub sauny widać pas potrzebny do obsługi.
- Duże rzeczy (sauna, wiata, domek) zatrzymują człowieka w spacerze i rzucają cień w godzinach słońca.

Gotowe, gdy: na tarasie domu testowego stoją jacuzzi, sauna i meble, a w spacerze da się między nimi przejść.

Zadania (stan i wykonawca według `docs/orkiestracja.md`):

| | Zadanie | Wykonawca | Pliki |
|---|---|---|---|
| [x] 5a | Katalog wyposażenia ogrodu i modele z brył, w tym samochód, z pasem obsługi | Gemini | `wwwroot/garden.js`, `tests/garden.test.mjs` |
| [x] 5b | Wyposażenie w danych, wstawianie z katalogu na teren i taras, przesuwanie, obrót, rozmiar, zapis. Zamiast osobnej listy `outdoor.items[]` rzeczy są meblami kondygnacji stojącej na terenie, a wysokość liczy `gardenBase` przy każdym rysowaniu | Claude | `app.js`, `index.html` |
| [x] 5c | Pas obsługi po zaznaczeniu, zatrzymywanie w spacerze, cień w godzinach słońca, przekroje (meble są w nich już wcześniej) | Claude | `app.js` |
| [x] 5d | Symbole na rzucie i wydruku (linie w metrach, jak `symbolLines` w `mep.js`) | Gemini | `wwwroot/garden.js`, `tests/garden.test.mjs` |
| [x] 5e | Sprawdzenie na domu testowym, dokumentacja | Claude | `docs/`, `CLAUDE.md` |

5d zaczyna się po przyjęciu 5a (te same pliki), 5c po 5b. Przy 5d poprawić też model sauny-beczki: z bliska wygląda jak stos desek, bo okrąg jest złożony z poziomych prostopadłościanów; bryły nie mogą być obrócone, więc lepiej więcej cieńszych pasów (około 14) i wyraźne ściany czołowe.

## Etap 6. Ogród i drzewa (zrobione)
- **Drzewa** liściaste, iglaste i owocowe, krzewy, trawy ozdobne i rabaty. Żywopłot jako linia z wysokością i szerokością.
- **Wielkość teraz i po latach:** każde drzewo ma wysokość przy sadzeniu i docelową, a suwak „wiek ogrodu” pokazuje stan pomiędzy. Wzrost jest orientacyjny.
- **Cień:** drzewa i żywopłoty wchodzą do godzin słońca w pokojach. Liściaste zimą przepuszczają większość światła. Godziny słońca da się też policzyć dla tarasu.
- **Płynność:** rośliny powtarzają ten sam kształt, więc rysują się jednym poleceniem na rodzaj. Pomiar w tych samych punktach co w poprzednim planie.

Gotowe, gdy: widać, o ile godzin mniej słońca ma salon po 15 latach z drzewem od strony ogrodu, a spacer po ogrodzie z 30 drzewami ma co najmniej 60 klatek na sekundę.

Zadania:

| | Zadanie | Wykonawca | Pliki |
|---|---|---|---|
| [x] 6a | Katalog roślin, wzrost z wiekiem, modele z brył (najwyżej 10 na roślinę), symbole na rzut, cień zimą | Gemini | `wwwroot/plants.js`, `tests/plants.test.mjs` |
| [x] 6b | Materiały roślin, przycisk „Rośliny”, suwak „Wiek ogrodu” (ustawienie widoku jak data słońca), wstawianie jak wyposażenie ogrodu, wydruk z symbolami | Claude | `app.js`, `index.html` |
| [x] 6c | Cień drzew w godzinach słońca, zimą liściaste przepuszczają część światła | Claude | `app.js` |
| [x] 6d | Płynność: pomiar przy 31 roślinach dał 118 klatek w 3D i 87 w spacerze, więc łączenie brył okazało się zbędne | Claude | `app.js` |
| [x] 6e | Sprawdzenie na domu testowym, dokumentacja | Claude | `docs/`, `CLAUDE.md` |

Żywopłot to odcinek o długości 2 m, który wydłuża się jak mebel; rysowanie żywopłotu łamaną zostaje na później.

## Etap 7. Ogrodzenie (zrobione)
- **Płot** jako linia z załamaniami: panele, sztachety, siatka, mur, podmurówka. Wysokość, kolor, rozstaw słupków.
- **Brama wjazdowa** przesuwna lub skrzydłowa i **furtka** wstawiane w płot, otwierane w spacerze jak drzwi. Dla bramy przesuwnej widać miejsce, które zajmuje po otwarciu.
- **Zestawienie:** metry płotu, liczba słupków, bram i furtek.

Gotowe, gdy: dom jest ogrodzony, brama i furtka otwierają się w spacerze, a długości zgadzają się z wymiarami na rzucie.

Zadania:

| | Zadanie | Wykonawca | Pliki |
|---|---|---|---|
| [x] 7a | Układ płotu (odcinki, słupki, otwory bram), bryły, skrzydła bram, symbole, zestawienie | Gemini | `wwwroot/fence.js`, `tests/fence.test.mjs` |
| [x] 7b | Płot w danych (`outdoor.areas`, rodzaj `FENCE`), rysowanie łamaną, płot po granicy działki, ustawienia na pasku opcji | Claude | `app.js`, `index.html` |
| [x] 7c | Bramy i furtki wstawiane w płot, otwierane w spacerze, płot zatrzymuje człowieka | Claude | `app.js` |
| [x] 7d | Wydruk, zestawienie, sprawdzenie na domu testowym, dokumentacja | Claude | `app.js`, `docs/`, `CLAUDE.md` |

## Etap 8. Instalacje na zewnątrz (zrobione)
- Punkty z istniejącego katalogu także na terenie: lampy ogrodowe i najazdowe, gniazda, kran, zasilanie jacuzzi, sauny, bramy i ładowarki samochodu.
- Lampy świecą w nocy z tym samym ograniczeniem liczby co w domu.
- Osobna pozycja „Na zewnątrz” w zestawieniu. To pomaga zaplanować przepusty i kable, zanim powstaną fundamenty.

Gotowe, gdy: jacuzzi, sauna i brama mają zasilanie na rzucie instalacji i w zestawieniu.

Zadania:

| | Zadanie | Wykonawca | Pliki |
|---|---|---|---|
| [x] 8a | Rodzaje punktów na terenie (lampy, gniazdo, kran, zasilania, ładowarka), bryły, symbole, grupa „Na zewnątrz” w zestawieniu | Gemini | `wwwroot/mep.js`, `tests/mep.test.mjs` |
| [x] 8b | Wstawianie na terenie (kondygnacja stojąca na terenie, wysokość z terenu i tarasu), bryły i światło lamp nocą, rzut instalacji | Claude | `app.js`, `index.html` |
| [x] 8c | Sprawdzenie: zasilanie jacuzzi, sauny i bramy na rzucie i w zestawieniu, dokumentacja | Claude | `docs/`, `CLAUDE.md` |

Przeniesione do etapu 9: długości kabli i przepustów oraz samoczynne zasilanie przy jacuzzi, saunie i bramie (na razie wstawiane ręcznie).

## Etap 9. Wydruk i sprawdzenie całości (zrobione)
- **Arkusz „Otoczenie domu”** w skali 1:100 i 1:200: obrys domu, nawierzchnie, taras, rośliny, płot, wymiary i legenda z powierzchniami.
- Testy automatyczne i przejście całości na domu z rzutów: zapis, wczytanie starego projektu, ponowny import, cofanie, słońce, przekrój, płynność na obu ekranach. Dokumentacja.

Zrobione przez Claude bez Gemini (limit Gemini wyczerpany). Arkusz „Otoczenie domu” jest w oknie wydruku, gdy projekt ma działkę, nawierzchnie, płot albo ogród. Sprawdzone na kopii domu testowego: wczytanie projektu sprzed etapów 6–8, dodanie ogrodu, płotu i zasilań, arkusz w 1:200, cofnięcie i ponowienie, zapis i ponowne wczytanie (płot, rośliny, wiek ogrodu i punkty na terenie zostają), godziny słońca, rysunek przekroju. Nie sprawdzone w tym etapie: ponowny import rzutów PDF (pokrywają go testy automatyczne) i płynność na drugim ekranie.

Zostaje na później: długości kabli i przepustów, samoczynne zasilanie przy jacuzzi, saunie i bramie, cień płotu w godzinach słońca, rysowanie żywopłotu łamaną.

## Dodatki po etapie 9 (zrobione)

- Żywopłot rysowany łamaną: każdy bok staje się osobnym odcinkiem, w narożnikach zachodzą na siebie.
- Płot rzuca cień w godzinach słońca; siatka nie.
- Brama wjazdowa, jacuzzi i sauna dostają punkt zasilania na terenie w tym samym kroku cofania.
- Kable i rury na zewnątrz: odległość od punktu do najbliższej ściany domu, długość z zapasem 1 m i ściana, przez którą wychodzą; w statystykach, w CSV i na rysunku instalacji.
- Mapa działki: zrzut z Geoportalu albo innej mapy pod działką, skala dwoma kliknięciami, obrót, przesunięcie; granice obrysowuje się na niej narzędziem „Granice”.

- Spadek terenu z rzędnych w punktach: przycisk „Rzędne” na karcie OTOCZENIE, punkty klikane na planie z wpisywaną wysokością. Teren rozpina się z trójkątów. Za spadkiem idą trawa, nawierzchnie, krawężniki, płot, ogród, punkty na terenie, spacer i linia terenu w przekroju; na planie i na arkuszu „Otoczenie domu” są warstwice i rzędne. Dom, cokół i tarasy stoją na najniższym miejscu terenu przy ścianach parteru.

Tarasy i pochylnie na spadku liczą się od terenu pod nimi: stopnie od terenu przed bokami ze stopniami, pochylnia od terenu na swoim dole, balustrada od najniższego narożnika tarasu bez stopni.

Ograniczenia spadku: stopnie na kilku bokach liczą się od najniższego z nich (na wyższym boku najniższy stopień chowa się w terenie); słońce nie liczy cienia samego terenu; zbocza nie da się rysować ani wygładzać, tylko wpisywać punkty.

## Kolejność
Teren jest pierwszy, bo od niego zależą wszystkie wysokości. Nawierzchnie są przed tarasem, bo taras używa tego samego rysowania. Wyposażenie stoi na tarasie, więc jest po nim. Instalacje są po wyposażeniu i bramie, bo je zasilają. Wydruk jest ostatni, bo obejmuje wszystko. Działka jest przed wyposażeniem, bo od granic zależy, gdzie może stanąć sauna i płot. Etapy 5, 6 i 7 nie zależą od siebie, więc można zmienić ich kolejność.

## Ryzyka
- **Płynność:** rośliny mogą ją najbardziej obciążyć. Jeśli etap 6 nie utrzyma 60 klatek, drzewa dostaną prostszy kształt z daleka.
- **Wysokość terenu:** prawdziwa wynika z mapy do celów projektowych. Do tego czasu wysokość cokołu jest założeniem i da się ją zmienić w jednym miejscu.
- **Przepisy:** progi spadku i balustrady to podpowiedzi, nie zastępują projektanta.

## Później, jeśli będzie potrzebne
Granice rysowane na podłożonej mapie, spadek terenu.
