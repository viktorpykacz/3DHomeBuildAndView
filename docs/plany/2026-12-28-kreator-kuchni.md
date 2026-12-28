# Kreator kuchni: wnętrza szafek, edycja ściany i dokumenty dla stolarza

Stan: zaakceptowany 2026-12-28. Etapy K1 i K2 zrobione 2026-12-28; K3 i K4 niezaczęte.

## Po co
Kreator układa dziś rzędy szafek, ale szafka to pełny klocek z frontem. Po rozbudowie każdą szafkę da się urządzić w środku, otworzyć w spacerze, a cały projekt oddać stolarzowi z wymiarami.

## Jak jest teraz
- Układy: jeden rząd, L, U i wyspa; zlew, zmywarka, płyta, okap, lodówka, blendy, blat, listwa, fartuch.
- Kreator to jedno okno z listą pól. Po wstawieniu nie da się wrócić do całości, tylko przesuwać i usuwać pojedyncze szafki.
- Szafka z szufladami ma zawsze trzy równe fronty. Szafka narożna to zwykła szafka 90 cm. Nie ma piekarnika do zabudowy, cargo, koszy ani szafek otwieranych do góry.

## Sposoby
1. Tylko ustawienia pojedynczej szafki, bez widoku całości. Najmniej pracy, ale zmiana szerokości jednej szafki psuje rząd.
2. **Okno „Kuchnia” z widokiem ściany, a szafki dalej są zwykłymi meblami (wybrane do propozycji).** Ścianę kuchni program już umie rozpoznać po meblach, więc stare projekty też się otworzą, a przesuwanie, cofanie i wydruki działają bez zmian.
3. Osobny obiekt „kuchnia” zapisany w projekcie. Czystszy zapis, ale stare kuchnie trzeba by przerabiać i wszystkie narzędzia mebli pisać drugi raz.

## Zapis
Szafka dostaje pole `cabinet`: strefy od dołu do góry, każda z wysokością, frontem i wnętrzem. Brak pola oznacza dzisiejszy wygląd. Liczby formatek, okuć i długości nigdy nie są zapisywane. Układ i formatki liczy nowy moduł `cabinet.js` (czyste funkcje, testy).

## Etap K1. Wnętrze szafki
- Prawdziwy korpus: boki, wieniec, plecy, półki.
- Fronty: szuflady o różnych wysokościach (1 do 5), drzwi lewe, prawe i podwójne, szuflada nad drzwiami, front otwierany do góry, witryna, szafka otwarta.
- Wnętrza: półki, szuflady ukryte za drzwiami i w dużej szufladzie, cargo, kosze na odpady, szafka pod zlew z wycięciem na syfon, narożna z karuzelą albo wysuwem, wkłady na sztućce i talerze.
- Okno „Szafka” z rysunkiem frontu i przekroju; gotowe zestawy jednym kliknięciem.
- **Wszystko się otwiera.** Każde drzwi, szuflada, cargo, kosz, karuzela i front do góry porusza się osobno i płynnie:
  - w spacerze klawiszem E albo kliknięciem, z podpisem, co się otworzy;
  - w widoku 3D projektu i w podglądzie okna „Szafka” kliknięciem przy włączonym „Otwieraj fronty”, żeby zwykłe kliknięcie dalej zaznaczało szafkę; do tego „Otwórz wszystkie” i „Zamknij wszystkie”.
- **Szuflady za drzwiczkami.** Najpierw otwierają się drzwi, potem każda szuflada w środku osobno. Szuflada wewnętrzna ma niski front bez uchwytu i nie wysunie się przy zamkniętych drzwiach, a zamknięcie drzwi najpierw ją chowa. Tak samo działa szuflada ukryta w dużej szufladzie.
- Otwarcie to stan widoku: nie zapisuje się w projekcie i nie trafia na wydruki.
- Wnętrze rysuje się tylko w otwartych szafkach, żeby spacer pozostał płynny.

Gotowe, gdy: w szafce 80 cm z szufladami niską, średnią i wysoką każda wysuwa się osobno, w szafce z drzwiami i trzema szufladami w środku szuflady działają dopiero po otwarciu drzwi, a stary projekt wygląda jak dotąd.

## Etap K2. Okno „Kuchnia”
- Widok ściany z przodu z wymiarami; kliknięcie szafki pokazuje jej ustawienia obok, model obraca się w podglądzie 3D.
- Dodawanie, usuwanie, zamiana miejscami, podział i łączenie szafek. Zmiana szerokości przesuwa sąsiednie, blenda bierze resztę, blat i fartuch idą za rzędem.
- Wejście z kreatora od razu po wstawieniu i później z zaznaczonej szafki.
- Styl całej kuchni w jednym miejscu: fronty dolne i górne osobno, korpus, blat, uchwyty, cokół.

Gotowe, gdy: w istniejącej kuchni zmiana szafki 60 na 80 cm nie zostawia dziury ani nakładania.

## Etap K3. Słupki, sprzęt i górne rzędy
- Słupki: piekarnik i mikrofala na wygodnej wysokości, spiżarka z wysuwem, lodówka w zabudowie, szafka gospodarcza.
- Piekarnik pod płytą, zmywarka 45 i 60 cm, okap w szafce, pralka w zabudowie.
- Szafki wiszące 40, 60, 80 i 100 cm, drugi rząd pod sufit, szafka wisząca narożna, półki otwarte.
- Boki wykończeniowe, listwa LED pod szafkami, grubość i materiał blatu, zlew podwieszany.

Gotowe, gdy: kuchnia L ze słupkiem na piekarnik i rzędem pod sufit wstawia się z kreatora bez poprawek.

## Etap K4. Kontrola i dokumenty dla stolarza
- Sprawdzenie: szuflady i drzwi zderzające się w narożniku albo ze ścianą, okap za nisko nad płytą, gniazdka i woda względem szafek, przejście przy otwartej zmywarce.
- Lista formatek: element, wymiary, materiał, sztuki, oklejane krawędzie; lista okuć: zawiasy, prowadnice, podnośniki, nóżki, uchwyty.
- Karta każdej szafki z wymiarami, rzut i widoki ścian z numerami szafek, blat z wycięciami na zlew i płytę.
- PDF i CSV.

Gotowe, gdy: suma szerokości i wysokości formatek zgadza się z wymiarem szafki w testach, a każda szafka z rysunku jest na liście.

## Poza planem
- Ceny i wycena.
- Produkty i numery katalogowe konkretnych sklepów, składanie zamówień.
- Rozkrój płyt i otwory pod okucia. Wymiary szuflad zależą od systemu prowadnic, więc stolarz musi je potwierdzić; dopisek o tym jest na każdej liście.
