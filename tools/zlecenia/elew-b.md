# Zlecenie elew-b: obrazy na arkuszu wydruku

Zadanie B planu `docs/plany/elewacje-i-widoki.md` (przeczytaj „Ustalenia” i „Założenia”). Rozszerzasz `StandaloneApp/wwwroot/drawing.js` i jego testy `tests/drawing.test.mjs`. Do aplikacji podłączy to Claude, więc `app.js` nie ruszasz. **Nie zmieniaj zachowania istniejących funkcji**: wszystkie dotychczasowe testy mają przechodzić bez zmian.

## Do zrobienia w `drawing.js`

1. Nowy rodzaj elementu rysunku `{ type: 'image', x, y, width, height, href, opacity }`: obraz (np. `data:image/png;base64,...`) w metrach, `x, y` to lewy górny róg (y w dół kartki, jak inne elementy), `width, height` w metrach; `opacity` opcjonalne (brak = 1). W `drawItem` rysowany jako `<image x=".." y=".." width=".." height=".." href=".." preserveAspectRatio="none"/>` w milimetrach kartki (przez to samo przeliczenie `k`, `ox`, `oy` co inne elementy), `href` zabezpieczony `escapeXml`, atrybut `opacity` tylko gdy różne od 1. `itemBounds` liczy oba narożniki obrazu.
2. Arkusz z obrazami bez skali: gdy `drawing.pictures` jest niepustą tablicą `[{ href, aspect, caption }]` (`aspect` = szerokość / wysokość obrazu), `buildSheet` pomija `items`, `pad`, legendę i skalę i układa obrazy w polu rysunku (`sheetSize(format, isPortrait, false).area`):
   - siatka: 1 obraz → 1×1, 2 obrazy → 2×1 na kartce poziomej i 1×2 na pionowej, 3 lub 4 → 2×2 (kolejność wierszami od lewej górnej);
   - odstęp 4 mm od krawędzi pola i między komórkami; pod każdym obrazem w jego komórce podpis `caption` (rozmiar 3 mm, wyśrodkowany, `escapeXml`), z miejscem 6 mm na podpis;
   - obraz wpisany w resztę komórki z zachowaniem proporcji `aspect`, wyśrodkowany, cienka ramka 0.18 mm wokół obrazu;
   - tabelka jak dziś, ale w miejscu `1:${scale}` napis `bez skali` i bez podziałki (bez prostokątów podziałki i jej opisów); róża wiatrów jak dziś, jeśli podano `north`;
   - wynik ma `fits: true` i `place: null`, reszta pól jak dziś.
3. Nowa funkcja `export const isPictureSheet = drawing => Array.isArray(drawing.pictures) && drawing.pictures.length > 0`.

Wzór: istniejące `buildSheet`, `titleStrip`, `drawItem` w tym samym pliku.

## Czego nie robić

- Nie zmieniaj podpisów istniejących funkcji ani wyglądu istniejących arkuszy.
- Żadnych zależności od DOM ani Three.js, żadnych innych plików.

## Testy w `tests/drawing.test.mjs` (dopisz, nie zmieniaj istniejących)

- obraz `{ type: 'image', x: 0, y: 0, width: 5, height: 2, href: 'data:image/png;base64,AAA' }` razem z linią długości 1 w skali 1:100: element `<image` ma `width="50"` i `height="20"`, `preserveAspectRatio="none"`, bez `opacity`; z `opacity: 0.5` ma `opacity="0.5"`; `href` z `"` i `&` jest zabezpieczony;
- `itemBounds([{ type: 'image', x: 1, y: 2, width: 3, height: 4, href: '' }])` to `{ x0: 1, y0: 2, x1: 4, y1: 6 }`;
- arkusz z czterema obrazami (`aspect` 1.4, podpisy `Widok 1`…`Widok 4`, jeden z `<`): 4 elementy `<image`, wszystkie wewnątrz pola rysunku z `sheetSize`, proporcja szerokość / wysokość każdego równa 1.4 (0.01), podpisy obecne i zabezpieczone, napis `bez skali` jest, a `1:100` i prostokątów podziałki (`height="1.2"`) nie ma, `fits` to `true`;
- dwa obrazy na kartce poziomej leżą obok siebie (równe y), na pionowej jeden pod drugim (równe x);
- `isPictureSheet` dla `{ pictures: [] }`, `{ items: [] }` i `{ pictures: [{}] }`.
