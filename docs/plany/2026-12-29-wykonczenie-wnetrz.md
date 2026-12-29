# Wykończenie wnętrz na poziomie pracowni projektowej

Stan: plan z 2026-12-29, zlecenia dla Gemini opisane. Fala 1 odebrana, wn1-c zrobione. Falę 2 (wn4-a, wn4-b, wn5-a) napisał Claude, bo limit Gemini był wyczerpany; wn4-c i wn5-c zrobione. Falę 3 (wn6-a, wn7-a, wn7-b, wn8-a) też napisał Claude; wn6-c zrobione, pozostałe moduły czekają na wn7-c i wn8-c. Dalsze kroki na sygnał.

## Po co
Program dobrze liczy i rysuje bryłę, zabudowy i instalacje. Brakuje wyboru tego, co widać na końcu: osprzętu, lamp, tkanin i dodatków, oraz dokumentów, które pracownia oddaje wykonawcy.

## Co jest dzisiaj

| Obszar | Jest | Brakuje |
|---|---|---|
| Gniazdka i łączniki | gniazdo pojedyncze, podwójne, siłowe, podłogowe, zewnętrzne, LAN, TV; łącznik pojedynczy, podwójny, schodowy | kolor (wszystko białe), seria i kształt ramki, ramki wielokrotne, USB, łącznik krzyżowy, ściemniacz, sterownik rolet, czujnik ruchu |
| Lampy | plafon, wisząca, oczko, profil LED, kinkiet, kinkiet góra-dół, taśma LED; barwa 2700–5000 K, lumeny, sceny | kolor oprawy, regulowany zwis, szynoprzewód, tuba natynkowa, żyrandol, listwa nad stołem, kinkiet przy lustrze, oprawa schodowa, kąt świecenia; lampa podłogowa nie świeci |
| Elewacja i ogród | lampa ogrodowa, oprawa najazdowa, kinkiety ze zwykłej listy | kinkiety zewnętrzne, reflektor na ścianę, oczka w podbitce, linia LED pod okapem i przy cokole, słupki, numer domu, czujnik zmierzchu |
| Meble i tkaniny | 57 modeli w zmienianych wymiarach, kolory i uchwyty w kuchni, szafach i łazience | kolor i tkanina sof, krzeseł, łóżek, stołów, zasłon i dywanów; własny obraz w ramie; więcej modeli |
| Materiały | płytki z układem i fugą, własne materiały ze zrzutów, tapety, okładziny z bryłą | jodełka i inne układy desek, dwa materiały na jednej podłodze, marmur, lastryko i mikrocement, listwy między materiałami, zestawy kolorów wnętrza |
| Dokumenty | rzut sufitu, plany gniazd i oświetlenia, karta wykończeń, widoki ścian kuchni, dokumenty dla stolarza | widoki ścian każdego pokoju z wymiarami, rzut posadzek, karta pokoju z próbkami, lista rzeczy do kupienia |
| Kontrola światła | lumeny lamp | szacunek natężenia światła w pokoju |

## Ograniczenia
- Najwyżej 8 lamp świeci naraz jako prawdziwe światła (`MAX_LAMPS`), a zmiana ich liczby przelicza wszystkie materiały. Smugi na elewacji i pod oprawami kierunkowymi trzeba więc rysować jako świecące powierzchnie, tak jak poświatę taśm LED. Spacer ma zostać płynny.
- Osobnego renderu fotorealistycznego nie robimy (decyzja z 2026-12-24).
- Starsze projekty mają wyglądać tak samo: brak nowego pola oznacza dzisiejszy wygląd.

## Etapy

1. **Osprzęt elektryczny.** Serie (kształt ramki i klawisza) i kolory: biały, czarny, antracyt, szampański, stal, mosiądz, szkło. Ustawienie dla domu, pokoju i pojedynczego punktu. Ramki od 1 do 5 pól, w których miesza się gniazda, łączniki, USB, LAN i TV. Nowe: USB, łącznik krzyżowy, ściemniacz, sterownik rolet, czujnik ruchu. Zestawienie ramek i mechanizmów według koloru. Moduł `devices-style.js`.
2. **Lampy wewnętrzne.** Kolor oprawy i klosza, wymiary, zwis, kąt świecenia. Nowe oprawy: szynoprzewód z reflektorami, tuba, żyrandol, listwa i zestaw wiszących nad stołem, kinkiet przy lustrze, oprawa schodowa. Świecąca lampa podłogowa i stołowa. Rozstawianie oczek w siatce. Rozbudowa `luminaires.js`.
3. **Oświetlenie elewacji.** Kinkiety zewnętrzne (w dół, góra-dół), reflektor w gruncie i na drzewo, oczka w podbitce, linie LED pod okapem, przy cokole i stopniach, słupki, numer domu. Smugi światła na ścianie, scena „Wieczór”, obwód zewnętrzny z czujnikiem zmierzchu.
4. **Widoki ścian pokoi i rzut posadzek.** Arkusz na każdy pokój: wszystkie ściany z płytkami, listwami, meblami, osprzętem i wymiarami. Rzut posadzek z kierunkiem i punktem startu wzoru.
5. **Meble i tkaniny.** Kolor i materiał osobno dla części (obicie, nogi, blat, front), także z własnych materiałów. Własny obraz w ramie i wzór dywanu. Nowe modele: fotele, pufy, stoły okrągłe, łóżka tapicerowane, konsole, półki, lampy stołowe, dodatki.
6. **Materiały wnętrz.** Układy desek (jodełka zwykła i francuska), pola z innego materiału na podłodze pokoju z listwą, marmur, lastryko, mikrocement, gotowe zestawy kolorów pokoju.
7. **Karta pokoju i lista zakupów.** Arkusz z widokiem, próbkami, kolorami i lampami pokoju. Lista produktów: nazwa, sklep, link, ilość, stan (do kupienia, zamówione, jest).
8. **Szacunek natężenia światła.** Średnie luksy w pokoju z lumenów i powierzchni, porównane z typowymi wartościami dla rodzaju pokoju. To podpowiedź, nie obliczenie oświetleniowe.

## Podział pracy

Gemini pisze czyste moduły z testami, każde zlecenie na własnej gałęzi. Claude odbiera, podłącza do `app.js` i `index.html`, sprawdza w aplikacji i dopisuje `CLAUDE.md` oraz `README.md`. Zasady: `docs/orkiestracja.md`. Stany: `[ ]` do zrobienia, `[~]` w trakcie, `[?]` czeka na odbiór, `[x]` przyjęte na `main`.

### Zlecenia dla Gemini

| Stan | Zadanie | Fala | Co powstaje | Pliki |
|---|---|---|---|---|
| [x] | wn1-a | 1 | serie, kolory, ramki wielokrotne, zestawienie osprzętu | `devices-style.js`, `devices-style.test.mjs` |
| [?] | wn2-a | 1 | 7 nowych opraw, kolor, zwis, kąt, siatka oczek | `luminaires.js`, `luminaires.test.mjs` |
| [x] | wn3-a | 1 | oprawy elewacyjne i smugi na ścianie | `facade-lights.js`, `facade-lights.test.mjs` |
| [x] | wn4-a | 2 | widoki ścian pokoju z wymiarami | `room-walls.js`, `room-walls.test.mjs` |
| [x] | wn4-b | 2 | pola podłogi, listwy między materiałami, wzór na rzut posadzek | `floor-zones.js`, `floor-zones.test.mjs` |
| [x] | wn5-a | 2 | 16 nowych mebli, części z własnym kolorem | `furniture.js`, `furniture.test.mjs` |
| [x] | wn6-a | 3 | jodełki z desek, marmur, lastryko, mikrocement, zestawy kolorów | `materials.js`, `materials.test.mjs` |
| [x] | wn7-a | 3 | karta pokoju | `room-card.js`, `room-card.test.mjs` |
| [x] | wn7-b | 3 | lista zakupów | `shopping.js`, `shopping.test.mjs` |
| [x] | wn8-a | 3 | szacunek luksów | `illuminance.js`, `illuminance.test.mjs` |

Moduły są w `StandaloneApp/wwwroot/`, testy w `tests/`, opisy w `tools/zlecenia/<zadanie>.md`. Żadne dwa zlecenia nie mają wspólnego pliku, więc zlecenia jednej fali mogą iść jednocześnie. Zlecenia nie czekają na siebie nawzajem; fale pilnują tylko limitu i tego, żeby odbiór nadążał.

### Zadania Claude

| Stan | Zadanie | Potrzebuje | Co robi |
|---|---|---|---|
| [x] | wn1-c | wn1-a | nowe rodzaje w `mep.js` i `circuits.js` (USB, krzyżowy, ściemniacz, rolety, czujnik, termostat), rysowanie ramek, okno stylu dla punktu, pokoju i domu, przyciąganie do ramki, zestawienie |
| [ ] | wn2-c | wn2-a | okno „Oprawa…”, kolory opraw, plamy światła pod oprawami kierunkowymi, świecące lampy z katalogu, narzędzie „Oczka w siatce”, ściemnianie w scenach; w wąskim pokoju (poniżej 1,2 m) zmniejszyć `margin` w `spotGrid`, inaczej korytarz dostaje jedno oczko; gałąź `agy/wn2-a` sprawdzona 2026-12-29, gotowa do scalenia |
| [ ] | wn3-c | wn3-a, wn2-c | wstawianie na ścianie, terenie i w podbitce, smugi jako świecące powierzchnie, scena „Wieczór”, obwód zewnętrzny z czujnikiem zmierzchu, smugi na zrzucie HQ; krzywa jasności smug do dobrania na ekranie (wprost z `a` smuga kinkietu ma tylko ok. 0,8 m) |
| [x] | wn4-c | wn4-a, wn4-b | zebranie treści ścian z projektu, arkusze „Ściany: pokój” i „Rzut posadzek”, wejścia w przeglądarce projektu |
| [x] | wn5-c | wn5-a | kolory części w panelu „Właściwości”, materiały na meblach, własny obraz w ramie |
| [x] | wn6-c | wn6-a, wn4-b | wybór układu desek (`laying`), równoległoboki w reliefie i w `floorLines` / `layingMark` (dziś biorą prostokąt obejmujący; tekstura już je rysuje), relief marmuru, słoje na jodełce francuskiej, narzędzie pola podłogi, listwy, zestawy kolorów pokoju, ilości w zestawieniu |
| [ ] | wn7-c | wn7-a, wn7-b | arkusz karty pokoju, okno listy zakupów, CSV |
| [ ] | wn8-c | wn8-a, wn2-c | luksy w „Statystykach” i w „Kontroli” |

## Przebieg

1. **Przed pierwszym zleceniem:** commit planu i opisów na `main`, bo worktree widzi tylko zatwierdzone pliki.
2. **Fala 1**, trzy polecenia, każde w tle. Limit pięciogodzinny sprawdza skrypt; gdy odmówi, zlecenie czeka na odnowienie.
3. W tym czasie Claude robi części, które nie zależą od wyników: nowe rodzaje punktów w `mep.js` (wn1-c), plamy światła (wn2-c).
4. **Odbiór każdego zlecenia:** raport skryptu, `git diff main...agy/<zadanie>`, pełne testy, jeden commit na `main`, stan `[x]` w tabeli, `--sprzataj`.
5. wn2-a i wn6-a czekają na gałęzi ze stanem `[?]`, aż gotowe będzie podłączenie (wn2-c, wn6-c), i wchodzą razem z nim: okna aplikacji czytają listy opraw i materiałów wprost z tych modułów, więc niegotowe pozycje byłyby od razu do wyboru. Pozostałe można scalić od razu po odbiorze.
6. Podłączenie w aplikacji, jeden etap to jeden commit. Potem następna fala, najlepiej przed końcem poprzedniego etapu.
7. Zlecenie nieudane dwa razy Claude kończy sam, na podstawie tego, co zostało na gałęzi.

### Polecenia

```powershell
node tools/zlec-gemini.mjs --zadanie wn1-a --opis tools/zlecenia/wn1-a.md --pliki "StandaloneApp/wwwroot/devices-style.js,tests/devices-style.test.mjs"
node tools/zlec-gemini.mjs --zadanie wn2-a --opis tools/zlecenia/wn2-a.md --pliki "StandaloneApp/wwwroot/luminaires.js,tests/luminaires.test.mjs"
node tools/zlec-gemini.mjs --zadanie wn3-a --opis tools/zlecenia/wn3-a.md --pliki "StandaloneApp/wwwroot/facade-lights.js,tests/facade-lights.test.mjs"
node tools/zlec-gemini.mjs --zadanie wn4-a --opis tools/zlecenia/wn4-a.md --pliki "StandaloneApp/wwwroot/room-walls.js,tests/room-walls.test.mjs"
node tools/zlec-gemini.mjs --zadanie wn4-b --opis tools/zlecenia/wn4-b.md --pliki "StandaloneApp/wwwroot/floor-zones.js,tests/floor-zones.test.mjs"
node tools/zlec-gemini.mjs --zadanie wn5-a --opis tools/zlecenia/wn5-a.md --pliki "StandaloneApp/wwwroot/furniture.js,tests/furniture.test.mjs"
node tools/zlec-gemini.mjs --zadanie wn6-a --opis tools/zlecenia/wn6-a.md --pliki "StandaloneApp/wwwroot/materials.js,tests/materials.test.mjs"
node tools/zlec-gemini.mjs --zadanie wn7-a --opis tools/zlecenia/wn7-a.md --pliki "StandaloneApp/wwwroot/room-card.js,tests/room-card.test.mjs"
node tools/zlec-gemini.mjs --zadanie wn7-b --opis tools/zlecenia/wn7-b.md --pliki "StandaloneApp/wwwroot/shopping.js,tests/shopping.test.mjs"
node tools/zlec-gemini.mjs --zadanie wn8-a --opis tools/zlecenia/wn8-a.md --pliki "StandaloneApp/wwwroot/illuminance.js,tests/illuminance.test.mjs"
```

## Decyzje przyjęte w zleceniach
- Ramka wielokrotna nie jest zapisywana: wynika z punktów stojących co 71 mm. Każde gniazdo zostaje osobnym punktem, więc obwody i zestawienia działają jak dziś.
- Brak ustawionego stylu, koloru albo układu oznacza dzisiejszy wygląd; zlecenia zmieniające istniejące moduły sprawdzają to zamrożonymi wynikami.
- Lista zakupów nie ma cen, a szacunek luksów i dobory są podpowiedzią.

## Poza planem
Ceny i kosztorys (pominięte wcześniej), katalogi producentów, render w chmurze, praca kilku osób.
