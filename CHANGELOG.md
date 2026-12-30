# Changelog

Changes of Kasownik.eu, newest first. A GitHub workflow adds the entries of every pull request to `develop`, built from
its commit messages (see "Commit messages" in [README.md](README.md)). Do not add entries by hand. Entries up to
2026-12-10 were reconstructed from the git history.

## 2026-12-30

### Other changes

- **feat**: a city with a main operator is that operator's page, with one plain line about the others and no operator buttons in the shortcuts bar
- **feat**: show an alpha notice on every page, in the Markdown twins and in llms.txt
- **feat**: a taller site notice that can be closed for the page on screen
- **fix**: alpha notice says data may be incomplete, full sentence for Markdown and llms.txt
- **fix**: the site notice now says Kasownik is a test version

## 2026-12-23

### Modified existing operators

- **polska/ztm-warszawa**: paper tickets are validated at the platform gate in the metro
- **polska/ztm-gzm**: added Jaworzno, marked tickets as not valid on PKM Jaworzno buses, added KMŁ trains to the period tickets
- **polska/pkm-jaworzno**: added its lines in Jaworzno, Katowice, Mysłowice and Sosnowiec, marked tickets as not valid on Transport GZM
- **polska/ztm-gzm**: added line 220, the only one it runs in Jaworzno
- **polska/ztm-gdansk**: added which tickets are valid with ZKM Gdynia in Sopot and on lines 171 and N1
- **polska/zkm-gdynia**: added which tickets are valid with ZTM Gdańsk in Sopot and on lines 171 and N1
- **polska/ztm-gdansk**: the note on tickets shared with ZKM Gdynia says what to buy outside Sopot, added the rule for Żukowo
- **polska/zkm-gdynia**: added its lines in Gdańsk and Żukowo, the note on tickets shared with ZTM Gdańsk says what to buy outside Sopot
- **polska/ztm-gzm**: drivers sell no tickets and vehicles take no cash, rules for pensioners, how paper tickets count time
- **polska/pkm-jaworzno**: paying on board, rules for pensioners, which cities make two or three areas (Katowice - Jaworzno is three)
- **polska/ztm-gdansk**: paying on board, rules for pensioners, lines in Sopot and Żukowo, shorter ticket rules shared with ZKM Gdynia
- **polska/zkm-gdynia**: tickets from the driver are two joined reduced ones and both need validating without a discount, paying on board, rules for pensioners
- **polska/mpk-wroclaw**: free rides from the age of 65, rules for pensioners, paying on board without cash
- **polska/mpk-krakow**: rules for pensioners, paying on board as the sign on the door says
- **polska/mzk-opole**: ticket machines on buses take only cards and sell only single tickets
- **polska/ztm-gzm**: sources for how long paper tickets are valid and that changes are allowed
- **polska/pkm-jaworzno**: source for the route between Jaworzno and Katowice through Sosnowiec and Mysłowice
- **polska/mpk-wroclaw**: source for tickets on board not being sold for cash
- **polska/zkm-gdynia**: lines 171 and N1 marked as shared with ZTM Gdańsk: a ticket of either is valid
- **polska/ztm-gdansk**: lines 171 and N1 marked as shared with ZKM Gdynia: a ticket of either is valid
- **polska/ztm-gdansk**: removed the advice to pay by card on lines 171 and N1, which no source states
- **polska/zkm-gdynia**: removed the advice to pay by card on lines 171 and N1, which no source states

### Other changes

- **feat**: price list with ticket notes in place of one card per ticket
- **feat**: jump navigation on operator and city pages
- **feat**: prices, payment and how to validate on the first screen of an operator
- **feat**: cities.json can list the lines an operator runs in a city shared with another one
- **feat**: a city with several operators shows whose vehicle it is and each operator's prices side by side
- **feat**: operators that share a city can share some tickets there, with a rule per city
- **feat**: city and operator pages say how to pay inside the vehicle, what pensioners pay and with which document, whose line it is and which company to ring; larger text in the header, nothing cut off at 200% text size
- **feat**: an operator's page says in which of its cities another operator runs too, and whether its ticket is valid there
- **feat**: the page of a city with several operators has the prices, instructions and zones of each, with a switch between them
- **feat**: city pages tell a main operator from equal ones: other lines are an exception above the prices, or whose ticket the trip needs
- **fix**: separate ways to buy a ticket are no longer one numbered list
- **fix**: operators whose zones are not described yet no longer say "no zones"
- **fix**: long price lists on phones link down to how to validate the ticket
- **fix**: notes, places of sale and prices in the price list are where the reader looks for them
- **fix**: a link into a closed ticket tab moves the keyboard focus there
- **fix**: prices, zone tables and instructions are readable on a phone with text enlarged to 200%
- **fix**: no empty black cell in an operator's facts on phones, and no sideways scrolling with very large text
- **fix**: changing the language keeps the section and the operator being read, and a mangled link no longer breaks a city page
- **fix**: an operator's page no longer counts lines run together (N1) among the other operator's own

## 2026-12-11

### Other changes

- **feat**: add commit message rules and changelog

## 2026-12-10

### Other changes

- **feat**: easier reading of the site for language-model agents
- **feat**: train and metro game modes with a vehicle picker
- **feat**: the game's tram model in the footer and on the 404 page

## 2026-12-09

### Added operators

- **polska/mzk-torun**: MZK (Polska, Kujawsko-pomorskie): Toruń, Lubicz, Obrowo and 1 more
- **polska/mzk-zielona-gora**: MZK (Polska, Lubuskie): Zielona Góra, Zabór
- **polska/ztm-warszawa**: ZTM (Polska, Mazowieckie): Warszawa, Izabelin, Józefów and 14 more
- **polska/zditm-szczecin**: ZDiTM (Polska, Zachodniopomorskie): Szczecin, Dobra (Szczecińska), Kołbaskowo and 1 more

### Other changes

- **feat**: game sounds
- **feat**: SEO: structured data, hreflang, noindex on staging

## 2026-12-08

### Added operators

- **polska/ztm-rzeszow**: ZTM (Polska, Podkarpackie): Rzeszów, Boguchwała, Głogów Małopolski and 5 more
- **polska/zdzit-olsztyn**: ZDZiT (Polska, Warmińsko-mazurskie): Olsztyn, Barczewo, Dywity and 2 more
- **polska/ztm-poznan**: ZTM (Polska, Wielkopolskie): Poznań, Czerwonak, Dopiewo and 17 more

### Other changes

- **feat**: privacy policy

## 2026-12-07

### Added operators

- **polska/zdmikp-bydgoszcz**: ZDMiKP (Polska, Kujawsko-pomorskie): Bydgoszcz, Białe Błota, Dąbrowa Chełmińska and 3 more
- **polska/mpk-lodz**: MPK (Polska, Łódzkie): Łódź, Aleksandrów Łódzki, Andrespol and 2 more
- **polska/zditm-lublin**: ZDiTM (Polska, Lubelskie): Lublin, Głusk, Jabłonna and 9 more
- **polska/mzk-gorzow**: MZK (Polska, Lubuskie): Gorzów Wielkopolski, Bogdaniec, Deszczno and 3 more
- **polska/bkm-bialystok**: BKM (Polska, Podlaskie): Białystok, Choroszcz, Dobrzyniewo Duże and 2 more
- **polska/zkm-gdynia**: ZKM (Polska, Pomorskie): Gdynia, Gdańsk, Kosakowo and 6 more
- **polska/ztm-gdansk**: ZTM (Polska, Pomorskie): Gdańsk, Kolbudy, Pruszcz Gdański and 2 more
- **polska/ztm-kielce**: ZTM (Polska, Świętokrzyskie): Kielce, Chęciny, Daleszyce and 8 more

### Other changes

- **feat**: 404 page with a tram at the buffer stop
- **feat**: output for language models: llms.txt, Markdown twins of pages, sitemap and robots.txt

## 2026-12-05

### Other changes

- **feat**: fare zone diagrams (rings, line, cluster)

## 2026-12-03

### Other changes

- **feat**: Open Graph images
- **feat**: complete page metadata

## 2026-11-30

### Added operators

- **polska/mpk-wroclaw**: MPK (Polska, Dolnośląskie): Wrocław

## 2026-11-24

### Added operators

- **polska/mpk-krakow**: MPK (Polska, Małopolskie): Kraków, Biskupice, Brzeźnica and 17 more
- **polska/mzk-opole**: MZK (Polska, Opolskie): Opole, Dąbrowa, Komprachcice and 1 more

## 2026-11-23

### Other changes

- **feat**: pull request checks (build and unit tests)

## 2026-11-22

### Other changes

- **feat**: ticket cards with "how to validate" steps on operator pages

## 2026-11-21

### Added operators

- **polska/pkm-jaworzno**: PKM (Polska, Śląskie): Jaworzno, Chrzanów, Katowice and 2 more

## 2026-11-20

### Added operators

- **polska/ztm-gzm**: ZTM (Polska, Śląskie): Katowice, Będzin, Bieruń and 41 more

## 2026-11-18

### Other changes

- **feat**: site-wide search

## 2026-11-17

### Other changes

- **feat**: static site built from JSON files, replacing the database and CMS
- **feat**: home page
