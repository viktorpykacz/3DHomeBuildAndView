# Interfejs, etap 4: jednolity wygląd

Stan: projekt zaakceptowany 2026-12-28. Krok 1 (paleta, litery, przyciski, paski przewijania) zrobiony; krok 2 (menu pod prawym przyciskiem) zrobiony; krok 3 (okna i komunikaty) zrobiony; krok 4 (motyw jasny, ciemny i systemowy) zrobiony.

## Po co

Po etapach 1–3 wstążka, panele, karty i pasek widoku wyglądają jak jeden program. Okna i menu pod prawym przyciskiem zostały starsze i wyglądają jak z innego:

- **Dwie palety.** Wstążka i panele są neutralnie szare, a 25 okien i menu pod prawym przyciskiem granatowe, z innym odcieniem niebieskiego. W stylach jest ok. 120 różnych kolorów wpisanych na sztywno obok 10 wspólnych zmiennych `--ui-*`.
- **Emotikony.** Są w menu pod prawym przyciskiem, w oknach nowego projektu, importu rzutu, własnego mebla i usuwania oraz w komunikatach na dole. Reszta programu ma ikony kreskowe.
- **Główny przycisk nie wyróżnia się.** „Zapisz PDF…” i „Utwórz Projekt” wyglądają tak samo jak „Anuluj”.
- **Drobiazgi.** Przyciski w oknach mają inny krój pisma niż reszta, paski przewijania w części okien są białe, jest 10 wielkości liter i 8 promieni zaokrągleń, a część napisów ma Wielkie Litery W Każdym Słowie.
- **Menu pod prawym przyciskiem jest ubogie.** Nie zna poleceń, które od etapu 3 są na karcie „Modyfikuj”, a kliknięcie nim jednego z kilku zaznaczonych elementów gubi zaznaczenie reszty.

## Cele i czego nie robimy

Cele: jedna paleta, jeden zestaw ikon i jeden wzór okna w całym programie; menu pod prawym przyciskiem z tymi samymi poleceniami co wstążka; kolory w jednym miejscu, żeby dało się dodać jasny motyw.

Poza etapem 4: układ paneli i wstążki, działanie okien i ich zawartość, wygląd modelu 3D, rzutu i wydruków, nowe funkcje.

Czego nie zepsuć: ciemny motyw zostaje domyślny, skróty, identyfikatory przycisków, okno o szerokości 1100 px, płynność spaceru.

## 1. Wspólne zasady

| Rzecz | Dziś | Po zmianie |
|---|---|---|
| Kolory | ok. 120 na sztywno | zmienne `--ui-*`: obecne 10 oraz nowe: tło pola, tekst na akcencie, ostrzeżenie, powodzenie, tło przycisku usuwania, cień |
| Litery | 10 wielkości, w oknach częściowo inny krój | jeden krój; 11 px opisy, 12 px treść, 14 px tytuł okna |
| Zaokrąglenia | 8 wartości | 3 px pola i przyciski, 5 px okna i menu |
| Odstępy | dowolne | wielokrotności 4 px |
| Paski przewijania | białe w części okien | ciemne wszędzie |
| Napisy | „Utwórz Projekt” | „Utwórz projekt”; bez dwukropków w nagłówkach |

Kolory, które coś znaczą, zostają: warstwy w imporcie rzutu, kolory materiałów, wykresy i podgląd wydruku na białym tle.

## 2. Menu pod prawym przyciskiem

```
┌──────────────────────────────┐
│ ŚCIANA                       │
├──────────────────────────────┤
│ ⊞  Okno                      │  polecenia tego elementu,
│ ▯  Drzwi                     │  te same co na „Modyfikuj”
│ ▤  Widok ściany              │
│ ▰  Maluj                     │
├──────────────────────────────┤
│ ✥  Przesuń                 M │
│ ⧉  Kopiuj             Ctrl+C │
│ ⧉  Powiel             Ctrl+D │
├──────────────────────────────┤
│ ◌  Ukryj                   H │
│ ◉  Tylko zaznaczone  Shift+H │
├──────────────────────────────┤
│ ≡  Właściwości               │
│ 🗑  Usuń                  Del │
└──────────────────────────────┘
```

(Znaki w szkicu zastępują ikony kreskowe ze wstążki.)

- Górna część powstaje z tej samej listy co podświetlona grupa na „Modyfikuj” (`contextCommands`), więc nowe polecenie pojawia się w obu miejscach naraz.
- Polecenie, które nie działa dla zaznaczenia, w menu nie występuje. Na wstążce jest wyszarzone, bo tam przyciski mają stałe miejsca.
- „Obróć o 45°” zostaje przy meblach. „Odznacz” znika: robi to Esc i kliknięcie w puste miejsce.
- Przy kilku elementach nagłówek brzmi np. „3 elementy”, zaznaczenie zostaje, a „Ukryj” i „Tylko zaznaczone” nie powtarzają się u góry.
- „Właściwości” pokazują lewą kolumnę, jeśli jest schowana, i wchodzą w pierwsze pole.
- Menu w przeglądarce projektu dostaje ten sam wygląd; jego polecenia się nie zmieniają.
- Menu mieści się w oknie niezależnie od liczby poleceń i działa z klawiatury (strzałki, Enter, Esc).

## 3. Okna

Jeden wzór dla wszystkich 25 okien:

```
┌────────────────────────────────────────────┐
│ Nowy projekt                             × │  tytuł bez ikony
├────────────────────────────────────────────┤
│  Szablon                                   │
│  [ Czysty ]  [ Obrys 8×10 m ]  [ Parterowy]│  ikony kreskowe
│                                            │
│  Nazwa               [ Nowy projekt      ] │  podpisy w jednej
│  Wysokość kondygnacji[ 2,75 ] m            │  kolumnie, pola
│  Kondygnacje         [ 2 (parter, piętro)] │  w drugiej
├────────────────────────────────────────────┤
│                       [ Anuluj ] [ Utwórz ]│  główny w kolorze
└────────────────────────────────────────────┘  akcentu, z prawej
```

- Główny przycisk ma kolor akcentu, usuwanie jest czerwone, pozostałe szare.
- Tło za oknem jest przyciemnione, ale bez rozmycia: widać rysunek, którego okno dotyczy.
- Okno importu rzutu dostaje ten sam wygląd; układ jego kroków się nie zmienia.
- Komunikaty na dole tracą emotikony. Błąd rozpoznaje się po kolorze, jak dziś.

## 4. Motyw jasny, ciemny i systemowy

- W menu „Plik”, nad działem „Program”: „Motyw” z przyciskami „Jasny”, „Ciemny” i „Systemowy” (taki jak w Windows, zmienia się razem z nim). Pamięta go komputer, nie projekt. Pasek tytułu okna idzie za motywem.
- Zmienia wstążkę, panele, okna i menu. Model 3D, rzut i wydruki wyglądają tak samo w każdym motywie.
- Po kroku 1 to głównie drugi zestaw wartości zmiennych i sprawdzenie, czy wszystko jest czytelne.

## Rozważone sposoby

**Kolory.** (a) zmienne i jeden wzór okna — *wybrane*: znika źródło różnic, a jasny motyw staje się tani; (b) samo przemalowanie okien na szaro — szybsze, ale kolory dalej są rozsiane i motyw trzeba by robić od nowa.

**Menu pod prawym przyciskiem.** (a) lista wspólna ze wstążką — *wybrane*: jedno źródło poleceń; (b) sama wymiana emotikonów na ikony — zostaje menu, które prawie nic nie umie.

**Jasny motyw.** (a) osobny krok na końcu — *wybrane*: można go pominąć bez szkody dla reszty; (b) od razu z oknami — każde okno trzeba by oglądać dwa razy, zanim wygląd ciemny jest ustalony.

## Jak to powstanie

Każdy krok działa samodzielnie i da się go osobno obejrzeć i zapisać.

1. **Paleta i wspólne zasady:** zmienne, litery, przyciski, pola, paski przewijania. Okna od razu przechodzą na szarość.
   Sprawdzian: zrzut każdego okna przed i po; w stylach nie ma kolorów na sztywno poza listą tych, które coś znaczą.
2. **Menu pod prawym przyciskiem.** Lista poleceń w `ribbon-context.js` z testami.
   Sprawdzian: każdy rodzaj elementu z tabeli etapu 3, kilka elementów naraz, menu przy krawędzi okna.
3. **Okna i komunikaty:** wzór okna, ikony zamiast emotikonów, napisy.
   Sprawdzian: każde z 25 okien otwarte i obejrzane, także przy 1100 px; test pilnuje, że w interfejsie nie ma emotikonów.
4. **Motyw jasny, ciemny i systemowy.**
   Sprawdzian: każda karta wstążki i każde okno w obu motywach, kontrast tekstu co najmniej 4,5 : 1.

## Ryzyka

- **Coś przestanie być czytelne** po zmianie kolorów. Stąd zrzuty przed i po, a nie sama zamiana w kodzie.
- **Style wpisane w elementy** (253 miejsca) wygrywają ze wspólnymi. Kolory trzeba przenieść do klas, a nie nadpisywać.
- **Okno importu rzutu** ma najwięcej własnych stylów i rzadko się je otwiera; sprawdzimy je na prawdziwym rzucie, nie pustym.

## Ustalone przeze mnie (do zmiany na życzenie)

- Ciemny motyw zostaje domyślny, niebieski akcent bez zmian.
- Okna przejmują szarość wstążki, a nie odwrotnie.
- Z menu pod prawym przyciskiem znika „Odznacz”.
- Tło za oknami bez rozmycia.
