# Słownik sposobów zakupu i kasowania biletów (ROBOCZY)

Status: zadania 1 i 2 zakończone. Źródłem prawdy jest `data/dictionary/` (schemat w `src/content/schema.ts`); ten plik zostaje
jako uzasadnienie decyzji.

Oznaczenia kroków: `[zakup]`, `[kasowanie]`. Kroku `[kontrola]` nie ma: kontrola biletów jest poza zakresem.

## Plan zadań

Oryginalna lista użytkownika:
1. Znaleźć wszystkie sposoby kupowania i kasowania biletów i zgrupować je (kanały).
2. Zdefiniować wspólny słownik.
3. Skill sam weryfikuje kroki ze strony operatora względem słownika.
4. Gdy kroku/sposobu brakuje lub się nie zgadza: skill wykazuje co, podaje URL, opisuje własną opcję, dodaje do słownika po potwierdzeniu.

Uzgodniony porządek zadania 1: najpierw ogólna część „Jak kupić bilet i rozpocząć przejazd” (kanały, warstwa 1), potem
„poszczególne bilety i ich opisy krok po kroku” (warstwa 2). Warstwa 2 NIE ma jeszcze własnej pozycji na liście, więc dodajemy:

- **1a (zrobione, do końcowej weryfikacji):** kanały sprzedaży i ich kroki (sekcje A–E).
- **1b (do zrobienia):** słownik kasowania per typ biletu × kanał zakupu (warstwa 2, „Bilety i cennik”): kasowanie przy każdym
  przejeździe, bilet długookresowy zakodowany na karcie, rejestracja pakietu, start/stop, limit czasu potwierdzenia w pojeździe itd.
- Zadanie 2 obejmuje oba słowniki (1a i 1b) oraz tłumaczenia (niżej).

## Wymaganie: tłumaczenia

Tekst `en` tłumaczy automatycznie Claude, ale z opisem kontekstu zapisanym przy każdym wpisie słownika, tak by dodanie
kolejnych języków nie wymagało domyślania się. Kontekst obejmuje: cel kroku, kto mówi do kogo (rozkaźnik, 2. osoba),
parametry (przykładowe wartości, przypadek gramatyczny), słownik terminów (kasownik, biletomat, POP…) i nazwy własne, których
nie tłumaczymy (nazwy aplikacji i kart). Tłumaczenie po zakończeniu weryfikacji polskich tekstów.

## A. Kanały sprzedaży

| # | Klucz roboczy | Opis | Kroki |
|---|---|---|---|
| 1 | `machine-print-unvalidated-ticket` | Automat biletowy stacjonarny (przystanek, stacja, węzeł), drukuje papierowy bilet do skasowania | zatwierdzone, patrz E |
| 2 | `machine-vehicle-print-validated-ticket` | Biletomat w pojeździe, który drukuje papierowy bilet już skasowany. NIE dotyczy: zakupu u kierowcy, płatności kartą w pojeździe (to `contactless` / `vehicle-terminal`), biletu do skasowania w kasowniku | zatwierdzone, patrz E |
| 2b | `machine-vehicle-print-unvalidated-ticket` | Biletomat w pojeździe, który drukuje papierowy bilet DO skasowania w kasowniku (np. Opole). NIE dotyczy: biletu już skasowanego, zakupu u kierowcy, płatności kartą w pojeździe | zatwierdzone, patrz E |
| 3 | `office` | Kasa, POK, punkt obsługi pasażera | zatwierdzone, patrz E |
| 4 | `partner-shop` | Kiosk, sklep, punkt partnerski (POS) | zatwierdzone (jak `office`), patrz E |
| 5 | `driver` (9 wariantów: płatność × kasowanie) | Kierowca (konduktor dodamy później). Zwykle wydaje podstawowe bilety papierowe | zatwierdzone, patrz E |
| 6 | `app-operator` (3 warianty, + `webShopUrl`) | Aplikacja operatora (może mieć pakiety i bilety niedostępne gdzie indziej, np. Transport GZM) | zatwierdzone, patrz E |
| 7 | `app-third-party` (3 warianty) | Aplikacja zewnętrzna (SkyCash, moBiLET, zBiletem, jakdojade) | zatwierdzone, patrz E |
| 8 | `contactless` (2 warianty, zatwierdzone) | Karta płatnicza / telefon jako mechanizm płatności bez zobowiązań (bez wcześniejszego zakupu biletu i bez konta) | zatwierdzone, patrz E |
| 9 | `city-card` (2 warianty, zatwierdzone) | Karta miejska (Metrokarta, Opolka, KKM). Zapisujemy też: gdzie kartę uzyskać (zwykle punkt obsługi pasażera lub automat) i link do opisu (tylko w JSON, w HTML osobnym krokiem) | do weryfikacji, patrz E |
| 10 | ~~`web-shop`~~ | Wchłonięty przez `app-operator` (pole `webShopUrl`); kodowanie na karcie miejskiej to warstwa 2 i `city-card` | - |
| 11 | ~~`sms`~~ | POMINIĘTY: nie wiadomo, czy jeszcze działa; w danych nie ma operatora z SMS-em. Dopisać, gdy się trafi | - |

### Warianty `contactless` (ustalone)

Zostają dwa mechanizmy płatności „bez zobowiązań” (karta miejska też taka jest). Pominięte, bo opisane gdzie indziej:
- `vehicle-terminal` (terminal w pojeździe): w praktyce to klucz `machine-vehicle-*`.
- `card-as-city-card` (karta płatnicza jak karta miejska): pokrywa je `city-card` (potwierdzone).

### Uwagi do `city-card`

- Bilet długoterminowy zakodowany na karcie nie wymaga zbliżania za każdym razem.
- Karta może też służyć do rejestracji przejazdu z pakietu.
- Karta może działać w trybie start/stop (tap-in / tap-out).

## B. Osobne wymiary (nie są sposobami zakupu)

- Metoda płatności: gotówka, karta, BLIK, przelew, SMS.
- Prowizja (dotyczy CAŁEJ części płatności, każdego kanału i typu płatności, nie tylko kierowcy): opcjonalny napis (string)
  w danych operatora przy typie płatności, np. „+1 zł” albo „+10%” (stała opłata lub procent). Jeśli występuje, strona go
  wyświetla. To dane operatora, nie tekst słownika.
- Nośnik biletu: papier, aplikacja, karta płatnicza, karta miejska (`ticketMediaTypes`).

## C. Sposoby kasowania / startu przejazdu

1. Kasownik: papierowy bilet wkładasz i przybijasz.
2. Karta płatnicza / telefon do kasownika, z podwariantami z sekcji A (`contactless`).
3. Karta miejska do kasownika: za każdym razem, albo wcale, gdy ma zakodowany bilet długoterminowy.
4. Skan kodu QR w pojeździe (aplikacja).
5. Wpisanie numeru pojazdu (zamiast QR).
6. Aktywacja biletu w aplikacji.
7. Zakończenie podróży (stop): w aplikacji lub tap-out kartą. Przy braku stop: największa opłata.
8. Rejestracja przejazdu z pakietu: w aplikacji, w kasowniku lub kartą miejską.
9. Bez kasowania: ważny od zakupu, od daty początku albo już skasowany przez biletomat.

## D. Dwie warstwy opisu (ustalone)

1. **Ogólna, per kanał**: sekcja „Jak kupić bilet i rozpocząć przejazd". Typowy przebieg `[zakup]` → `[kasowanie]` kanału,
   niezależny od konkretnego biletu.
2. **Per bilet × kanał**: doprecyzowanie lub nadpisanie warstwy 1 dla konkretnego biletu (np. GZM: jednorazowy w aplikacji
   = skan QR w pojeździe, okresowy = bez kasowania).

Warianty `contactless` (4) potwierdzone, telefon zawiera się w karcie. `app-operator` i `app-third-party` mają te same
kroki bazowe; pakiety i bilety dostępne tylko u operatora to wariant `app-operator`.

## E. Kroki kanałów (warstwa 1)

### `machine-print-unvalidated-ticket`

1. [zakup] Kup bilet w automacie biletowym.
2. [kasowanie] Po wejściu do pojazdu skasuj bilet i zachowaj do końca podróży.

### `machine-vehicle-print-unvalidated-ticket`

1. [zakup] Poszukaj automatu wewnątrz pojazdu.
2. [zakup] Kup bilet w automacie biletowym.
3. [kasowanie] Skasuj bilet w kasowniku w pojeździe.

### `office`

1. [zakup] Kup bilet w punkcie sprzedaży. W razie potrzeby dopytaj, czy ten bilet wymaga kasowania.
2. [kasowanie] Skasuj bilet jeśli tego wymaga (więcej informacji w części „Bilety i cennik”).

Decyzja: jeden klucz, bez podziału na skasowany/nieskasowany. Ten sam kanał sprzedaje bilety papierowe do skasowania, długookresowe
papierowe (wystarczy podpisać, bez kasowania) i inne; szczegóły kasowania opisuje karta biletu (warstwa 2). Dwa klucze
zrobiłyby chaos na liście opcji.

### `partner-shop`

Kroki jak w `office`:

1. [zakup] Kup bilet w punkcie sprzedaży. W razie potrzeby dopytaj czy ten bilet wymaga kasowania.
2. [kasowanie] Skasuj bilet jeśli tego wymaga (więcej informacji w części „Bilety i cennik”).

### `machine-vehicle-print-validated-ticket`

Używać TYLKO, gdy biletomat w pojeździe drukuje papierowy bilet automatycznie skasowany. Operator bez automatów poza
pojazdem nie dostaje `machine-print-unvalidated-ticket`.

1. [zakup] Poszukaj automatu wewnątrz pojazdu.
2. [zakup] Kup bilet w automacie biletowym.
3. [kasowanie] Bilet z biletomatu jest skasowany od razu po zakupie - nic więcej nie rób.

### `contactless` (2 klucze, zatwierdzone)

Miks `[zakup]` / `[kasowanie]` jest celowy. Szczegóły w części biletowej.

`contactless-select-double-tap`:
1. [zakup] W pojeździe zbliż kartę lub telefon do terminala kasownika.
2. [zakup] Wybierz bilet.
3. [zakup] Zbliż kartę lub telefon ponownie, by potwierdzić zakup.
4. [kasowanie] Skasowany bilet jest powiązany z kartą lub telefonem.

`contactless-start-stop`:
1. [zakup] W pojeździe zbliż kartę lub telefon do terminala kasownika.
2. [kasowanie] Bilet jest aktywny, pamiętaj, by zbliżyć kartę lub telefon przy wyjściu.
3. [zakup] Przed wyjściem ponownie zbliż kartę lub telefon.
4. [kasowanie] Bilet zostanie dobrany automatycznie. Jeśli nie zbliżyłeś karty lub telefonu do kasownika przy wyjściu, zostanie pobrana najwyższa opłata w danym kierunku.

### `city-card` (2 klucze, zatwierdzone)

W nawiasach `<>` są parametry z danych operatora. Warianty kasowania (każdy przejazd, długookresowy zakodowany na karcie,
pakiet, start/stop) dotyczą konkretnych biletów i są opisane na karcie biletu, nie tutaj. Klucze różnią się tylko krokiem 1.

`city-card-office`:
1. [zakup] Udaj się do <punkt obsługi pasażera> bądź wejdź na stronę <https://xxxx>, by sprawdzić, jak pozyskać <kartę miejską>.
2. [kasowanie] Wchodząc do pojazdu zweryfikuj bilet, szczegółowe informacje znajdziesz w opisie konkretnego biletu.

`city-card-office-or-machine`:
1. [zakup] Udaj się do <punkt obsługi pasażera>, podejdź do automatu biletowego bądź wejdź na stronę <https://xxxx>, by sprawdzić, jak pozyskać <kartę miejską>.
2. [kasowanie] jak wyżej.

Parametry (z danych operatora):
- `<https://xxxx>`: link do opisu, jak zdobyć kartę (tylko w JSON; w HTML osobnym krokiem).
- `<kartę miejską>`: nazwa karty w BIERNIKU (np. „Metrokartę”, „Opolkę”), np. pole `cardNameAccusative`.
- `<punkt obsługi pasażera>`: PEŁNA nazwa punktu obsługi u operatora (nie skrót POP/POK, bo nie dla każdego jest zrozumiały),
  w dopełniaczu (pole np. `servicePointGenitive`), bo stoi po „do” („do punktu obsługi pasażera”).

### `driver` (9 kluczy, zatwierdzone; konduktor dodamy później, razem z koleją)

Klucz = `driver-<płatność>-<kasowanie>`. Klucze są płaskie i zamknięte (agent nie składa tekstu z fragmentów), ale zgrupowane
pod kanałem `driver`: agent wybiera kanał, potem wariant.

- Płatność: `cash` (tylko gotówka), `card` (tylko karta), `cash-card` (gotówka i karta).
- Kasowanie: `unvalidated-ticket` (bilet do skasowania), `validated-ticket` (bilet już skasowany), `check-validation`
  (agent nie znalazł informacji u operatora, więc pasażer ma sprawdzić; wolno wybrać dopiero po przeszukaniu źródeł).

Przykłady kluczy: `driver-cash-unvalidated-ticket`, `driver-cash-card-validated-ticket`, `driver-card-check-validation`.

Krok 1 `[zakup]`, stały:
> Zaraz po wejściu do pojazdu podejdź do kierowcy i poproś o bilet.

Krok 2 `[zakup]`, zależy od płatności:

| Płatność | Tekst |
|---|---|
| `cash` | Zapłać kierowcy gotówką. Przygotuj odliczoną kwotę, bo kierowca zwykle nie wyda reszty. |
| `card` | Zapłać kierowcy kartą. Kierowca nie przyjmuje gotówki. |
| `cash-card` | Zapłać kierowcy gotówką lub kartą. Przy gotówce przygotuj odliczoną kwotę, bo kierowca zwykle nie wyda reszty. |

Krok 3 `[kasowanie]`, zależy od kasowania:

| Kasowanie | Tekst |
|---|---|
| `unvalidated-ticket` | Skasuj bilet w kasowniku w pojeździe. |
| `validated-ticket` | Bilet od kierowcy jest skasowany od razu po zakupie - nic więcej nie rób. |
| `check-validation` | Zapytaj kierowcę, czy bilet trzeba skasować. Jeśli tak, skasuj go w kasowniku w pojeździe. |

### `app-operator` (3 klucze, zatwierdzone)

Jak to działa: w aplikacji bilet jest zwykle kupowany i „skasowany” w momencie zakupu, ale żeby dokończyć proces, trzeba udowodnić,
że jesteś w pojeździe (kod QR, czasem inna czynność). Na to jest ograniczony czas.

Kroki 1 i 2 są wspólne dla wszystkich wariantów. Krok 1 ma trzy formy; wybiera je kod z danych operatora (pola: aplikacja,
`webShopUrl`), nie agent. Sklep/portal online jest więc częścią `app-operator`, nie osobnym kanałem.

| Operator ma | Krok 1 `[zakup]` |
|---|---|
| tylko aplikację | Przed wejściem do pojazdu pobierz aplikację i zaloguj się lub załóż konto. |
| aplikację i stronę | Przed wejściem do pojazdu pobierz aplikację albo wejdź na stronę <`webShopUrl`> i zaloguj się lub załóż konto. |
| tylko stronę | Przed wejściem do pojazdu wejdź na stronę <`webShopUrl`> i zaloguj się lub załóż konto. |

2. [zakup] Kup bilet, podążając za instrukcjami na ekranie.

Fragment „w aplikacji” w kroku 3 `-confirm-in-vehicle` składa kod z danych operatora: „w aplikacji”, „w aplikacji lub na
stronie” albo „na stronie” (operator bez aplikacji nie dostaje słowa „aplikacja”). Dotyczy też `app-third-party` (tam zawsze „w aplikacji”).

Sens „przed wejściem do pojazdu”: nie pobierać aplikacji ani nie zakładać konta w środku pojazdu. Dotyczy aplikacji i strony.

| Klucz | Krok 3 `[kasowanie]` |
|---|---|
| `app-operator-active-on-purchase` | Bilet jest aktywny zaraz po zakupie. |
| `app-operator-scan-qr` | Niektóre bilety trzeba potwierdzić w pojeździe. Po zakupie masz ograniczony czas, aby zeskanować kod QR w pojeździe i udowodnić, że jesteś na pokładzie. Dodatkowe informacje znajdziesz w liście biletów poniżej. |
| `app-operator-confirm-in-vehicle` | Niektóre bilety trzeba potwierdzić w pojeździe, np. wpisując numer pojazdu. Sprawdź informacje w aplikacji. Po zakupie masz na to ograniczony czas. Dodatkowe informacje znajdziesz w liście biletów poniżej. |
| `app-operator-activate-in-vehicle` (nowy, zatwierdzone) | Zaraz po wejściu do pojazdu aktywuj bilet w aplikacji. |
| `app-operator-period` (nowy, zatwierdzone; MPK Kraków: mKKM, mKK/mKraków, EKP) | Bilet jest ważny od wybranej daty. Aplikacja/portal sprzedaje tylko bilety okresowe, więc krok 1 brzmi „Przed pierwszym przejazdem…”, a krok 2 „Kup bilet okresowy i wybierz datę, od której ma obowiązywać.” |

Szczegóły (które bilety, jaki limit czasu, stop, rejestracja pakietu) to warstwa 2, na karcie biletu.

### `app-third-party` (3 klucze, zatwierdzone; dłuższy tekst do oceny po opiniach użytkowników)

Te same etapy co `app-operator`. Teksty krótsze: w aplikacjach zewnętrznych zwykle da się kupić tylko bilety jednorazowe,
więc bez „niektóre bilety…” i bez odsyłacza do listy biletów.

Kroki 1 i 2 jak w `app-operator`:

1. [zakup] Przed wejściem do pojazdu pobierz aplikację i zaloguj się lub załóż konto.
2. [zakup] Kup bilet, podążając za instrukcjami na ekranie.

| Klucz | Krok 3 `[kasowanie]` |
|---|---|
| `app-third-party-active-on-purchase` | Bilet jest aktywny zaraz po zakupie. |
| `app-third-party-scan-qr` | Zeskanuj kod QR i potwierdź zakup. |
| `app-third-party-confirm-in-vehicle` | Niektóre bilety trzeba potwierdzić w pojeździe, np. wpisując numer pojazdu. Sprawdź informacje w aplikacji. Masz na to ograniczony czas. |
| `app-third-party-activate-in-vehicle` (nowy, zatwierdzone) | Zaraz po wejściu do pojazdu aktywuj bilet w aplikacji. |

## Wymagania na słownik (z rozmowy, do zadania 2)

- Każdy kanał ma pola „używać, gdy" i „NIE używać, gdy", które agent musi sprawdzić przed wyborem. Sam klucz to za mało.
- Sposób płatności dotyczy obu sekcji strony („Jak kupić bilet…” i karty biletów), ale tylko tam, gdzie wynik jest niepewny.
  Automaty zwykle przyjmują kartę (czasem też gotówkę) i wydają resztę, więc nie dostają osi płatności. Kierowca jest
  zmienny: gotówka wymaga odliczonej kwoty. Istniejące `paymentInfo` w `operator.json` to ogólna lista, nie zastępuje tego.
- Karta miejska zakodowana w automacie to sprawa `city-card` lub warstwy 2, nie `machine-print-unvalidated-ticket`.

## F. Zadanie 1b: typ biletu × kanał (w toku)

Cel: kto kupuje lub chce kupić bilet, wie, co robić dalej. Opisy z witryn operatorów nic nie mówią i nie pomagają skasować
konkretnego biletu. Bilety dostają lepsze opisy niż dotąd.

Dwa poziomy: (1) opis typu biletu (raz na typ: co to jest, jak długo ważny, od kiedy, kto kupi), (2) kroki dla pary typ × kanał.

### Typy biletu (zatwierdzone)

| # | Klucz | Przykład z GZM | Specyfika |
|---|---|---|---|
| T1 | `time-single` | 20/40/120 min | ważny określony czas od skasowania |
| T2 | ~~`group`~~ | Grupowy | wchłonięty przez T1 (te same klucze par) |
| T3 | `start-stop` | Podróż Start/Stop | opłata po przejeździe; wymaga tap-out lub zakończenia w aplikacji |
| T4 | `package` | Pakiet 20/40/80 | pula przejazdów; każdy trzeba zarejestrować; WYJĄTEK |
| T5 | `time-short` | Dzienny, 24h, Sieć 7 | klucze `-timed` (krok „skasowanie raz wystarczy”) |
| T6 | `period` | Miasto 30/90, Sieć 180, Okaziciel | ważny od daty początku; okaziciel to opcja, nie osobny typ |

Kolejność prac: T1 → T2 → T3 → T5 → T6 → T4 (pakiet na końcu).

### Czym jest para (ustalone na podstawie karty biletu)

Karta biletu na stronie ma trzy strefy:
- zakładki z NOŚNIKIEM biletu (`paper`, `app`, `paymentCard`, `cityCard`; nazwa bywa operatora, np. „Metrokarta”) oraz NOWA
  zakładka `vehicle` („Kupiony w pojeździe”) dla biletu kupionego w pojeździe, który jest skasowany od razu po zakupie
  (`machine-vehicle-print-validated-ticket`, `driver-*-validated-ticket`). Wymaga nowej wartości w `ticketMediaTypes` (zadanie 2),
- krótkie podsumowanie (`action` + `when`), np. „Skasuj w kasowniku” / „Zaraz po wejściu do pojazdu”. Kontrolę biletów pomijamy
  (jak wszędzie): żadnych „pokaż przy kontroli”,
- kroki krok po kroku, tylko dla wybranej zakładki.

Błąd dziś: lista kroków miesza kroki wszystkich nośników i wszystkich typów biletów i nie zmienia się po przełączeniu zakładki
(np. dla „Start/Stop do 5 min” pokazuje kroki jednorazowego, długookresowego i pakietu).

Para = typ biletu × nośnik (z zachowaniem kasowania). Przykład `time-single` × `app`: 1. Włącz aplikację. 2. Wybierz bilet.
3. Zeskanuj kod QR. Kanały sprzedaży (sekcje A–E) zostają w ogólnej części „Jak kupić bilet i rozpocząć przejazd”; karta biletu
mówi tylko, jak skasować ten bilet na tym nośniku.

### Macierz T1 `time-single` (8 par)

| Nośnik | Zachowanie | Para |
|---|---|---|
| `paper` | do skasowania w kasowniku | `time-single` × `paper-unvalidated` |
| `vehicle` (nowa zakładka) | kupiony w pojeździe, skasowany od razu po zakupie | `time-single` × `vehicle-validated` |
| `vehicle` | kupiony w pojeździe, nie wiadomo czy skasowany (np. PKM Jaworzno: u kierowcy) | `time-single` × `vehicle-check-validation` |
| `app` | aktywny od zakupu | `time-single` × `app-active-on-purchase` |
| `app` | skan QR w pojeździe | `time-single` × `app-scan-qr` |
| `app` | potwierdzenie w pojeździe (np. numer pojazdu) | `time-single` × `app-confirm-in-vehicle` |
| `app` | aktywacja w aplikacji po wejściu (np. Żywiec) | `time-single` × `app-activate-in-vehicle` |
| `paymentCard` | wybierz bilet i zbliż kartę lub telefon dwa razy | `time-single` × `payment-card-select-double-tap` |
| `cityCard` | zbliż kartę po wejściu | `time-single` × `city-card-tap` |

Ta sama lista zachowań wraca dla T2, T3, T5, T6, T4, z własnymi krokami. Wyjątki do opisania na swoją kolej: T3 `start-stop`
(tap-in i tap-out, najwyższa opłata bez tap-out) i T4 `package` (rejestracja każdego przejazdu).

### Pary T1: kroki (zatwierdzone pojedynczo)

**`time-single` × `paper-unvalidated`** (zatwierdzone)
- `action`: Skasuj w kasowniku
- `when`: Zaraz po wejściu do pojazdu
- `steps`:
  1. Po wejściu do pojazdu znajdź kasownik.
  2. Włóż bilet do kasownika.
  3. Sprawdź, czy kasownik nadrukował datę i godzinę na bilecie. Jeśli nie, spróbuj w innym kasowniku.
  4. Zachowaj bilet do końca podróży.

### Karta miejska z e-portmonetką (warstwa 2, ustalone)

E-portmonetka (Wrocław URBANCARD EP, Opole Opolka) NIE jest kanałem w słowniku 1a. Opisujemy ją przy bilecie, w zakładce `cityCard`:
1. Doładuj konto (e-portmonetkę) karty.
2. Kup bilet w kasowniku (wybierz bilet i zbliż kartę).

**`time-single` × `vehicle-validated`** (zatwierdzone, wersja użytkownika)
- `action`: Kup bilet w pojeździe
- `when`: Bilet jest już skasowany
- `steps`:
  1. Po wejściu do pojazdu od razu kup bilet.
  2. Bilet po zakupie jest już skasowany.

**`time-single` × `vehicle-check-validation`** (nowy, zatwierdzone; PKM Jaworzno: operator nie podaje, czy bilet od kierowcy jest skasowany)
- `action`: Kup bilet i sprawdź skasowanie
- `when`: Zaraz po zakupie w pojeździe
- `steps`:
  1. Po wejściu do pojazdu od razu kup bilet.
  2. Sprawdź, czy na bilecie jest data i godzina skasowania.
  3. Jeśli ich nie ma, zapytaj kierowcę, czy bilet trzeba skasować. Jeśli tak, skasuj go w kasowniku w pojeździe.

**`time-single` × `app-active-on-purchase`** (zatwierdzone, kroki użytkownika)
- `action`: Kup bilet w aplikacji
- `when`: Bilet jest aktywny zaraz po zakupie
- `steps`:
  1. Włącz aplikację i przygotuj bilet, który chcesz kupić.
  2. Po wejściu do pojazdu kup bilet.
  3. Bilet jest aktywny zaraz po zakupie.

Uwaga: zwykle bilet kupuje się w pojeździe, chyba że to bilet długoterminowy (wtedy inne kroki, w typie `period`).

**`time-single` × `app-scan-qr`** (zmienione po pilocie GZM, patrz `data/dictionary/ticket-pairs.json`: skan QR w trakcie zakupu, nowy krok 3 o ograniczonym czasie na potwierdzenie; sam skan nie jest ograniczony czasowo)
- `action`: Zeskanuj kod QR w pojeździe
- `when`: Po wejściu do pojazdu
- `steps`:
  1. Włącz aplikację i przygotuj bilet, który chcesz kupić.
  2. Po wejściu do pojazdu kup bilet. Aplikacja poprosi o zeskanowanie kodu QR w pojeździe. Zrób to w ograniczonym czasie.
  3. Potwierdź zakup w aplikacji.

**`time-single` × `app-confirm-in-vehicle`** (zatwierdzone, wersja B)
- `action`: Potwierdź bilet w pojeździe
- `when`: Po wejściu do pojazdu
- `steps`:
  1. Włącz aplikację i przygotuj bilet, który chcesz kupić.
  2. Po wejściu do pojazdu kup bilet. Aplikacja poprosi o potwierdzenie, że jesteś w pojeździe, np. wpisanie jego numeru. Zrób to w ograniczonym czasie.
  3. Potwierdź zakup w aplikacji.

**`time-single` × `app-activate-in-vehicle`** (zatwierdzone)
- `action`: Aktywuj bilet w pojeździe
- `when`: Po wejściu do pojazdu
- `steps`:
  1. Włącz aplikację i kup bilet, który chcesz wykorzystać.
  2. Po wejściu do pojazdu aktywuj bilet w aplikacji.
  3. Bilet jest ważny od chwili aktywacji.

**`time-single` × `payment-card-select-double-tap`** (zatwierdzone)
- `action`: Zbliż kartę lub telefon do kasownika
- `when`: Po wejściu do pojazdu
- `steps`:
  1. Po wejściu do pojazdu zbliż kartę lub telefon do terminala kasownika.
  2. Wybierz bilet na ekranie kasownika.
  3. Zbliż kartę lub telefon ponownie, by potwierdzić zakup.
  4. Bilet jest powiązany z kartą lub telefonem.

**`time-single` × `city-card-tap`** (zatwierdzone; e-portfel, wzór Wrocław)
- `action`: Zbliż kartę miejską do kasownika
- `when`: Po wejściu do pojazdu
- `steps`:
  1. Przed wejściem do pojazdu doładuj konto na karcie miejskiej.
  2. Po wejściu do pojazdu wybierz bilet w kasowniku i zbliż kartę.
  3. Bilet jest powiązany z kartą.

**`time-single` × `city-card-validate-loaded`** (zatwierdzone; bilet zakodowany z góry, wzór Jaworzno/Opole)
- `action`: Zbliż kartę miejską do kasownika
- `when`: Po wejściu do pojazdu
- `steps`:
  1. Przed wejściem do pojazdu zakoduj bilet na karcie miejskiej.
  2. Po wejściu do pojazdu zbliż kartę do kasownika.
  3. Skasowany bilet jest powiązany z kartą.

### T2 `group` (zatwierdzone: wchłonięty przez T1)

Bilet grupowy kasuje się tak samo jak jednorazowy, a kroki i tak mówią o szukaniu biletu na liście (bez „bilet grupowy"). Używamy
wspólnych kluczy par T1, osobnego typu `group` w słowniku nie ma (jak okaziciel w T6). Różnice (np. GZM: grupowy nie w automatach,
ważność od zakupu vs skasowania) zostają w danych operatora i kanałach.

### Pary T3 `start-stop` (zatwierdzone)

Wzór: GZM (wejście i wyjście: QR + zakończenie w aplikacji; karta płatnicza i Metrokarta: przyłożenie przy wejściu i przy wyjściu).
Brak par `paper` i `vehicle` (bilet Start/Stop tam nie występuje). Start/Stop tylko w aplikacji operatora (nie w aplikacjach trzecich, wg użytkownika). Najwyższa opłata za brak zakończenia podróży (wg użytkownika, GZM i Londyn) powtarza się w każdej parze.

**`start-stop` × `app-start-stop`**
- `action`: Zeskanuj kod QR i zakończ podróż w aplikacji
- `when`: Po wejściu do pojazdu i przed wyjściem
- `steps`:
  1. Włącz aplikację.
  2. Po wejściu do pojazdu zeskanuj w aplikacji kod QR.
  3. Przy wysiadaniu zakończ podróż w aplikacji. Bilet zostanie dobrany automatycznie. Jeśli nie zakończysz podróży, zostanie pobrana najwyższa opłata w danym kierunku.

**`start-stop` × `payment-card-start-stop`**
- `action`: Zbliż kartę lub telefon przy wejściu i przy wyjściu
- `when`: Po wejściu do pojazdu i przed wyjściem
- `steps`:
  1. Po wejściu do pojazdu zbliż kartę lub telefon do terminala kasownika.
  2. Przed wyjściem zbliż tę samą kartę lub telefon ponownie.
  3. Bilet zostanie dobrany automatycznie. Jeśli nie zbliżysz karty lub telefonu przy wyjściu, zostanie pobrana najwyższa opłata w danym kierunku.

**`start-stop` × `city-card-start-stop`**
- `action`: Zbliż kartę miejską przy wejściu i przy wyjściu
- `when`: Po wejściu do pojazdu i przed wyjściem
- `steps`:
  1. Po wejściu do pojazdu zbliż kartę miejską do kasownika.
  2. Przed wyjściem zbliż tę samą kartę ponownie.
  3. Bilet zostanie dobrany automatycznie. Jeśli nie zbliżysz karty przy wyjściu, zostanie pobrana najwyższa opłata w danym kierunku.

### T5 `time-short` (zatwierdzone: opcja B, klucze `-timed`)

Bilety dzienne, 24/48/72h, weekendowe itd. kasuje się raz i działają przez cały okres. Osobne klucze `-timed` dla każdej pary T1,
kroki jak w T1 + ostatni krok (wersja b): „Jednorazowe skasowanie wystarczy: bilet działa przez cały okres ważności.”
(jednoprzejazdowe zostają na kluczach bez `-timed`). Klucze: `paper-unvalidated-timed`, `vehicle-validated-timed`, `vehicle-check-validation-timed`,
`app-active-on-purchase-timed`, `app-scan-qr-timed`, `app-confirm-in-vehicle-timed`, `app-activate-in-vehicle-timed`,
`payment-card-select-double-tap-timed`, `city-card-tap-timed`, `city-card-validate-loaded-timed`.
Bilety imienne: bez nowego klucza papierowego imiennego; imienne są w aplikacji lub na karcie miejskiej i dostają
„ważne od momentu aktywacji” (istniejące klucze `app-activate-in-vehicle`, `city-card-*`). 7-dniowe imienne na `cityCard` to T6.
Uwaga: „skasowanie” w kluczach aplikacyjnych brzmi nieidealnie; do zmiany przy zadaniu 2, jeśli zajdzie potrzeba.

### Pary T6 `period` (zatwierdzone)

Dane: GZM (app: „ważny od daty wybranej przy zakupie”; zwykła karta płatnicza jako identyfikator biletu miesięcznego, zakup w aplikacji/na stronie/w POP),
karta miejska z zakodowanym biletem, papier (data początku wpisana lub zaznaczona na bilecie; imienny podpisany przed wejściem do pojazdu).
Okaziciel to opcja, nie osobny typ: na papierze to `paper-period-bearer` (bez podpisu), w aplikacji i na karcie zwykłe klucze. Bilet imienny na karcie = po prostu karta miejska (bez osobnego klucza). Kasowania biletów długoterminowych nie ma. Akcja w stylu „kupujesz i masz”, bez zaprzeczeń.

**`period` × `app-period`**
- `action`: Kup bilet i jedź
- `when`: Bilet jest ważny od wybranej daty
- `steps`:
  1. Podczas zakupu w aplikacji wybierz datę, od której bilet ma obowiązywać.
  2. Bilet jest ważny od wybranej daty.

**`period` × `city-card-period`**
- `action`: Kup bilet i jedź
- `when`: Bilet jest zapisany na karcie
- `steps`:
  1. Zakoduj bilet na karcie miejskiej przed pierwszym przejazdem.
  2. Bilet jest ważny od daty początku.

**`period` × `payment-card-period`** (GZM: karta płatnicza jako identyfikator)
- `action`: Kup bilet i jedź
- `when`: Bilet jest powiązany z kartą
- `steps`:
  1. Kup bilet i wskaż swoją kartę płatniczą jako identyfikator biletu.
  2. Bilet jest ważny od wybranej daty i powiązany z kartą.

**`period` × `paper-period-bearer`** (okaziciel: bilet bez podpisu)
- `action`: Zaznacz datę na bilecie i jedź
- `when`: Przed pierwszym przejazdem
- `steps`:
  1. Przed wejściem do pojazdu wpisz lub zaznacz na bilecie datę, od której ma obowiązywać.
  2. Bilet jest ważny od tej daty.

**`period` × `paper-period-named`** (bilet imienny)
- `action`: Podpisz bilet i jedź
- `when`: Przed pierwszym przejazdem
- `steps`:
  1. Przed wejściem do pojazdu wpisz na bilecie swoje imię i nazwisko.
  2. Wpisz lub zaznacz na bilecie datę, od której ma obowiązywać.
  3. Bilet jest ważny od tej daty.

### Pary T4 `package` (zatwierdzone)

Dane: tylko GZM. Pakiet 20/40/80 „jednorazowych przejazdów (bez możliwości przesiadki)”, ważny 180 dni od wybranej daty,
„każdorazowa rejestracja przejazdu w kasowniku lub w aplikacji”. Pakiet kupuje się tylko w aplikacji lub na karcie miejskiej
(nie zwykłą kartą płatniczą). Krok 1 jest wspólny dla obu par.

**`package` × `app-package-register`**
- `action`: Zarejestruj przejazd w aplikacji
- `when`: Przy każdym przejeździe, zaraz po wejściu
- `steps`:
  1. Kup bilet pakietowy i wybierz datę, od której ma obowiązywać.
  2. Po wejściu do pojazdu zarejestruj przejazd w aplikacji.
  3. Po przesiadce musisz na nowo zarejestrować przejazd.

**`package` × `city-card-package-register`**
- `action`: Zbliż kartę do kasownika
- `when`: Przy każdym przejeździe, zaraz po wejściu
- `steps`:
  1. Kup bilet pakietowy i wybierz datę, od której ma obowiązywać.
  2. Po wejściu do pojazdu zbliż kartę do kasownika, by zarejestrować przejazd.
  3. Po przesiadce musisz na nowo zarejestrować przejazd.

## Nowe wymaganie: uwagi per przewoźnik

Potrzebne dodatkowe miejsce na uwagi przewoźnika przy parze lub bilecie (pole `notes` w danych operatora, poza słownikiem kroków),
np. GZM: pakiet można zwrócić, jeśli nie wykorzysta się go w terminie; zwrot pieniędzy za niewykorzystane przejazdy.
Do ustalenia w zadaniu 2: poziom (operator / bilet / para) i czy to `{pl,en}` z opcjonalnym źródłem w `evidence.json`.

## Otwarte

- Biletomat w pojeździe, który drukuje bilet DO skasowania w kasowniku (Opole): osobny klucz? Zob. pytanie w rozmowie.
- Kolej i prom: dopiero gdy trafi się operator.
