# AGENTS.md — Developer & AI Agent Guidelines for 3DHomeBuildAndView

Ten dokument zawiera specyfikację architektoniczną, wytyczne i instrukcje dla autonomicznych agentów AI (np. Antigravity, Claude Code, Cursor, Copilot, Devin) pracujących w repozytorium **3DHomeBuildAndView**.

---

## 1. Przegląd Projektu i Architektury

Projekt to aplikacja desktopowa CAD/BIM dla systemu Windows, łącząca wydajność .NET 9 WPF z silnikiem renderującym 3D Three.js osadzonym przez Chromium WebView2.

### Główne komponenty:
1. **Host Desktopowy (C# / .NET 9 WPF):**
   * [`StandaloneApp/MainWindow.xaml.cs`](StandaloneApp/MainWindow.xaml.cs): Okno główne hostujące kontrolkę WebView2, zarządzające asynchronicznym mostkiem IPC (`WebMessageReceived` / `PostWebMessageAsJson`).
   * [`StandaloneApp/PdfCadParser.cs`](StandaloneApp/PdfCadParser.cs): Natywny silnik parsowania wektorów z plików PDF (strumienie `/OC` Optional Content, operatory `m`, `l`, `c`, `re`, teksty `Tj`), uniwersalna klasyfikacja warstw (ściany, okna, drzwi) i wykrywanie skali.
   * [`StandaloneApp/wwwroot/bim-recognition.js`](StandaloneApp/wwwroot/bim-recognition.js): Rozpoznawanie ścian, słupów i otworów z wektorów rzutu (czyste funkcje, testy w `tests/`).
   * [`StandaloneApp/wwwroot/floors.js`](StandaloneApp/wwwroot/floors.js): Geometria kondygnacji — obrys stropu z otworami, ściany zewnętrzne, wyrównanie rzutów między piętrami (czyste funkcje, testy w `tests/`).
   * [`StandaloneApp/wwwroot/roof.js`](StandaloneApp/wwwroot/roof.js): Połacie, łączenie dachów, okna dachowe, kolankowe i lukarny, wierzch ścian i kształt okien pod skosem (czyste funkcje, testy w `tests/`).
   * [`StandaloneApp/wwwroot/furniture.js`](StandaloneApp/wwwroot/furniture.js): Katalog mebli i ich modele z prostych brył (testy w `tests/`).
   * [`StandaloneApp/wwwroot/furniture-recognition.js`](StandaloneApp/wwwroot/furniture-recognition.js): Rozpoznawanie mebli na rzucie (czyste funkcje, testy w `tests/`).
   * [`StandaloneApp/wwwroot/stairs.js`](StandaloneApp/wwwroot/stairs.js): Stopnie schodów i ich odczyt z rzutu CAD (czyste funkcje, testy w `tests/`).
   * [`StandaloneApp/wwwroot/rooms.js`](StandaloneApp/wwwroot/rooms.js): Pomieszczenia z rzutu i z zamkniętych układów ścian (czyste funkcje, testy w `tests/`).
   * [`StandaloneApp/wwwroot/stats.js`](StandaloneApp/wwwroot/stats.js): Statystyki domu, pięter i pomieszczeń oraz zapis do CSV (czyste funkcje, testy w `tests/`).
   * [`StandaloneApp/wwwroot/walk.js`](StandaloneApp/wwwroot/walk.js): Kolizje ze ścianami i miejsce startu w spacerze (czyste funkcje, testy w `tests/`).
2. **Frontend CAD / Three.js (Vanilla JS + HTML5 + CSS):**
   * [`StandaloneApp/wwwroot/index.html`](StandaloneApp/wwwroot/index.html): Struktura UI — wstążka narzędziowa w stylu Autodesk Revit / AutoCAD, contextual options bar, interaktywne okno Auto-BIM, róża wiatrów / kompas oraz pasek telemetryczny.
   * [`StandaloneApp/wwwroot/app.js`](StandaloneApp/wwwroot/app.js): Główny silnik aplikacji — sceny Three.js r160, procedury generowania geometrii ścian (z otworowaniem stolarki), słupy, meble parametryczne, instalacje MEP, silnik kolizji/spaceru FPP, historia Undo/Redo oraz Auto-BIM 2D preview canvas.
3. **Unity Engine Prototype (C#):**
   * [`Assets/_Project/`](Assets/_Project/): Moduły logiki procedur Unity (solvery topologii grafu ścian, mesh buildery, generatory MEP) służące jako wzorzec algorytmiczny. Nie są częścią aplikacji desktopowej; opisuje je `SYSTEM_DESIGN_DOCUMENT.md`.

Szczegóły architektury (mostek IPC, model stanu, potok Auto-BIM) znajdują się w [`CLAUDE.md`](CLAUDE.md).

---

## Współpraca Claude Code i Antigravity CLI

Prowadzi Claude Code. Antigravity CLI (Gemini) wykonuje zlecenia z `tools/zlecenia/` w osobnym worktree na gałęzi `agy/<zadanie>`: zmienia tylko pliki z listy w zleceniu, nie robi commitów, nie scala i nie wypycha, a kończy raportem. Gdy pracujesz bez zlecenia (np. użytkownik prosi o kontynuację, bo Claude nie ma limitu), też pracuj na własnej gałęzi `agy/...` i zapisz stan w planie etapu w `docs/plany/`. Zasady: [`docs/orkiestracja.md`](docs/orkiestracja.md).

---

## 2. Układ Współrzędnych i Konwencje BIM

1. **Przestrzeń 3D (Three.js):**
   * `X`: Oś pozioma (lewo/prawo)
   * `Y`: Oś pionowa (wysokość kondygnacji, elewacja podłogi / sufitu)
   * `Z`: Oś głębokości (przód/tył)
2. **Konwencja orientacji ścian (Auto-BIM; ściany rysowane ręcznie mogą mieć dowolny kąt):**
   * **Ściany poziome (H):** Ściśle $Z_1 = Z_2$ (długość wzdłuż osi X; 0% odchyłki kątowej).
   * **Ściany pionowe (V):** Ściśle $X_1 = X_2$ (długość wzdłuż osi Z; 0% odchyłki kątowej).
   * **Narożniki ścian:** Corner snapping 1D (tolerancja $\approx 0{,}38\text{ m}$) przyciąga końce ścian do prostopadłych ścian stykających się.
3. **Otwory stolarki (Openings):**
   * Otwory są dziećmi obiektu ściany (`wall.openings[]`) i są definiowane przez:
     * `dist`: odległość środka otworu od punktu początkowego ściany wzdłuż jej wektora kierunkowego.
     * `width`: szerokość otworu w metrach.
     * `height`: wysokość otworu w metrach.
     * `sill`: wysokość parapetu od podłogi ($0{,}0\text{ m}$ dla drzwi i bram garażowych, $\approx 0{,}85\text{ m}$ dla okien).
     * `type`: `'WINDOW'`, `'DOOR'`, `'GARAGE_DOOR'`.
4. **Rozpoznawanie rzutów (Zasada krytyczna):**
   * Każda ściana, słup i otwór musi mieć dowód na rysunku. Nie wstawiaj elementów domyślnych ani „na zapas”; niepewne oznaczaj `uncertain: true`.
   * Typ otworu wynika z symbolu, nigdy z samej szerokości.
   * Ściany i otwory rozpoznaje `bim-recognition.js`, meble `furniture-recognition.js`, pomieszczenia `rooms.js`. Po zmianie uruchom `node --test "tests/*.test.mjs"`.

---

## 3. Kompilacja i Uruchamianie

### Budowanie projektu:
```powershell
dotnet build StandaloneApp/HomeBuilderStandalone.csproj -c Release
```

### Uruchamianie aplikacji:
```powershell
dotnet run --project StandaloneApp/HomeBuilderStandalone.csproj -c Release
```

### Walidacja składni JavaScript:
Przed commitem kodu JS zawsze sprawdź poprawność składni:
```powershell
Get-Content -Raw StandaloneApp/wwwroot/app.js | node --input-type=module --check
```

Testy automatyczne obejmują tylko rozpoznawanie rzutów i geometrię kondygnacji, dachu i schodów (`node --test "tests/*.test.mjs"`), lintera nie ma. Zmiany w `wwwroot/` wymagają tylko ponownego uruchomienia aplikacji (host serwuje pliki ze źródeł), zmiany w C# wymagają kompilacji.

### Obsługa blokad plików .exe:
Jeśli proces `3DHomeBuildAndView.exe` działa w tle podczas kompilacji, zablokuje pliki binarne w `bin/Release/`. Przed budowaniem zamknij go poleceniem:
```powershell
Stop-Process -Name "3DHomeBuildAndView" -Force -ErrorAction SilentlyContinue
```

---

## 4. Zasady Pisania Kodu i Bezpieczeństwa

1. **Czystość repozytorium Git:**
   * Nigdy nie commituj katalogów `bin/` ani `obj/` (są ignorowane w `.gitignore`).
   * Lokalne kopie bibliotek JavaScript (Three.js, GLTFLoader) znajdują się w `StandaloneApp/wwwroot/lib/`.
2. **Zachowanie integralności kodu:**
   * Nie zastępuj działających procedur Three.js zewnętrznymi bibliotekami bez wyraźnej prośby użytkownika.
   * Nie hardkoduj nazw warstw CAD z konkretnych plików architektonicznych – algorytm klasyfikacji warstw musi działać uniwersalnie dla dowolnego rzutu.
   * Utrzymuj skróty klawiszowe (np. `Shift`, `M`, `R`, `Delete`, `Esc`, `Tab`, `V`, `Ctrl+N`, `Ctrl+S`, `Ctrl+O`, `Ctrl+Z`, `Ctrl+Y`).
3. **Styl komunikacji:**
   * Odpowiadaj zwięźle, w języku polskim, w formacie Markdown z klikalnymi linkami do plików.
