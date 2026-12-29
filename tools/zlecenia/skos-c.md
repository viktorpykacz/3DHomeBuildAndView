# Zlecenie skos-c: rysunki ściętych płyt na kartach

Plan: `docs/plany/2026-12-29-szafy-pod-skosem.md`, krok 4 (dokumenty). Nowy czysty moduł `StandaloneApp/wwwroot/cut-shapes.js`: bez DOM, Three.js i importów. Rysuje kartę ze ściętymi płytami, w stylu `cardSvg` z `StandaloneApp/wwwroot/joiner.js` (przeczytaj tę funkcję: nagłówek, ramka, kolory, wielkości liter, `escape`). Claude podłączy go do `joiner.js`; tego pliku nie zmieniaj.

**Pracuj do końca w jednym przebiegu.** Odpowiedź bez użycia narzędzia kończy zlecenie, więc nie opisuj zamiarów: od razu zapisz test, potem kod, uruchom testy i dopiero wtedy napisz raport.

## Dane
Płyta: `{ name, a, b, t, count, material, edges, shape? }`, wymiary w metrach. `shape` to zamknięty wielokąt `[[p, q], ...]` bez powtórzonego pierwszego punktu, p wzdłuż `a` (wysokość, 0 na dole), q wzdłuż `b` (0 z lewej), najmniejsze p i q równe 0. Zwykle 4 albo 5 punktów: prostokąt ze ściętym jednym górnym rogiem; bywa trójkąt, dwa załamania albo pionowy uskok (7–8 punktów). Kolejność punktów może być dowolna: zgodna albo przeciwna do wskazówek zegara.

## Funkcje
1. `CUTS_PER_CARD = 6`.
2. `cutCards({ numbers, title, boards })` → tablica kart `{ kind: 'CUTS', numbers, title: `${title}: ścięte płyty`, boards }`: tylko płyty z `shape`, po 6 na kartę, w kolejności wejścia; `[]`, gdy żadna nie ma `shape`.
3. `cutsSvg(card, x, y, w, h)` → tekst SVG jednej karty w prostokącie w milimetrach papieru. Ramka i nagłówek jak w `cardSvg` („Nr 4, 5  tytuł”). Siatka 3 kolumny × 2 rzędy. Typowa karta ma około 135 × 85 mm, ma też działać przy 180 × 65 mm.
   - Płyta w swoim polu: `a` pionowo w górę, `b` w prawo, wspólna skala w obu osiach, dobrana do pola z miejscem na napisy.
   - Zarys (0,25 mm), cieńszą przerywaną linią prostokąt `a × b`, z którego się ją wycina.
   - Przy każdym boku jego długość w pełnych milimetrach, na zewnątrz wielokąta, obrócona wzdłuż boku i nigdy do góry nogami. Boki krótsze niż 1 mm bez napisu. Napisy nie mogą na siebie nachodzić ani wychodzić poza pole płyty: przy krótkim boku odsuń napis dalej od zarysu.
   - Wewnątrz, przy każdym skośnym boku, kąt jego nachylenia od poziomu w całych stopniach, np. „45°”.
   - Pod rysunkiem nazwa i liczba sztuk, np. „Bok, 2 szt.”, przycięte do szerokości pola.
   - Wielkość liter 2,2 mm, nie mniej niż 1,7 mm, gdy brakuje miejsca.
   - Teksty z danych przechodzą przez `escape`.
4. `labelBoxes(card, x, y, w, h)` → `[{ board, text, corners: [[x, y] × 4] }]`: obrócone prostokąty wszystkich napisów z rysunków (szerokość litery 0,54 wielkości), użyte przez `cutsSvg` i przez testy.

## Testy `tests/cut-shapes.test.mjs`
1. Podział na karty: 0, 1, 6, 7 i 13 płyt, pomijanie płyt bez `shape`.
2. Długości boków i kąt policzone ręcznie dla boku szafy `[[0,0],[0,0.497],[2.212,0.497],[2.212,0.46],[1.752,0]]`.
3. Dla tej płyty, jej odbicia, trójkąta, płyty z dwoma załamaniami, z uskokiem, bardzo wąskiej (0,1 × 2,6) i niskiej szerokiej (0,3 × 1,2), w obu kolejnościach punktów i w obu wielkościach karty: żaden napis nie nachodzi na inny (rozdzielające osie obróconych prostokątów), każdy mieści się w karcie, brak `NaN` i `undefined`.
4. Znaki `<` i `&` w nazwie są zamieniane.
5. Argumenty się nie zmieniają.

Dwa testy w całym zestawie nie przechodzą już teraz i nie są Twoje: „RZUT PARTERU: 8 drzwi, 1 brama, 5 okien, 1 słup” i „RZUT PARTERU: meble”. Nie zmieniaj ich.
