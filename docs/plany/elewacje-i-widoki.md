# Plan: elewacje i widoki 3D na wydruku

Status: zrobione 2026-12-17.

**Cel:** w oknie drukowania dochodzą dwa rodzaje arkuszy: elewacje 2D domu w skali, jak na rysunku architektonicznym, i widoki 3D z wyrenderowanej sceny.

**Ustalenia z użytkownikiem (2026-12-17):**
- Elewacje oglądane prostopadle do osi rzutu, nazwane stronami świata według ustawionej północy („Elewacja południowa”). Gdy północy nie ma: przednia (od dołu rzutu, +Z), tylna, lewa, prawa.
- Wygląd: obrys i krawędzie kreską, ściany, dach i stolarka wypełnione jasnym odcieniem swojego wykończenia; linia terenu, rzędne poziomów z boku i wymiar wysokości.
- Każda elewacja na osobnym arkuszu (cztery pozycje na liście w oknie drukowania), w skali wybranej w oknie.
- Widoki 3D: cztery widoki z narożników, z ukosa i z góry, na jednym arkuszu 2×2, bez skali. Słońce z bieżącej daty i godziny.

**Poza zakresem:** cienie na elewacjach, opisy materiałów na elewacjach, wymiary otworów, wybór kamery widoków przez użytkownika.

## Założenia
- Elewacja to przekrój, którego płaszczyzna stoi przed domem, więc nic nie tnie. Krawędzie liczy ta sama droga co przekrój (`depthMap` + `visibleEdges` na scenie z `isPlainScene`), a poziomy `sectionLevels` z tą samą fałszywą linią.
- Wypełnienie kolorem nie jest liczone w JS: karta graficzna rysuje dom kamerą ortogonalną z płaskimi, niepodświetlonymi materiałami w kolorze wykończenia, a obraz leży na arkuszu w skali pod kreskami, rozjaśniony przezroczystością. Na elewacji są tylko bryły domu (rodzaje z `CUT_COLORS` bez mebli), bez płotu, roślin i wyposażenia ogrodu.
- Grunt przed domem zakrywa biały wielokąt pod linią terenu, z kreskowaniem jak w przekroju; ściany piwnicy w ziemi nie są rysowane.
- Widok 3D to klatka z głównego renderera (`toDataURL` zaraz po `render`, bez celu renderowania, bo cel pomija mapowanie tonów), w stałej rozdzielczości, z całym domem i dachem, z terenem i ogrodem.
- Obrazy są liczone raz na otwarcie okna drukowania, jak przekroje (`printSections`).

## Zadania

| Stan | Zadanie | Wykonawca | Pliki |
|---|---|---|---|
| [x] A | Moduł `elevation.js`: nazwy stron świata, cztery linie elewacji wokół domu, cztery kamery narożne dopasowane do domu | Gemini (`agy/elew-a`) | `wwwroot/elevation.js`, `tests/elevation.test.mjs` |
| [x] B | `drawing.js`: element `image` w metrach i arkusz z obrazami bez skali (siatka 2×2, podpisy, „bez skali” w tabelce) | Gemini (`agy/elew-b`) | `wwwroot/drawing.js`, `tests/drawing.test.mjs` |
| [x] C | Elewacje w `app.js`: krawędzie, obraz kolorów, teren, rzędne, wymiar wysokości, cztery pozycje w oknie drukowania | Claude | `app.js` |
| [x] D | Widoki 3D w `app.js`: render czterech kamer, arkusz, sprawdzanie zmieszczenia pomija ten arkusz | Claude | `app.js` |
| [x] E | Sprawdzenie na projekcie testowym (podgląd i PDF), dokumentacja | Claude | `docs/`, `CLAUDE.md`, `README.md` |

Gotowe, gdy okno drukowania oferuje oba arkusze, podgląd i PDF są poprawne na projekcie testowym, a `node --test "tests/*.test.mjs"` przechodzi.

## Wynik
- Okno drukowania ma cztery pozycje „Elewacja …” i „Widoki 3D”, gdy dom ma ściany. Na projekcie testowym podgląd i PDF (trzy strony: elewacja przednia, prawa, widoki) są poprawne: dach z oknami dachowymi, balkon z balustradą, drzwi w kolorze, rzędne parteru, piętra, okapu i kalenic, wymiar wysokości 8,86 m.
- Pierwsze otwarcie elewacji liczy wszystkie cztery naraz (około 1,7 s na domu testowym), widoki 3D około 1 s; potem są w pamięci do zamknięcia okna.
- Gemini zrobił `elevation.js` (4 testy) i obrazy w `drawing.js` (5 nowych testów); oba przyjęte bez poprawek. Razem 383 testy przechodzą.
- Nie sprawdzone w aplikacji: elewacja na terenie ze spadkiem i nazwy stron świata (projekt testowy nie ma ustawionej północy); nazwy sprawdzają testy.
- Okna zapisu w programie nie klikano: PDF zrobiono przez `Page.printToPDF` z tego samego `#print-root`, którego używa `PrintToPdfAsync`.
