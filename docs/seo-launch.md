# SEO and AI visibility: launch checklist

What the code already does (sitemap with hreflang + x-default, robots.txt, canonical, JSON-LD, Open Graph, Markdown
twins, `llms.txt`) is described in `CLAUDE.md`. This list is what **a person has to do once**, in order. Items marked
**[prod repo/host]** live outside this repository (the production deploy repo or the shared hosting).

## 1. Google Search Console (do first)

1. Open <https://search.google.com/search-console> and add a **Domain property** (`kasownik.eu`, not "URL prefix").
   One property covers http/https, www and apex.
2. Verify with the **DNS TXT record** it shows, at the DNS provider of the domain. No code needed, survives redeploys.
   (Fallback if DNS is not possible: URL-prefix property + HTML tag. Set `GOOGLE_SITE_VERIFICATION` in the GitHub
   environment `main` to the token, redeploy; the tag is rendered on `/` and on every page.)
3. Sitemaps → submit `https://kasownik.eu/sitemap.xml`.
4. URL inspection → "Request indexing" for `/pl/`, `/en/`, `/pl/miasta/` and 3-5 top city pages.
5. After 1-2 weeks check: Pages (indexing) report, "Alternate page with proper canonical" is normal for the
   other language; Settings → Crawl stats; the hreflang problems show under Pages.

## 2. Bing Webmaster Tools (feeds Bing, Copilot, DuckDuckGo, and ChatGPT search leans on Bing)

1. <https://www.bing.com/webmasters> → **Import from Google Search Console** (no meta tag needed).
   Alternative: `BING_SITE_VERIFICATION` variable (msvalidate.01 content).
2. Confirm the sitemap was imported.
3. **IndexNow** (instant "this page changed" ping, Bing and Yandex):
   - Generate a key (8-128 chars of `a-z A-Z 0-9 -`), e.g. `openssl rand -hex 16`.
   - Set it as variable `INDEXNOW_KEY` in the GitHub environment `main`. The build then writes `/<key>.txt`.
   - **[prod repo/host]** After the host has really pulled a new deploy, run
     `SITE_URL=https://kasownik.eu INDEXNOW_KEY=<key> npm run indexnow` (`-- --dry-run` first). It needs no local
     build: it reads the live sitemap and stops unless the live `/indexnow-key.txt` holds the key, so it cannot run
     too early. Do **not** run it from the build.

## 3. Host / production repo [prod repo/host]

- Redirect `www.kasownik.eu` → `https://kasownik.eu` and http → https (301).
- Markdown twins must be served as `text/markdown; charset=utf-8`:
  `curl -sI https://kasownik.eu/pl/miasta/ | head -1` then
  `curl -sI https://kasownik.eu/llms.txt | grep -i content-type` and a `…/index.html.md` URL.
  The nginx fix in the `Dockerfile` does not apply on shared hosting. On Apache add to `.htaccess`:
  `AddType text/markdown .md` and `AddDefaultCharset UTF-8`.
- Enable gzip/brotli and long cache for `/_next/static/*` in the hosting panel if it offers it (Core Web Vitals).
- The `develop` environment sets `SITE_NOINDEX=1` (noindex, empty sitemap, robots.txt disallows the `.md` twins and
  `llms*.txt` that cannot carry a tag) by default. Production must NOT have this
  variable. After the first production deploy, check `view-source:https://kasownik.eu/pl/` has no `noindex`.
- Do not add the develop host to Search Console.

## 4. Check the structured data

- <https://search.google.com/test/rich-results>: one city page and one operator page (expect `BreadcrumbList`;
  `WebPage`/`Organization`/`WebSite` show as "detected structured data", not as rich results).
- <https://validator.schema.org/> for the same URLs.
- `npm run check:seo` (after `npm run build`) runs the same checks offline in CI.

## 5. AI assistants

- `/llms.txt`, `/<lang>/llms-full.txt` and the `.md` twins are kept: they cost nothing and are generated. Honest
  status: no major assistant has confirmed that it reads `llms.txt`; do not expect traffic from it.
- `robots.txt` allows every crawler, AI ones included (GPTBot, ClaudeBot, PerplexityBot, Google-Extended…).
- What does move AI answers: crawlable, factual pages (done), correct structured data (done) and **being cited
  elsewhere**: links from transport forums, local-news and city-portal pages, Wikipedia/Wikidata for the operators,
  a short post per big city, the Facebook/LinkedIn page. Ask a few assistants "how do I buy a ticket in <city>" monthly
  and note whether Kasownik is cited.

## 6. Ongoing (monthly)

- Search Console: queries with impressions but no clicks → improve that page's title/description
  (`messages/*.json` `Metadata.*`, or `pageDescription` in `operator.json`).
- Add the cities people search for first; a city page is the landing page.
