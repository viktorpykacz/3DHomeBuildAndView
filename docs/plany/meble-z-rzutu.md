# Plan: meble i wyposażenie z rzutu architekta

Status: zrobione 2026-12-15. Poza zakresem zostały: kocioł, zasobnik, rozdzielacz, samochody i rowery.

## Cel
Import PDF ma wstawiać do projektu także meble, zabudowę, sanitariaty i AGD narysowane przez architekta, w ich rzeczywistym miejscu, wymiarze i obrocie.

## Co jest na rysunkach
- Wszystko leży na jednej warstwie („technologia”), razem z napisami, samochodami, rowerami i instalacjami.
- Symbole to same kreski, bez nazw. Część ma podpis (zmywarka, lodówka, cargo, pralka), ale litery są narysowane kreskami, nie tekstem.
- Symbole się stykają lub nakładają (krzesło pod stołem, blaty w kształcie L, zlew w blacie), więc samo grupowanie stykających się kresek nie wystarczy.
- Rzut nie podaje wysokości mebli.

## Znaczenie symboli
| Na rysunku | W programie |
|---|---|
| Prostokąt z przekątnymi | szafa, regał lub szafka na wymiar; podpis uściśla |
| Prostokąt z przekątnymi, linia przerywana | szafka wisząca |
| Długi prostokąt lub kształt L przy ścianie, ze zlewem albo płytą | blat z szafkami dolnymi |
| Prostokąt z poduszką (jedną lub dwiema) | łóżko pojedyncze lub podwójne |
| Prostokąt z krzesłami dookoła | stół; z jednym krzesłem obrotowym: biurko |
| Owal ze spłuczką, umywalka, wanna, brodzik | sanitariaty |
| Cztery koła w kwadracie | płyta kuchenna |

## Etapy
1. **Katalog mebli 3D.** Nowe modele: łóżka, szafa, regał, biurko, krzesło, fotel obrotowy, hoker, stolik, narożnik, WC, umywalka, wanna, prysznic, płyta, pralka, blat L, wyspa, kominek. Każdy skaluje się do podanego wymiaru i działa też przy ręcznym wstawianiu.
2. **Rozpoznawanie.** Nowy moduł `furniture-recognition.js` (czyste funkcje, z testami): wybór warstwy po treści, odcięcie napisów, wydzielenie prostokątów i symboli, typ, wymiar i obrót. Podpisy odczytuje ten sam mechanizm, który w etapie 4 czyta „VELUX 78x140”.
3. **Okno importu.** Meble zaznaczone na podglądzie, lista z możliwością zmiany typu, wysokości lub pominięcia, przełącznik „Importuj meble”. Zapis w tym samym kroku cofania co ściany.
4. **Sprawdzenie na obu rzutach domu** w planie, 3D, spacerze i po zapisie.

## Zasady
- Niczego nie zgadywać: nierozpoznany prostokąt trafia na listę jako „bryła do ustalenia”, domyślnie pominięta.
- Wysokości są domyślne dla typu i oznaczone jako przyjęte, bo rzut ich nie podaje.
- Ponowny import piętra nie usuwa mebli wstawionych ręcznie.
- Samochody, rowery, napisy i instalacje są pomijane. Kocioł, zasobnik i rozdzielacz: możliwe rozszerzenie.
