# Zlecenie e1a: urządzenia elektryczne (bryły, symbole, pole widzenia kamery)

Plan: `docs/plany/2026-12-27-elektryka-pv-energia.md`, etap E1a. Claude połączy to z `mep.js` i `app.js`; ich nie ruszasz. Czyste funkcje, bez DOM i Three.js, bez zmieniania argumentów. Metry.

## `StandaloneApp/wwwroot/equipment.js`
1. `EQUIPMENT_TYPES`: obiekt w tym samym formacie co `MEP_TYPES` w `mep.js` (przeczytaj komentarz nad nim): `INVERTER` („Falownik 3-fazowy”, POWER, WALL, dół ok. 1,2 m, 0,53 × 0,47 × 0,2), `BATTERY` („Magazyn energii”, POWER, FLOOR, modułowy), `SUBBOARD` („Podrozdzielnica”, POWER, WALL), `RACK` („Szafa rack”, DATA, FLOOR i WALL, resizable), `CAMERA` („Kamera IP”, DATA, WALL i CEILING, elev 2,7, outdoor). `fromBottom`, `resizable`, `wallSize` według potrzeby.
2. `equipmentParts(category, size, options)`: bryły `{ shape: 'box'|'tube', mat, x, y, z, w, h, d }` w tym samym układzie co `groundParts` w `mep.js` (x i z to środek, y to spód, od 0); przód w stronę +z, całość mieści się w `size` ({ w, h, d }, znaczenie jak w `MEP_TYPES`: na ścianie h to wysokość, na podłodze d to wysokość). `options.mount`. `mat` tylko z: 'body', 'metal', 'white', 'glow', 'red', 'dark', 'glass'. Także `SWITCHBOARD` (drzwiczki, okienko z modułami). Null dla innych.
3. Magazyn: `batteryLayout(modules, moduleKwh = 2.56)`: 1–8 modułów w stosie ze sterownikiem na górze, zwraca `{ modules, kwh, size }`; `equipmentParts('BATTERY', size, { modules })` rysuje tyle modułów.
4. Rack: `rackLayout(units, items)`: `units` 6–42 (domyślnie 15), `items` z `RACK_ITEMS` (PATCH_PANEL 1U, SWITCH_POE 1U, NVR 2U, MINI_PC 2U, UPS 2U, PDU 1U), układ od dołu (UPS najniżej, patch panel najwyżej); zwraca `{ rows: [{ id, name, u, height }], free, fits, powerW }` z typową mocą każdego elementu. `equipmentParts('RACK', size, { units, items })` pokazuje półki w tych miejscach.
5. `EQUIPMENT_SYMBOLS`: dla każdego typu funkcja `({ w, h }) => łamane [[[u, v], ...], ...]`, jak `SYMBOLS` w `mep.js` (u wzdłuż ściany, v od ściany w głąb pokoju), czytelne na wydruku.
6. `viewCone({ x, z }, direction, { fov = 90, range = 15, walls = [] })`: wielokąt `[[x, z], ...]` widziany przez kamerę na planie; `direction` to wektor `{ x, z }`; `walls` to odcinki `[[x0, z0], [x1, z1]]` obcinające promienie (co ok. 2°). Wierzchołek w punkcie kamery; promień startuje 0,02 m od niej.

## Testy `tests/equipment.test.mjs`
Bryły każdego typu mieszczą się w `size`; liczba modułów zmienia kWh i liczbę brył; rack przepełniony daje `fits: false`; stożek bez ścian ma promień `range`, ściana w poprzek skraca; argumenty niezmienione.
