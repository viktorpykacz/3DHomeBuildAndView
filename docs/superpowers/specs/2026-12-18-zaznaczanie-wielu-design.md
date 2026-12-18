# Zaznaczanie wielu elementów i skróty jak w CAD

## Po co
Dziś program pamięta tylko jeden zaznaczony element (`selectedItem` w `app.js`). Żeby usunąć, przesunąć albo skopiować kilka rzeczy, trzeba to robić po jednej. Użytkownik chce działać na grupach, tak jak w znanych programach CAD.

## Cele
1. **Zaznaczanie wielu elementów**
   - Ctrl+klik i Shift+klik działają tak samo: dodają kliknięty element do zaznaczenia albo go z niego ujmują.
   - Ctrl+A zaznacza wszystko na bieżącym piętrze.
   - Esc odznacza wszystko.
   - Pasek opcji pokazuje liczbę i rodzaje zaznaczonych elementów („Zaznaczono 12: 5 mebli, 4 ściany, 3 okna”). Kliknięcie rodzaju ujmuje go z zaznaczenia.
   - Delete usuwa wszystkie zaznaczone elementy w jednym kroku cofania, po jednym potwierdzeniu.
2. **Prostokąt na rzucie** (Shift+przeciąganie lewym przyciskiem)
   - Przeciąganie w prawo zaznacza tylko elementy całe w środku prostokąta.
   - Przeciąganie w lewo zaznacza wszystko, czego prostokąt dotknie.
   - Shift i tak dodaje do zaznaczenia, więc prostokąt dokłada elementy do już zaznaczonych.
   - Samo przeciąganie lewym przyciskiem dalej przesuwa widok.
3. **Działania na grupie**
   - M przesuwa wszystkie zaznaczone elementy razem, R je obraca.
   - Ctrl+C, Ctrl+X i Ctrl+V kopiują, wycinają i wklejają, także na inne piętro.
   - Ctrl+D duplikuje.

## Poza zakresem
- Zmiana właściwości wielu elementów naraz (np. koloru okien).
- Przełączanie nakładających się elementów klawiszem Tab.
- Filtr typów jako osobne okno: wystarczy ujmowanie rodzaju z paska opcji.

## Czego nie wolno zepsuć
- Pojedyncze kliknięcie zachowuje się dokładnie jak dziś. Zaznacza jeden element i pokazuje jego opcje.
- Okno, które ma zaznaczona ściana, idzie razem z nią. Nie liczy się go podwójnie i nie usuwa dwa razy.
- Cofanie (Ctrl+Z) przywraca całą grupę w jednym kroku.
- Spacer, rysowanie i inne narzędzia nie reagują na nowe skróty.

## Podejścia
- **Wybrane:** `selectedItem` zostaje jako element główny, czyli ten, którego opcje pokazuje pasek. Obok niego jest zbiór wszystkich zaznaczonych elementów. Podświetlanie pyta jedną funkcję, czy dany element jest zaznaczony. Dzięki temu 191 miejsc korzystających z `selectedItem` działa dalej bez zmian. Czysta logika zbioru (dodaj, ujmij, klucze, liczenie rodzajów) i sprawdzanie, co leży w prostokącie, trafiają do nowego modułu `selection.js` z testami. Ten moduł może napisać Gemini.
- **Odrzucone: zamiana `selectedItem` na tablicę wszędzie.** Wymaga zmian w 191 miejscach i grozi błędami w opcjach pojedynczego elementu.
- **Odrzucone: prostokąt samym przeciąganiem i przesuwanie widoku środkowym przyciskiem.** Zmienia nawyk, który użytkownik już ma.

## Decyzje
- Ctrl i Shift działają tak samo, bo to najprostsze i nie wymaga pamiętania różnicy.
- Prostokąt działa tylko na rzucie (2D). W widoku 3D przeciąganie dalej obraca kamerę.
- Prace idą w trzech krokach, w kolejności celów. Każdy krok jest osobno sprawdzony i zatwierdzony.

## Zostawione wykonawcy
- Wygląd prostokąta zaznaczania.
- Dokładny tekst w pasku opcji.
- Które rodzaje elementów obsługuje Ctrl+A. Ma ich być tyle, ile da się sensownie usunąć z piętra.
