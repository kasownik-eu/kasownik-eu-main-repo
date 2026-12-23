# Field rules

Texts marked `{pl, en}` are `{ "pl": "…", "en": "…" }`: Polish is required, write English too.

## operator.json header

| Field | Rule |
|---|---|
| `name` | Full official name as on the website / BIP, e.g. `Zarząd Dróg Miejskich i Komunikacji Publicznej w Bydgoszczy`. |
| `displayName` | **Required** (no fallback: without it the operator fails validation). `{pl}` (`en` only if the name is translated, it falls back to `pl`): the short name with the city that the operator is known by, e.g. `MZK Bielsko-Biała`, `MPK Kraków`, `ZTM GZM`. It is the headline of the Open Graph image, so: no legal form (`Sp. z o.o.`), no "w/we", 30 characters at most, unique among the operators in `research:context` (several MZK and two MPK exist, so the city is part of it). Words are separated by spaces only (a long name may wrap at a space). |
| `shortName` | The abbreviation the operator itself uses (`ZDMiKP`, `ZTM`, `MPK`), otherwise `null`. |
| `label` | `{pl, en}`, 2–4 words on the operator's role, optionally `· <city>`. Typical values: `Organizator transportu` / `Transport authority` (sets routes, fares, tickets), `Przewoźnik miejski` / `City carrier` (runs vehicles), `Przewoźnik regionalny` / `Regional carrier`, `Związek komunalny` / `Municipal transport union`, `Gminna komunikacja` / `Municipal bus service`. |
| `description` | `{pl, en}`, 2–3 plain sentences: who it is, which area it serves, which vehicles / what it is responsible for (routes, tickets). No marketing, no prices, no dates that will go stale. |
| `pageDescription` | `{pl, en}`, **aim for 120–160 characters each** (the schema accepts 100–200, but search results cut the text at about 155–160 characters on desktop and about 120 on mobile; a longer text is truncated and its tail is wasted, so everything that matters goes first; see "Writing `pageDescription` for search" below): the text of the operator page's `<meta name="description">`, `og:description` and `twitter:description`, i.e. what a search result or a link preview of the page says. LinkedIn warns below 100 characters. It **advertises the whole page**, not the carrier: it names the operator (`displayName` + city), says what the visitor finds (ticket prices, where and how to buy, how to validate a ticket step by step, zones if the operator has them, contact) and uses only what the page really contains (no zones sentence for an operator with `zones.enabled: false`). Active voice, one or two sentences, no quotation marks or emoji, no marketing superlatives, no prices and no dates (they go stale; the page date is `verifiedAt`). Write `pl` and `en` as two natural texts, not a word-for-word translation. Example: `MZK Opole: aktualne ceny biletów, zakup w aplikacji, automacie i u kierowcy oraz skasowanie biletu krok po kroku. Strefy, zasady przewozu bagażu i kontakt.` (count the characters: `node -e 'console.log(process.argv[1].length)' "<text>"`). Write it **last**, after `tickets.json`, `purchase.json` and `zones.json`, so it matches what is on the page. Without it the page uses a generic sentence. |
| `websiteUrl` | Home page, `https://`, canonical host (follow redirects). |
| `timetableUrl` | Official timetable / journey planner page of the operator, else `null`. |
| `transportModes` | Only values from the context's `transportModes` (`tram`, `bus`, `metro`, `train`, `trolleybus`, `ferry`), only modes the operator's tickets cover; order: most important first. Night buses, minibuses and replacement buses are `bus`; water trams are `ferry`. |
| `currency` | `PLN` for Polish operators. |
| `hotline` | Customer information phone number as published on the operator's official contact page, e.g. `+48 52 582 27 44` or `19 115`; `null` if only an email exists. Trusted as published, no evidence quote needed (same for `servicePoint`). |
| `servicePoint` | `{pl, en}`, the main customer service point: address and opening hours in one line, e.g. `ul. Toruńska 174, pon.–pt. 7:00–18:00` / `174 Toruńska St, Mon–Fri 7:00–18:00`. |
| `paymentOnBoard` | `{pl, en}`, how to pay **inside the vehicle**, one or two short sentences: devices and what they take, whether the driver sells tickets, for what (cash, card, exact amount) and which ones. Say "the driver does not sell tickets" or "no cash" only with a sentence of the operator that says so. No prices. Evidence: `paymentOnBoard.pl`. |
| `paymentInfo` | `{pl, en}`, short list of accepted ways to pay. With `paymentOnBoard` it is shown as "before boarding", so leave out what works only on board: `gotówka lub karta w automatach na przystankach, aplikacja` / `cash or card at ticket machines at stops, the app`. |
| `logo` | `{ "file": "logo.svg", "alt": { "pl": "Logo ZDMiKP", "en": "ZDMiKP logo" } }`; the file must exist in `images/`. |

### Writing `pageDescription` for search

The description is what people read in Google and in AI answers before they open the page. It is not a ranking factor by
itself, but it decides whether the result is clicked. Rules:

- **120–160 characters.** The first 120 must carry the message; the rest is a bonus that may be cut. Count with `node -e`.
- **Start with `displayName`** (it is the name people search for, e.g. `MPK Wrocław`), then a colon and what the page answers.
- **Use the words people type**, naturally: `ceny biletów`, `gdzie kupić bilet`, `jak skasować bilet`, `strefy`; in English
  `ticket prices`, `where to buy`, `how to validate`. Name the real channels the page covers (the app by name, machines,
  card at the validator, kiosk). Never repeat a word to stuff keywords: one mention of each idea.
- **Say only what the page contains.** No zones sentence when `zones.enabled` is false; no channel the operator lacks.
- **Unique among operators.** What differs between operators is the channel names (`mobiWAWA`, `URBANCARD`, `KMK`, the card
  name), the zones (`Strefy I–III`) and the special rule (`Start/Stop`): use those. Do not copy another operator's sentence with
  the name swapped. Check with `npm run research:context` or by grepping the other `pageDescription`s.
- **Terms**: the glossary applies (`automat biletowy`, `kasownik`, `skasować`; never `biletomat`, even if the operator uses it).
  English: `validate`, `ticket machine`.
- **No** prices, dates, superlatives, quotation marks, emoji, calls like "Sprawdź teraz!".
- Write `pl` and `en` for the same intent, each as natural text (the English one is for English searches, not a translation exercise).
- **Check** (do it before finishing): length 120–160 in both languages; starts with `displayName`; the first 120 characters
  already say prices + where to buy + how to validate; no `biletomat`; not equal to any other operator's text.

`displayName` is also the SEO name of the operator, so besides the Open Graph rules it must be **what people search**
(`MPK Kraków`, `ZTM Warszawa`, not the legal name).

## Operator slug (discover)

Lowercase, digits and hyphens (no Polish letters): `<shortName or short name>-<main city>`, e.g. `zdmikp-bydgoszcz`,
`mpk-krakow`, `ztm-warszawa`, `koleje-slaskie`. Regional carriers without one city: just the short name.

## cities.json

- List the cities and municipalities (towns and gminy) where the operator runs or organises urban / suburban public
  transport, taken from its network / member-municipality list or route map. Do not list villages and stops.
- Regional carriers (railways, PKS-type buses): only the main hubs (voivodeship capitals and major towns with stations).
- Order: main city first, then alphabetically.
- City slug: the Polish name without diacritics, lowercase, hyphens for spaces: `Bydgoszcz` → `bydgoszcz`,
  `Białe Błota` → `biale-blota`; `Łódź` → `lodz`; `Kędzierzyn-Koźle` → `kedzierzyn-kozle`.
  The slug is the city's URL: `/<lang>/<country>/<voivodeship>/<slug>`, so it only has to be unique in its voivodeship.
  Two different places with the same name in one voivodeship (namesakes) share the slug and the later one gets a
  number: `nowa-wies`, `nowa-wies_2`, `nowa-wies_3`. Never number a city without a namesake in its voivodeship, and
  never give namesakes different slugs (`nowa-wies-gorna` for a place called "Nowa Wieś"): the loader rejects both.
  Before numbering, check that the existing city with that name really is another place, not the same one.
- **Reuse**: if the city already exists in the context's `cities` (same voivodeship), copy its `slug` and `name`
  exactly (the loader rejects a different name for the same slug in one voivodeship). Do not rename an existing city.
- `name`: `{ "pl": "Bydgoszcz" }`; add `en` only when the English name differs (`Warszawa` → `Warsaw`, `Kraków` →
  `Krakow`).
- `voivodeship`: only when the city lies in a different voivodeship than the operator's folder.
- `primary: true`: only where this operator is the city's main urban transport authority / carrier **and** no other
  operator listing that city (context `cities[].operators`) is already primary there. Otherwise omit it and mention the
  conflict in the report instead of changing another operator. It decides the kind of the city's page: with it the others
  are shown as an exception, without it (two operators of equal standing, as in Sopot) nobody is chosen for the reader.
- `lines`: only for a city another operator also lists (context `cities[].operators`), and only when the operator's page
  gives every line it runs there (a stop list by city, a line list with routes). All of them, as written on the vehicle,
  letters first, then numbers; one `evidence.json` fact per line (`file: "cities"`, path `cities[i].lines[k]`, quote: a
  stop or route that names the line). An incomplete list would call the operator's own bus somebody else's: then omit it
  and say so in the report.
- Lines that take a ticket of **either** operator along the whole route (jointly organised ones) go in `jointLines` of that
  city in `related[].cities[]` (operator.json) of **both** operators, one fact per line (path
  `related[i].cities[j].jointLines[k]`); they stay in `lines` too, the page takes them out.

## Source pages

Each entry: `{ "url": "https://…", "xpath": "//…" }` (`xpath` optional). The checker reads the page's `<main>` (or
`<body>`) text, or only the XPath block. Use an XPath when the page has a lot of unrelated text (news, menus not in
`<nav>`, several sections); prefer stable ids/classes, e.g. `//div[@id='cennik']`, `//article`. Every entry must pass
`npm run -s research:check-source -- <url> "<xpath>"` and the output must contain the relevant content.

| Field | What qualifies |
|---|---|
| `tariffSources` | Price list (ticket types, prices, reduced fares), tariff rules or regulations page. Usually 1–3 pages. |
| `luggageSources` | Rules and fees for luggage, bikes, animals, strollers (often the regulations; narrow with an XPath). |
| `purchaseSources` | Where and how to buy tickets (machines, apps, points of sale, driver, bank card, Metrokarta, SMS) **and** how a ride is started with them (paper ticket in the validator, QR code in the vehicle, card tap): one flow. |
| `zoneSources` | List or description of fare zones and which areas they cover, the zone map page. Empty array when the operator has no zones. |

A page that loads its content with JavaScript fails `check-source`; look for an HTML equivalent and otherwise report
it. A PDF also fails `check-source` for now, but it is a valid source: list it in the `*Sources` list it belongs to
(no `xpath`) and in `sources.items`; its facts are stored as evidence (quote from `pdftotext -layout`) only when the
checker can fetch the PDF, otherwise they are left out: evidence holds only verified facts (see SKILL.md, "PDF
documents"). Do not add the same URL twice to one list.

## sources.items

The official pages actually used, e.g. `{ "label": { "pl": "Oficjalna strona", "en": "Official website" }, "url": … }`,
`Cennik` / `Price list`, `Kontakt` / `Contact`, `Strefy` / `Zones`. In verify mode keep existing items that still
work and add new ones.

## tickets.json

- `tickets`: one row per ticket or ticket package a passenger buys to travel, one per table row of the price list.
  Not events, group offers on request, fines or fees; luggage is its own list.
- `name` (`{pl,en}`): as in the source; names must be unique. When the same name appears in several tables (paper vs.
  electronic, from validation vs. from purchase) add the difference in brackets, e.g. `Grupowy (bilet elektroniczny)`.
- `category`: from the validity: `single` up to 2 hours, `short` 24 hours to 7 days, `long` 30 days and more, `other`
  for everything else (also tickets with no stated validity). A fare that names only a time bracket ("do 5 minut")
  counts by its upper limit.
- `validity` (`{pl,en}`, short: `20 minut`, `30 dni`), `scope` (`{pl,en}`) on **every** ticket: what the ticket
  description or the zones (`zones.json`) say (a city, a zone, several zones, a line). When the description does not
  clearly define a scope, or the operator has no zones, the ticket is valid on the whole network: write
  `Cała sieć` / `Whole network`. A different scope only when the ticket's own description says so. `transportModes` only the operator's own modes (or omit), `priceNormal` / `priceReduced`
  numbers in the operator's currency as on the page (omit what the page does not state), `whereToBuy`: see below.
- `whereToBuy` (`{pl,en}`) follows from the form of the ticket, using only the purchase methods that exist in
  `purchase.json` (step 4), named as the operator names them:
  - the ticket description says it is electronic ("elektroniczny", "e-bilet", "mobilny", "w aplikacji", "imienny" on
    the account, "electronic", "mobile") → it can be bought through the **application**, with a **bank card**
    (`contactless`) and with the operator's **own card** (`metrokarta`), e.g. `aplikacja, karta płatnicza, Metrokarta`;
  - it says it is paper ("papierowy", "paper") → it can be bought in a **ticket machine** (`machine`) and at a **sales
    point** (`office`, incl. points of sale), e.g. `automat biletowy, punkt sprzedaży`;
  - a table heading that covers both forms ("papierowych i elektronicznych") → both lists;
  - the form is not stated → leave `whereToBuy` out. A page that names the channels explicitly beats this rule.
  Leave out a channel the operator has no purchase method for.
- `pairs` on a ticket: keys of `data/dictionary/ticket-pairs.json`, one per form (medium) the ticket comes in, the most
  common first (the page shows the first one by default under "Jak skasować? Masz bilet:"). A pair is ticket type x
  medium: it gives the action, when and the steps, so write none of them. Pick by the ticket's behaviour using each
  pair's `useWhen` / `doNotUseWhen`: single and group tickets share the `time-single` pairs; a day / 24h / weekend /
  7-day ticket that is valid for the whole period uses the `-timed` pair; Start/Stop, long-term (`period`) and
  `package` tickets have their own pairs. Take the signals from the same sentences as `whereToBuy` (paper → `paper`
  pairs, in the app → `app` pairs, bank card or phone on the reader → `paymentCard` pairs, the operator's own card →
  `cityCard` pairs, bought on board and validated at once → a `vehicle` pair). At most one pair per medium.
  Form not stated → leave it out. Never a form that no pair fits: see "Dictionary and mismatches" in SKILL.md.
- `media` on a ticket (legacy): the forms with no dictionary pair, from `paper | app | paymentCard | cityCard | vehicle`.
  Every type listed here must be described in the file's `media` list, and a form never appears in both `pairs` and
  `media` of one ticket.
- `notes` (`{pl,en}`, optional): the operator's own remark about this ticket that no step covers, e.g. an unused
  package can be refunded within the deadline. Only what a source states (needs an evidence quote). Readers see it in
  the price list; tickets with the same remark get the same text word for word, so the page can print it once.
- `media` (file level, one entry per form): the operator's **name** of a form (`name`, e.g. `Metrokarta`) and a `photo`.
  `action`, `when` and `steps` are written **only** for a form that tickets list in `media` because no pair fits:
  how a ride is started with a ticket of that form, from the operator's sentences.
  ```json
  "media": [
    { "type": "cityCard", "name": { "pl": "Metrokarta", "en": "Metrokarta" } }
  ]
  ```
  For an own entry (no fitting pair):
  - `action` (`{pl,en}`): what to do, 2–5 words, imperative: `Skasuj w kasowniku`, `Zeskanuj kod QR`;
  - `when` (`{pl,en}`): when to do it, a few words;
  - `steps` (`{pl,en}` each, max 6, at most 12 words each, imperative): only starting the ride, never buying;
  - `action`, `when` and every step need an evidence quote.
  - `name` (`{pl,en}`, optional, 1–2 words): the operator's own name of that form; leave it out for paper and payment
    cards and for the app.
- `luggage`: one row per kind of thing carried, `type` one of `luggage | bike | pet | stroller | other`, `item` a short
  name (`Rower`), `note` limits in a few words, `fee` a number only when the page states a price (leave it out when
  carrying is free), `feeText` for a fee that is not a plain price (`bezpłatnie poza szczytem`), `conditions` the rules
  of exactly that type in at most 2 short sentences. A general rule ("not on seats") belongs only to the `luggage` row.
- `concessions`: `url` = the operator's own page (or tariff) with the list of who travels reduced or free, not the conduct
  rules; `seniors` (1-4) = the older traveller's rows only: `who` with the age or the pension (`Emeryci od 60 lat`),
  `fare` `free | reduced`, `document` in the accusative after "Weź" / "Take" (`legitymację emeryta-rencisty`). Keep the
  conditions apart exactly as the list does (old-age pensioners from 60 but disability pensioners at any age are two
  different rows; a limit to residents of a town belongs in `who`). Evidence: `concessions.seniors[i].fare`, the quote
  holding both the person and the document. No list found = no `concessions`.
- `rulesNote` (max 2 sentences) and `rulesUrl` (the regulations page).
- Omit empty fields instead of writing `null`, `""` or `"-"`.

## zones.json

`{ "enabled": false }` (nothing else) when the operator has no fare zones (one fare area, or time-based / flat fares only): then every ticket has the scope `Cała sieć` / `Whole network`.

Otherwise `enabled: true`, `items` (2-12 zones in order: `name` and `covers`, what the zone covers, short) and a **required** `diagram`, the schematic drawn next to the table. Pick the design from what the operator's page says (there is no default, no `none`, no operator picture; `noteTitle` / `note` only for a rule the page states):

| `diagram.type` | When the page describes the zones as | What to write |
|---|---|---|
| `rings` | a city and areas around it (zone 1 = the city, zone 2 = the surroundings ...) | nothing more. An airport (or similar) zone that sits outside that order: `satellites: [<index>]` |
| `line` | zones along routes or lines, with the stops or towns named on the page | `hub` (the centre, zone 0), `lines[]` with `stops[]`, each stop `{ name, zone }`, `zone` = index in `items`, `[a, b]` for a stop on the border of two neighbouring zones. Stops go outwards from the hub. Every zone is on at least one line; a satellite zone that no line stops in needs `covers` |
| `cluster` | every city or municipality its own zone (a patchwork), the places named on the page | `places[]`, each `{ name, zone }` with one `zone`; every zone has at least one place and a place is listed once |

Never invent a stop or place to fill a design: list only names the page gives. When the page names too little for the design the zones really have, and `rings` would be wrong, write **no** `zones.json` and say so in the report (the site then says "no zone description yet"); never write `{ "enabled": false }` for an operator that has zones. The schema checks the rest (zone indexes, satellites, order, empty zones).

## purchase.json

An array, at most 6 methods, one per way to buy (except `other`): `type` is one of `machine`, `app`, `office`,
`contactless` (bank card or phone on the reader), `metrokarta` (the operator's own city card only), `driver`, `sms`,
`other`. Write a method only when a source describes it. `title` stays unset (the label comes from the type) unless the
operator has a name for it; `subtitle` is where or what exactly, e.g. the app names exactly as written on the page.

The **steps come from the dictionary**: a method lists `channels`, keys of `data/dictionary/channels.json` (1–4). Choose
the key whose `useWhen` matches what the sources say and whose `doNotUseWhen` does not; one method can need several keys
(a machine at the stop and a machine on board). Read the steps of the key against the page (SKILL.md, "Dictionary and
mismatches"). Never write `steps` for a way a key covers. `steps` (own `kind` buy / validate steps, as before) stay only
for a way the dictionary has no key for, until the user has confirmed a new key; a method has `channels` or `steps`, not both.

`params` fills the `<placeholders>` of the chosen keys; the loader says which are missing:
- `access` (`app` | `web` | `both`): what the operator offers for `app-operator-*`: the app only, a website only, or both;
- `webShopUrl`: the operator's web shop, when `access` is `web` or `both`;
- `servicePoint` (`{pl,en}`): for `city-card-*`, in the **genitive** after "do", e.g. `Punktu Obsługi Pasażera` (English: `a Passenger Service Point`);
- `infoUrl`: the page that explains how to get the city card;
- `cityCard` (`{pl,en}`): in the **accusative**, e.g. `Metrokartę` (English: `a Metrokarta`), the operator's name of the card;
- `commission` (`{pl,en}`, optional): the operator's statement about a fee for paying the driver, appended to the payment
  step of `driver-*` keys. A whole sentence, as the page words it.

- `validation`: short hint kinds of how the ride is started with a ticket bought this way: `punch` (paper ticket in the
  validator), `qr` (scan the code in the vehicle), `tap` (card or phone on the reader), `none` (nothing to do, then
  `noValidationText` may say why). Only what a source states.
- Never write `photos`; keep existing ones.

## evidence.json

```json
{
  "verifiedAt": "2026-11-20",
  "facts": [
    { "file": "tickets", "path": "tickets[0].priceNormal", "value": 3.4, "url": "https://…/cennik", "xpath": "//div[@id='cennik']", "quote": "Bilet 20-minutowy | 3,40 | 1,70" }
  ]
}
```

- `verifiedAt` = `today` from the context. `file`: `operator`, `cities`, `tickets`, `purchase` or `zones`. `url` + `xpath` exactly as
  in one of the `*Sources` entries.
- `path` addresses the value inside that file: `tickets[3].priceNormal`, `tickets[3].priceReduced`, `luggage[0].fee`,
  `media[0].action.pl`, `media[0].when.pl`, `media[0].steps[1].pl` (own entries only),
  `zones` → `items[1].name.pl`, `operator` → `servicePoint.pl`, `purchase[1].type`, `purchase[1].channels[0]`,
  `purchase[1].params.servicePoint.pl` (`purchase` is addressed as `purchase[<index>]…`). A dictionary key is a fact:
  `value` is the key (e.g. `machine-print-unvalidated-ticket`) and the `quote` is the operator's sentence that justifies
  choosing it (the key itself is never in the quote). One fact per method key and per **distinct** pair key
  (`tickets[3].pairs[0]`, at the first ticket that uses it; the other tickets follow the same rule). `value` is exactly what the data holds there (number or string).
  A `media[…].photo` (`{ image: { file }, caption, alt }`, file in `images/`) is optional and needs no evidence; use it only for a
  photo you really have of the validator or reader.
  Indexes are positions in the file: rewrite the whole evidence file whenever rows are added, removed or reordered.
- `quote`: copied **word for word** from the text `research:check-source -- <url> "<xpath>" --full` prints for that
  `url` + `xpath` (the checker collapses whitespace, nothing else). For a price take the whole table row as printed
  (`Bilet 20-minutowy | 3,40 | 1,70`), so it shows both the ticket and the number; for a number the quote must contain it
  (`3,40` or `3.4`). For a step, the one sentence it is based on.
- Cover: every `priceNormal` / `priceReduced`, every luggage `fee`, every purchase method (`type`), channel key and
  param, every distinct pair key, every own ticket form's `action`, `when` and step (`file: tickets`, `media[…]`), every zone name, every stop or place name of the diagram (`zones` → `diagram.lines[0].stops[1].name.pl`, `diagram.places[3].name.pl`), and `servicePoint` when it is on a source page. `hotline` and `servicePoint` from the official contact page need no
  evidence. Skip values that come from no page. `scope`, `whereToBuy` and a ticket's `media` list follow from rules (not quotes) and need none.
- Quote the part that changes when the fact changes; avoid long paragraphs (they break on a typo fix) and bare numbers
  (they match anywhere).
