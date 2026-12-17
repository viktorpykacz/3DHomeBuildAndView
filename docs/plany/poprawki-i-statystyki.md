# Plan: poprawki po teście całości i statystyki pomieszczeń

Status: wszystkie etapy zrobione (2026-12-16). Do ręcznego sprawdzenia został sam zapis plików: projektu i CSV.
Poza zakresem: podkład z Geoportalu i kosztorys.

## Etap 1. Ściany zatrzymują w spacerze (zrobione)
- Nowy moduł `walk.js` (czyste funkcje, z testami): pozycja po ruchu, gdy człowiek ma promień ok. 25 cm. Przy ścianie ślizga się wzdłuż niej, zamiast stawać w miejscu.
- Blokują: ściany, słupy, zamknięte drzwi i bramy, okna. Otwarte drzwi i brama przepuszczają.
- Sprawdzane są tylko ściany na wysokości osoby, więc schody i piętra nie przeszkadzają sobie nawzajem.
- Przeszklenie sięgające podłogi (wyjście z salonu na taras) da się otworzyć klawiszem E. Bez tego kolizje odcięłyby taras.
- Start spaceru wewnątrz budynku, a nie w stałym punkcie (1,1; -0,8).
- Meble nie blokują, żeby nie utknąć w ciasnych pokojach.

Gotowe, gdy: nie da się wyjść przez ścianę, a da się przejść parter, schody, każdy pokój, balkon i taras.

## Etap 2. Ochrona projektu i jego nazwa (zrobione)
- Znacznik niezapisanych zmian: ustawia go każda zmiana projektu, także cofnięcie, a kasuje dopiero potwierdzony zapis (`PROJECT_SAVED`).
- Pytanie „Zapisz / Nie zapisuj / Anuluj” przy nowym projekcie, wczytaniu innego i zamknięciu okna. Zamknięcie wymaga zmiany w C# (`Closing`). Anulowanie okna zapisu przerywa też tę czynność.
- Nazwa projektu na górnym pasku, z gwiazdką przy niezapisanych zmianach. Ta sama nazwa proponowana przy zapisie.

Gotowe, gdy: żadna z trzech dróg nie kasuje pracy bez pytania.

## Etap 3. Wygląd (zrobione)
- **Jasność wnętrz.** Dom z rzutu nie ma lamp, a dach i stropy zasłaniają słońce. W spacerze dochodzi światło rozproszone dla wnętrz. Włącznik światła i pora dnia mają dalej działać, noc ma zostać ciemna.
- **Krawędź stropu.** Dziś ma kolor `MAT.wallEdge`. Na obwodzie budynku dostanie kolor ściany, w pustkach i przy schodach zostanie bez zmian.

Gotowe, gdy: na zrzutach „przed i po” meble są czytelne, a pas na elewacji znika.

## Etap 4. Pomieszczenia (zrobione)
Rzuty mają warstwę z obrysami pokoi oraz opisy: numer, nazwę i powierzchnię (parter 9 pokoi, razem 139,78 m²; poddasze 11, razem 101,79 m²). Pola obrysów zgadzają się z opisami do 0,1 m².
- Parser C#: część nazw ma zepsute kodowanie (`:,$752à$3` to „WIATROŁAP”). Odczyt przez tabelę znaków czcionki z PDF, a gdy jej nie ma, przez wykryte przesunięcie znaków.
- Nowy moduł `rooms.js` (czyste funkcje, z testami na obu rzutach): obrys + opis = pokój z nazwą, numerem i powierzchnią.
- Wszystkie 20 obrysów jest zamkniętych, także „Kuchnia/hol”, więc dopełnianie nie było potrzebne. Opis bez obrysu o tej samej powierzchni trafia do ostrzeżeń importu.
- Numery 1.02/1.05 i 1.03/1.04 dotyczą par jednakowych pokoi i na rzucie nie ma jak ich rozróżnić. Program zaznacza to na liście.
- Dom rysowany ręcznie: pokoje powstają z zamkniętych układów ścian i dostają nazwy „Pokój 1, 2…”.
- Pokoje są zapisane w projekcie (`floor.rooms[]`). Nazwę można zmienić, ponowny import nie kasuje zmienionych nazw. Projekt bez pokoi, np. `Dom_test.json`, wczytuje się bez błędu; do nazw trzeba ponownie wgrać rzuty.
- Na planie: nazwa i powierzchnia na środku pokoju, z możliwością wyłączenia.

Gotowe, gdy: 20 pokoi ma nazwy i powierzchnie zgodne z rzutem.

## Etap 5. Statystyki (zrobione)
Przycisk „Statystyki” w zakładce „Wstaw / Podkład” otwiera okno:
- **Cały dom:** powierzchnia pomieszczeń (też bez garażu i od wysokości 1,90 m; nazwy „użytkowa” nie używamy, bo przepisy liczą ją inaczej), zabudowy i dachu, wysokość, liczba okien i drzwi.
- **Piętro:** suma pokoi, powierzchnia wewnętrzna, długość i powierzchnia ścian nośnych i działowych bez otworów, okna i drzwi.
- **Pokój:** numer, nazwa, powierzchnia podłogi i ścian, okna, stosunek okien do podłogi, a pod skosem także powierzchnia o wysokości od 1,90 m.
- Kliknięcie pokoju pokazuje go na planie. Eksport do CSV, który otworzy Excel.
- Pustka nad salonem i otwór schodów nie wchodzą do powierzchni piętra.

Te same liczby przydadzą się później w kosztorysie.

## Etap 6. Sprawdzenie całości (zrobione)
Testy automatyczne oraz przejście od pustego projektu do zapisu na obu rzutach, jak 15 grudnia. Dodatkowo rozglądanie się myszą w spacerze, którego wtedy nie sprawdzono. Na koniec dokumentacja.

Wynik: dom zbudowany od zera ma te same wymiary co projekt z 15 grudnia, a spacer i mysz działają. Poprawiony błąd: po wczytaniu projektu zostawało narzędzie i pasek opcji z poprzedniego. Kliknięcia „Zapisz” w oknach Windows nie dało się sprawdzić automatycznie.
