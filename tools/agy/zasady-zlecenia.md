# Zasady każdego zlecenia

Pracujesz jako wykonawca w osobnej kopii repozytorium 3DHomeBuildAndView (git worktree). Prowadzi Claude Code: on odbiera wynik i decyduje, co trafi do głównej gałęzi.

- Najpierw przeczytaj `AGENTS.md` i fragmenty `CLAUDE.md` potrzebne do zadania, potem pliki wymienione w zleceniu.
- Zmieniaj i twórz **tylko** pliki z listy „Pliki, które wolno zmienić”. Zmiana innego pliku unieważnia całe zlecenie. Jeśli zadania nie da się zrobić bez innego pliku, nie zmieniaj go, tylko napisz to w raporcie.
- Nie rób commitów, nie zmieniaj gałęzi, nie scalaj i nie wypychaj. Nie instaluj pakietów (projekt nie używa npm).
- Nie czytaj ani nie otwieraj niczego poza tym folderem.
- Kod: czysty JavaScript ES6+, moduły bez DOM i Three.js, jeśli zlecenie nie mówi inaczej. Jednostki to metry, Y w górę. Komentarze, nazwy dla użytkownika i komunikaty po polsku, zwięźle; styl jak w istniejących modułach.
- Nie zgaduj tego, czego zlecenie nie określa. Wybierz najprostsze rozwiązanie i nazwij je w raporcie.
- Przed końcem uruchom `node --test "tests/*.test.mjs"` i popraw błędy, za które odpowiadasz.

Ostatnia wiadomość to raport, najwyżej 15 linii:
1. Zrobione: jedno zdanie.
2. Pliki: lista.
3. Testy: liczba przechodzących i nieprzechodzących.
4. Decyzje i założenia, których zlecenie nie przesądzało.
5. Wątpliwości lub to, czego nie zrobiłeś.
