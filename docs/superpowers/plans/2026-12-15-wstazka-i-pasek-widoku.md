# Wstążka i dolny pasek widoku — plan wdrożenia

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Płaska wstążka z ikonami liniowymi i dolny pasek widoku, bez zmiany działania narzędzi.

**Architecture:** Zmiana HTML i CSS w `index.html` przy zachowaniu identyfikatorów i atrybutów `data-*`. Ikony jako sprite `<symbol id="i-nazwa">`, używane przez `<svg class="ico"><use href="#i-nazwa"/></svg>`. W `app.js` tylko miejsca, które podmieniają treść przycisków, oraz obsługa dolnego paska.

**Tech Stack:** HTML, CSS, Vanilla JS, Three.js r160, ikony Lucide (ISC).

**Spec:** `docs/superpowers/specs/2026-12-15-wstazka-i-pasek-widoku-design.md`

## Global Constraints
- Działanie offline, bez nowych zależności w czasie pracy aplikacji.
- Zachowane wszystkie `id` używane przez `app.js` oraz `data-tool`, `data-tab`, `data-catalog`, `data-mep`.
- Zero emoji na wstążce i dolnym pasku. Teksty po polsku.
- Projekt nie ma testów automatycznych; sprawdzenie odbywa się w przeglądarce. Bez commitów (użytkownik o nie nie prosił).

## Review Focus
1. Przełączenie widoku lub pięter: ikona przycisku ma zostać.
2. „Dopasuj” na pustej kondygnacji: brak błędu, widok domyślny.
3. „Dopasuj” dla domu ok. 20 m i w wąskim oknie: budynek mieści się w kadrze.
4. Wejście i wyjście ze spaceru: dolny pasek znika i wraca, przełącznik pokazuje właściwy tryb.
5. Okno ok. 1000 px: dolny pasek nie nachodzi na panel kompasu.

## Zadania
- [x] **1. Ikony i kolory** (`index.html`, `wwwroot/lib/LUCIDE_LICENSE.txt`): sprite, klasa `.ico`, zmienne w `:root`. Sprawdzenie: każde `<use>` wskazuje istniejący `<symbol>`.
- [x] **2. Górna wstążka** (`index.html`): przyciski, zakładki, grupy, pasek opcji, przełącznik `#btn-mode-project` / `#btn-walkthrough`. Sprawdzenie: lista `id` i `data-*` przed i po jest zgodna poza świadomie usuniętymi.
- [x] **3. Dolny pasek** (`index.html`, `app.js`): `#view-toolbar` z `qs-view-iso`, `qs-view-top`, `qs-view-wall`, `nav-zoom-out`, `nav-zoom-in`, `nav-zoom-fit`, `btn-toggle-grid`, `qs-full-house`, `btn-toggle-view-toolbar`. Usunięte: `qs-select`, `qs-draw-wall`, `qs-place-column`, `qs-place-garage-door`.
- [x] **4. `app.js`**: `setButtonLabel(btn, text)` zmienia tylko podpis; `resetCameraCenterFit()` liczy kadr ze ścian i słupów aktywnej kondygnacji, a limity zoomu rosną do rozmiaru budynku.
- [x] **5. Sprawdzenie** według sekcji „Sprawdzenie” w projekcie i Review Focus, na końcu w aplikacji WPF.
- [x] **6. Dokumentacja**: README i CLAUDE.md (ikony, dolny pasek).
