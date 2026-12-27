# Więźba dachowa i ilości materiałów na dach (zaakceptowany i wdrożony 2026-12-27)

## Po co
Przed wyborem ekipy: porównać oferty cieśli i dekarza z orientacyjną ilością drewna i materiałów. To szacunek z modelu, nie projekt konstrukcyjny, i tak jest opisany na ekranie, arkuszu i w CSV. Bez cen (kosztorys odrzucony).

## Jak liczyć (wybór)
1. **Z połaci, które aplikacja już rysuje** (`visibleRoofPieces`, po wycięciu okien i kominów). Działa dla dwuspadowego, kopertowego, naczółkowego i wielospadowego, z koszami i lukarnami. **Rekomendowane.**
2. Wzory dla każdego rodzaju dachu osobno: prostsze, ale gubi przenikanie dachów (dom ma dwa dachy dwuspadowe pod kątem prostym).

## Zakres
- Układy: krokwiowy, jętkowy, płatwiowo-kleszczowy. „Automatycznie” według rozpiętości: do 6 m krokwiowy, do 10 m jętkowy, powyżej płatwiowy (reguła orientacyjna, do zmiany w oknie).
- Elementy: krokwie (także narożne i koszowe), murłaty, płatwie, słupy, jętki albo kleszcze, wymiany przy oknach dachowych i kominach, łaty, kontrłaty, membrana, pokrycie (m²), gąsiory, kosze, rynny i rury spustowe (mb).
- Domyślne przekroje [cm]: krokwie 8×18, narożne i koszowe 10×20, murłaty 14×14, płatwie 14×16, słupy 14×14, jętki 8×16, kleszcze 2× 5×16, łaty 4×5, kontrłaty 2,5×5. Rozstaw krokwi do 90 cm, łat według pokrycia (dachówka 33 cm, blacha na rąbek: pełne deskowanie 2,5 cm zamiast łat). Zapas 10%.
- Ustawienia w `projectData.truss` (czytane przez `readTruss`, brak = domyślne; starsze projekty bez zmian). Elementy i ilości nie są zapisywane.

## Czego nie robi
- Nie dobiera przekrojów z obciążeń (śnieg, wiatr, nośność).
- Słupy płatwi stoją równo co najwyżej 4 m; nie sprawdza ścian pod nimi.
- Dach płaski pomija. Ścianek lukarn (szkieletu) nie liczy.
- Nie liczy łączników, impregnatu ani gąsiorów jako sztuk.

## Co widać
- Przycisk „Więźba” w pasku widoku 3D (stan widoku): pokrycie znika, widać drewno (krokwie, murłaty, płatwie, słupy, jętki); łaty i kontrłaty na osobnym przełączniku w oknie ustawień.
- „Ustawienia więźby” w grupie DACH na wstążce.
- Okno statystyk i CSV: sekcja „Więźba i dach”.
- Wydruk: arkusz „Więźba dachowa” (tabela: element, przekrój, długość, szt., m³; pod nią m², mb, uwaga o szacunku) i „Rzut więźby” w skali.

## Kod
`wwwroot/truss.js` (czyste funkcje: `readTruss`, `trussMembers`, `trussSchedule`), `tests/truss.test.mjs`, podłączenie w `app.js`, `index.html`, wpis w `CLAUDE.md`.
