# Zlecenie e2a: obwody elektryczne i przewody niskoprądowe

Plan: `docs/plany/2026-12-27-elektryka-pv-energia.md`, etap E2a. Claude podłączy to do aplikacji. Czyste funkcje, bez DOM i Three.js, bez zmieniania argumentów. Rodzaje punktów: `MEP_TYPES` w `StandaloneApp/wwwroot/mep.js` oraz nowe `INVERTER`, `BATTERY`, `SUBBOARD`, `RACK`, `CAMERA`.

## `StandaloneApp/wwwroot/circuits.js`
`planCircuits({ points, links = [], devices = [], options = {} })`
- `points`: `[{ id, category, floor, room, circuit? }]` (`floor` to numer kondygnacji, `room` nazwa albo '', `circuit` ręczny wybór użytkownika: id obwodu).
- `links`: `[{ switchId, lightId }]`; włącznik należy do obwodu swojej lampy, niepowiązany do oświetlenia swojego pokoju.
- `devices`: `[{ id, kind, floor, room }]`, kind: HOB (400 V), OVEN, DISHWASHER, WASHER, DRYER, FRIDGE, HOOD (okap; może iść z gniazdami kuchni). Każde z pozostałych ma własny obwód.
- Wynik `{ circuits, low, board, unassigned }`.
  - `circuits`: `[{ id, kind: 'LIGHT'|'SOCKET'|'DEVICE', name, floor, phases: 1|3, phase: 'L1'|'L2'|'L3'|'3F', cable: '3×2,5', section: 2.5, breaker: 'B16', rcd: 30, power, points: [id] }]`. `power` w W, typowa szacunkowa.
  - `low`: `[{ id, pointId, cable: 'U/UTP kat. 6' | 'RG-6', name }]`, osobny przewód z każdego LAN, WIFI, CAMERA (kat. 6) i TV (RG-6) do szafy rack.
  - `board`: `{ items: [{ name, modules, count }], modules, rows }`: wyłącznik główny 3P, ogranicznik przepięć, wyłączniki różnicowoprądowe 4P (najwyżej 6 obwodów na jeden), wyłączniki nadprądowe (1P = 1 moduł, 3P = 3), rząd 18 modułów, 20% rezerwy przy liczeniu rzędów.
- Zasady (stałe w eksportowanym `CIRCUIT_RULES`, nadpisywane przez `options`): światło 3×1,5 B10, najwyżej 12 lamp na obwód; gniazda 3×2,5 B16, najwyżej 10 punktów; kondygnacje osobno; kuchnia (/kuchni|aneks/i) osobne obwody po najwyżej 6; łazienka i WC osobny; zewnętrzne (SOCKET_OUTDOOR, SOCKET_POST, lampy GARDEN_LIGHT, DRIVE_LIGHT) osobne od domowych; punktów jednego pokoju nie dzielić, jeśli pokój mieści się w jednym obwodzie.
- Własne obwody: SOCKET_400 5×2,5 B16 3F; SAUNA_SUPPLY 5×2,5 B16 3F; HOB 5×2,5 B16 3F; HOT_TUB_SUPPLY 3×4 B20; EV_CHARGER 5×4 B20 3F; HEAT_SOURCE 5×2,5 B16 3F; INVERTER 5×4 B25 3F; BATTERY bez obwodu (podłączony do falownika, pomiń); RACK 3×2,5 B16; RECUPERATOR, GATE_SUPPLY 3×1,5 B10.
- SWITCHBOARD i SUBBOARD nie są punktami obwodów. Inne kategorie (woda, kanalizacja, grzejniki, nawiewy) pomiń bez wpisu; nieznane w warstwie prądu trafiają do `unassigned`.
- Identyfikatory czytelne i stabilne: O1, O2… (światło), G1… (gniazda), U1… (urządzenia), kolejność po kondygnacji, pokoju, id punktu. Ten sam wynik przy innej kolejności wejścia.
- Fazy obwodów 1F rozdziel tak, żeby sumy mocy były wyrównane.
- `CIRCUIT_COLUMNS` i `circuitCells(circuit)` do tabeli (wzór: `MEP_ITEM_COLUMNS` w `mep.js`).

## Testy `tests/circuits.test.mjs`
Limity, podział kuchni i łazienki, włącznik idzie z lampą, ręczny `circuit`, liczba modułów policzona ręcznie, wyrównanie faz, niezależność od kolejności, brak zmian w argumentach.
