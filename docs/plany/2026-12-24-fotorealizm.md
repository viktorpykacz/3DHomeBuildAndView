# Bardziej fotorealistyczna grafika

## Po co
Przed budową zobaczyć, jak dom naprawdę będzie wyglądał, z zewnątrz i w środku.

## Warianty
- A. Ładniejszy widok na żywo: średni koszt, widać poprawę, ale to nie zdjęcie.
- B. Render fotorealistyczny (śledzenie promieni) na przycisk: duży koszt, liczy się długo.
- **C. A, a potem B (wybrany 2026-12-24).**

Odrzucone: render w Blenderze po eksporcie GLB (wymaga nauki i poprawek materiałów), przerabianie zrzutów przez zewnętrzne AI (może zmienić dom).

## Ograniczenia
- Zintegrowana grafika Intel Iris Xe: chodzenie i obracanie widoku muszą zostać płynne.
- Bez npm: biblioteki jako pliki w `wwwroot/lib/`, działanie bez internetu.
- Rzut, elewacje, przekroje, wydruki i eksport modelu wyglądają jak dotąd.

## Etap A: widok na żywo (3D i spacer)
1. **Odbicia i światło nieba:** mapa otoczenia z naszego nieba (pora dnia), tak żeby szkło, metal, płytki i blaty coś odbijały.
2. **Kolory:** łagodniejsze przejście jasnych miejsc (mniej „przepaleń” i wyblakłych ścian); dobór na zrzutach przed i po.
3. **Faktura materiałów:** tynk, drewno, płytki z fugą, cegła i dachówka dostają wypukłość i zróżnicowany połysk, wyliczane z istniejących wzorów. Własne materiały ze zrzutów tylko połysk.
4. **Wygładzanie po zatrzymaniu:** gdy kamera i scena stoją, obraz w ciągu chwili zbiera kolejne klatki (gładkie krawędzie, miękkie cienie, przyciemnione narożniki i styki), tak jak dziś „Zrzut HQ”. Każdy ruch natychmiast wraca do zwykłego obrazu.
- Ustawienie „Jakość” pozwala wyłączyć punkt 4 (i zostaje zapamiętane jak dziś, poza projektem).

## Etap B: „Render fotorealistyczny”
1. **Próba najpierw:** jeden pokój i widok z zewnątrz biblioteką `three-gpu-pathtracer` (z `three-mesh-bvh`) w wersji zgodnej z Three.js r160. Mierzymy czas i oceniamy jakość; po próbie decydujesz, czy budujemy dalej. Jeśli biblioteka nie pasuje albo czas jest nie do przyjęcia, wracam z tym do Ciebie.
2. Okno renderu: rozmiar i jakość, podgląd wyłaniającego się obrazu, przerwanie, zapis PNG.
3. Światło: słońce i niebo z pory dnia, włączone lampy, odbicia między powierzchniami, szyby.

## Poza zakresem
Fotorealizm na żywo, render filmu z przelotu, nowe modele mebli i roślin (ich prostota będzie na renderach widoczna), trawa z pojedynczych źdźbeł.

## Po czym poznamy, że się udało
Zrzuty tych samych ujęć przed i po każdym punkcie; obracanie widoku i spacer nie zwalniają w odczuwalny sposób (licznik klatek).

## Dla wykonawcy
Kolejność punktów jak wyżej, commit po każdym. Obliczenia bez Three.js w czystych modułach z testami (wzór: `occlusion.js`).

## Wynik próby (2026-12-24, Intel Iris Xe, dom startowy: 2,4 tys. trójkątów, 2 lampy)
- `three-gpu-pathtracer` 0.0.22 z `three-mesh-bvh` 0.7.8 działa z Three.js r160 po dwóch obejściach: `Scene.prototype.environmentRotation` / `backgroundRotation` i własny `FullScreenQuad` zamiast `Pass.js`.
- Przez domyślny Direct3D (także D3D11on12) powierzchnie wychodzą puste. Przez Vulkan (`--use-angle=vulkan`) obraz jest poprawny.
- Scenę trzeba przygotować: każda część bryły jako osobna siatka z jednym materiałem, instancje rozwinięte, `MeshLambertMaterial` zamieniony na standardowy, szkło z `transmission`, niebo jako obraz równoprostokątny.
- Czasy przez Vulkan: z zewnątrz 1600×1000, 256 próbek: 60 s; wnętrze 1280×800, 128 próbek: 67 s. W jednym przebiegu wnętrze 1600×1000 z 256 próbkami liczyło się 13 minut, więc czas bywa niestabilny.
- Do dopracowania: ekspozycja wnętrz (lampy dobrane do zwykłego widoku), ziarno (odszumianie).

## Decyzje po próbie (2026-12-24)
- Etapu B nie budujemy.
- Wygładzanie po zatrzymaniu zostaje tylko w widoku 3D. W spacerze przycinało ruch po każdym zatrzymaniu i jest wyłączone.
