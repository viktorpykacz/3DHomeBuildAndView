# Edycja ścian: kroki wdrożenia

Projekt: [2026-12-23-edycja-scian.md](2026-12-23-edycja-scian.md). Wykonanie w jednej sesji.

1. `StandaloneApp/wwwroot/wall-edit.js` i `tests/wall-edit.test.mjs`
   - `moveWall(walls, id, delta, { alone })` i `moveWallEnd(walls, id, end, point, { alone, free })` zwracają nową listę ścian.
   - `clearances(walls, id)`, `clearanceDelta(walls, id, side, value)`, `snapOffset(walls, id, offset)`, `wallNormal(wall)`.
   - Testy: narożniki idą za ścianą, T, ściany w jednej linii, limit 20 cm, Alt, otwory zostają w miejscu, odstępy.
2. `app.js`, `index.html`: nakładka HTML z kółkami na końcach zamiast słupków i kul; obrys i zabarwienie zaznaczonej ściany i otworu; obrys pod kursorem.
3. `app.js`: przeciąganie końca i całej ściany, „Przesuń” i pole długości przez `wall-edit.js`.
4. `app.js`: wymiary tymczasowe w rzucie.
5. Testy, kontrola składni, sprawdzenie w uruchomionej aplikacji; opis w `CLAUDE.md`.

## Na co uważać
- Ściany z importu PDF mogą dochodzić do lica, nie do osi: połączenie liczy się z tolerancją połowy grubości, a odstęp końca zostaje.
- Skrócenie ściany nie może wyrzucić otworu poza ścianę.
