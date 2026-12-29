# Zlecenie wn2-a: nowe oprawy, kolor, zwis i kąt świecenia

Plan: `docs/plany/2026-12-29-wykonczenie-wnetrz.md`, etap 2. Claude podłączy wynik do aplikacji; `app.js`, `index.html` i `CLAUDE.md` nie ruszasz.

**Pracuj do końca w jednym przebiegu.** Odpowiedź bez użycia narzędzia kończy zlecenie, więc nie opisuj zamiarów: od razu zapisz test, potem kod, uruchom testy i dopiero wtedy napisz raport.

Rozszerz `StandaloneApp/wwwroot/luminaires.js`. Lampa bez nowych pól musi zwracać z `readLamp` i `fixtureParts` **dokładnie to samo co dziś**: zapisz w teście obecne wyniki dla wszystkich siedmiu opraw przed zmianą kodu.

## Nowe oprawy w `FIXTURES`
| Klucz | Nazwa | mount | lm | Uwagi |
|---|---|---|---|---|
| `TUBE` | Tuba natynkowa | CEILING | 600 | walec 8 × 12 cm |
| `TRACK` | Szynoprzewód z reflektorami | CEILING | 2400 | `linear`, `heads` 1–8 (domyślnie 3) |
| `CHANDELIER` | Żyrandol | CEILING | 2400 | zwis, 5 ramion z kloszami |
| `PENDANT_BAR` | Listwa nad stół | CEILING | 2200 | `linear`, zwis, dwa przewody |
| `PENDANT_GROUP` | Zestaw lamp wiszących | CEILING | 1800 | `linear`, zwis, `heads` 2–6 (domyślnie 3) |
| `MIRROR` | Kinkiet przy lustrze | WALL | 800 | `linear`, poziomy |
| `STEP` | Oprawa schodowa | WALL | 100 | 8 × 8 cm, wpuszczona |

Przy oprawach dodaj, gdzie ma sens, `hangs: true` (`PENDANT` też) i `beam`: domyślny kąt świecenia w stopniach (`SPOT` 38, `TUBE` 38, `TRACK` 24, `STEP` 60).

## Ustawienia w `readLamp`
Nowe pola trafiają do wyniku tylko wtedy, gdy zapisano je w lampie i pasują do oprawy: `finish` (klucz `LAMP_FINISHES`), `drop` (0,2–2,5 m, tylko `hangs`), `beam` (10–120, tylko oprawy z `beam`), `heads`, `dim` (1–99 %). Dla nowych opraw `heads` jest zawsze w wyniku.
- `LAMP_FINISHES`: `white`, `black`, `brass`, `copper`, `steel`, `wood`, każdy `{ name, color, roughness, metalness }`.
- `dropOf(lamp)`, `beamOf(lamp)` (null dla opraw bez kąta), `lampOutput(lamp)` = lumeny × `dim` / 100.

## Bryły
`fixtureParts` przyjmuje w trzecim argumencie także `drop` i `heads`. Układ jak dziś: z od sufitu albo ściany do pokoju, `x, y, z` to środek bryły, `tube` ma oś wzdłuż z. `drop` to odległość dołu oprawy od sufitu, domyślnie `PENDANT_DROP`. Materiały nadal `body`, `glow`, `cord`. Każda oprawa ma `glow`, dodatnie wymiary i `lightZ` dalej niż każda bryła; `turn` działa dla opraw `linear` na suficie jak w `LED_LINE`.

## Pozostałe funkcje
- `furnitureLamp(assetId, size)` → `{ y, kelvin, lumen }` dla `floor_lamp` i `table_lamp` (`y` w środku klosza: 0,16 m poniżej góry lampy podłogowej, 0,1 m poniżej góry stołowej), inaczej null.
- `beamPool(height, beam)` → promień plamy światła na płaszczyźnie odległej o `height`.
- `spotGrid(outline, { spacing, margin = 0.6, holes = [] })` → `[{ x, z }]` dla obrysu `[[x, z], ...]`: siatka równoległa do osi, wyśrodkowana w prostokącie obejmującym, odstępy równe w każdej osi i nie większe niż `spacing`, bez punktów poza obrysem, w `holes` i bliżej niż `margin` od ściany. Pokój za mały na odstęp daje jeden punkt w środku, o ile leży on w obrysie. `polygonContains` bierz z `rooms.js`.
- `applyScene`: scena może mieć `dim: { [id]: procent }`; wtedy wynik zapalonej lampy ma dodatkowo `dim`. Bez tego pola wynik jak dziś.

## Testy (dopisz w `tests/luminaires.test.mjs`)
Zamrożone wyniki dawnych opraw; granice każdego ustawienia i odrzucanie go przy złej oprawie; bryły wszystkich opraw dla skrajnych `drop`, `heads`, `length` i obu `turn`; siatka oczek w prostokącie, w kształcie L, z otworem i w bardzo małym pokoju; sceny z `dim` i bez.

Wspólne sprawdzenia: argumenty się nie zmieniają, wynik nie zawiera `NaN` ani `undefined`, puste dane nie powodują błędu. Wszystkie dotychczasowe testy przechodzą bez zmian w ich treści.
