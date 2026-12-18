import { test } from 'node:test';
import assert from 'node:assert/strict';
import { averageColor, findPhotoRect, parseProductText, SHOP_WORDS, textureSize } from '../StandaloneApp/wwwroot/material-import.js';

const withinRect = (actual, expected, tol = 8) => {
    assert.ok(actual, 'prostokąt nie powinien być null');
    assert.ok(Math.abs(actual.x0 - expected.x0) <= tol, `x0: ${actual.x0} poza ${expected.x0} ± ${tol}`);
    assert.ok(Math.abs(actual.y0 - expected.y0) <= tol, `y0: ${actual.y0} poza ${expected.y0} ± ${tol}`);
    assert.ok(Math.abs(actual.x1 - expected.x1) <= tol, `x1: ${actual.x1} poza ${expected.x1} ± ${tol}`);
    assert.ok(Math.abs(actual.y1 - expected.y1) <= tol, `y1: ${actual.y1} poza ${expected.y1} ± ${tol}`);
};

/** Buduje obraz w skali szarości i pozwala malować prostokąty jednorodne lub we wzór szachownicy. */
function makeGray(width, height, bg = 248) {
    const gray = new Uint8Array(width * height).fill(bg);
    const fill = (x0, y0, x1, y1, fn) => {
        for (let y = Math.max(0, y0); y < Math.min(height, y1); y++) {
            for (let x = Math.max(0, x0); x < Math.min(width, x1); x++) {
                gray[y * width + x] = typeof fn === 'function' ? fn(x, y) : fn;
            }
        }
    };
    return { gray, fill };
}

test('parseProductText: 12 przykładowych zrzutów ze sklepu z błędami OCR i zbędnymi wierszami', () => {
    const cases = [
        {
            // 1. Płytka gresowa z EAN-13 rozdzielonym spacjami, ceną i przyciskami sklepu
            lines: [
                'Strona główna > Płytki',
                'Gres szkliwiony Paradyż Calacatta Bianco połysk',
                '60x60 cm',
                'EAN: 5 901234 123457',
                '129,99 zł / m²',
                'Dodaj do koszyka',
                'Darmowa dostawa od 500 zł w całym kraju'
            ],
            expected: { widthCm: 60, heightCm: 60, name: 'Gres szkliwiony Paradyż Calacatta Bianco połysk', code: '5901234123457' }
        },
        {
            // 2. Błędy OCR: gwiazdka zamiast x, spacje przy przecinku dziesiętnym, Nr ref.
            lines: [
                'Zaloguj się do swojego konta',
                'Płytka rektyfikowana beton szary mat',
                'Wymiar: 59, 7 * 119, 7',
                'Nr ref.: 82541920',
                '89, 90 zł',
                'Kup teraz i zapłać później',
                'Opinie klientów (24)'
            ],
            expected: { widthCm: 59.7, heightCm: 119.7, name: 'Płytka rektyfikowana beton szary mat', code: '82541920' }
        },
        {
            // 3. Blat w mm ze spacją tysięczną i trzecim wymiarem grubości; słowo „Złoty” nie jest ceną „zł”
            lines: [
                'Blat kuchenny laminowany Złoty Dąb rustykalny',
                '2 400 x 600 x 38 mm',
                'Indeks: 44556677',
                '349,00 PLN',
                'Sprawdź dostępność w wybranym magazynie'
            ],
            expected: { widthCm: 240, heightCm: 60, name: 'Blat kuchenny laminowany Złoty Dąb rustykalny', code: '44556677' }
        },
        {
            // 4. Panel podłogowy ze znakiem ×, w mm z grubością, SKU, wiersz oceny
            lines: [
                'Panel podłogowy winylowy dąb naturalny jodełka',
                '1285 × 192 × 8 mm',
                'SKU: PNL-DAB-08',
                'Ocena klientów: 5 na 5 gwiazdek',
                '159,50 zł/op.'
            ],
            expected: { widthCm: 128.5, heightCm: 19.2, name: 'Panel podłogowy winylowy dąb naturalny jodełka', code: 'PNL-DAB-08' }
        },
        {
            // 5. Front kuchenny bez jednostki przy „Format”, cena w €, Nr art.
            lines: [
                'Front meblowy lakierowany kaszmir matowy',
                'Format 40x71,3',
                'Nr art: 404.729.18',
                '45 €',
                'Dodaj produkt do ulubionych w schowku'
            ],
            expected: { widthCm: 40, heightCm: 71.3, name: 'Front meblowy lakierowany kaszmir matowy', code: '404.729.18' }
        },
        {
            // 6. Wielkie X i sklejona jednostka vs wiersz ze słowem „Rozmiar” (wygrywa „Rozmiar”)
            lines: [
                '60X120cm',
                'Płytka ścienna marmur karraryjski strukturalna',
                'Rozmiar: 59,8 x 119,8 cm',
                'Kod: PAR-MAR-60120',
                'Czas dostawy w ciągu dwóch dni roboczych'
            ],
            expected: { widthCm: 59.8, heightCm: 119.8, name: 'Płytka ścienna marmur karraryjski strukturalna', code: 'PAR-MAR-60120' }
        },
        {
            // 7. EAN-8 rozdzielony spacją, wymiar z ułamkiem po przecinku
            lines: [
                'Mozaika ceramiczna heksagon szałwiowa połysk',
                '30,5x60,5 cm',
                'Kod kreskowy 9638 5074',
                '74,99 zł',
                'Porównaj z innymi produktami z tej serii'
            ],
            expected: { widthCm: 30.5, heightCm: 60.5, name: 'Mozaika ceramiczna heksagon szałwiowa połysk', code: '96385074' }
        },
        {
            // 8. Rozbite cyfry z OCR „2 0 x 6 0 cm”, etykieta „Art.”, długi wiersz o wysyłce pominięty
            lines: [
                'Dekor ścienny trawertyn beżowy satynowy',
                '2 0 x 6 0 cm',
                'Art. DK-2060-BEIGE',
                'Szybka wysyłka kurierem prosto pod drzwi klienta',
                '39,00 zł / szt.'
            ],
            expected: { widthCm: 20, heightCm: 60, name: 'Dekor ścienny trawertyn beżowy satynowy', code: 'DK-2060-BEIGE' }
        },
        {
            // 9. Pierwszeństwo wymiaru z jednostką przed wymiarem bez niej, etykieta „Symbol”, cena jako sama liczba X,XX
            lines: [
                '120 × 60',
                'Gres techniczny grafitowy mrozoodporny',
                '30 x 30 cm',
                'Symbol: GRS-GRAFIT-30',
                '64,99',
                'Kup na wygodne raty zero procent'
            ],
            expected: { widthCm: 30, heightCm: 30, name: 'Gres techniczny grafitowy mrozoodporny', code: 'GRS-GRAFIT-30' }
        },
        {
            // 10. Odrzucenie wymiarów < 1 cm i > 400 cm (np. rozdzielczość 1920x1080), słowo „Size”
            lines: [
                'Zdjęcie w rozdzielczości 1920x1080',
                '0,4x60 cm',
                'Spiek kwarcowy antracytowy wielkoformatowy',
                'Size: 120 × 280',
                'Nr ref 99112233'
            ],
            expected: { widthCm: 120, heightCm: 280, name: 'Spiek kwarcowy antracytowy wielkoformatowy', code: '99112233' }
        },
        {
            // 11. Przycięcie bardzo długiej nazwy do 80 znaków i pominięcie długich wierszy wymiaru oraz kodu
            lines: [
                'Płytka gresowa szkliwiona rektyfikowana mrozoodporna imitująca naturalny kamień łupkowy antracyt',
                'Wymiary pojedynczego elementu w opakowaniu zbiorczym: 60 x 120 cm',
                'Kod producenta w katalogu głównym kolekcji jesiennej: KML-60120-ANT'
            ],
            expected: {
                widthCm: 60,
                heightCm: 120,
                name: 'Płytka gresowa szkliwiona rektyfikowana mrozoodporna imitująca naturalny kamień',
                code: 'KML-60120-ANT'
            }
        },
        {
            // 12. EAN-13 ma pierwszeństwo przed etykietą SKU stojącą wyżej w tekście
            lines: [
                'SKU: SKLEP-001',
                'Okładzina kamienna łupek czarny naturalny',
                '15 x 60 cm',
                '4006381333931',
                'Dodaj opinię o tym produkcie'
            ],
            expected: { widthCm: 15, heightCm: 60, name: 'Okładzina kamienna łupek czarny naturalny', code: '4006381333931' }
        }
    ];

    assert.ok(SHOP_WORDS.length >= 7);
    for (const { lines, expected } of cases) {
        const result = parseProductText(lines);
        assert.deepEqual(result, expected);
        if (result.name) assert.ok(result.name.length <= 80);
    }
});

test('parseProductText: zamiana mm na cm, zaokrąglanie do 0,1, grubość i rozbite spacje OCR', () => {
    assert.deepEqual(parseProductText(['600x600 mm']), { widthCm: 60, heightCm: 60, name: null, code: null });
    assert.deepEqual(parseProductText(['598 x 1198 mm']), { widthCm: 59.8, heightCm: 119.8, name: null, code: null });
    assert.deepEqual(parseProductText(['597,6 x 1197,4 mm']), { widthCm: 59.8, heightCm: 119.7, name: null, code: null });
    assert.deepEqual(parseProductText(['60x60x2']), { widthCm: 60, heightCm: 60, name: null, code: null });
    assert.deepEqual(parseProductText(['600x600x9,5 mm']), { widthCm: 60, heightCm: 60, name: null, code: null });
    assert.deepEqual(parseProductText(['Wymiar: 1 20 x 6 0']), { widthCm: 120, heightCm: 60, name: null, code: null });
    assert.deepEqual(parseProductText(['5 9,7 x 1 19, 7 cm']), { widthCm: 59.7, heightCm: 119.7, name: null, code: null });
    assert.deepEqual(parseProductText(['Kolekcja 2024 60 x 120 cm']), { widthCm: 60, heightCm: 120, name: null, code: null });
    assert.deepEqual(parseProductText(['gat. 1 60 x 120 cm']), { widthCm: 60, heightCm: 120, name: null, code: null });
    assert.deepEqual(parseProductText(['20 x 20 9,99 zł']), { widthCm: 20, heightCm: 20, name: null, code: null });
});

test('parseProductText: EAN z błędną cyfrą kontrolną nie jest kodem', () => {
    const onlyBadEan = parseProductText([
        'Płytka klinkierowa ceglana czerwona',
        '24 x 7,1 cm',
        '5901234123450',
        'EAN: 5 901234 123451',
        'Kod EAN: 5901234123452',
        '96385070'
    ]);
    assert.equal(onlyBadEan.code, null);
    assert.equal(onlyBadEan.name, 'Płytka klinkierowa ceglana czerwona');

    const badEanWithSku = parseProductText([
        'Płytka klinkierowa ceglana czerwona',
        'EAN: 5901234123450',
        'Indeks: KL-2471'
    ]);
    assert.equal(badEanWithSku.code, 'KL-2471');
});

test('parseProductText: puste wejście daje same wartości null', () => {
    assert.deepEqual(parseProductText([]), { widthCm: null, heightCm: null, name: null, code: null });
    assert.deepEqual(parseProductText(['   ', '']), { widthCm: null, heightCm: null, name: null, code: null });
});

test('findPhotoRect: ciemniejszy prostokąt ze wzorem na jasnym tle i paski tekstu obok', () => {
    const { gray, fill } = makeGray(320, 240, 246);
    const expected = { x0: 27, y0: 35, x1: 173, y1: 195 };
    // Zdjęcie płytki ze wzorem (żyłki / kafelki)
    fill(expected.x0, expected.y0, expected.x1, expected.y1, (x, y) => ((x + y) % 11 === 0 ? 110 : 175));
    // Paski „tekstu” po prawej stronie (proporcje > 6:1) oraz mała ikonka (< 4% pola obrazu)
    fill(195, 40, 305, 52, (x, y) => ((x * 3 + y) % 4 === 0 ? 40 : 246));
    fill(195, 68, 295, 78, 55);
    fill(195, 96, 310, 108, 60);
    fill(200, 150, 224, 174, 50); // 24×24 = 576 px < 4% z 76 800 (3072 px)

    const rect = findPhotoRect(gray, 320, 240);
    withinRect(rect, expected, 8);
});

test('findPhotoRect: jasna płytka o średniej bliskiej tłu, ale z wyraźnym wzorem (odchylenie > 12)', () => {
    const { gray, fill } = makeGray(256, 200, 235);
    const expected = { x0: 40, y0: 24, x1: 168, y1: 152 };
    // Połowa pikseli 250, połowa 215: różnica od tła <= 20, odchylenie standardowe = 17,5 > 12
    fill(expected.x0, expected.y0, expected.x1, expected.y1, (x, y) => ((x + y) % 2 === 0 ? 250 : 215));
    // Długi nagłówek na górze (proporcje > 6:1)
    fill(16, 4, 240, 12, 40);

    const rect = findPhotoRect(gray, 256, 200);
    withinRect(rect, expected, 8);
});

test('findPhotoRect: pusty obraz albo same paski tekstu i drobiazgi dają null', () => {
    const { gray: blank } = makeGray(200, 160, 250);
    assert.equal(findPhotoRect(blank, 200, 160), null);
    assert.equal(findPhotoRect(new Uint8Array(0), 0, 0), null);

    const { gray: onlyText, fill } = makeGray(240, 180, 252);
    fill(20, 20, 220, 32, 30); // 200×12 → 16,7:1 > 6:1
    fill(20, 50, 200, 60, 30); // 180×10 → 18:1 > 6:1
    fill(30, 100, 54, 124, 30); // 24×24 = 576 < 4% z 43 200 (1728)
    assert.equal(findPhotoRect(onlyText, 240, 180), null);
});

test('averageColor: średni kolor wybranego prostokąta jako małe litery #rrggbb', () => {
    const width = 4, height = 4;
    const rgba = new Uint8ClampedArray(width * height * 4).fill(255);
    const setPx = (x, y, r, g, b) => {
        const i = (y * width + x) * 4;
        rgba[i] = r; rgba[i + 1] = g; rgba[i + 2] = b; rgba[i + 3] = 255;
    };
    // Prostokąt (1, 1) → (3, 3): 4 piksele, dwa #ab20ef i dwa #ab40ef → średnia #ab30ef
    setPx(1, 1, 0xab, 0x20, 0xef);
    setPx(2, 1, 0xab, 0x20, 0xef);
    setPx(1, 2, 0xab, 0x40, 0xef);
    setPx(2, 2, 0xab, 0x40, 0xef);

    assert.equal(averageColor(rgba, width, { x0: 1, y0: 1, x1: 3, y1: 3 }), '#ab30ef');
});

test('textureSize: brak wymiarów, brak jednego wymiaru, zaokrąglanie do 1 mm i kierunek zdjęcia', () => {
    // Brak obu wymiarów → 0,6 × 0,6 m
    assert.deepEqual(textureSize(null, null, { x0: 0, y0: 0, x1: 200, y1: 100 }), { width: 0.6, height: 0.6 });

    // Brak jednego wymiaru → wyliczony z proporcji prostokąta i zaokrąglony do 1 mm
    assert.deepEqual(textureSize(60, null, { x0: 0, y0: 0, x1: 100, y1: 200 }), { width: 0.6, height: 1.2 });
    assert.deepEqual(textureSize(50, null, { x0: 0, y0: 0, x1: 300, y1: 200 }), { width: 0.5, height: 0.333 });
    assert.deepEqual(textureSize(null, 120, { x0: 10, y0: 10, x1: 110, y1: 210 }), { width: 0.6, height: 1.2 });

    // Zdjęcie o ponad 20% wyższe niż szersze, a wymiar ma szerokość > wysokość → zamiana
    assert.deepEqual(textureSize(120, 60, { x0: 0, y0: 0, x1: 100, y1: 200 }), { width: 0.6, height: 1.2 });
    // Zdjęcie o ponad 20% szersze niż wyższe, a wymiar ma szerokość < wysokość → zamiana
    assert.deepEqual(textureSize(60, 120, { x0: 0, y0: 0, x1: 200, y1: 100 }), { width: 1.2, height: 0.6 });

    // Zdjęcie tylko nieznacznie wyższe (15% <= 20%) → bez zamiany
    assert.deepEqual(textureSize(120, 60, { x0: 0, y0: 0, x1: 100, y1: 115 }), { width: 1.2, height: 0.6 });

    // Dokładne przeliczenie na metry z zaokrągleniem do 1 mm
    assert.deepEqual(textureSize(59.75, 119.74, { x0: 0, y0: 0, x1: 100, y1: 200 }), { width: 0.598, height: 1.197 });
});
