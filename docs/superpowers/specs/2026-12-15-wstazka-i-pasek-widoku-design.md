# Płaska wstążka z ikonami liniowymi i dolny pasek widoku

Status: zaakceptowany, wdrożony · 2026-12-15

## Cel
Górna wstążka ma być nowoczesna i spójna: płaskie przyciski, jednolite ikony liniowe, neutralny grafit z jednym błękitem. Na dole rzutni pojawia się pływający pasek widoku. Narzędzia, skróty klawiszowe i format projektu działają jak dotąd.

## Podejścia
1. Tylko CSS: najszybsze, ale zostają emoji, więc wygląd nadal jest niespójny.
2. **Wybrane przez użytkownika:** nowy CSS, ikony SVG i równa siatka przycisków na istniejącym HTML. Spójny wygląd przy małym ryzyku.
3. Wstążka generowana z listy narzędzi: łatwiejsza w rozbudowie, ale wymaga przepisania działającego kodu bez różnicy w wyglądzie.

Do podejścia 2 użytkownik dołączył dolny pasek widoku.

## Górna wstążka

    📄 📂 💾 │ ↶ ↷ │ logi      Projekt · Parter      [ PROJEKT | SPACER ]
    ARCHITEKTURA  WNĘTRZA & MEBLE  INSTALACJE MEP  WSTAW  WIDOK & ŚWIATŁO  ⌃
    [ikona]  [ikona] │ [ikona]  [ikona]  [ikona] │ ...
    Wybierz  Przesuń │ Ściana   Słup     ...     │ ...
         SELEKCJA    │      ŚCIANY I SŁUPY       │ ...

- Przycisk to ikona i podpis pod nią, bez tła i ramki. Tło pojawia się po najechaniu.
- Aktywne narzędzie: niebieska ramka, delikatne niebieskie tło, niebieska ikona i tekst.
- Aktywna zakładka: jaśniejsze tło i niebieskie podkreślenie.
- Grupy rozdzielają cienkie pionowe linie, a nazwa grupy jest pod spodem szarym drukiem.
- Małe przyciski (warianty ścian, presety, katalog mebli, punkty MEP) układają się w dwóch równych rzędach z ikoną po lewej.
- „Usuń” traci stałe czerwone tło; czerwień pojawia się po najechaniu.
- Przełącznik PROJEKT | SPACER zastępuje przycisk „Spacer FPP”. `Tab` działa bez zmian.
- Pasek opcji pod wstążką zachowuje pola i układ, dostaje nowe kolory i ikony.
- Zwijanie wstążki zostaje. W wąskim oknie wstążka przewija się w poziomie, jak dziś.

## Dolny pasek widoku
Wyśrodkowany, pływający nad paskiem stanu, ukryty w trybie spaceru:

    [3D] [Rzut 2D] [Ściana 2D] │ [−] [+] [Dopasuj] │ [Siatka] [Piętra] │ [⌄]

- Same ikony z podpowiedzią po najechaniu. Aktywny widok jest podświetlony.
- „Siatka” włącza i wyłącza siatkę podłogi (nowa funkcja, stan nie zapisuje się w projekcie).
- „Piętra” przełącza widoczność wszystkich kondygnacji.
- Strzałka zwija pasek do małego przycisku.

Panel w lewym dolnym rogu zachowuje kompas, obrót i przesuwanie kamery. Znika z niego to, co dublowało wstążkę lub przechodzi na nowy pasek: zoom, siatka szybkich skrótów i ściąga klawiszy.

## Ustalenia techniczne
- Ikony: Lucide (licencja ISC), tylko używane, osadzone lokalnie jako sprite SVG `<symbol>` w `index.html`. Informacja o licencji trafia do `wwwroot/lib/`. Brakujące (np. brama garażowa) dorysowane w tym samym stylu: siatka 24×24, linia ok. 1,75.
- Kolory jako zmienne CSS w `:root`, co ułatwi późniejszy jasny motyw.
- Identyfikatory i atrybuty `data-tool`, `data-tab`, `data-catalog`, `data-mep` zostają, więc obsługa kliknięć się nie zmienia. Przyciski przenoszone na dolny pasek zabierają swoje identyfikatory.
- Kod, który podmienia cały tekst przycisku (`btn-toggle-cam`, `btn-toggle-all-floors`, `btn-walkthrough`, `btn-toggle-ribbon-min`), musi zmieniać tylko podpis lub stan. Inaczej skasuje ikonę; dziś tak znika ikona kamery.
- „Dopasuj” ma liczyć kadr z rzeczywistych wymiarów ścian. Dziś `resetCameraCenterFit` ustawia stałą odległość 10,5 m, więc duży dom się nie mieści. Limit oddalenia trzeba podnieść, jeśli budynek tego wymaga.

## Poza zakresem
Kostka widoku 3D, drzewo projektu, oś historii, jasny motyw, zmiany okien dialogowych i menu kontekstowego.

## Porażką byłoby
- narzędzie lub skrót, który przestał działać,
- mieszanka emoji i ikon liniowych na wstążce lub dolnym pasku,
- zależność od internetu.

## Sprawdzenie
- `node -c StandaloneApp/wwwroot/app.js` i kompilacja.
- Każda zakładka i każdy przycisk kliknięte w przeglądarce, porównanie wyglądu przed i po.
- Przełączanie widoków, siatki, pięter i spaceru, łącznie z powrotem do projektu.
- „Dopasuj” dla domu startowego i dla dużego rzutu (ok. 20 m).
- Okno szerokie i wąskie (ok. 1000 px), wstążka zwinięta i rozwinięta.
- Na końcu uruchomienie w prawdziwej aplikacji WPF.
