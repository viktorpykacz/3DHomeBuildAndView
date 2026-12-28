# Interfejs, etap 2: karty widoków, pasek widoku i kostka widoku

Stan: projekt zaakceptowany 2026-12-27. Kroki 1 (karty widoków), 2 (kostka widoku) i 3 (pasek widoku) zrobione; zostało ukrywanie elementów, można z niego zrezygnować. Kostka stoi równolegle do ścian domu, a strony świata pokazują napisy i pierścień.

## Po co

Po etapie 1 jest stałe miejsce na właściwości i drzewo projektu, ale widoki nadal się „przełączają”: po wyjściu z rzutu do 3D i z powrotem kamera nie jest tam, gdzie była. Na dole ekranu leżą dwa elementy zasłaniające rysunek: panel nawigacji (ok. 270×240 px) i pasek z dwudziestoma przyciskami.

## Cele i czego nie robimy

Cele: otwarte widoki pod ręką, każdy pamięta swoją kamerę; mniej przycisków na rysunku; orientacja i obrót w jednym małym elemencie.

Poza etapem 2: karta „Modyfikuj”, menu „Plik”, jasny motyw, widoki obok siebie, osobne ustawienia widoczności dla każdego widoku, style wyświetlania (np. same linie).

Czego nie zepsuć: płynność spaceru, obecne skróty, format projektu.

## Układ

```
┌ wstążka ─────────────────────────────────────────────────┐
├──────────────┬───────────────────────────────────────────┤
│ WŁAŚCIWOŚCI  │ [Parter ×][3D ×][Przekrój A ×]            │ karty
│              │                                  ┌──────┐ │
│              │            rysunek               │kostka│ │
├──────────────┤                                  └──────┘ │
│ PRZEGLĄDARKA │                                           │
│              │ [Widoczność▾][Słońce▾][Jakość▾] [−][+][⛶] │ pasek widoku
├──────────────┴───────────────────────────────────────────┤
│ pasek stanu                                              │
└──────────────────────────────────────────────────────────┘
```

## 1. Karty widoków

- Karta powstaje, gdy widok otwiera się po raz pierwszy: z przeglądarki, paska widoku albo wstążki. Ten sam widok ma zawsze jedną kartę.
- Widoki z kartą: rzut każdej kondygnacji, 3D, każdy przekrój, elewacja ściany (jedna wspólna karta).
- Karta pamięta kamerę (środek, odległość, obrót, powiększenie). Powrót pokazuje to samo miejsce.
- Zapisany widok 3D ustawia kamerę na karcie 3D, nie tworzy osobnej.
- „×” zamyka kartę; ostatniej nie można zamknąć. Środkowy przycisk myszy też zamyka.
- Kart nie zapisuje się w projekcie ani w komputerze. Nowy projekt zaczyna od karty 3D. Usunięta kondygnacja albo przekrój zamyka swoją kartę.
- W spacerze karty znikają.

## 2. Pasek widoku

Przenosi się w lewy dolny róg rysunku i chudnie:

| Na pasku | Co zawiera |
|---|---|
| Panele | pokaż / ukryj lewą kolumnę |
| 3D, rzut, ściana, przekrój | jak dziś |
| Widoczność ▾ | siatka, nazwy pomieszczeń, linie wymiarowe, wymiary automatyczne, dach, więźba, rury, przewody, wszystkie kondygnacje, warstwy instalacji na rzucie |
| Słońce ▾ | godzina i data (te same ustawienia co na wstążce) |
| Jakość ▾ | Szybka / Auto / Wysoka |
| Ukryj ▾ | ukryj zaznaczone, pokaż tylko zaznaczone, pokaż wszystko |
| −, +, dopasuj, miarka | jak dziś |

„Ukryj” to jedyna nowa funkcja: chowa elementy tylko na ekranie, nie rusza projektu, zestawień ani wydruków. Gdy coś jest ukryte, przycisk jest podświetlony, a pasek stanu mówi ile.

## 3. Kostka widoku

- Mała kostka w prawym górnym rogu rysunku, z pierścieniem pokazującym północ.
- Klik w ścianę: widok z tej strony (N, E, S, W według ustawionej północy). Klik w wierzch: z góry. Klik w narożnik: izometria.
- Przeciąganie kostki obraca model. Przycisk domku: cały budynek w widoku domyślnym.
- Na rzucie i w przekroju zostaje sam płaski pierścień z północą.
- Panel nawigacji znika razem z przyciskami przesuwania i pochylania. Przesuwanie zostaje pod środkowym przyciskiem myszy.

## 4. Wstążka

Lista „Zapisane widoki” i przycisk ich usuwania znikają (robi to przeglądarka); „Zapisz widok” zostaje. Lista kondygnacji zostaje, bo działa także przy schowanej kolumnie.

## Rozważane drogi

**Karty.** (a) karty pamiętające kamerę, zamykane — *wybrane*; (b) stały rząd wszystkich widoków — mniej pracy, ale przy kilku przekrojach się nie mieści i nic nie pamięta; (c) bez kart, sama przeglądarka — nie rozwiązuje gubienia kamery.

**Kostka.** (a) kostka z HTML i CSS 3D — *wybrana*: nie dokłada nic do rysowania sceny; (b) kostka jako osobna scena 3D — ładniejsza, ale kosztuje przy każdej klatce i komplikuje rysowanie na żądanie; (c) sam obecny kompas przeniesiony do rogu — najtaniej, bez widoków z narożnika.

## Jak to powstanie

Każdy krok działa samodzielnie.

1. **Karty widoków.** Czysty moduł `view-tabs.js` (otwórz, zamknij, przełącz, usuń nieistniejące) z testami; w `app.js` pasek kart i zapamiętywanie kamery. „Dopasuj” uwzględnia wysokość kart.
2. **Kostka widoku** i usunięcie panelu nawigacji oraz listy widoków ze wstążki.
3. **Pasek widoku.** Przeniesienie w miejsce zwolnione przez panel nawigacji i rozwijane listy. Obecne przyciski zostają w listach z tymi samymi identyfikatorami, więc ich obsługa się nie zmienia.
4. **Ukrywanie elementów.** Osobno, bo dotyka przebudowy sceny; można z niego zrezygnować bez wpływu na resztę.
