# Zlecenie e5a: roczny bilans energii elektrycznej

Plan: `docs/plany/2026-12-27-elektryka-pv-energia.md`, etap E5a. Claude podłączy to do aplikacji (okno i wydruk). Czyste funkcje, bez DOM i Three.js, bez zmieniania argumentów, bez cen. Możesz importować `sunPosition` i `sunDirection` z `StandaloneApp/wwwroot/sun.js`.

## `StandaloneApp/wwwroot/energy.js`
Stałe eksportowane (typowe dla środka Polski), po 12 miesięcy:
- nasłonecznienie płaszczyzny poziomej kWh/m²: 22, 37, 75, 117, 155, 160, 158, 137, 90, 52, 24, 16;
- udział promieniowania rozproszonego: .70, .65, .58, .52, .50, .50, .50, .48, .50, .58, .68, .73;
- średnia temperatura °C: -2, -1, 3, 9, 14, 17, 19, 18.5, 13.5, 8.5, 3.5, 0.

1. `production({ arrays, place, north = 0, performance = 0.85, isShaded })`: `arrays`: `[{ kwp, tilt, azimuth }]` (azimuth w układzie planu od góry rzutu zgodnie z zegarem; `north` jak w `sunDirection` w `sun.js`, sprawdź znak w kodzie). Dla dnia 15. każdego miesiąca co godzinę: model izotropowy (bezpośrednie z kąta padania na płaszczyznę, rozproszone `(1+cos tilt)/2`, odbite 0,2), skalowany tak, że dla płaszczyzny poziomej wychodzi dokładnie wartość z tabeli. Ogranicz przelicznik przy niskim słońcu (sin wysokości ≥ 0,087). `isShaded(arrayIndex, dir, month)` zwraca udział zacienienia 0–1 i zmniejsza tylko część bezpośrednią. Wynik `{ months: [kWh] ×12, total, hourly: [[24 h średniego dnia] ×12], perKwp }`.
2. `consumption({ appliances, heating, hotWater, car })`:
   - `APPLIANCES`: lista `{ id, name, kwh }` rocznie z typowymi wartościami (lodówka, płyta, piekarnik, zmywarka, pralka, suszarka, oświetlenie, TV i komputery, rack z kamerami, rekuperator, pompy obiegowe, pozostałe); wejście `[{ id, kwh?, count? }]`;
   - `heating: { lossW, inside = 20, outside = -20, scop = 3.2 }`: `lossW` to projektowe straty ciepła przy `outside`; miesiąc grzewczy gdy średnia < 15; ciepło = `lossW / (inside - outside) * (17 - średnia) * godziny`, prąd = ciepło / scop;
   - `hotWater: { persons, litres = 50, cop = 2.8 }`, ΔT 40 K (1,163 Wh na litr i K);
   - `car: { km, per100 = 18 }`.
   Wynik `{ months, total, parts: [{ id, name, kwh, months }], hourly: [[24] ×12] }`; profil dobowy domowy z szczytem rano i wieczorem, ogrzewanie równo, auto w nocy (parametr `car.charge = 'NIGHT'|'DAY'`).
3. `balance({ production, consumption, battery: { kwh = 0, efficiency = 0.9, powerKw = 5 } })`: godzinowo dla średniego dnia każdego miesiąca (magazyn rozgrzany dwiema dobami), razy liczba dni: `{ months: [{ production, consumption, self, imported, exported }], totals, selfShare, coverage }`. Bilans się domyka: produkcja = własne zużycie + eksport + straty magazynu.
4. `checkInverter({ kwp, inverterKw, connectionKw })`: lista uwag po polsku: moc DC/AC poza 0,8–1,3; falownik mocniejszy niż moc przyłączeniowa.

## Testy `tests/energy.test.mjs`
Płaszczyzna pozioma daje tabelę × kWp × performance; południe 35° więcej niż wschód i północ (rocznie ok. 950–1150 kWh/kWp dla południa); zacienienie zmniejsza; `north` obraca; sumy części; magazyn zwiększa zużycie własne; domknięcie bilansu; brak zmian w argumentach.
