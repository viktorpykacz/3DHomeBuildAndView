# 3DHomeBuildAndView 🏠📐

**3DHomeBuildAndView** to nowoczesne, hybrydowe środowisko desktopowe typu CAD / BIM do interaktywnego projektowania budynków, automatycznego importu i wektoryzacji rzutów architektonicznych (PDF Auto-BIM), modelowania ścian, stolarki otworowej, bram garażowych, instalacji MEP oraz wirtualnych spacerów w trybie pierwszoosobowym (FPP).

---

## 🚀 Główne Funkcjonalności

### 1. 📐 Inteligentny Import Rzutu PDF (Auto-BIM)
* **Uniwersalna klasyfikacja warstw CAD:** Automatyczne rozpoznawanie warstw ścian, okien, drzwi i bram garażowych bez nazw przypisanych do konkretnego rysunku (ogólne wzorce słów kluczowych, a w razie braku dopasowania analiza geometrii wektorów).
* **Rozpoznawanie ścian, słupów i otworów na podstawie symboli z rysunku:**
  * Łuk i skrzydło to drzwi, szyba w grubości ściany to okno, symbol skrzydła bez łuku to brama, niezależnie od szerokości otworu.
  * Ścianki działowe spoza warstwy ścian są odczytywane z obrysów pomieszczeń.
  * Słupem jest tylko element wolnostojący, np. filar tarasowy.
  * Wymiary stolarki pochodzą z opisów na rysunku, także narysowanych kreskami.
* **Import na wybrane piętro:** rzut kolejnej kondygnacji jest automatycznie wyrównywany do ścian piętra niżej, z możliwością ręcznej korekty.
* **Lista otworów w oknie importu:** typ, wysokość i parapet można poprawić przed wygenerowaniem modelu. Otwory niepewne są oznaczone na czerwono.
* **Poddasze z rzutu:** okna dachowe i kolankowe są odczytywane z opisów (np. „78x140”) i wstawiają się same, gdy powstanie nad nimi dach. Opis „(132)240” daje okno ścięte równolegle do połaci.
* **Automatyczne wykrywanie skali i kalibracja:** Odczyt skali z planu (np. `1:100`, `1:50`) wraz z przeliczaniem jednostek CAD na metry oraz podglądem wymiarów gabarytowych budynku.
* **Interaktywny podgląd geometrii CAD:** Modalne okno podglądu z płynnym powiększaniem (Zoom kółkiem myszy), przesuwaniem (Pan), dopasowaniem do budynku / arkusza, celownikiem współrzędnych oraz kolorystycznym rozróżnieniem elementów:
  * 🟩 **Ściany** (`#40c057`)
  * 🟨 **Słupy** (`#fcc419`)
  * 🟦 **Okna** (`#22b8cf`)
  * 🟧 **Drzwi** (`#fd7e14`)
  * 🟪 **Bramy garażowe** (`#cc5de8` / `#e599f7`)

### 2. 🧱 Modelowanie Ścian i Konstrukcji
* **Ściany 2D/3D z dynamicznymi narożnikami:** Ściany prostopadłe z 1D corner snapping (kąty proste 0% tiltu).
* **Interaktywna zmiana długości ścian:** Chwytanie uchwytów na końcach ściany z podglądem w czasie rzeczywistym i aktualizacją pozycji otworów stolarki.
* **Kondygnacje:** dowolna liczba pięter (także piwnica) z własną nazwą, poziomem i wysokością; nowe piętro może przejąć ściany zewnętrzne z najwyższego. Strop ma kształt obrysu ścian, a narzędzie „Otwór w stropie” wycina w nim miejsce na schody lub pustkę nad salonem.
* **Dach:** dwuspadowy, kopertowy, naczółkowy, wielospadowy albo płaski, z własnym kątem, poziomem, okapem i grubością. Stykające się dachy łączą się same, a ściany ostatniego piętra dochodzą do połaci.
* **Okna dachowe i lukarny:** wstawiane kliknięciem w połać, z podglądem miejsca, przesuwaniem i edycją wymiarów. Lukarna z daszkiem płaskim lub dwuspadowym może stać na ścianie zewnętrznej albo być cofnięta.
* **Okno HS:** dwuskrzydłowe okno przesuwne z jednym skrzydłem stałym (typ „Przesuwne HS (jedno stałe)”); ruchome skrzydło, lewe albo prawe od środka, wybiera się we *Właściwościach* albo przyciskiem *Odwróć*, a pokazują je rzut, wydruk i zestawienie stolarki.
* **Okno kolankowe:** okno w ścianie pod okapem połączone z oknem w połaci nad nim (opcja „Kolankowe” w pasku stolarki).
* **Balkony i tarasy:** płyta wskazywana dwoma narożnikami, balustrada z prętów lub szklana tylko tam, gdzie nie ma ściany. Okna od podłogi przy balkonie stają się drzwiami balkonowymi, przez które można wyjść w trybie spaceru.
* **Okna pod skosem:** przyjmują kształt trapezu lub trójkąta; opcja „Do dachu” prowadzi przeszklenie aż pod kalenicę.
* **Pomieszczenia:** nazwy, numery i powierzchnie odczytane z rzutu PDF, a w domu rysowanym ręcznie wyliczone ze ścian. Widać je na planie, a listę z możliwością zmiany nazw otwiera przycisk *Pomieszczenia* na karcie *Wnętrza & Meble*. W polu *Podłoga (m)* można tam obniżyć podłogę pokoju zamkniętego ścianami, na przykład garażu na −0,15: brama, meble, instalacje, spacer, rysunki i obliczenia idą za nią.
* **Dziennik budowy:** wpisy z datą, rodzajem (postęp, usterka, odbiór, dostawa, notatka), opisem i zdjęciami, przypięte do pomieszczenia; filtr, otwarte usterki, znaczniki na rzucie i przejście do miejsca.
* **Warianty:** kilka wersji domu w jednym pliku (np. kuchnia otwarta / zamknięta), przełączanie z listy i porównanie powierzchni, dachu, okien i drzwi (karta *Projekt*).
* **Kontrola projektu:** doświetlenie pokoi (okna co najmniej 1:8 podłogi), wysokość pomieszczeń, szerokość drzwi, meble w polu otwierania drzwi, miejsce przed frontami szaf i szafek, meble zasłaniające okna i trójkąt roboczy kuchni; znaczniki na rzucie i przejście do miejsca (przycisk *Kontrola* obok statystyk).
* **Statystyki:** powierzchnie, ściany nośne i działowe, dach, okna i drzwi dla całego domu, piętra i pokoju (karta *Projekt*). Kliknięcie pokoju pokazuje go na planie, a wynik można zapisać do pliku CSV dla Excela.
* **Przekrój pionowy:** linia cięcia narysowana na planie pokazuje dom z boku, z wypełnionymi ścianami, stropami, schodami i dachem, poziomami, wysokością pomieszczeń i linią 1,90 m pod skosem. Linię przesuwa się suwakiem, a miarka i linie wymiarowe działają też w przekroju.
* **Materiały i kolory:** tynk, farba, deski, panele, płytki, beton, marmur, lastryko, mikrocement, cegła, wykładzina, dachówka i blacha we wzorach o prawdziwych wymiarach i w dowolnym kolorze. Narzędzie „Maluj” (karta WNĘTRZA & MEBLE) zmienia jedną stronę ściany, prostokąt na ścianie, cały pokój, elewację piętra albo cały dom. Okno „Materiały” pokazuje wszystkie ustawienia naraz, a powierzchnie każdego materiału są w „Statystykach” i w CSV.
* **Wyposażenie ogrodu:** jacuzzi (stojące i zagłębione w tarasie), sauny, meble ogrodowe, parasol, palenisko, grill i kuchnia, altana, wiata, domek narzędziowy, huśtawka, piaskownica, kosze i samochód, w zmienianych wymiarach (karta *Otoczenie*). Stają na terenie albo tarasie; po zaznaczeniu widać pas potrzebny do obsługi, duże rzeczy zatrzymują w spacerze i rzucają cień, a na wydruku mają własne symbole.
* **Ogród:** drzewa liściaste, iglaste i owocowe, krzewy, trawy i żywopłoty z katalogu (karta *Otoczenie*). Suwak „Wiek” pokazuje rośliny przy sadzeniu i po latach (wzrost orientacyjny); drzewa zacieniają okna w godzinach słońca, a liściaste zimą przepuszczają światło.
* **Instalacje na zewnątrz:** lampy ogrodowe i najazdowe, słupek z gniazdem, kran, zasilanie jacuzzi, sauny i napędu bramy oraz ładowarka samochodu, stawiane na terenie; w zestawieniu w grupie „Na zewnątrz” z odległością od domu.
* **Oświetlenie elewacji:** kinkiety w dół i góra-dół, reflektory w gruncie i na drzewo, słupki, oczka w podbitce, linie LED pod okapem, przy cokole i stopniach oraz podświetlony numer domu. Po zmroku na ścianach widać smugi światła, a *Wieczór* ustawia porę po zachodzie, zapala lampy na zewnątrz i przyciemnia wnętrza. Czujnik zmierzchu włącza oświetlenie zewnętrzne dopiero po zachodzie.
* **Szacunek luksów:** *Statystyki* podają dla każdego pokoju przybliżone natężenie światła z lamp, zwykłą wartość i brakujące lumeny, a *Kontrola* wskazuje pokoje bez lamp i zbyt ciemne. To podpowiedź, nie projekt oświetlenia.
* **Ogrodzenie:** płot z paneli, sztachet, siatki albo mur, rysowany łamaną albo stawiany po granicach działki („Płot po granicach”), z bramą skrzydłową, przesuwną i furtką, które otwierają się w spacerze. Metry płotu, słupki, bramy i furtki są w zestawieniu materiałów.
* **Spadek terenu:** rzędne wpisywane w punktach na planie; trawa, nawierzchnie, płot, ogród i spacer idą po terenie, stopnie tarasu i pochylnia schodzą do terenu pod nimi, a plan i arkusz otoczenia pokazują warstwice.
* **Mapa działki:** zrzut z Geoportalu albo innej mapy podłożony pod działkę, ze skalą ustawianą dwoma kliknięciami na podziałce; granice obrysowuje się na nim.
* **Kable na zewnątrz:** długości od punktów w ogrodzie do domu i ściany, przez które wychodzą; zasilanie bramy, jacuzzi i sauny wstawia się samo.
* **Arkusz „Otoczenie domu”:** obrys domu, nawierzchnie, taras, ogród, płot i granice działki w skali (np. 1:200) z legendą: powierzchnia działki, zabudowa, nawierzchnie utwardzone, teren biologicznie czynny, długość ogrodzenia i liczba roślin.
* **Wydruk do PDF:** rzut piętra, instalacje z legendą, przekrój i cztery elewacje (kreska na jasnych kolorach wykończeń, z linią terenu i rzędnymi, nazwane stronami świata, gdy ustawiona jest północ) jako rysunek w skali 1:50, 1:100 albo 1:200 na kartce A4 lub A3, z wymiarami, tabelką i podziałką. Arkusz „Widoki 3D” ma cztery wyrenderowane widoki domu z narożników, w słońcu z wybranej daty i godziny. Kilka rysunków trafia do jednego pliku. „Wydruk PDF” jest w menu *Plik*. Drukując plik, trzeba wybrać „Rozmiar rzeczywisty” (100%), inaczej drukarka zmieni skalę.
* **Więźba, fundamenty i nadproża:** orientacyjny układ i zestawienie drewna, łat i pokrycia, ławy i ściany fundamentowe oraz nadproża, w statystykach i na wydruku. To szacunek ilości, nie projekt konstrukcji.
* **Słupy i podpory architektoniczne:** Obiekty słupów o definiowalnej szerokości, głębokości i wysokości z oznaczeniem przekątnym 'X' na rzucie.
* **Podkład SVG z rzutu:** Skalowany wektorowy podkład rysunku podłogi idealnie zgrany ze środkiem ciężkości budynku.

### 3. 🚪 Stolarka Otworowa i Bramy Garażowe
* **Bramy garażowe segmentowe (`GARAGE_DOOR`):**
  * Generowanie realistycznego modelu 3D z 4 przetłaczanymi segmentami, fugami cieniowymi, uszczelką dolną, uchwytem inox oraz **prowadnicami sufitowymi** wchodzącymi w głąb pomieszczenia.
  * Opcje wykończenia: Antracyt (RAL 7016), Biały, Złoty dąb, Czarny.
  * Dedykowane narzędzie na wstążce oraz skrót szybkiego wyboru.
* **Okna i drzwi:** Automatyczne wycinanie otworów w ścianach, parapety, interaktywne skrzydła drzwiowe otwierane w spacerze FPP.

### 4. ⚡ Instalacje
* **Punkty:** prąd (gniazda, włączniki, lampy, rozdzielnice, falownik, magazyn energii), internet i kamery, woda, kanalizacja, ogrzewanie, wentylacja, gaz, klimatyzacja oraz kino i dźwięk. Stawia się je na ścianie, suficie, podłodze albo terenie; trzymają się ściany, gdy ta się przesunie.
* **Podłogówka:** pole rysowane dwoma narożnikami, samo kończy się na ścianach pokoju i podaje powierzchnię.
* **Warstwy na planie:** każda instalacja ma własny kolor i symbole, włączane osobno.
* **Zestawienie:** w „Statystykach” liczba punktów na kondygnację oraz lista według pokoju z wysokością i odległością od narożnika, także w CSV.
* **Gniazda i włączniki:** cztery serie, siedem kolorów klawiszy i ramek (*Wygląd…* dla punktu, całej ramki, pokoju albo domu). Punkt postawiony obok istniejącego dosuwa się do wspólnej ramki (Shift wyłącza). Są też gniazdo z USB, włącznik krzyżowy, ściemniacz, sterownik rolet, czujnik ruchu i termostat; liczba ramek i wkładów do kupienia jest w *Statystykach* i CSV.
* **Łączenie lamp:** *Łącz obwód* łączy włącznik z lampami, działa w spacerze. Włącznik podwójny ma dwa osobne klawisze.
* **Oprawy i światło:** plafon, lampy wiszące (pojedyncza, belka, grupa kloszy, żyrandol), oczko, tuba, szyna z reflektorami, profil i taśma LED, kinkiety, lampa nad lustrem i oprawa schodowa. Okno *Oprawa…* ustawia barwę (2700–5000 K), jasność, ściemnienie, kolor obudowy, zwis i kąt świecenia; pod oprawami kierunkowymi widać w spacerze plamy światła. *Oczka w siatce…* rozstawia je równo w pokoju, a *Sceny światła* zapamiętują, które lampy są zapalone i jak jasno. Lampa podłogowa i stołowa z katalogu też świecą.
* **Obwody i przewody:** podział na obwody, rozdzielnica ze schematem, trasy i długości przewodów, z możliwością zmiany obwodu punktu.
* **Rury i kanały:** samoczynne trasy wody, kanalizacji, ogrzewania, wentylacji, klimatyzacji i gazu w 3D i na rzucie (*Rury i kanały*), poprawiane narzędziem *Punkt trasy*; przyłącza, bilans powietrza rekuperacji, dobór klimatyzatorów, kotłownia ze schematem, kino domowe z układem głośników.
* **Koordynacja:** zderzenia tras i przepusty przez ściany, stropy i fundament; komplet arkuszy instalacji w wydruku PDF.
* **Fotowoltaika i energia:** panele na połaciach, roczny bilans produkcji i zużycia, magazyn energii (*Energia* na karcie *Projekt*).
* Trasy, dobory i kontrole są orientacyjne i nie zastępują projektu instalacji.

### 5. 🛋️ Wyposażenie i Meble Parametryczne
* **Katalog mebli:** 73 modele z podglądem (kuchnia, salon, sypialnia, przechowywanie, łazienka, tekstylia i dekoracje), każdy dopasowuje się do wpisanego wymiaru.
* **Meble z rzutu architekta:** import PDF rozpoznaje szafy, łóżka, stoły, biurka, blaty, AGD i sanitariaty, a potem stawia je w narysowanym miejscu i wymiarze. Wysokości są typowe, bo rzut ich nie podaje. Rodzaj można zmienić lub pominąć przed wczytaniem.
* Wbudowany katalog szafek kuchennych, blatów dębowych, sof i sprzętów AGD z automatycznym przyciąganiem do lica ściany (Wall Snapping) i strefami kolizji.
* Możliwość importu własnych modeli 3D w formacie `.gltf` / `.glb` (model jest dostępny do zamknięcia aplikacji — plik projektu JSON nie zawiera jego geometrii).

### 6. 🚶 Wirtualny Spacer Pierwszoosobowy (FPP Walkthrough)
* **Ściany zatrzymują:** przechodzi się przez otwarte drzwi, bramę i przesuwne przeszklenie tarasu. Meble nie blokują drogi.
* Płynna eksploracja wnętrza (sterowanie WASD + Mysz, Shift = bieg).
* Otwieranie drzwi, bram, szafek i szaf oraz włączanie światła (klawisz E lub LPM).
* Symulacja oświetlenia dziennego w zależności od pory dnia (suwak `00:00 - 24:00`): w dzień wnętrza są jasne, w nocy rozświetlają je lampy sterowane włącznikami.

### 7. 🖥️ Interfejs Użytkownika (CAD Style)
* **Wstążka (Ribbon UI):** Pogrupowane zakładki (*Architektura*, *Wnętrza & Meble*, *Instalacje*, *Otoczenie*, *Projekt*, *Widok & Światło*, *Modyfikuj*); „Wybierz” jest na każdej.
* **Karta „Modyfikuj”:** przesuwanie, usuwanie, kopiowanie, lustra, obrót, szyk, wyrównanie oraz podział, przycięcie i odsunięcie ścian. Polecenia, które nie działają dla zaznaczenia, są wyszarzone, a dymek mówi dlaczego. Na końcu karty są polecenia zaznaczonego elementu (np. okno, drzwi i malowanie przy ścianie, bramy przy płocie). Karta otwiera się sama po zaznaczeniu i wraca po odznaczeniu; wyłącza się to w menu „Plik”.
* **Menu „Plik”:** nowy projekt, otwieranie, ostatnio używane, zapis, kopie zapasowe, wydruk PDF, eksport, motyw (jasny, ciemny albo taki jak w Windows) i folder z logami w jednym miejscu.
* **Lewa kolumna:** panel *Właściwości* z polami zaznaczonego elementu albo narzędzia i *Przeglądarka projektu* z kondygnacjami, widokami, przekrojami, arkuszami i zestawieniami.
* **Karty widoków:** każdy otwarty rzut, przekrój i widok 3D ma kartę nad rysunkiem i pamięta swój kadr.
* **Pasek widoku (lewy dolny róg rysunku):** widok 3D / rzut 2D / elewacja ściany / przekrój, dopasowanie kadru oraz listy *Widoczność*, *Słońce* i *Jakość*.
* **Kostka widoku:** kliknięcie ściany, krawędzi albo narożnika ustawia kamerę; pierścień pokazuje północ.
* **Przełącznik PROJEKT | SPACER** na górnym pasku.
* **Ochrona projektu:** nazwa projektu na górnym pasku, gwiazdka przy niezapisanych zmianach i pytanie o zapis przed nowym projektem, wczytaniem innego lub zamknięciem programu.
* **Autozapis i kopie:** po awarii program proponuje odzyskanie projektu sprzed kilkunastu sekund. Przed nadpisaniem pliku odkłada poprzednią wersję, po 10 ostatnich (menu *Plik*, *Kopie zapasowe*).
* **Wymiary:** miarka na rzucie, w 3D i w widoku ściany, linie wymiarowe zapisywane w projekcie oraz szerokość i długość pokoju w świetle ścian (karta *Widok & Światło*).
* **Teren i cokół:** wysokość parteru nad terenem, cokół z własnym materiałem, trawa i niebo w 3D i w spacerze, linia terenu na przekroju (karta *Otoczenie*).
* **Nawierzchnie:** podjazd, ścieżki, trawniki i opaska wokół domu z kostki, płyt, kamienia, żwiru, desek, trawy albo kory, z krawężnikiem, w zestawieniu z podziałem na utwardzone i zielone (karta *Otoczenie*).
* **Taras i wejścia:** taras na wybranej wysokości ze stopniami, schody przy drzwiach, pochylnia do garażu ze spadkiem w procentach, balustrady, pergola i zadaszenie, z ostrzeżeniami o wymiarach z warunków technicznych.
* **Działka:** granice i linia zabudowy wczytane z rzutu PDF albo narysowane, odległości domu od każdego boku z ostrzeżeniami według § 11 warunków technicznych, procent zabudowy i zieleni, przesuwanie domu na działce.
* **Słońce:** położenie słońca dla miejsca, daty i godziny, wschód i zachód, kompas z prawdziwą północą oraz godziny, w których słońce wpada do każdego pokoju (karta *Widok & Światło*).
* **Jakość obrazu:** automatyczna, wysoka lub szybka, z licznikiem klatek (karta *Widok & Światło*). Automatyczna obniża rozdzielczość tylko w ruchu i tylko wtedy, gdy brakuje płynności.
* **Schody i balustrady:** schody proste, dwubiegowe, w kształcie L (zabiegowe albo ze spocznikiem) i kręcone, pełne albo ażurowe, rysowane ręcznie albo odczytane z rzutu PDF, z otworem w stropie, który powstaje sam; balustrada po bokach wolnych od ścian i wokół otworów w stropie (antresola).
* **Kreator szaf (karta *Wnętrza i meble*, przycisk *Szafki*, *Szafa*):** kliknij na ścianie początek i koniec albo wpisz długość. W jednym oknie ustawisz wymiary, kolumny co do centymetra, wnętrze (drążki, półki, szuflady, kosze, wieszak na spodnie), drzwi przesuwne lub uchylne, lustro i kolory. Drzwi i szuflady otwierają się w oknie, w 3D i w spacerze (E). *Urządź szafę* zmienia stojącą szafę, także odczytaną z rzutu.
* **Szafa i garderoba pod skosem:** góra szafy idzie po dachu. Gdy dach opada wzdłuż szafy, przegroda staje w miejscu załamania, drzwi pod skosem mają ukośny brzeg, a przesuwne jeżdżą tylko przed częścią pełnej wysokości. Gdy opada do tyłu, front jest prosty, a boki mają ścięty tylny róg. W garderobie L i U każda ściana ma własny kształt. W oknie wybierasz górę *Po skosie* albo *Równą* i luz od skosu. Lista dla stolarza podaje ścięte płyty z drugim bokiem i kątem, a karty mają ich rysunki. Sprawdzenie projektu ostrzega, gdy mebel zasłania okno dachowe.
* **Zabudowa przedpokoju i garderoba (przycisk *Szafki*):** *Zabudowa przedpokoju* łączy szafy z drzwiami i otwartą część z siedziskiem, wieszakami i miejscem na buty (półki albo szafka uchylna). *Garderoba* bez drzwi staje przy jednej, dwóch (L) lub trzech (U) ścianach; drugi punkt można kliknąć na sąsiedniej ścianie, a wszystkie ściany ustawia się w jednym oknie. Program zostawia dojście do narożnika i ostrzega, gdy szuflada uderzyłaby w sąsiednią ścianę garderoby.
* **Szafka pod umywalkę (przycisk *Szafki*):** jedna lub dwie umywalki (wpuszczane, nablatowe, meblowe), bateria stojąca albo ścienna, szafka wisząca albo na cokole i opcjonalny słupek obok. Szuflady same dostają wycięcie na syfon, a program dodaje brakujące punkty wody i odpływu na ścianie za szafką. *Urządź szafkę* otwiera to samo okno dla stojącej szafki, także wczytanej z rzutu.
* **Tekstylia i dekoracje:** zasłony, rolety i żaluzje dopasowujące się do okna, dywany, rośliny w donicach, telewizor na ścianie, obraz, lustro, lampa podłogowa.
* **Import DXF:** rysunek DXF (tekstowy) wczytuje się jak PDF: przez okno Auto-BIM z wyborem warstw ścian, okien i drzwi, jako podkład i źródło rozpoznawania.
* **Eksport:** rzut aktywnej kondygnacji do DXF (milimetry, warstwy ściany, stolarka, meble, wymiary, opisy), cały dom do GLB albo OBJ z MTL, a do oglądania w AR na iPhonie do USDZ (menu *Plik*).
* **Przegrody i straty ciepła:** typy ścian, dachu i podłogi na gruncie z warstwami, współczynnik U porównany z warunkami technicznymi 2021, orientacyjne straty ciepła pokoi i domu (okno Statystyki).
* **Zestawienia na wydruku:** symbole stolarki na rzucie (O1, D1, B1) z tabelą wymiarów i liczby sztuk, karta wykończeń pomieszczeń, numeracja arkuszy w jednym PDF.
* **Widoki i zrzuty:** zapisane widoki kamery (3D i miejsca w spacerze) w projekcie, zrzut w wysokiej jakości do PNG (Full HD, 2560×1440, 4K) z wygładzonymi krawędziami i dokładniejszymi cieniami, panorama 360° i nagranie przelotu wokół domu albo przez zapisane miejsca (MP4).
* **Arkusze pokoi:** „Ściany: pokój” pokazuje każdą ścianę pokoju od środka w skali 1:50 (długie ściany 1:100): okna i drzwi, płytki, listwy, meble, gniazda i przyłącza z wysokością i odległością od narożnika; pod pustką w stropie także ściany piętra wyżej. „Rzut posadzek” pokazuje materiały, wzór i kierunek układania, punkt startu płytek z wymiarami i powierzchnie. Oba są w oknie wydruku i w przeglądarce projektu.
* **Kolory i materiały mebli:** po zaznaczeniu mebla wybierasz w panelu „Właściwości” osobno obicie, nogi, blat czy fronty: gładki kolor, tkaninę, boucle, welur, sztruks, skórę, drewno, kamień albo własny materiał. Na obrazy i dywany możesz wgrać własny plik PNG lub JPG. Jednym przyciskiem nadasz ten sam wygląd takim samym meblom na piętrze.
* **Podłogi z kilku materiałów (karta *Wnętrza i meble*, lista *Wykończenie*):** *Pole podłogi z innego materiału* rysujesz dwoma narożnikami, np. płytki przy wejściu na podłodze z desek; pole przyciąga do ścian, a na granicy materiałów jest listwa (stalowa, mosiężna, czarna albo bez). Deski układasz przesunięte, w jodełkę klasyczną albo francuską. Powierzchnie i metry listew są w statystykach, CSV i na arkuszu „Rzut posadzek”.
* **Karta pokoju (okno *Wydruk do PDF*):** jeden arkusz na pokój z obrazem 3D wnętrza, próbkami materiałów z powierzchniami, meblami i ich kolorami oraz lampami. Obraz bierze zapisany widok ze spaceru w tym pokoju, a bez niego miejsce, z którego widać najwięcej.
* **Lista zakupów (karta *Projekt*, przycisk *Zakupy*):** *Pobierz z projektu* wpisuje materiały (płytki w paczkach), osprzęt, lampy, meble i AGD, a własne pozycje dodajesz ręcznie. Każda ma stan (do kupienia, zamówione, jest na miejscu), sklep, link i uwagi; ponowne pobranie poprawia ilości rzeczy, które czekają na zakup, i oznacza to, co zmieniło się po zamówieniu. Listę zapiszesz do CSV albo PDF.
* **Zestawy kolorów pokoju (ta sama lista):** osiem gotowych zestawów ścian i podłogi dla jednego pokoju albo piętra, na życzenie także z kolorem tkanin i metalu mebli.
* **Listwy i sufity:** z listy *Wykończenie* na karcie Wnętrza wybierasz listwę podłogową, sufitową, boazerię albo ramki sztukaterii, ustawiasz wysokość i kolor w panelu „Właściwości” i klikasz ściany (Shift: cały pokój). Każdy z tych elementów da się zaznaczyć, zmienić, usunąć i przenieść na cały pokój albo dom. Obniżenie sufitu wskazujesz tak samo: cały pokój, pas przy ścianie albo prostokąt, z taśmą LED na krawędzi; taśma może też świecić osobno przy ścianie. Poza spacerem sufity widać jako półprzezroczysty podgląd (przełącznik „Sufity podwieszane” w „Widoczność”). Belki sufitowe wstawiasz kliknięciem w pokój. Pole obniżeń i długość taśm LED są w statystykach i CSV, a na wydruku arkusze „Rzut sufitu” i „Sufity i boazeria”.
* **Elewacja:** okładziny z bryłą (lamele elewacyjne, blacha na rąbek, płyty z fugami, pionowo lub poziomo) nakładane narzędziem „Maluj” albo jako materiał elewacji, z wyciętymi otworami i m² w zestawieniu; „Detale elewacji”: parapety zewnętrzne, opaski okienne, rolety w kasetach.
* **Dachy:** dwuspadowy, kopertowy, naczółkowy, płaski i wielospadowy liczony jednym kliknięciem z obrysu ścian (L, T, U: kalenice i kosze same); komin z czapą (sam wycina otwór w dachu, czapa 60 cm nad najwyższym punktem), rynny i rury spustowe dorysowane wzdłuż okapów.
* **Płytki w pomieszczeniu (karta *Wnętrza i meble*, przycisk *Płytki*):** wybierz płytkę (także własną), rozmiar i kolor, kliknij ścianę albo podłogę, a po wyborze „cały pokój” podłoga i wszystkie ściany do podanej wysokości dostają płytki w jednym kroku. Układ (prosto, cegiełka 1/2, przesunięcie 1/3, jodełka), szerokość i kolor fugi; zestawienie materiałów podaje liczbę płytek i paczek z zapasem. W katalogu łazienki: brodzik, kabina walk-in, kabina z drzwiami przesuwnymi, odpływ liniowy, zabudowa stelaża WC, wnęka.
* **Własne materiały ze sklepu (karta *Wnętrza i meble*, przycisk *Własne materiały*):** wklej zrzut strony produktu (Ctrl+V); program sam zaznacza zdjęcie, odczytuje tekst wbudowanym OCR Windows (nazwa, wymiar, kod lub EAN) i robi z wycinka teksturę w prawdziwej skali, z fugą. Materiał trafia do biblioteki wspólnej dla projektów i jest dostępny w oknie Materiały, w „Maluj” i w kolorach frontów kuchni; projekt zapisuje kopię użytych materiałów.
* **Kreator kuchni (karta *Wnętrza i meble*, przycisk *Kuchnia*, *Zabudowa przy ścianie*):** kliknij początek i koniec ciągu na ścianie (początek łapie krawędzie okien i drzwi, narożniki i boki mebli, a długość można wpisać z klawiatury), a od razu otworzy się okno „Kuchnia” z gotową propozycją. Program dobiera szerokości szafek, blendy i blat, a szafki wiszące omijają okna i drzwi. Drugie kliknięcie na sąsiedniej ścianie daje kuchnię w kształcie L, a w oknie można ją zmienić na U albo na jedną ścianę. Gdy coś się nie mieści, okno mówi, czego brakuje, i pokazuje najbliższy układ, który się mieści. Do projektu kuchnia trafia dopiero po *Wstaw kuchnię*.
* **Wyspa (przycisk *Kuchnia*, *Wyspa*):** kliknij początek i koniec wyspy albo wpisz długość; podgląd pokazuje przejście do szafek lub ściany (na czerwono poniżej 90 cm), a R przekłada fronty na drugą stronę. W tym samym oknie ustawisz długość, przejście, płytę, piekarnik albo zlew, wysunięcie blatu i hokery. Wyspa przejmuje wygląd kuchni obok, a jej zmiana lub usunięcie nie rusza szafek przy ścianach.
* **Okno „Kuchnia” (przy tworzeniu kuchni albo zaznacz szafkę i kliknij *Kuchnia*):** widok ściany z wymiarami, podgląd 3D i trzy zakładki. *Układ*: kształt, długości ścian, zlew, płyta, zmywarka, słupki i szafki wiszące. *Szafka*: szerokości, dodawanie, usuwanie, przestawianie, dzielenie i łączenie szafek bez dziur i nakładania (sąsiednie szafki, blenda, blat i fartuch dopasowują się same) oraz wnętrze szafki. *Wygląd*: fronty, korpusy, blat, cokół, uchwyty, LED, boki, listwa przyblatowa i fartuch całej kuchni. Działa też z kuchnią wczytaną z rzutu (*Ułóż od nowa* układa ją jak nową).
* **Słupki, sprzęt i wykończenia kuchni:** słupek z piekarnikiem i mikrofalówką, spiżarka, szafka gospodarcza, piekarnik pod płytą, pralka za drzwiami, okap w szafce, zmywarka 45 lub 60 cm, narożna szafka wisząca z półkami i drugi rząd do sufitu; blat 2–6 cm (także drewno klejone, granit, konglomerat i spiek), zlew podwieszany, boki w kolorze frontów i listwa LED. Wybór jest w kreatorze i w oknie „Kuchnia”; piekarnik, mikrofalówka, pralka i okap trafiają do obwodów.
* **Wnętrza szafek kuchennych (zaznacz szafkę, przycisk *Urządź szafkę*):** podział frontu na szuflady o dowolnej wysokości, drzwiczki pojedyncze i podwójne, fronty do góry, witryny i szafki bez frontu; w środku półki, szuflady za drzwiczkami, ukryta szuflada w szufladzie, wkłady, cargo, kosze na odpady, karuzela i wysuw narożny; gotowe zestawy i podgląd 3D. Szuflady i drzwiczki otwierają się w podglądzie, w widoku 3D (*Otwieraj fronty*) i w spacerze (klawisz E).
* **Kuchnia dla stolarza (zaznacz szafkę, przycisk *Dla stolarza*, albo *Zestawienia* w przeglądarce projektu):** sprawdzenie kuchni (fronty i szuflady zderzające się w narożniku lub ze ścianą, okap za nisko nad płytą, przejście przy otwartej zmywarce, gniazda i woda względem szafek), ponumerowane szafki, lista formatek z oklejaniem, lista okuć, blaty z wycięciami i karta każdej szafki; zapis do CSV i arkusze PDF. Wymiary szuflad i okucia potwierdza stolarz.
* **Szafy i łazienka dla stolarza (ten sam przycisk, zakładka *Szafy i łazienka*):** ten sam komplet dla szaf, zabudowy przedpokoju, garderoby, szafki pod umywalkę i słupka: numery, formatki, okucia, blat z otworami na umywalkę i baterię, karty, CSV i PDF. Program sprawdza też, czy drzwi, szuflady, kosze i klapy nie uderzą w ścianę, mebel albo otwartą szafkę obok.
* **Edycja precyzyjna (karta *Modyfikuj*):** lustro zaznaczenia (drzwi otwierają się na odbitą stronę), obrót o wpisany kąt, szyk kopii co odstęp, wyrównanie do krawędzi lub środka i rozłożenie co równy odstęp, notatki tekstowe na planie drukowane z rzutem.
* **Zaznaczanie wielu elementów:** Ctrl/Shift+klik, Ctrl+A i prostokąt na rzucie; grupę można usunąć, przesunąć, obrócić, skopiować na inne piętro i powielić, a pasek opcji pokazuje, co jest zaznaczone, z przyciskami ujmującymi dany rodzaj.
* **Ukrywanie na ekranie:** H chowa zaznaczone elementy, Shift+H zostawia tylko zaznaczone, Alt+H pokazuje wszystko (także lista „Ukryj” na pasku widoku i menu pod prawym przyciskiem). Projekt, zestawienia, wydruki i spacer mają zawsze cały dom.
* **Pełny system Undo/Redo:** Historia poleceń z obsługą skrótów `Ctrl+Z` i `Ctrl+Y`.

---

## 🛠️ Stos Technologiczny i Architektura

Projekt składa się z dwóch zsynchronizowanych warstw:

```
┌────────────────────────────────────────────────────────┐
│             Desktop Host (C# / .NET 9 WPF)             │
│  - MainWindow.xaml / MainWindow.xaml.cs                │
│  - Microsoft.Web.WebView2 (Chromium Embedded)          │
│  - PdfCadParser.cs, DxfParser.cs (odczyt rysunków)     │
└──────────────────────────┬─────────────────────────────┘
                           │ Asynchroniczny JSON IPC
┌──────────────────────────┴─────────────────────────────┐
│          Web CAD Engine (HTML5 / Three.js / JS)        │
│  - wwwroot/index.html (Ribbon UI, Canvas, HUD)         │
│  - wwwroot/app.js (Silnik renderujący, fizyka, raycast)│
│  - wwwroot/*.js (czyste moduły: geometria, obliczenia) │
│  - Three.js r160 (PBR Materials, Cienie, Oświetlenie)  │
└────────────────────────────────────────────────────────┘
```

Dodatkowo w katalogu `Assets/_Project` znajduje się prototyp Unity (solvery topologii ścian i algorytmy siatek). Służy jako wzorzec algorytmiczny i nie jest częścią aplikacji desktopowej; opisuje go [SYSTEM_DESIGN_DOCUMENT.md](SYSTEM_DESIGN_DOCUMENT.md).

---

## 📦 Wymagania Systemowe

* **System operacyjny:** Windows 10 lub Windows 11 (64-bit)
* **Środowisko:** [.NET 9.0 SDK](https://dotnet.microsoft.com/download/dotnet/9.0)
* **Składnik systemu:** [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/en-us/microsoft-edge/webview2/) (zazwyczaj zainstalowany fabrycznie w Windows 10/11)

---

## 🏃 Uruchomienie i Kompilacja

### Szybkie uruchomienie:
Skrypt w głównym katalogu projektu zamyka działającą instancję, kompiluje aplikację (wymaga .NET SDK) i ją uruchamia:
```cmd
Uruchom_3DHomeBuildAndView.bat
```

### Uruchomienie ze źródeł (.NET CLI):
```powershell
dotnet run --project StandaloneApp/HomeBuilderStandalone.csproj -c Release
```

### Kompilacja projektu:
```powershell
dotnet build StandaloneApp/HomeBuilderStandalone.csproj -c Release
```

---

## ⌨️ Przydatne Skróty Klawiszowe

| Skrót | Akcja |
| :--- | :--- |
| **LPM** | Rysowanie / Zaznaczanie / Interakcja / Zatwierdzenie |
| **LPM / PPM + przeciągnięcie** | Obrót kamery 3D (w rzucie 2D i elewacji: przesuwanie); LPM w trybie zaznaczania |
| **ŚPM + przeciągnięcie** | Przesuwanie kamery |
| **Kółko myszy** | Przybliżanie / oddalanie |
| **PPM** | Menu z poleceniami elementu lub całego zaznaczenia (strzałki, Enter, Esc) / zakończenie łańcucha ścian / anulowanie przesuwania |
| **Esc** | Anulowanie bieżącej operacji i powrót do trybu zaznaczania |
| **Shift** | Przyciąganie kąta co 45° podczas rysowania ścian; bieg w trybie spaceru |
| **Tab** | Włączenie / wyłączenie trybu spaceru FPP |
| **V** | Widok elewacji ściany 2D |
| **Ctrl / Shift + LPM** | Dodanie elementu do zaznaczenia albo ujęcie go |
| **Shift + przeciągnięcie LPM** (rzut) | Zaznaczenie prostokątem: w prawo to, co w całości w środku, w lewo wszystko, czego dotknie |
| **Ctrl + A** | Zaznaczenie wszystkiego na bieżącym piętrze |
| **M** | Przesuwanie zaznaczonego obiektu albo całej grupy |
| **R** | Obrót mebla o 45° podczas wstawiania lub przesuwania; grupy o 90° |
| **Delete / Backspace** | Usunięcie zaznaczonych elementów (grupa w jednym kroku cofania) |
| **Ctrl + C / X / V** | Kopiuj, wytnij, wklej (także na inne piętro, w tym samym miejscu planu) |
| **Ctrl + D** | Powielenie zaznaczenia bez zmiany schowka |
| **Ctrl + N** | Nowy projekt |
| **Ctrl + S** | Zapisz projekt do pliku JSON |
| **Ctrl + Shift + S** | Zapisz jako nowy plik |
| **Ctrl + O** | Wczytaj projekt z pliku JSON |
| **Ctrl + Z** | Cofnij (Undo) |
| **Ctrl + Y** | Ponów (Redo) |
| **W, A, S, D** | Poruszanie się w trybie spaceru FPP |
| **E / LPM** | Interakcja w trybie spaceru (drzwi, brama, wyjście na taras, włączniki światła) |
| **1, 2, 3…** | Przejście na kolejną kondygnację (licząc od najniższej) w trybie spaceru |
| **H / Shift + H / Alt + H** | Ukrycie zaznaczonych / tylko zaznaczone / pokazanie wszystkiego |
| **F12** | Narzędzia deweloperskie WebView2 |

---

## 🪵 Logi i Diagnostyka

Zdarzenia i błędy hosta C# oraz silnika JS trafiają do wspólnego pliku `logs/app_RRRR-MM-DD.log` obok pliku `.exe` (gdy katalog jest tylko do odczytu: `%LocalAppData%\3DHomeBuildAndView\logs`). Logi są przechowywane przez 7 dni, a ich folder otwiera *Folder z logami* w menu *Plik*.

---

## 📄 Licencja

Projekt prywatny przeznaczony do projektowania i wizualizacji architektonicznej. Wszelkie prawa zastrzeżone.
