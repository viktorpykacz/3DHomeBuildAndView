# Interfejs, etap 3: karta „Modyfikuj” i menu „Plik”

Stan: projekt zaakceptowany 2026-12-28. Krok 1 (menu „Plik”) zrobiony; kroki 2 i 3 niezaczęte. „Widok 2D ściany” na karcie „Instalacje” zostaje do kroku 3, a „Notatka” na „Architekturze” do kroku 2.

## Po co

Po etapach 1 i 2 właściwości, drzewo projektu i widoki mają stałe miejsca. Wstążka została taka jak wcześniej:

- Polecenia zmieniające zaznaczony element są tylko na karcie „Architektura”. Kto zaznaczy mebel, będąc na „Wnętrzach”, musi zmienić kartę, żeby zrobić lustro albo szyk.
- Część poleceń leży w panelu Właściwości między polami (bramy w płocie, odwrócenie przekroju, punkt trasy rury).
- Zapis i wczytanie są w dwóch miejscach, przełącznik 3D / rzut w trzech, widok ściany w trzech.
- Wydruk i kopie zapasowe są na karcie „Wstaw / Podkład”, a eksport na „Widok & Światło”, choć to wszystko praca z plikiem.

## Cele i czego nie robimy

Cele: polecenia do zaznaczonego elementu zawsze w jednym miejscu; wszystko o pliku w jednym menu; bez powtórzeń na wstążce.

Poza etapem 3: nowe ikony, odstępy, wygląd menu pod prawym przyciskiem i jasny motyw (etap 4), własne układanie wstążki, nowe narzędzia modelowania.

Czego nie zepsuć: obecne skróty, zwijanie wstążki w małym oknie, płynność spaceru, format projektu.

## Układ

```
┌───────────────────────────────────────────────────────────────────────┐
│ 3DHome │ zapisz  cofnij  ponów │      Dom * · Parter     [Projekt|Spacer]
├────────┬──────────────────────────────────────────────────────────────┤
│ PLIK   │ ARCHITEKTURA  WNĘTRZA  INSTALACJE  OTOCZENIE  PROJEKT  WIDOK  MODYFIKUJ
├────────┼──────────────────────────────┬───────────────────────────────┤
│   ↖    │ stałe polecenia edycji       │ ŚCIANA: polecenia tego rodzaju│
│Wybierz │                              │ (tło w kolorze akcentu)       │
└────────┴──────────────────────────────┴───────────────────────────────┘
```

„Wybierz” stoi na początku wstążki na każdej karcie, zamiast tylko na „Architekturze”.

## 1. Menu „Plik”

Rozwija się pod przyciskiem „PLIK”. Po prawej stronie menu są ostatnio używane projekty.

| Grupa | Polecenia |
|---|---|
| Projekt | Nowy (Ctrl+N), Otwórz (Ctrl+O), Zapisz (Ctrl+S), Zapisz jako (Ctrl+Shift+S), Kopie zapasowe |
| Wydruk | Wydruk PDF |
| Eksport | Rzut DXF, Model GLB, Model OBJ, AR na iPhone |
| Program | Folder z logami |

Na górnym pasku zostają Zapisz, Cofnij i Ponów. Nowy, Otwórz, Zapisz jako, ostatnie projekty i logi przechodzą do menu.

## 2. Karta „Modyfikuj”

Jest widoczna zawsze. Składa się z części stałej i części zależnej od zaznaczenia.

**Część stała**

| Grupa | Polecenia |
|---|---|
| Edycja | Przesuń (M), Usuń (Delete), Kopiuj, Wklej, Powiel |
| Ustawienie | Lustro ↔, Lustro ↕, Lustro: oś, Obróć o kąt, Szyk, Wyrównaj |
| Ściany | Podziel, Przytnij, Odsuń |

Polecenia wymagające zaznaczenia są bez niego wyszarzone, a dymek mówi dlaczego. „Podziel”, „Przytnij” i „Odsuń” działają bez zaznaczenia, jak dziś. Kopiuj, Wklej i Powiel to dzisiejsze Ctrl+C, Ctrl+V i Ctrl+D, dotąd bez przycisków.

**Część zależna od zaznaczenia**

| Zaznaczone | Polecenia |
|---|---|
| Ściana | Wstaw okno, Wstaw drzwi, Widok ściany (V), Maluj |
| Okno, drzwi, brama garażowa | Maluj, Widok ściany (V) |
| Szafki kuchenne | Fronty |
| Punkt instalacji | Punkt trasy, Prosta trasa, Połącz włącznik z lampą |
| Dach | Okno dachowe, Lukarna, Fotowoltaika, Maluj |
| Otwór w stropie | Balustrada |
| Płot | Brama dwuskrzydłowa, Brama przesuwna, Furtka |
| Brama lub furtka w płocie | Otwieraj w drugą stronę |
| Nawierzchnia | Na wierzch |
| Działka | Wymiary działki, Płot po granicach |
| Przekrój | Pokaż przekrój, Odwróć kierunek, Wydruk PDF |
| Linia wymiarowa | Wskaż punkty od nowa |
| Kilka elementów | Ukryj, Pokaż tylko zaznaczone |

Rodzaj, którego nie ma w tabeli (słup, schody, balkon, komin, notatka), pokazuje samą część stałą. Miejsce po części zależnej zostaje puste, bez ramki.

**Co na wstążce, a co we Właściwościach.** Polecenie, które coś robi albo włącza narzędzie, jest na karcie „Modyfikuj”. Wartości elementu zostają we Właściwościach, także te w osobnym oknie: „Daszek…”, „Rama szczytu”, „Oprawa…”, „Ustawienia…”, „Konfiguruj szafę”.

**Kiedy karta się otwiera**

- Zaznaczenie elementu przełącza wstążkę na „Modyfikuj”, a odznaczenie wraca do poprzedniej karty.
- Kto przy zaznaczonym elemencie sam wybierze inną kartę, zostaje na niej do końca tego zaznaczenia.
- Włączenie narzędzia z innej karty nie przełącza na „Modyfikuj”.
- Zwinięta wstążka się nie rozwija.
- Przełączanie da się wyłączyć w menu „Plik”; ustawienie pamięta komputer, nie projekt.

## 3. Co się zmienia na pozostałych kartach

| Karta | Zmiana |
|---|---|
| Architektura | znikają grupy „Selekcja” i „Edycja” oraz Podziel, Przytnij i Odsuń; „Notatka” przechodzi do grupy wymiarów na karcie „Widok” |
| Wnętrza & Meble | bez zmian |
| Instalacje | znika „Widok 2D ściany” (jest na pasku widoku i na „Modyfikuj”) |
| Otoczenie | bez zmian |
| Wstaw / Podkład → **Projekt** | zostają Podkład, Warianty oraz Statystyki, Energia, Kontrola i Dziennik; plik i wydruk przechodzą do menu |
| Widok & Światło | znikają grupy „Kamery” (jest na pasku widoku i u góry) i eksport (jest w menu) |

Przełącznik 3D / rzut znika też z górnego paska. Zostaje na pasku widoku.

## Rozważane drogi

**Karta „Modyfikuj”.** (a) stała karta z częścią zależną od zaznaczenia, otwierana sama — *wybrane*: polecenia mają jedno miejsce, a „Podziel” i „Przytnij” są dostępne bez zaznaczania; (b) karta pojawiająca się tylko przy zaznaczeniu — wstążka zmienia długość, a narzędzia ścian musiałyby zostać na „Architekturze”; (c) polecenia zależne dopisywane do bieżącej karty — bez przeskoków, ale nie mieszczą się w mniejszym oknie, a miejsce polecenia za każdym razem jest inne.

**Menu „Plik”.** (a) rozwijana lista z ostatnimi projektami — *wybrane*: używa istniejącego rozwijania i niczego nie zasłania; (b) pełny ekran startowy — ładniejszy, ale zasłania projekt przy każdym zapisie pod inną nazwą.

## Jak to powstanie

Każdy krok działa samodzielnie i da się go osobno obejrzeć. Przyciski przenoszą się z tymi samymi identyfikatorami, więc ich obsługa się nie zmienia.

1. **Menu „Plik”** i usunięcie powtórzeń: górny pasek, karty „Projekt” i „Widok”.
   Sprawdzian: każde polecenie z tabeli otwiera to samo okno co dziś, skróty działają, ostatnie projekty się wczytują.
2. **Karta „Modyfikuj”, część stała**, i „Wybierz” na początku wstążki.
   Sprawdzian: wyszarzanie przy różnych zaznaczeniach, wstążka mieści się w oknie 1100 px.
3. **Część zależna od zaznaczenia i samo przełączanie.** Czysty moduł `ribbon-context.js` (zaznaczenie → lista poleceń; zaznaczenie i wybór użytkownika → otwarta karta) z testami, w `app.js` tylko pokazywanie. Moduł można zlecić Gemini.
   Sprawdzian: każdy rodzaj z tabeli zaznaczony i obejrzany na zrzucie.

## Ryzyka

- **Przeskakiwanie wstążki** przy częstym zaznaczaniu i odznaczaniu może męczyć. Dlatego da się je wyłączyć, a w kroku 3 sprawdzimy to w zwykłej pracy, zanim zostanie domyślne.
- **Schowana lewa kolumna.** Pola wracają wtedy na pasek opcji; przeniesione polecenia są już na wstążce, więc muszą być dostępne także przy schowanej kolumnie.
- **Przyzwyczajenie.** Wydruk PDF zmienia miejsce. Zostaje też w przeglądarce projektu, w gałęzi „Arkusze”.

## Ustalone przeze mnie (do zmiany na życzenie)

- Karta sama się otwiera po zaznaczeniu.
- „Modyfikuj” jest ostatnią kartą.
- „Wstaw / Podkład” zmienia nazwę na „Projekt”.
- Na górnym pasku zostają tylko Zapisz, Cofnij i Ponów.
