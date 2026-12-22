# Zlecenie sciana-a: jedna ściana przez kilka pięter i odcinków (część obliczeniowa)

Do aplikacji podłączy to Claude: `app.js`, `index.html` i `CLAUDE.md` nie ruszasz.

Nowy moduł `StandaloneApp/wwwroot/wall-plane.js`: czyste funkcje, bez DOM i Three.js, bez zmieniania argumentów. Metry, y w górę.

Lico ściany (`face`) to `{ start: { x, z }, dir: { x, z }, normal: { x, z }, half, from, to, y0, y1, ranges }`:
- `start`, `dir`: początek osi ściany i jej kierunek (wektor jednostkowy); `u` to odległość od `start` wzdłuż `dir`,
- `normal`: jednostkowa normalna lica na zewnątrz, `half`: odległość lica od osi,
- `from`, `to`: początek i koniec lica (u; w narożniku lico wychodzi poza oś, więc `from` bywa ujemne),
- `y0`, `y1`: wysokości bezwzględne dołu i góry lica,
- `ranges: [[u0, u1], …]`: części lica widoczne z zewnątrz; granice mogą być nieskończone i wychodzić poza `from..to`, kolejność dowolna, sąsiednie mogą się stykać.

## `planeFaces(target, faces, { offset = 0.05, gap = 0.35, rise = 1 } = {})`
Lica leżące w jednej płaszczyźnie z `target` i połączone z nim. Zwraca `[{ face, sign, shift }]`, zawsze z `target` na pierwszym miejscu (`sign: 1, shift: 0`), nawet gdy nie ma go w `faces`; bez powtórzeń.
- Wspólna współrzędna pozioma `s` jest liczona wzdłuż `target.dir` od `target.start`; dla każdego lica `s = shift + sign * u`, `sign` to 1 albo -1 (ściana narysowana w przeciwną stronę).
- Ta sama płaszczyzna: normalne zgodne (iloczyn skalarny > 0.9999) i płaszczyzny lic odległe najwyżej o `offset`. Ściany pod dowolnym kątem działają tak samo.
- Połączone (przechodnio, przez inne lica z tej samej płaszczyzny): odstęp widocznych części (`ranges` przycięte do `from..to`) w `s` najwyżej `gap` i odstęp w pionie najwyżej `rise`; nakładanie się to odstęp 0. Lico bez widocznej części (poza `target`) odpada.

## `splitAcross(rect, members)`
`rect: { s0, s1, y0, y1 }` (s0 < s1, wysokości bezwzględne), `members` z `planeFaces`. Zwraca `[{ face, u0, u1, y0, y1 }]`: części prostokąta na poszczególnych licach, w kolejności `members`, u rosnąco.
- `u0 < u1`; `y0`, `y1` liczone od `face.y0`; `y0` co najmniej 0.
- Przycięte do `from..to` i do `ranges`; stykające się lub nakładające zakresy (do 1 mm) dają jeden kawałek, rozłączne dają osobne.
- `y1: Infinity`, gdy prostokąt sięga góry lica (`rect.y1 >= face.y1 - 0.01`).
- Kawałki węższe lub niższe niż 2 cm odpadają (wysokość liczona po przycięciu do `face.y1`).
- Dodawanie i odejmowanie nie może zostawiać śmieci typu 2.4000000000000004: `u` i skończone `y` zaokrąglone do 0,1 mm.

## Testy: `tests/wall-plane.test.mjs`
Dwa piętra przesunięte o 4 mm; ściany narysowane w przeciwne strony (te same miejsca w świecie dla obu); dwa odcinki w linii o różnych grubościach, ale wspólnym licu; połączenie przechodnie i brak połączenia przez dużą przerwę; ściana cofnięta o 20 cm i lico po drugiej stronie tej samej ściany odpadają; ściana pod 30°; `ranges` z nieskończonością, stykające się i rozłączne; prostokąt od ziemi do dachu, tylko górne piętro, kończący się w połowie górnego piętra, wąski skrawek pominięty; brak zmian w argumentach.
