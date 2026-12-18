# Zlecenie mat-a: rozbiór zrzutu ze sklepu na materiał

Etap 4a z `docs/plany/mapa-rozwoju.md` („Kreator własnych materiałów”). Tworzysz nowy czysty moduł `StandaloneApp/wwwroot/material-import.js` (bez DOM i bez Three.js) i testy `tests/material-import.test.mjs`. Do aplikacji podłączy to Claude, więc `app.js`, `index.html` i pliki `.cs` nie ruszasz.

Użytkownik wkleja zrzut ekranu strony produktu ze sklepu (płytka, blat, panel, front). Tekst z obrazu odczytuje OCR Windows. Ty piszesz funkcje, które z tego tekstu i z pikseli wyciągają dane materiału.

## Funkcje do wyeksportowania

### 1. `parseProductText(lines)`
`lines` to tablica wierszy tekstu z OCR, w kolejności czytania. OCR robi błędy: `x` czytane jako `×`, `X` albo `*`, przecinek dziesiętny, spacje w liczbach.

Zwraca `{ widthCm, heightCm, name, code }`. Pola, których nie udało się znaleźć, mają wartość `null`.

- **Wymiar.** Wzorce typu `60x60 cm`, `120 × 60`, `60X120cm`, `30,5x60,5 cm`, `600x600 mm` (zamień na cm), `Wymiar: 59,7 x 119,7`, `Format 20x120`.
  - Liczby z jednostką mają pierwszeństwo przed liczbami bez niej.
  - Gdy pasuje kilka wymiarów, wybierz ten z wiersza zawierającego słowa `wymiar`, `format`, `rozmiar` albo `size`, a jeśli takiego nie ma, pierwszy.
  - Odrzuć wymiary, w których któraś liczba jest mniejsza od 1 cm albo większa od 400 cm.
  - Grubość (trzecia liczba, np. `60x60x2`) pomiń.
  - Zwróć liczby zaokrąglone do 0,1.
- **Kod.** Szukaj w tej kolejności:
  - EAN-13 albo EAN-8 z poprawną cyfrą kontrolną (cyfry mogą być rozdzielone spacjami);
  - wartość po `Nr ref`, `Kod`, `Indeks`, `SKU`, `Nr art`, `Art.` albo `Symbol` (bez dwukropka i białych znaków po bokach).
- **Nazwa.** Najdłuższy wiersz z co najmniej 2 słowami z liter (w tym polskich), który:
  - nie jest ceną (nie zawiera `zł`, `PLN`, `€` ani wzorca liczba z dwoma miejscami po przecinku);
  - nie jest wierszem wymiaru ani kodu;
  - nie zawiera słów `koszyk`, `dostawa`, `dodaj`, `kup`, `opinie`, `ocena`, `zaloguj` i podobnych (lista w stałej).
  - Długość nazwy przytnij do 80 znaków.

### 2. `findPhotoRect(gray, width, height)`
`gray` to `Uint8Array` jasności pikseli (0–255) obrazu `width × height`, wiersz po wierszu. Zwraca prostokąt zdjęcia produktu `{ x0, y0, x1, y1 }` w pikselach (x1 i y1 wyłącznie) albo `null`.

- **Tło** to mediana jasności pikseli na obwodzie obrazu.
- Podziel obraz na bloki 8×8. Blok jest **zajęty**, gdy co najmniej połowa jego pikseli różni się od tła o więcej niż 18 **albo** gdy odchylenie standardowe jasności w bloku przekracza 12.
- Znajdź spójne skupiska zajętych bloków (sąsiedztwo 4-kierunkowe). Wybierz skupisko o największym polu prostokąta obejmującego, z pominięciem skupisk:
  - o proporcjach powyżej 6:1 (paski tekstu);
  - o polu poniżej 4% obrazu.
- Zwróć prostokąt obejmujący to skupisko, przycięty do granic obrazu.

### 3. `averageColor(rgba, width, rect)`
`rgba` to `Uint8ClampedArray` (jak w `ImageData`). Zwraca średni kolor pikseli prostokąta jako `'#rrggbb'` (małe litery).

### 4. `textureSize(widthCm, heightCm, rect)`
Zwraca wymiar jednego powtórzenia tekstury w metrach: `{ width, height }`.
- Gdy obu wymiarów brak, zwróć `{ width: 0.6, height: 0.6 }`.
- Gdy brak jednego, policz go z proporcji prostokąta.
- Zaokrąglaj do 1 mm.
- Wymiary płytki dobierz do kierunku zdjęcia: jeśli zdjęcie jest wyraźnie (o ponad 20%) wyższe niż szersze, a wymiar ma szerokość większą od wysokości, zamień je.

## Testy
- `parseProductText`:
  - co najmniej 10 przykładowych zrzutów jako tablice wierszy, z błędami OCR i zbędnymi wierszami sklepu (cena, „Dodaj do koszyka”, dostawa);
  - `mm` zamienia się na cm;
  - EAN z błędną cyfrą kontrolną nie jest kodem.
- `findPhotoRect`:
  - syntetyczne obrazy: jasne tło, ciemniejszy prostokąt ze wzorem, paski „tekstu” obok;
  - wynik mieści się w prostokącie wzorcowym ± 8 px;
  - pusty obraz daje `null`.
- `averageColor` i `textureSize`: proste przypadki.

## Czego nie robić
- Nie zmieniaj innych plików.
- Nie dodawaj zależności.
- Komentarze pisz po polsku, styl jak w `section.js`.
