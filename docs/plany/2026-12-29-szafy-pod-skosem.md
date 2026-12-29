# Szafy pod skosem

Stan: projekt zatwierdzony 2026-12-29, wszystkie cztery kroki zrobione.

## Po co
Dziś `heightUnderRoof` obniża całą szafę do najniższego miejsca nad jej czterema rogami. Na kopii projektu domu dotyczy to 4 z 7 szaf na poddaszu:

| Szafa (szer. × gł.) | Skos | Dziś | Pod skosem |
|---|---|---|---|
| 2,83 × 0,60 m | opada w bok | cała 1,84 m | 2,30 m na ok. 2,37 m szerokości, dalej w dół do 1,84 m |
| 1,48 × 0,45 m (dwie) | opada do tyłu | cała 1,84 m | 2,29 m z przodu, 1,84 m z tyłu |
| 1,61 × 0,55 m | ukośnie, przy koszu dachu | cała 1,73 m | pełna wysokość z jednej strony, w dół do 1,73 m |

Był też błąd (poprawiony w kroku 1): obniżenie działało tylko w rysunku. Okno „Szafa”, sprawdzanie drzwi i dokumenty dla stolarza brały zapisaną wysokość (np. 2,30 m), więc formatki takiej szafy były za długie.

## Rozważone sposoby
- **Góra po skosie (wybrany).** Korpus i fronty docięte równolegle do dachu. Wykorzystuje całe miejsce, ale stolarz tnie płyty ukośnie.
- **Schodki.** Każda kolumna prosta, ale innej wysokości. Prostsze płyty, za to nad każdą kolumną zostaje trójkątna dziura.
- **Tylko niższa szafa**, czyli jak dziś, z poprawionymi wymiarami. Zostaje jako ustawienie „Równa”.

## Co widzi użytkownik
- Wstawianie bez zmian: te same narzędzia i dwa kliknięcia, początek zostaje tam, gdzie kliknięto. Podgląd od razu pokazuje kształt pod dachem.
- W oknie „Szafa”, w zakładce „Układ”, dochodzą dwa pola, widoczne tylko tam, gdzie skos ogranicza szafę: „Góra szafy” („Po skosie” albo „Równa”) i „Luz od skosu” (2 cm).
- „Wysokość” znaczy odtąd najwyższe miejsce szafy. Skos tylko ją obcina.
- Nowa szafa pod skosem zaczyna od „Po skosie”. Szafy już stojące wyglądają jak dotąd, dopóki się tego nie zmieni.
- Po przesunięciu szafy albo zmianie dachu kształt liczy się od nowa.

## Skos opadający w bok
- Przegroda nowej szafy staje w miejscu, gdzie skos zaczyna ją obcinać. Dzięki temu front ma najwyżej jeden ukośny brzeg.
- **Drzwi uchylne:** ukośny front, jedno skrzydło na kolumnę, zawiasy po wyższej stronie. Zawias po niższej stronie nie wchodzi w grę, bo wyższy róg uderzyłby w skos.
- **Drzwi przesuwne:** tor musi być poziomy, więc skrzydła jeżdżą tylko przed częścią o pełnej wysokości. Kolumny pod skosem dostają drzwi uchylne albo są otwarte.
- **Wnętrze:** szuflady, kosze i drążki wchodzą tylko do wysokości niższego boku kolumny. Nad nimi zostaje wnęka z ukośną górą.
- Kolumna, której niższy bok ma mniej niż 40 cm, dostaje stały panel zamiast drzwi.

## Skos opadający do tyłu
- Front jest prosty, o wysokości mierzonej przy licu. Boki i przegrody mają ścięty tylny róg, a góra jest ukośną płytą.
- Drzwi przesuwne i uchylne działają jak zwykle.
- Półki i szuflady powyżej tylnej ścianki są płytsze. Drążek schodzi tak nisko, żeby wieszaki nie dotykały skosu.

## Skos ukośny (kosz dachu, lukarna)
Traktowany jak opadający w bok: w każdym miejscu liczy się najniższy punkt na głębokości szafy. Trochę miejsca przepada, ale szafa na pewno się zmieści.

## Garderoba L i U
Każda ściana ma własny kształt. W narożniku obie szafy mają tę samą wysokość, czyli niższą z dwóch.

## Dokumenty i sprawdzanie
- Formatka ścięta ma wymiar prostokąta, z którego się ją wycina, oraz drugą długość i kąt, np. „2212 / 1752, 45°”. Karta pokazuje jej kształt. Powierzchnia płyt liczy się z prostokąta.
- Uwaga na karcie: wymiary pod skosem trzeba zmierzyć na budowie, bo model nie zna grubości wykończenia ani krzywizn.
- Sprawdzenie projektu ostrzega, gdy szafa zasłania okno dachowe.

## Ograniczenia
- Bez szafek kuchennych i łazienkowych pod skosem oraz bez schodków.
- Górna krawędź frontu jest prosta. Jeśli po ręcznej zmianie szerokości załamanie skosu wypadnie w środku kolumny, front ma pięć rogów, a karta o tym mówi.
- Belki więźby wystające do pokoju nie są brane pod uwagę.

## Budowa
- Zapis: tylko `wardrobe.top: 'SLOPE'` i `gap`. Brak znaczy „Równa”. Kształt nigdy nie jest zapisywany.
- Jedna funkcja w `app.js` podaje zarys szafy z `currentRoofFaces` (punkty wysokości wzdłuż szerokości i wysokość z tyłu). Korzystają z niej rysunek, okno, wydruki, sprawdzanie i dokumenty.
- `wardrobeModel`, `wardrobeZones` i `wardrobeBoards` dostają ten zarys. Bez niego muszą dawać dokładnie to co dziś (pilnują tego obecne testy).
- Potrzebna jest nowa bryła obok prostopadłościanu: płyta o dowolnym zarysie.

## Kroki
1. **Prawdziwa wysokość (zrobione).** Okno, sprawdzanie i dokumenty biorą wysokość obniżoną pod dachem. Poprawia błąd także dla szaf z równą górą.
2. **Skos w bok (zrobione).** Korpus, wnętrze i drzwi, ustawienie w oknie, podgląd przy wstawianiu.
3. **Skos do tyłu i garderoba L i U (zrobione).** „Góra szafy” i luz są wspólne dla wszystkich ścian garderoby. Wysokości w narożniku schodzą się same, bo obie ściany biorą zarys z tego samego dachu. Skos opadający do przodu zostaje przy równej górze.
4. **Dokumenty i sprawdzanie (zrobione).** Ścięte formatki z drugim bokiem i kątem, prawdziwe głębokości półek, okucia tylko do tego, co stoi w szafie, osobne karty z rysunkami ściętych płyt, ostrzeżenie o zasłoniętym oknie dachowym. Zlecenia dla Gemini: `skos-a` (formatki i okucia), `skos-b` (okno dachowe), `skos-c` (rysunki płyt).

Po każdym kroku program działa w całości, a szafy bez skosu wyglądają tak samo jak przedtem.
