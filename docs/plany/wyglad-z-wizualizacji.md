# Wygląd domu z wizualizacji

Cel: osobny plik projektu `test_1` z wyglądem jak na wizualizacji. Plik projektu i wizualizacja są prywatne i nie trafiają do repozytorium.

| Nr | Zadanie | Wykonawca | Pliki | Stan |
|---|---|---|---|---|
| 1 | Rama szczytu (geometria), dach wysunięty nad ramę, rury spustowe przy wolnym końcu okapu | Gemini (`dach-c`) | `gable-frame.js`, `roof.js`, testy | [~] |
| 2 | Rama szczytu w scenie, przekroju, elewacjach, zestawieniu i odległościach; edycja w opcjach dachu | Claude | `app.js`, `index.html` | [ ] |
| 3 | Daszek przy drzwiach: wysięg, wyjście w lewo i prawo, grubość, poziom, wykończenie | Claude | `app.js`, `index.html` | [ ] |
| 4 | Rynny przed licem dachu, nie w ścianie | Claude | `app.js` | [ ] |
| 5 | Projekt `test_1`: rama, daszek, lamele, grafit i biel, ogrodzenie | Claude | poza repozytorium | [ ] |

Dane: `roof.frames[]` = `{ end: 0 | 1, depth, width, band, finish? }`, `opening.canopy` = `{ depth, left, right, height, gap, finish? }`. Reszta wynika z nich przy każdej przebudowie sceny.
