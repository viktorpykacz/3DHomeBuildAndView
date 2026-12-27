# Współpraca Claude Code i Antigravity CLI (Gemini)

Dwa agenty pracują nad tym samym repozytorium. Claude Code prowadzi pracę, Antigravity CLI (`agy`, modele Gemini) wykonuje zlecone zadania. Celem jest oszczędzanie limitów obu narzędzi bez psucia sobie nawzajem pracy.

## Role

| Claude Code (prowadzący) | Antigravity CLI (wykonawca) |
|---|---|
| rozmowa z użytkownikiem, decyzje, plan etapu | zadania z gotowym opisem: nowy czysty moduł, testy, modele z brył |
| zmiany w `app.js`, `index.html`, C# i we wszystkim, co łączy moduły | powtarzalne zmiany w wielu plikach według wzoru |
| odbiór każdego zlecenia: zmiany, testy, aplikacja | przeszukanie lub streszczenie dużych plików, logów, rysunków |
| commity na `main` i scalanie gałęzi | dokumentacja według podanego zakresu, drugi przegląd zmian |

Drobnej poprawki w pliku, który Claude ma już przed sobą, nie zleca się: opis i odbiór kosztują więcej niż sama zmiana. Zlecenie opłaca się, gdy wykonawca przeczyta lub napisze dużo więcej, niż zajmie opis i sprawdzenie wyniku.

## Żeby agenty nie psuły sobie pracy

1. **Osobne miejsca.** `agy` nigdy nie pracuje w głównym folderze. Każde zlecenie dostaje własny `git worktree` na gałęzi `agy/<zadanie>`, zrobiony z ostatniego commita (`tools/zlec-gemini.mjs`). Główny folder należy do Claude i użytkownika.
2. **Przed zleceniem jest commit.** Worktree widzi tylko zatwierdzone pliki. Zmiany, których wykonawca ma użyć, najpierw idą do commita.
3. **Lista plików.** Zlecenie wymienia pliki, które wolno zmienić. Skrypt porównuje to z rzeczywistymi zmianami i oznacza zlecenie jako nieudane, jeśli wykonawca ruszył coś innego. Nie ufamy deklaracji, tylko `git diff`.
4. **Jeden pisarz na plik.** Dwa zlecenia działające jednocześnie nie mogą mieć wspólnego pliku. `app.js`, `index.html`, `CLAUDE.md`, `AGENTS.md` i pliki `.cs` zmienia tylko Claude, bo to w nich spotykają się wszystkie moduły.
5. **Scala tylko Claude.** Wykonawca nie robi commitów na `main`, nie scala i nie wypycha. Commit na gałęzi `agy/…` robi skrypt. Claude czyta zmiany (`git diff main...agy/<zadanie>`), uruchamia testy i dopiero wtedy przenosi je na `main` jednym commitem.
6. **Wynik sprawdza skrypt.** Testy uruchamia skrypt po zakończeniu pracy wykonawcy. Raport wykonawcy o tym, że „testy przechodzą”, niczego nie dowodzi.

## Stan prac

Plan etapu w `docs/plany/` jest jedynym miejscem, w którym zapisuje się stan zadań: osobnego `PLAN.md` nie ma. Każde zadanie ma tam numer, wykonawcę, listę plików i stan:
`[ ]` do zrobienia, `[~]` w trakcie (z nazwą gałęzi), `[?]` czeka na odbiór, `[x]` przyjęte na `main`. Stan zmienia Claude; tylko `[x]` oznacza, że zadanie jest gotowe.

## Zlecenie

`node tools/zlec-gemini.mjs --zadanie 5a --opis tools/zlecenia/5a.md --pliki "StandaloneApp/wwwroot/garden.js,tests/garden.test.mjs"`

Skrypt sprawdza limit Gemini (`agy usage`) i odmawia, gdy tygodniowego albo pięciogodzinnego limitu zostało mniej niż 5% (zużyte ponad 95%). Do opisu dopisuje wspólne zasady z `tools/agy/zasady-zlecenia.md`. Uruchamia `agy` bez okna, w trybie edycji, w piaskownicy i bez `--dangerously-skip-permissions`. Potem sprawdza listę plików, składnię i testy; jeśli testy padną, oddaje wykonawcy ich wynik (domyślnie raz). Na koniec robi commit na gałęzi i wypisuje krótki raport, a pełny zapis rozmowy zostaje w pliku obok worktree. Po odbiorze `--zadanie <id> --sprzataj` usuwa worktree i gałąź (piaskownica `agy` zostawia na nich blokadę usuwania, którą skrypt zdejmuje).

Opis zlecenia (`tools/zlecenia/<zadanie>.md`) zawiera:
- cel w jednym zdaniu i miejsce w planie etapu,
- wejście i wyjście: nazwy, sygnatury, kształt danych, wartości z planu,
- wzór do naśladowania (istniejący plik i funkcja),
- czego nie robić,
- testy, które mają powstać, z konkretnymi sprawdzeniami.

## Limity i przekazanie pracy

- Claude nie czyta pełnych zapisów pracy wykonawcy, tylko raport skryptu i zmiany.
- Gdy Claude kończy się limit: zatrzymuje się po skończonym kroku, zapisuje stan zadań w planie etapu i podaje gotowe polecenie `tools/zlec-gemini.mjs` dla następnego zadania. Gemini może je wykonać, ale nadal na własnej gałęzi; odbiór czeka na Claude.
- Gdy kończy się limit Gemini: skrypt odmawia zlecenia i Claude robi zadanie sam albo czeka.

## Prywatność

Kod wysyłany do Gemini trafia do Google. Folder `dane od architekta/` jest w `.gitignore`, więc nie ma go w worktree. Wykonawca nie czyta niczego poza swoim worktree, a w opisach zleceń nie ma adresu działki, nazwisk ani danych logowania.
