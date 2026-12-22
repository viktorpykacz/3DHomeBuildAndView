# Zlecenie ar-a: zapis modelu do USDZ (AR Quick Look na iPhonie)

Etap 13, krok wspólny, z `docs/plany/mapa-rozwoju.md`. Do aplikacji podłączy to Claude, więc `app.js` i `index.html` nie ruszasz.

Tworzysz czysty moduł `StandaloneApp/wwwroot/usdz.js` (bez DOM, Three.js i zależności) i testy `tests/usdz.test.mjs`. Wzór stylu i wejścia: `StandaloneApp/wwwroot/model-export.js`. Komentarze i nazwy testów po polsku.

Wejście `meshes` jak w `model-export.js`: `[{ name, positions: Float32Array, normals?, indices?: Uint32Array, color: [r, g, b] liniowo 0..1, opacity? }]`, metry, y w górę.

## `mergeByColor(meshes)`
- Łączy siatki o tym samym kolorze i kryciu (zaokrąglenie jak `colorKey` w `model-export.js`) w jedną: `[{ color, opacity, positions: number[], normals: number[], indices: number[] }]`.
- Wierzchołki o tym samym położeniu (zaokrąglenie do 0,1 mm) i normalnej (do 0,01) są wspólne.
- Brak normalnych w siatce: policz normalną trójkąta. Trójkąty zdegenerowane (dwa te same wierzchołki po zaokrągleniu) pomiń. Puste siatki pomiń.
- Musi być szybkie dla 500 tys. wierzchołków (Map z kluczem tekstowym albo liczbowym, bez zagnieżdżonych pętli po wszystkich).

## `meshesToUsda(meshes, { scale = 1, origin = [0, 0, 0] } = {})`
Tekst USDA:
- nagłówek `#usda 1.0` z `defaultPrim = "Dom"`, `metersPerUnit = 1`, `upAxis = "Y"`;
- `def Xform "Dom" (assetInfo/kind = "component")` z `token preliminary:anchoring:type = "plane"` i `token preliminary:planeAnchoring:alignment = "horizontal"`; użyj poprawnego dla nich API schema `prepend apiSchemas = ["Preliminary_AnchoringAPI"]`;
- punkty już przeliczone: `(p - origin) * scale`, bez osobnej transformacji;
- dla każdej połączonej siatki `def Mesh` z `faceVertexCounts` (same 3), `faceVertexIndices`, `point3f[] points`, `normal3f[] normals` z `interpolation = "vertex"`, `extent`, `uniform token subdivisionScheme = "none"`, `uniform bool doubleSided = 1`, API `MaterialBindingAPI` i `rel material:binding`;
- materiał `UsdPreviewSurface`: `diffuseColor` (liniowo, jak na wejściu), `opacity`, `metallic = 0`, `roughness = 0.8`, wyjście `surface`;
- liczby najwyżej z 4 miejscami po przecinku (normalne 2–3), bez `NaN`, bez notacji `1e-7`, bez `-0`; składaj tekst przez tablicę i `join`.

## `zipStore(files)`
- `files`: `[{ name, bytes: Uint8Array }]`. Zwraca `Uint8Array`: archiwum ZIP bez kompresji (metoda 0), z poprawnym CRC-32, katalogiem centralnym i rekordem końca.
- Wymóg USDZ: dane każdego pliku zaczynają się pod adresem podzielnym przez 64. Dopełnij polem `extra` w nagłówku lokalnym: poprawny rekord extra (id 2 bajty, długość 2 bajty, zera), więc dopełnienie ma co najmniej 4 bajty albo jest go 0.
- Data i czas stałe (1980-01-01), żeby wynik był powtarzalny.

## `meshesToUsdz(meshes, options)`
`zipStore` z jednym plikiem `dom.usda`; zwraca `Uint8Array`. Pierwszy plik w archiwum musi być plikiem USD.

## Testy
- `mergeByColor`: dwa trójkąty tego samego koloru tworzące kwadrat dają jedną siatkę z 4 wierzchołkami i 6 indeksami; inny kolor albo krycie daje osobną; siatka z `indices`; siatka bez normalnych; zdegenerowany trójkąt.
- `meshesToUsda`: zgodne liczby punktów, normalnych i indeksów, indeksy w zakresie, `extent` po skali i przesunięciu, brak `NaN`, `e-` i `-0` jako liczby, nawiasy `{}`, `()` i `[]` się bilansują, każda `material:binding` wskazuje istniejący materiał.
- `zipStore`: własny odczyt archiwum w teście (nagłówki, katalog centralny, przesunięcia, CRC sprawdzone wartością znaną: „123456789” → 0xCBF43926), kilka plików o różnych długościach nazw i danych, każdy początek danych podzielny przez 64, bajty zgodne z wejściem.
- 200 tys. trójkątów w rozsądnym czasie (test poniżej 10 s).
