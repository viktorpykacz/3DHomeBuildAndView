# Zlecenie e4a: rozkład paneli fotowoltaicznych na dachu

Plan: `docs/plany/2026-12-27-elektryka-pv-energia.md`, etap E4a. Claude podłączy to do aplikacji. Czyste funkcje, bez DOM i Three.js, bez zmieniania argumentów. Metry, y w górę.

Przeczytaj w `StandaloneApp/wwwroot/roof.js`: `roofFaces`, `visibleRoofPieces`, `cutRoofWindows`, `cutChimneys`. Kawałek dachu to `{ roof, side, polygon: [{ x, z }] (rzut), a, b, c, vt }`, wysokość wierzchu `a*x + b*z + c`. Kawałki są rozłączne w rzucie, a otwory (okna dachowe, komin, lukarny) są już z nich wycięte.

## `StandaloneApp/wwwroot/pv.js`
`PV_DEFAULTS = { width: 1.13, height: 1.76, wp: 450, gap: 0.02, margin: 0.3, portrait: true, flatTilt: 15 }`, `readPv(pv)` uzupełnia i przycina wartości.
`layoutPanels(pieces, face, pv)`: `pieces` to wszystkie widoczne kawałki (po wycięciu otworów), `face` to `{ roof, side }` klikniętej połaci. Zwraca `{ panels, count, kwp, tilt, azimuth }`:
- kawałki połaci to te z tym samym `roof`, `side` i płaszczyzną;
- siatka w płaszczyźnie połaci (rzędy równolegle do okapu, wymiary paneli mierzone po skosie), rzędy od okapu, w poziomie wyśrodkowana;
- panel wchodzi tylko, gdy jego prostokąt powiększony o `margin` (w rzucie) w całości leży na kawałkach połaci (np. suma pól przecięć równa polu prostokąta);
- `panels`: `[{ key: 'rząd:kolumna', corners: [{ x, y, z }] ×4, off }]`; klucze z `pv.off` mają `off: true` i nie wchodzą do `count` i `kwp`;
- `tilt` w stopniach, `azimuth`: kierunek spadku połaci w układzie planu w stopniach zgodnie z zegarem od −Z (północ domu dodaje wywołujący);
- dach płaski (a = b = 0): panele pochylone o `flatTilt`, zwrócone na `pv.flatAzimuth` (domyślnie 180), rzędy rozsunięte tak, by przy słońcu 20° nad horyzontem rząd nie zacieniał następnego; narożniki mają odpowiednie y.
`pvTotals(layouts)`: `{ count, kwp, area }`.

## Testy `tests/pv.test.mjs`
Buduj kawałki funkcjami z `roof.js` (GABLE w obu kierunkach kalenicy, HIP z trapezem i trójkątem, FLAT): liczba paneli policzona ręcznie, komin i okno dachowe usuwają panele, margines, `off`, moc, azymut i nachylenie, brak zmian w argumentach.
