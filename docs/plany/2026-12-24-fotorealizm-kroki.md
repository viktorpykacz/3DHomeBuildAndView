# Fotorealizm: kroki wdrożenia

Projekt: [2026-12-24-fotorealizm.md](2026-12-24-fotorealizm.md). Commit po każdym punkcie.

1. Odbicia i kolory: mapa otoczenia z nieba (`PMREMGenerator`), w rzucie i przekroju czarna (bez przebudowy shaderów), słabsze `hemiLight`; porównanie ACES i AgX na zrzutach.
2. Faktura: `relief.js` (`normalsFromHeight`, `heightNoise`) z testami; `patternCanvas` rysuje też mapę wysokości; mapy normalnych i połysku w `finishMaterial`, zwalniane w `evictFinishes`.
3. Wygładzanie po zatrzymaniu: `live-refine.js` (średnia klatek na karcie, przesunięcie kamery i słońca, okluzja z `occlusion.js`); tylko widok 3D i spacer, narzędzie „Wybierz”, jakość inna niż „Szybka”; ruch samej myszy bez zmiany obrazu go nie przerywa.
4. Próba B: `three-gpu-pathtracer` w wersji dla r160 w `scratchpad`, jeden pokój i widok z zewnątrz, pomiar czasu.
