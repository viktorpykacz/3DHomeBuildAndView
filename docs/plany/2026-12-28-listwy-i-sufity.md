# Listwy i sufity: wskazywanie ścian i pokoi zamiast jednego okna

Stan: zaakceptowany 2026-12-28. Kroki 1 i 2 zrobione 2026-12-28.

## Po co
Okno „Listwy i sufit” ustawia wszystko naraz dla pokoju albo domu. Listwy na jednej ścianie nie da się wskazać, zmienić ani usunąć.

## Jak ma działać
- Przycisk „Listwy i sufity” na wstążce rozwija listę: listwa podłogowa, sufitowa, boazeria i sztukateria, obniżenie sufitu, taśma LED, belki.
- Po wybraniu pozycji ustawienia są w panelu „Właściwości”. Kliknięcie ściany kładzie element na niej, Shift+klik w całym pokoju.
- Element da się zaznaczyć narzędziem „Wybierz”, zmienić w panelu i usunąć klawiszem Delete. Polecenia obejmują też cały pokój i cały dom.
- Obniżenie sufitu: cały pokój, pas przy ścianie albo prostokąt. LED na krawędzi obniżenia albo osobno przy ścianie.

## Zapis
Ustawienia domu i pokoju zostają (`projectData.interior`, `interior` przy pokoju). Wyjątek na jednej ścianie leży przy ścianie (`wall.mouldings`), więc przechodzi przez przesuwanie, podział, lustro i ponowny import. Pas i taśma LED przy ścianie leżą tak samo przy ścianie, a prostokąty w `floor.ceilings`. Istniejące projekty wyglądają tak samo, poza dwiema poprawkami: listwa nie biegnie już przez otwartą podłogę między pokojami bez ściany, a sufitowa nie przerywa się nad drzwiami.

## Kroki
1. Listwy podłogowe i sufitowe.
2. Sufity i LED, z podglądem poza spacerem.
3. Boazeria, sztukateria i belki; stare okno znika. Boazeria na granicy pokoi bez ściany też ma zniknąć (listwy już tak mają).
4. Zestawienia i wydruki z nowych elementów.

## Poza planem
Sufity pod skosami najwyższego piętra: nadal bez listew sufitowych, obniżeń i belek.
