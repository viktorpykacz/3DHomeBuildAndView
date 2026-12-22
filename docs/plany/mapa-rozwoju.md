# Mapa rozwoju: co jeszcze dodać

> Stan na 2026-12-18. Kolejność etapów jest propozycją; każdy etap zaczyna się dopiero po zgodzie i dostaje własny plan w `docs/plany/`. Etap mieści się mniej więcej w jednej dłuższej sesji. Przy każdym zaznaczono, co może zrobić Gemini (czyste moduły z testami).

## Skąd ta lista
Przejrzałem, co oferują popularne programy do projektowania domów (od darmowych planerów po programy dla projektantów i wykonawców) oraz programy do aranżacji wnętrz, kuchni i łazienek. Powtarzają się w nich grupy funkcji: dachy dowolnego kształtu, przegrody warstwowe, kreator kuchni, układanie płytek, wykończenie ścian i sufitów, oświetlenie i ładne zrzuty, dokumentacja z automatycznymi wymiarami i zestawieniami, wymiana plików (DXF, modele 3D), warianty projektu oraz sprawdzanie ergonomii.

## Co już mamy (skrót)
Import rzutów PDF, ściany, stolarka, piętra, dach dwuspadowy i płaski, okna dachowe i lukarny, schody, balkony, pomieszczenia i statystyki, przekrój i elewacje, wydruk PDF w skali, materiały i malowanie, instalacje i podłogówka, słońce, meble z katalogu i z rzutu, spacer, otoczenie (teren ze spadkiem, nawierzchnie, taras, działka, ogród, płot, mapa), autozapis i kopie, wymiary, zaznaczanie wielu elementów ze schowkiem.

## Czego brakuje (z porównania)
| Grupa | Brakuje u nas |
| :--- | :--- |
| Edycja | lustro, szyk (kopie co odstęp), obrót o wpisany kąt, wyrównanie, notatki tekstowe na planie |
| Dach | dach kopertowy i wielospadowy, komin, rynny i rury spustowe, podbitka |
| Konstrukcja | ściany warstwowe (konstrukcja, ocieplenie, tynk) z kreskowaniem na przekroju, współczynnik U, fundamenty, nadproża |
| Kuchnia | ciągi szafek dobierane do długości ściany, blat i cokół same, uchwyty i fronty, okap, widok ściany kuchni z wymiarami szafek |
| Łazienka | układanie płytek (wzór, fuga, punkt startu), liczba płytek z zapasem, kabina, brodzik, zabudowa stelaża, wnęki |
| Elewacja | lamele i blacha na ścianie (bryła, nie tylko kolor), płyty z fugami, opaski okienne, gzymsy, parapety zewnętrzne, rolety w kasetach, daszek nad wejściem, gotowe zestawy kolorów, m² materiałów elewacji |
| Ściany i sufity | listwy przypodłogowe, sztukateria, lamele, tapety, sufit podwieszany, belki, materiał z własnego zdjęcia |
| Wnętrza | zasłony i rolety, dywany, dekoracje, szafy wnękowe z konfiguratorem, schody kręcone i w kształcie L, balustrady schodów |
| Światło i obraz | katalog opraw, barwa i moc światła, zrzut w wysokiej jakości, panorama 360°, nagranie przelotu |
| Dokumentacja | wymiary zewnętrzne łańcuchowe same, zestawienie stolarki, karta wykończeń pomieszczeń, tabliczka rysunkowa |
| Pliki | eksport planu do DXF, eksport modelu do GLB/OBJ, zapis obrazu PNG, import DXF |
| Kontrola | doświetlenie pokoi (okna do podłogi 1:8), szerokości przejść, kolizje mebli z drzwiami, wysokości pomieszczeń według warunków technicznych |
| Projekt | warianty i ich porównanie, dziennik budowy (wcześniej odłożone) |

## Etapy

### Etap 1: Precyzyjna edycja ✅ (2026-12-18)
Naturalny ciąg dalszy zaznaczania wielu. Zrobione: lustro względem osi pionowej i poziomej przez środek zaznaczenia, obrót o wpisany kąt, szyk, wyrównanie i rozkładanie, notatki (bez strzałek). Logika w `selection.js` (`itemsTransform`, `moveItems`, `alignShifts`), napisana bez Gemini, bo rozszerza istniejący moduł. Na później: lustro względem osi wskazanej dwoma punktami i strzałki przy notatkach.
- Lustro grupy względem osi (pionowej, poziomej albo wskazanej dwoma punktami); drzwi zmieniają stronę otwierania.
- Szyk: N kopii co wpisany odstęp, w linii.
- Obrót o wpisany kąt (meble i ściany rysowane ręcznie; prostokąty jak dziś co 90°).
- Wyrównanie zaznaczonych do lewej, prawej, góry, dołu i rozłożenie co równy odstęp.
- Notatki tekstowe i strzałki na planie (zapisywane z piętrem, drukowane).
- Gemini: `transform.js` (lustro, szyk, wyrównanie na danych, jak `moveItems`).

### Etap 2: Dachy dowolnego kształtu ✅ (2026-12-20)
Zrobione: dach kopertowy i naczółkowy, komin z czapą, rynny i rury spustowe (geometria od Gemini, `dach-a`). Zrobiony też dach wielospadowy z obrysu ścian (typ `POLY`: najwyższy z dachów kopertowych na największych prostokątach obrysu, co dla boków prostopadłych równa się szkieletowi prostemu; napisany bez Gemini, zlecenie `dach-b` zbędne). Dokończone 2026-12-20: podbitka okapu (`soffits`), przesuwanie i obracanie komina. Dokończone 2026-12-20: dach z obrysu o ścianach pod kątem (`skeleton.js`: szkielet prosty dowolnego wielokąta, `outerOutlines`: obrys z lic ścian zewnętrznych, osobno dla każdego budynku na kondygnacji). Etap 2 zamknięty.
- Dach kopertowy i naczółkowy, potem dach wielospadowy z obrysu ścian (szkielet prosty: każda ściana zewnętrzna dostaje połać o wpisanym kącie, krawędzie z ich przecięć).
- Komin z czapą (przechodzi przez dach, wycina otwór).
- Rynny i rury spustowe wzdłuż okapów, podbitka.
- Przekrój, elewacje, statystyki dachu i ściany pod skosem korzystają z nowych połaci.
- Gemini: `roof-skeleton.js` (połacie z obrysu, czysta geometria z testami).

### Etap 2a: Elewacja ✅ (2026-12-20)
Zrobione: lamele, blacha na rąbek i płyty elewacyjne jako bryła (`cladding.js`, napisany bez Gemini), m² w zestawieniu, parapety zewnętrzne, opaski i rolety w kasetach („Detale elewacji”). Dokończone 2026-12-20: daszek nad drzwiami wejściowymi i gzyms między kondygnacjami („Detale elewacji”), tynk boniowany (okładzina z bryłą), osiem zestawów kolorów („Zestawy kolorów”, jedno cofnięcie), okładziny, gzymsy i detale jako linie na wydruku elewacji. Etap 2a zamknięty.
Dziś elewacja to kolory i wzory na płaskiej ścianie (domyślny materiał, pola narzędzia „Maluj”, cokół).
- Okładziny z bryłą: lamele (rozstaw, głębokość, kolor, pionowo lub poziomo), blacha na rąbek i płyty elewacyjne z fugami, nakładane na prostokąt ściany jak dzisiejsze pola.
- Detale przy otworach: opaski okienne, parapety zewnętrzne w kolorze, rolety zewnętrzne w kasetach, daszek nad wejściem.
- Gzymsy i boniowanie wzdłuż ściany.
- Gotowe zestawy kolorów elewacji (tynk, okładzina, stolarka, dach) do szybkiego porównywania.
- Zestawienie m² każdego materiału elewacji z odjętymi otworami; okładziny widoczne na wydruku elewacji i w przekroju.
- Gemini: `cladding.js` (podział pola na lamele, panele i fugi, z testami).

### Etap 3: Przegrody warstwowe i fundamenty ✅ (2026-12-20)
Zrobione: typy przegród z warstwami dla całego domu, U z porównaniem do WT 2021, orientacyjne straty ciepła pokoi w Statystykach (`assemblies.js`, bez Gemini). Dokończone 2026-12-20: typ przegrody na pojedynczej ścianie (pasek opcji ściany, grubość z typu, U ściany w stratach ciepła, typy ścian wewnętrznych), warstwy w kolorach na rzucie w 1:50, ławy i ściany fundamentowe ze strefą przemarzania (przekrój, ilości, obrys na rzucie), nadproża (`foundations.js`), arkusz „Fundamenty i nadproża”. Etap 3 zamknięty.
- Typy ścian, stropów i dachu jako warstwy (materiał, grubość, przewodność); ściana ma typ zamiast samej grubości, starsze projekty dostają typ jednowarstwowy.
- Przekrój i rzut w skali 1:50 kreskują warstwy.
- Współczynnik U przegród i orientacyjne straty ciepła pokoi i domu (bez projektu instalacji).
- Ławy i ściany fundamentowe pod ścianami nośnymi, nadproża nad otworami (rysunek i ilości).
- Gemini: `assemblies.js` (U, grubości, straty ciepła).

### Etap 4: Kreator kuchni ✅ (2026-12-20)
Zrobione: narzędzie „Kuchnia” (dwa kliknięcia na licu ściany, wybór zlewu, zmywarki, płyty, okapu, szafek wiszących i lodówki), układ z `kitchen.js` (Gemini, moduły 80/60/50/45/40/30 i blendy do 15 cm), blat na całą strefę, szafki wiszące omijają okna i drzwi. Potem: kuchnia w kształcie L (drugie kliknięcie na sąsiedniej ścianie, szafka narożna 90 cm, `planKitchenL` od Gemini), fartuch z płytek jako pole ściany, kolor frontów (przy wstawianiu i przyciskiem „Fronty”), zestawienie elementów po wstawieniu (`kitchenList`). Dokończone 2026-12-20: listwa przyblatowa, kuchnia w kształcie U (`planKitchenU`, trzecia ściana znajdowana sama), wyspa z hokerami albo z płytą (`planIsland`), arkusz „Ściana kuchni” w skali 1:25 z łańcuchami wymiarów szafek i wysokościami. Etap 4 zamknięty.
- Ciąg szafek rysowany wzdłuż ściany: dobór szerokości do długości (60/40/30 + blenda), narożniki, słupki pod AGD.
- Blat, cokół, listwa i panel ścienny (fartuch) powstają same; szafki wiszące nad dolnymi, okap.
- Fronty, uchwyty i kolory dla całej kuchni naraz. Uchwyty zrobione 2026-12-22: relingi, gałki albo listwy krawędziowe w czterech kolorach, w oknie kuchni i pod przyciskiem „Fronty”, na arkuszu ściany kuchni i w zestawieniu (szt.).
- Widok ściany kuchni z wymiarami szafek do wydruku i lista elementów.
- Gemini: `kitchen.js` (podział długości na moduły, z testami).

### Etap 4a: Kreator własnych materiałów ✅ (2026-12-18)
Zrobione: okno „Własne materiały” (wklejenie albo plik, prostokąt zdjęcia proponowany przez `findPhotoRect`, OCR Windows w `MaterialHost.cs`, rozbiór tekstu w `material-import.js` od Gemini), fuga, połysk, miejsca użycia, biblioteka `materialy/` w folderze danych, kopia użytych materiałów w pliku projektu, fronty kuchni. Dokończone 2026-12-22: edycja zapisanego materiału (zmienia go wszędzie, gdzie jest użyty), fronty z własnego materiału w zestawieniu; nazwa i numer były tam już wcześniej.
Materiały ze zrzutów ekranu ze sklepów (płytki, blaty, fronty, panele, okładziny, tkaniny).
- Okno „Nowy materiał”: wklejenie zrzutu (Ctrl+V) albo pliku.
- Odczyt tekstu wbudowanym OCR Windows (C#, bez internetu): wymiar („60x60 cm”, „120×60”), nazwa, numer referencyjny lub EAN; pola do poprawienia ręcznie.
- Wycinek tekstury: program proponuje prostokąt zdjęcia produktu, użytkownik poprawia rogi; wymiar ustala skalę tekstury w metrach.
- Rodzaj i miejsce użycia, fuga i jej kolor, połysk.
- Biblioteka na dysku wspólna dla projektów; użyty materiał zapisuje się w projekcie (obraz raz, jak podkłady).
- Dostępny w oknie Materiały, w „Maluj”, w kolorach frontów kuchni i w płytkach (etap 5); nazwa i numer w zestawieniu materiałów.
- Gemini: wykrywanie prostokąta zdjęcia i rozbiór tekstu OCR na wymiar, nazwę i numer (czyste funkcje z testami).

### Etap 5: Łazienka i płytki ✅ (2026-12-18)
Zrobione: narzędzie „Płytki” (klik w pokój: podłoga i ściany do wysokości, także własne materiały), układy płytek z fugą (szerokość, kolor), liczba płytek i paczek w zestawieniu, modele brodzika, kabin, odpływu liniowego, zabudowy stelaża i wnęki (Gemini, `laz-a`). Dokończone 2026-12-22: układ i fuga w „Maluj” i w oknie Materiały, pas dekoracyjny z innych płytek (także wąski, jako listwa). Tego samego dnia: punkt startu wzoru (róg albo środek płytki, podłoga pokoju i pole na ścianie), metry fugi w zestawieniu.
- Narzędzie „Płytki”: rozmiar, wzór (prosto, cegiełka, jodełka), fuga i jej kolor, punkt startu, obrót; na ścianie lub podłodze, w pasie do wysokości.
- Liczba płytek i paczek z zapasem na docinki, metry fugi; w zestawieniu materiałów.
- Kabina (drzwi przesuwne, walk-in), brodzik, odpływ liniowy, zabudowa stelaża WC, wnęka w ścianie.
- Gemini: `tiles.js` (rozkład płytek i liczenie docinek).

### Etap 6: Ściany i sufity we wnętrzu ✅ (2026-12-20)
Zrobione: listwy przypodłogowe i sufitowe z przerwami na drzwi, sufit podwieszany z wnęką LED (`interior.js`). Dokończone 2026-12-20: boazeria pełna albo z ramkami sztukaterii (pod oknami do parapetu), belki sufitowe (widoczne w spacerze), tapety w pasy i ze wzorem z rapportem, długości listew i belek oraz m² boazerii w zestawieniu materiałów. Lamele są wśród okładzin z bryłą (etap 2a), materiał z własnego zdjęcia w etapie 4a. Etap 6 zamknięty.
- Listwy przypodłogowe i sufitowe same wzdłuż ścian pokoju, z przerwą na drzwi.
- Lamele, boazeria, tapeta (wzór z rapportem), sztukateria.
- Sufit podwieszany z obniżeniem i wnęką LED, belki stropowe dekoracyjne.
- Materiał z własnego zdjęcia (tekstura w zadanym rozmiarze, zapisana w projekcie jak podkład).

### Etap 7: Światło i wizualizacja ✅ (2026-12-22)
Zrobione: zapisane widoki kamery, zrzut HQ do PNG (podwójna rozdzielczość, mapa cieni 4096). Część 2: oprawy (plafon, wisząca, oczko, kinkiet, kinkiet góra-dół) z barwą w K i jasnością w lm (`luminaires.js`), sceny światła domu albo pokoju, zrzut HQ z 16/32 klatek (wygładzanie, półcień słońca), panorama 360° (`panorama.js`). Dokończone 2026-12-22: profil LED na suficie i taśma LED na ścianie, przyciemnione kąty w zrzucie z wielu klatek (`occlusion.js`), przelot wokół domu albo przez zapisane miejsca ze spaceru z nagraniem MP4 (`flythrough.js` od Gemini, `lot-a`). Etap 7 zamknięty.
- Katalog opraw (wiszące, plafony, oczka, taśmy LED, kinkiety) z barwą i jasnością; sceny światła na pokój.
- Zrzut w wysokiej jakości: zatrzymana kamera, kilkadziesiąt klatek z przesuniętą próbką (wygładzanie, miękkie cienie, okluzja), zapis PNG.
- Panorama 360° z punktu w spacerze i nagranie przelotu po zadanej ścieżce (plik wideo przez host).
- Kamery zapisane w projekcie (nazwane widoki).

### Etap 8: Dokumentacja jak u projektanta (zrobiony 2026-12-20)
Wymiary łańcuchowe, tabliczka i wiele arkuszy w PDF były już wcześniej. Dodane: symbole i zestawienie stolarki, karta wykończeń, numeracja arkuszy (`schedules.js`, tabele w `drawing.js`, bez Gemini).
- Wymiary zewnętrzne łańcuchowe (otwory, osie ścian, całość) generowane same na wydruku rzutu.
- Zestawienie stolarki (symbol na rzucie, tabela wymiarów) i karta wykończeń pomieszczeń (podłoga, ściany, sufit, powierzchnie).
- Tabliczka rysunkowa i numeracja arkuszy, wydruk kilku arkuszy do jednego PDF.
- Gemini: `schedules.js` (zestawienia z danych).

### Etap 9: Wymiana plików (część 1 zrobiona 2026-12-20)
Zrobione: eksport rzutu do DXF (`dxf.js`), modelu do GLB i OBJ (`model-export.js`, własny zapis bez eksportera Three.js), PNG był już w etapie 7. Dokończone 2026-12-20: import DXF (`DxfParser.cs`, ta sama ścieżka co PDF przez okno Auto-BIM). Etap 9 zamknięty.
- Eksport rzutu do DXF (warstwy: ściany, otwory, wymiary, meble), eksport modelu do GLB i OBJ, zapis widoku do PNG.
- Import DXF jako podkład i źródło rozpoznawania (ta sama ścieżka co PDF).
- Gemini: `dxf.js` (zapis i odczyt DXF w czystym JS, z testami).

### Etap 10: Wnętrza: katalog i schody (część 1 zrobiona 2026-12-20)
Zrobione: grupa „Tekstylia i dekoracje” (zasłony, roleta, żaluzja dopasowane do okna, dywany, roślina w donicy, telewizor, obraz, lustro, lampa podłogowa); telewizor z szafką i kominek były wcześniej. Część 2 (2026-12-20): szafa wnękowa z konfiguratorem segmentów i drzwi. Część 3 (2026-12-20): schody L (zabiegowe i ze spocznikiem), kręcone, balustrady schodów i antresoli. Dokończone 2026-12-20: balustrady zatrzymują w spacerze, balustrada wokół otworu schodów na piętrze z przerwą na wyjście, okrągły otwór nad schodami kręconymi. Etap 10 zamknięty.
- Zasłony, rolety, żaluzje dopasowane do okna; dywany, dekoracje, rośliny w donicach, telewizor, kominek.
- Szafa wnękowa z konfiguratorem (półki, drążki, szuflady, drzwi przesuwne).
- Schody w kształcie L, kręcone i ażurowe, balustrady schodów i antresoli.

### Etap 11: Kontrola projektu (część 1 zrobiona 2026-12-20)
Zrobione: przycisk „Kontrola” obok statystyk: doświetlenie 1:8, wysokość pomieszczeń, szerokość drzwi, meble w polu otwierania drzwi; czerwone okręgi na rzucie i „Pokaż”. Dokończone 2026-12-20: trójkąt roboczy kuchni, miejsce przed frontami (60 cm), meble zasłaniające okna. Etap 11 zamknięty. `checks.js` napisany przez Claude (limit Gemini). Dokończone 2026-12-22: szerokość przejść (najszersza droga między drzwiami i do mebli) oraz meble i bateria zlewu na drodze skrzydeł okien.
- Raport: doświetlenie pokoi (okna do podłogi co najmniej 1:8), wysokość pomieszczeń, szerokość drzwi i przejść, ciąg roboczy kuchni, kolizje mebli z otwieraniem drzwi i okien.
- Znaczniki problemów na planie z przejściem do miejsca.
- Gemini: `checks.js` (reguły na danych, progi tylko w jednej stałej).

### Etap 12: Warianty i dziennik budowy ✅ (2026-12-20)
Zrobione: warianty w jednym pliku (`variants.js`), przełączanie z cofaniem, porównanie statystyk. Część 2 (2026-12-20): dziennik budowy (`journal.js`), zdjęcia z dysku, znaczniki na rzucie.
- Warianty w jednym pliku (np. „kuchnia otwarta / zamknięta”), przełączanie i porównanie statystyk.
- Dziennik budowy: wpisy z datą i zdjęciami przypięte do miejsc w modelu.

### Etap 13: AR na budowie (eksport USDZ zrobiony 2026-12-22, reszta około stanu surowego zamkniętego)
Telefon z LiDAR-em (iPhone) pokazuje projekt w skali 1:1 na budowie, w trybie spaceru. Safari na iPhonie nie obsługuje WebXR, więc obecny silnik Three.js na telefonie odpada; model przechodzi plikiem.
- **Krok wspólny:** eksport domu z aplikacji desktopowej do GLB i USDZ (własny zapis w `usdz.js`), osobno warstwa instalacji. Robi się na Windowsie, bez Maca. ✅ 2026-12-22: przycisk „AR na iPhone” zapisuje cały dom, kondygnację bez dachu albo instalacje w przezroczystych ścianach, 1:1 lub jako makietę. Sprawdzone na prawdziwym iPhonie: plik się otwiera i dobrze wygląda. Potem dodane wzory materiałów w USDZ i GLB.
- **Wariant A, najprostszy:** plik USDZ otwarty w AR Quick Look na iPhonie, bez własnej aplikacji. Model trzeba ręcznie przesunąć i obrócić, dokładność kilkanaście centymetrów; wystarczy do obejrzenia, nie do pomiarów.
- **Wariant B, własna aplikacja:**
  - dopasowanie po 2–3 narożnikach wskazanych na budowie i na planie;
  - LiDAR do zasłaniania modelu prawdziwymi ścianami;
  - tryb spaceru z meblami i wykończeniami;
  - nakładka instalacji w ścianach przed tynkowaniem (gniazdka, rury, podłogówka) i zdjęcia „gdzie biegnie rura”;
  - porównanie wykonania z planem;
  - zapamiętana mapa miejsca albo ponowne dopasowanie w każdym pokoju przeciw dryfowi.
- **Technologia wariantu B, dwie drogi:**
  - **Swift (ARKit i RealityKit):** wymaga Maca z Xcode;
  - **Expo (React Native) z własną kompilacją, nie Expo Go:** ViroReact (`@reactvision/react-viro`, wtyczka do Expo) albo własny moduł Expo w Swifcie na RealityKit z LiDAR-em; reszta aplikacji w JS/TypeScript. Kompilację robi EAS Build w chmurze, więc Mac nie jest potrzebny. To preferowana droga.
- **Wymagania:**
  - płatne konto Apple Developer (99 USD rocznie);
  - testy części AR tylko na prawdziwym iPhonie, bo symulator nie ma kamery ani LiDAR-u.
- **Do sprawdzenia przed startem:** czy ViroReact korzysta z LiDAR-u (zasłanianie, siatka sceny), czy potrzebny jest własny moduł.

## Propozycja kolejności
1 → 4 → 4a → 5 → 2 → 2a → 6 → 7 → 8 → 3 → 9 → 10 → 11 → 12, a etap 13 (AR) dopiero przy stanie surowym zamkniętym. Najpierw rzeczy, z których korzysta się co dzień przy urządzaniu domu (edycja, kuchnia, łazienka), potem duże tematy bryły (dach, przegrody) i dokumentacja.

### Uzupełnienia po zamknięciu mapy (2026-12-22)
Zrobione: strzałki przy notatkach (plan, wydruk, DXF) i lustro względem osi z dwóch punktów, także jako kopia (`notes.js`, `mirrorAcross`: Gemini, zlecenie not-a); elewacje i przekrój na spadku podają poziom terenu przy obu skrajnych ścianach.
