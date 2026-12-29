# AGENTS.md — zasady pracy agentów AI w 3DHomeBuildAndView

Aplikacja CAD/BIM dla Windows: cienki host .NET 9 WPF z WebView2, w nim silnik Three.js r160 (`StandaloneApp/wwwroot/`).

**Przed zmianą w kodzie przeczytaj [`CLAUDE.md`](CLAUDE.md).** Tam, i tylko tam, jest aktualny opis modułów, mostka IPC, modelu stanu i potoku Auto-BIM. Ten plik zawiera same zasady pracy, żeby oba opisy się nie rozjeżdżały.

`Assets/_Project/` i `Packages/` to osobny prototyp Unity (wzorzec algorytmiczny, poza aplikacją desktopową); opisuje go `SYSTEM_DESIGN_DOCUMENT.md`.

## Współpraca Claude Code i Antigravity CLI

Prowadzi Claude Code. Antigravity CLI (Gemini) wykonuje zlecenia z `tools/zlecenia/` w osobnym worktree na gałęzi `agy/<zadanie>`: zmienia tylko pliki z listy w zleceniu, nie robi commitów, nie scala i nie wypycha, a kończy raportem. Gdy pracujesz bez zlecenia (np. użytkownik prosi o kontynuację, bo Claude nie ma limitu), też pracuj na własnej gałęzi `agy/...` i zapisz stan w planie etapu w `docs/plany/`. Zasady: [`docs/orkiestracja.md`](docs/orkiestracja.md).

## Sprawdzanie zmian

Polecenia uruchamiaj z katalogu głównego repozytorium.

Składnia, po każdej zmianie `app.js` (zwykłe `node -c` nie wykrywa błędów w modułach):
```powershell
Get-Content -Raw StandaloneApp/wwwroot/app.js | node --input-type=module --check
```

Testy rozpoznawania rzutów, geometrii i pozostałych czystych modułów:
```powershell
node --test "tests/*.test.mjs"
```

Kompilacja, potrzebna po zmianach w C#:
```powershell
dotnet build StandaloneApp/HomeBuilderStandalone.csproj -c Release
```

Uruchomienie:
```powershell
dotnet run --project StandaloneApp/HomeBuilderStandalone.csproj -c Release
```

Zmiany w `wwwroot/` wymagają tylko ponownego uruchomienia aplikacji. Lintera nie ma. Działająca aplikacja blokuje pliki w `bin/`; przed kompilacją zamknij ją (jeśli to okno użytkownika, najpierw zapytaj):
```powershell
Stop-Process -Name "3DHomeBuildAndView" -Force -ErrorAction SilentlyContinue
```

## Zasady, których nie wolno łamać

- **Rozpoznawanie rzutów:** każda ściana, słup i otwór musi mieć dowód na rysunku. Nie wstawiaj elementów domyślnych ani „na zapas”; niepewne oznaczaj `uncertain: true`. Typ otworu wynika z symbolu, nigdy z samej szerokości.
- **Ściany z Auto-BIM są ortogonalne** (pozioma: `z1 === z2`, pionowa: `x1 === x2`); ściany rysowane ręcznie mogą mieć dowolny kąt.
- **Układ współrzędnych:** metry, Y w górę, X szerokość, Z głębokość.
- **Nie hardkoduj nazw warstw CAD** z konkretnych rysunków; klasyfikacja ma działać dla dowolnego rzutu.
- **Vanilla ES6+**, bez frameworków i paczek npm; biblioteki leżą w `StandaloneApp/wwwroot/lib/`. Nie zastępuj działającego kodu zewnętrzną biblioteką bez prośby użytkownika.
- **Zachowaj skróty klawiszowe** (`Shift`, `M`, `R`, `Delete`, `Esc`, `Tab`, `V`, `Ctrl+N`, `Ctrl+S`, `Ctrl+Shift+S`, `Ctrl+O`, `Ctrl+Z`, `Ctrl+Y`, `Ctrl+C`/`X`/`V`/`D`, `Ctrl+A`, `H`, `Shift+H`, `Alt+H`).
- **Nigdy nie commituj** `bin/` ani `obj/`.
- **Język:** interfejs, komunikaty w logach, dokumentacja i odpowiedzi dla użytkownika po polsku, zwięźle.
