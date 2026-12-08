# Obrazki Open Graph: strony miast i przewoźników

Zatwierdzony projekt: układ "3B". Geometria jest w tabelach poniżej i w `src/og/spec.ts`. Wzorcowe PNG i HTML (miasto, przewoźnik, dwie linie, zwykłe strony) były w `og/reference/`, usunięte po wdrożeniu: dostępne w historii gita (commit `6636186` i wcześniejsze).

## Zakres
- Strony: `/<locale>/[country]/[voivodeship]/[city]` i `/<locale>/[country]/operator/[slug]`. Segmenty kraju i województwa są w adresie tłumaczone, w nazwach plików to zawsze nazwy folderów. Pliki: `og/<locale>/city/<country>/<voivodeship>/<slug>-…` i `og/<locale>/operator/<slug>-…`.
- Rozmiary: 1200×630 (`og:image`) i 1200×600 (`twitter:image`). Bez kwadratu i 1200×627.
- Strona główna, listy i każda inna strona bez własnego obrazka: jeden wspólny obrazek na język (patrz „Obrazek zwykłych stron”).
- Bez logo przewoźnika.

## Treść i parametry
- `locale`, `type` (city/operator), `name`, `slogan`, `size`.
- Slogan z `messages/<locale>.json`: "Bilety krok po kroku" / "Tickets step by step".
- Nic z tekstów nie jest wpisane na sztywno poza "Kasownik.eu". Nowy język = nowe tłumaczenie, bez zmian w szablonie.
- Miasto: nazwa z `cities.json` w danym języku (fallback jak na stronie).
- Przewoźnik: nowe opcjonalne pole `displayName` w `operator.json` (np. "MZK Bielsko-Biała").
  `name` to pełna nazwa prawna, a `shortName` się powtarza (kilka MZK, dwa MPK).

## Wygląd
Kolory: #111111, #FFC400, #FFFFFF; lampki #22C55E (obwódka #86EFAC), ptaszek #15803D.
Font: Roboto 900, z podzbiorami latin, latin-ext i cyrillic. Ikona: `src/app/icon.svg` z czarnym obrysem.

| Element | 1200×630 | 1200×600 |
|---|---|---|
| Prawa kolumna (x, y, szer., wys.) | 456, 76, 668, 478 | 456, 66, 668, 468 |
| Blok marki: wysokość / ikona / nazwa / odstęp | 228 / 120 / 90 / 18 | 224 / 112 / 88 / 14 |
| Czarny blok: wysokość | 230 | 224 |
| Skala kasownika (baza 240 px szer.) | 1.25 | 1.18 |

## Reguła rozmiaru tekstu (maks. szerokość linii 600 px)
- Nazwa (baza 64 px): jedna linia od 64 do 48 co 2 px. Potem dwie linie od 56 w dół, minimum 36.
- Slogan (baza 48 px): jedna linia od 48 do 36. Potem dwie linie.
- Łamanie tylko na spacjach, nigdy na dywizie.
- Jeśli nie mieści się w dwóch liniach: build ma się wywalić z czytelnym komunikatem.
- Szerokość mierzona na prawdziwym foncie, nie szacowana z liczby znaków.

## Technika (propozycja)
- Skrypt `src/scripts/generateOgImages.ts` w `predev` i `prebuild`, obok `copyImages.ts`.
- `satori` + `@resvg/resvg-js`, font z `@fontsource/roboto` (WOFF, nie WOFF2).
- Wynik: `public/og/...` (dodać do `.gitignore`). Pliki poniżej 300 KB.
- Metadane: `metadataBase` = `SITE_URL`, `openGraph.images` (width, height, alt),
  `twitter.card` = `summary_large_image`, `twitter.images` = wersja 1200×600.
- W adresie obrazka hash treści (cache serwisów społecznościowych).

## Uwaga do wzorców HTML
To HTML pod przeglądarkę. Satori obsługuje tylko część CSS, więc perforacje
(`repeating-linear-gradient`), cienie i łamanie tekstu mogą wymagać innego zapisu (np. SVG).
Wiążący jest wygląd z PNG, nie kod.

## Obrazek zwykłych stron
Jeden plik na język i rozmiar (`public/og/<locale>/page/site-<hash>-<w>x<h>.png`), współdzielony przez stronę główną,
listy i każdą przyszłą stronę, która nie jest miastem ani przewoźnikiem. Ustawiany raz, w `LocaleLayout`
(miasto i przewoźnik nadpisują go własnym). Slogan z `messages/<locale>.json` (`Og.slogan`, to samo źródło co wyżej),
alt z `Og.siteAlt`. Nie ma nazwy: sama linia sloganu w niskim czarnym bloku.

| Element | 1200×630 | 1200×600 |
|---|---|---|
| Blok marki: wysokość / ikona / promień ikony / nazwa / odstęp | 342 / 168 / 37 / 100 / 26 | 336 / 164 / 36 / 98 / 24 |
| Czarny blok: wysokość | 112 | 108 |
| Kasownik: lewa krawędź | 77 | 85 |

Slogan: baza 54 px, line-height 1.12, jedna linia od 54 do 42 px, potem dwie linie od 40 w dół, minimum 28 px
(rozmiar dwóch linii odczytany z wzorca z dwuliniowym sloganem: 40 px). Pozostałe zasady jak dla nazw (łamanie tylko na spacjach,
pomiar na prawdziwym foncie, szerokość linii 600 px, zapas 16 px w bloku). Nie mieści się: błąd
`OG image generation failed for <locale>/page/site`, poprawka to skrócenie `Og.slogan` w tym języku.

## Zasady budowania i błędy
- **Reguła rozmiaru tekstu** (patrz wyżej) jest sprawdzana przy każdym obrazku. Dodatkowo nazwa i slogan razem
  (z odstępem 16 px) muszą się zmieścić w czarnym bloku z zapasem 16 px (230 px dla 1200×630, 224 px dla 1200×600).
- **Slogan w dwóch liniach:** od 40 do 28 px (nazwa: od 56 do 36 px).
- **Rozmiar pliku:** PNG poniżej 300 KB.
- **Cache:** nazwa pliku zawiera hash tekstów, kodu `src/og/` i wersji fontu. Istniejący plik nie jest rysowany
  ponownie, nieużywane są usuwane. W CI cache to katalog `public/og` (`actions/cache`). Zmiana czegokolwiek w `src/og/`
  przerysowuje wszystko.
- **Metatagi** po buildzie sprawdza `npm run check:og`: każda strona w `out/<język>/` (rozmiary, adresy, istnienie plików),
  miasta i przewoźnicy z własnym obrazkiem, wszystkie pozostałe z tym samym wspólnym.
- **Domena** pochodzi ze zmiennej środowiskowej `SITE_URL` (`src/config/site.ts`), domyślnie `http://localhost:3000`.

### Błąd „OG image generation failed for …”
Build (`predev`/`prebuild`, skrypt `src/scripts/generateOgImages.ts`) zatrzymuje się z komunikatem w tej postaci:

```
OG image generation failed for pl/operator/mzk-bielsko-biala ("MZK Bielsko-Biała", og): Open Graph name "…" does not fit in two lines of 600px at 36px. Shorten it (displayName in operator.json).
  Fix: shorten displayName in the operator.json of this operator or the Og.slogan translation in messages/pl.json. Rules and other causes: og/README.md
```

Po `for` jest `<język>/<city|operator|page>/<slug>`, w nawiasie tekst i rozmiar obrazka (`og` = 1200×630, `twitter` = 1200×600).
Co zrobić:
1. **Tekst się nie mieści** (`does not fit …`, `need …px, the black block is …px`): skróć `displayName` w
   `data/<kraj>/<województwo>/<operator>/operator.json` (np. „MZK Bielsko-Biała”, bez formy prawnej i „w/we”;
   nazwa ma się zmieścić w dwóch liniach po 600 px). Dla miasta sprawdź jego nazwę w `cities.json`.
   Gdy winny jest slogan, skróć `Og.slogan` w `messages/<język>.json`.
2. **Jedno bardzo długie słowo:** łamanie jest tylko na spacjach (nigdy na dywizie), więc słowo szersze niż 600 px
   nie zmieści się nigdy. Dopisz spację albo skróć słowo.
3. **PNG za duży** (`the PNG is … bytes`): zwykle znaczy zmianę szablonu w `src/og/`, nie danych.
4. **Brak glifu** (kwadracik na obrazku, bez błędu): język spoza łaciny i cyrylicy wymaga dopisania podzbioru
   `@fontsource/roboto` do `SUBSETS` w `src/og/fonts.ts`.
5. **`Og.slogan is missing`:** nowy język potrzebuje bloku `Og` w `messages/<język>.json` (`slogan`, `alt`).
6. Po poprawce uruchom `npx tsx src/scripts/generateOgImages.ts`. Pasuje tylko to, czego brakowało, reszta jest z cache.
