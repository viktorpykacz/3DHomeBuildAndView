# Edycja ścian jak w programach BIM

## Po co
Uchwyty końców ścian są wielkie, zaznaczona ściana traci swój wygląd, a po poprawce narożniki się rozjeżdżają. Edycja ma wyglądać i działać jak w profesjonalnych narzędziach.

## Warianty
- A. Sam wygląd: mały koszt, narożniki nadal się rozjeżdżają.
- **B. Wygląd i edycja (wybrany 2026-12-23):** przeciąganie, połączone ściany, wymiary tymczasowe.
- C. B oraz zmiana wysokości w 3D, dzielenie, przycinanie i przedłużanie: odłożone.

## Poza zakresem
Uchwyt wysokości w 3D, dzielenie, przycinanie, przedłużanie ścian.

## Wygląd
- Uchwyty końców: płaskie kółka o stałej wielkości na ekranie (ok. 12 px), białe z niebieską obwódką, pomarańczowe pod kursorem. Bez słupków i kul. Widoczne w rzucie i w 3D (u dołu ściany).
- Zaznaczona ściana, okno, drzwi: cienki niebieski obrys i lekkie półprzezroczyste zabarwienie; materiał nadal widać.
- Pod kursorem (narzędzie „Wybierz”): sam jaśniejszy obrys ściany, okna albo drzwi.

## Przeciąganie
- Ścianę przeciąga się myszą w rzucie, gdy jest już zaznaczona (pierwsze kliknięcie zaznacza, więc przesuwanie widoku się nie psuje). Ruch tylko w poprzek ściany, co 5 cm, z przyciąganiem do linii innych ścian.
- Koniec ściany przeciąga się wzdłuż niej (jak dotąd); Shift zwalnia kierunek (co 45°).
- Esc albo prawy przycisk anuluje; całość to jeden krok cofania.
- „Przesuń” z menu zachowuje się tak samo jak przeciąganie, ale rusza w dowolnym kierunku.

## Połączone ściany
- Ściany we wspólnym narożniku idą za przesuwaną: wydłużają się albo skracają.
- Ściany dobijające w środek przesuwanej (układ T) też idą za nią.
- Koniec przesuwanej ściany oparty o bok innej ściany zostaje na tej ścianie.
- Odcinki leżące w jednej linii z przesuwaną i z nią połączone przesuwają się razem (np. elewacja podzielona przez ścianę działową).
- Przeciągnięcie końca w narożniku przesuwa prostopadłą ścianę w bok, razem z jej połączeniami.
- Alt: tylko ta ściana, bez połączonych.
- Żadna ściana nie może zrobić się krótsza niż 20 cm; ruch zatrzymuje się na tej granicy.

## Wymiary tymczasowe
- Tylko w rzucie, gdy zaznaczona jest jedna ściana.
- Długość ściany oraz odstęp w świetle do najbliższej równoległej ściany po każdej stronie.
- Kliknięcie liczby otwiera pole; Enter zatwierdza, Esc anuluje. Długość zmienia koniec ściany, odstęp przesuwa zaznaczoną ścianę (z połączonymi).

## Co dzieje się z resztą
- Okna i drzwi zostają w tym samym miejscu domu, gdy zmienia się początek ściany; przesuwane są dopiero, gdy nie mieszczą się w skróconej ścianie (poprawka błędnego warunku).
- Wykończenia i pola płytek na ścianie oraz punkty instalacji zostają na swoich miejscach tak samo.
- Meble nie przesuwają się razem ze ścianą.

## Dla wykonawcy
Geometria połączeń i odstępów w nowym czystym module `wall-edit.js` z testami; `app.js` tylko rysuje i obsługuje mysz.
