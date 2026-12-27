# Interfejs z dokowanymi panelami, etap 1: Właściwości i Przeglądarka projektu

Stan: projekt zaakceptowany 2026-12-27. Etap 1 zrobiony: kroki 1 (rysunek w prostokącie), 2 (Właściwości) i 3 (Przeglądarka, razem ze zwijaniem paneli i podziałem góra/dół). Nagłówki grup pól („Wymiary” itp.) z makiety pominięte; gałęzie „Arkusze” i „Warianty” są na początku zwinięte.

## Po co

Program ma wyglądać i działać jak profesjonalne narzędzie BIM. Dziś właściwości zaznaczonego elementu mieszczą się w jednym poziomym pasku pod wstążką (24 grupy, w grupie stolarki 10 pól obok siebie), a kondygnacje, widoki, przekroje, zestawienia i arkusze są w różnych miejscach.

## Cele i czego nie robimy

Cele: stałe miejsce na właściwości, jedno drzewo całego projektu, rysunek niezasłonięty przez panele.

Poza etapem 1: karty otwartych widoków, kostka widoku, karta „Modyfikuj”, menu „Plik”, jasny motyw, panele pływające i przepinane, nowe parametry elementów.

Czego nie zepsuć: płynność spaceru, obecne skróty, zapisane projekty (format bez zmian).

## Układ

```
┌ wstążka na całą szerokość ───────────────────────────────┐
│ pasek opcji: tylko sposób działania narzędzia            │
├──────────────┬───────────────────────────────────────────┤
│ WŁAŚCIWOŚCI  │                                           │
│              │                rysunek                    │
├──────────────┤                                           │
│ PRZEGLĄDARKA │                                           │
├──────────────┴───────────────────────────────────────────┤
│ pasek stanu: podpowiedź narzędzia                        │
└──────────────────────────────────────────────────────────┘
```

- Jedna kolumna po lewej, domyślnie 280 px, szerokość i podział góra/dół zmieniane myszą.
- Każdy panel zwija się do nagłówka, cała kolumna chowa się przyciskiem na pasku widoku.
- Rozmiary i zwinięcie pamięta komputer (`localStorage`), nie projekt.
- W spacerze i przy nagrywaniu przelotu kolumna znika, rysunek ma całe okno.

## Właściwości

```
┌ WŁAŚCIWOŚCI ──────────── – ┐
│ STOLARKA                   │
│ [ Okno dwuskrzydłowe   ▾ ] │  lista typów
├────────────────────────────┤
│ Wymiary                    │
│  Szerokość        1,20 m   │
│  Wysokość         1,50 m   │
│  Parapet          0,85 m   │
│ Kształt i dach             │
│  Kształt    [Prostokąt ▾]  │
│  Do dachu        [ ]       │
├────────────────────────────┤
│ [ Daszek… ]                │
└────────────────────────────┘
```

| Sytuacja | Co pokazuje panel |
|---|---|
| Zaznaczony jeden element | jego typ i pola; zmiana działa od razu, jak dziś |
| Aktywne narzędzie wstawiania | parametry tego, co zostanie wstawione |
| Zaznaczonych wiele | liczby według rodzaju; kliknięcie rodzaju zostawia zaznaczone tylko te |
| Nic nie zaznaczone | właściwości widoku: kondygnacja (nazwa, poziom, wysokość) i przełączniki widoczności |

- Lista typów na górze to dzisiejsze pole rodzaju danej grupy (przegroda ściany, typ okna, rodzaj dachu, rodzaj bramy). Grupy bez takiego pola zaczynają się od razu od wymiarów.
- Podpowiedzi klawiszowe z paska opcji przechodzą na pasek stanu.
- Na pasku opcji zostaje tylko to, co dotyczy sposobu rysowania, np. „Prostokąt”, „Tylko pierwsza”, „Punkty trasy”. Gdy nie ma nic takiego, pasek znika.

## Przeglądarka projektu

```
┌ PRZEGLĄDARKA ─────────── – ┐
│ [ Szukaj…                ] │
│ ▾ Rzuty                    │
│     Poddasze               │
│   ▸ **Parter**             │  aktywny widok pogrubiony
│ ▾ Widoki 3D                │
│     Model                  │
│     Od ogrodu              │
│ ▾ Spacery                  │
│ ▾ Przekroje                │
│     A–A                    │
│ ▾ Zestawienia              │
│     Pomieszczenia          │
│     Statystyki             │
│     Energia                │
│     Dziennik budowy        │
│ ▾ Arkusze                  │
│     Rzut parteru           │
│     Elewacja frontowa      │
│ ▸ Warianty                 │
└────────────────────────────┘
```

- Dwuklik otwiera. Arkusz otwiera okno wydruku na tym arkuszu, zestawienie otwiera swoje okno.
- Prawy przycisk: zmiana nazwy i usuwanie zapisanych widoków, spacerów, przekrojów i wariantów; kondygnacje otwierają dzisiejsze okno pięter.
- Szukanie zawęża wszystkie gałęzie podczas pisania.
- Elewacje są tylko w Arkuszach, bo nie mają dziś widoku na ekranie.

## Rozważane drogi

**Rysunek pod panelami czy obok nich.** Panele nałożone na pełnoekranowy rysunek są mało pracy, ale „Dopasuj” środkuje dom częściowo pod panelem i obraz liczy piksele, których nie widać. **Wybrane: rysunek zmniejsza się do wolnego pola.** Wymaga jednej funkcji podającej prostokąt rysunku w miejsce `window.innerWidth/innerHeight` (49 miejsc w `app.js`) i wspólnego przeliczania ekran ↔ scena.

**Skąd wziąć pola właściwości.** Budowanie panelu od nowa z opisu pól dałoby czystszy kod, ale to przepisanie obsługi 24 grup i duże ryzyko regresji. **Wybrane: istniejące grupy przenoszą się do panelu** i układają pionowo. Identyfikatory pól zostają, więc ich obsługa się nie zmienia.

## Jak to powstanie

Każdy krok działa samodzielnie i da się go osobno obejrzeć.

1. **Rysunek w prostokącie.** Jedna funkcja `viewRect()`; celowanie, wymiary HTML, prostokąt zaznaczania, pasek widoku i nawigacja liczone od niej. Sprawdzian: z pustą kolumną 280 px kliknięcia, przeciąganie ścian, miarka i etykiety trafiają tam, gdzie kursor, w 3D, na rzucie i w przekroju.
2. **Właściwości.** Kolumna, przeniesienie grup, podpowiedzi na pasek stanu, widok wielu zaznaczonych i właściwości widoku. Sprawdzian: każda z 24 grup otwarta i obejrzana na zrzucie.
3. **Przeglądarka.** Czysty moduł `browser-tree.js` (dane projektu → drzewo, filtr) z testami, rysowanie drzewa w `app.js`. Ten moduł można zlecić Gemini.

## Dalsze etapy

2. Karty widoków, pasek widoku w dolnym rogu rysunku (skala, styl, ukrywanie), kostka widoku zamiast panelu nawigacji.
3. Karta „Modyfikuj” po zaznaczeniu, menu „Plik”.
4. Ikony, odstępy, menu pod prawym przyciskiem bez emotikonów, ewentualnie jasny motyw.

## Ustalone przeze mnie (do zmiany na życzenie)

- Obie części w jednej kolumnie po lewej.
- Dwuklik w przeglądarce, nie pojedyncze kliknięcie.
- Dolny panel nawigacji zostaje do etapu 2, przesunięty obok kolumny.
- Lista kondygnacji i zapisanych widoków zostaje na wstążce do etapu 2.
