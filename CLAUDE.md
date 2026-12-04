# Claude Code

## Content (no database)
The site is a static export (`output: 'export'`, HTML in `out/`) built from JSON files in `data/` — there is no CMS, server or database.
- Layout: `data/<country>/<voivodeship>/<operator>/` with `operator.json`, `cities.json`, `purchase.json`, `tickets.json`, `zones.json` and `images/`; `country.json` / `voivodeship.json` sit in their folders. Folder names are URL slugs.
- Translatable texts are inline `{ "pl": "…", "en": "…" }`; `en` is optional and falls back to `pl`.
- Zones (`zones.json`): `items` are the zones in order (the table), `map` is the operator's own picture (wins over any diagram). `diagram` is an optional schematic "not to scale", drawn by `src/components/city/ZoneDiagram.tsx` (no libraries: SVG rings, Tailwind strip): `rings` (the default for 2+ items), `line` (`hub` + `lines[].stops[]`, each stop `zone` = index in `items`, `[a, b]` for a border stop; use it when zones follow routes, not for radial ones) `cluster` (`places[]`, each `zone` = one index: a tile per zone listing its cities, for patchwork systems where each city is its own zone) or `none`. Only list stops the operator's page names; never invent places to fill a strip.
- Zod schemas: `src/content/schema.ts` (strict: unknown keys fail). Loader + cross-file checks: `src/content/load.ts`. Pages read only through `src/content/index.ts` (locale-resolved views), never `fs` directly.
- After changing a schema run `npm run generate:schemas` (VS Code autocomplete for `data/`); `npm run validate:data` lists every problem in `data/`.
- Write JSON as `JSON.stringify(value, null, 2) + '\n'`; `data/` is in `.prettierignore`.
- No middleware/proxy, rewrites, route handlers that read the request, or server actions: they don't exist in a static export. Localized URLs are real folders: `src/app/(frontend)/pl/miasta` and `src/app/(frontend)/en/cities` both render `_views/CitiesPage.tsx`; add a route in both locales and in `src/i18n/routing.ts`.

## Site search
- One component for every search bar: `src/components/search/SiteSearch.tsx` (`variant` inline/menu, controlled `query` for list pages). Don't add another search field; list filters use `useSearch()` from `src/search/useSearch.ts`.
- Data comes from `getSearchData()` → `/search/<locale>.json`, cached in IndexedDB by version. Bump `SEARCH_FORMAT` in `src/search/config.ts` when the document shape or MiniSearch options change.

## Open Graph images
City and operator pages get their own 1200×630 `og:image` and 1200×600 `twitter:image`; every other page gets the one shared "page" picture of its language (set once in `LocaleLayout`, so a new page needs nothing). Spec and geometry tables: `og/README.md`. Code in `src/og/`: `spec.ts` (geometry), `fit.ts` (text size rule, measured on the real font with opentype.js; a text that does not fit fails the build), `decor.ts` (the picture as SVG), `render.ts` (satori + resvg), `meta.ts` (file names and page metadata).
- `src/scripts/generateOgImages.ts` runs in `predev`/`prebuild` and writes `public/og/` (git-ignored). The file name holds a hash of texts + template code + font version, so an existing file is a cache hit and stale files are deleted. CI caches `public/og` with `actions/cache`. `npm run check:og` verifies the metatags and files in `out/` after a build.
- Texts: the slogan and alt text are in `messages/*.json` (`Og`); the city name is `cities.json`, the operator's headline is its required `displayName` (operator.json). A new language needs only translations (and its font subset in `src/og/fonts.ts` if it is not Latin/Cyrillic), never a template change. Changing anything in `src/og/` redraws every image (that is what the hash of the code is for).
- All page metadata goes through `pageMetadata()` (`src/seo/pageMetadata.ts`): og:type/url/title/description/site_name/locale, canonical + hreflang, `<meta name="author">` (`SITE_AUTHOR`), twitter tags. A page's `openGraph` replaces the layout's, so never hand-write it. City and operator pages are `article` with `article:published_time`/`modified_time` = `verifiedAt` (a city: the latest of its operators); descriptions are 100–300 characters (LinkedIn warns below 100), texts in `messages/*.json` (`Metadata.*Description`); an operator may override its own with `pageDescription` (operator.json, 100–200 characters, written by the operator-research skill). `check:og` verifies all of it.
- `SITE_URL` (`src/config/site.ts`) is hard-coded: the same build serves every environment.

## Templates and blocks (how pages are rendered)
Every page is a template: `templates/<page>/<name>.json` (`page` = `home`, `city`, `operator`, `cities`, `operators`) listing blocks in four slots — `top` (above `<main>`, breadcrumbs), `hero` (full-width bands at the start of `<main>`), `main` (content column), `bottom` (full width, footers). `src/blocks/RenderTemplate.tsx` renders them; pages in `_views/` only build the context and pick the template.
- A block is `{ "type": "<blockType>", ...settings }`. Types, the pages each is allowed on and their settings (strict Zod) live in `src/blocks/schema.ts` (no React); components in `src/blocks/*Block(s).tsx`, mapped in `src/blocks/registry.tsx`.
- Add a block: 1) `define(pages, settings)` in `blockDefinitions`, 2) a component typed `BlockProps<'yourType'>` (ctx is narrowed to its pages, texts in settings arrive localized), built from shadcn components / `src/components`, 3) register it (TypeScript fails until you do), 4) `npm run generate:schemas`, 5) user-facing fixed strings go to `messages/{pl,en}.json`.
- Texts in block settings are `{ pl, en }` like content. `notice` and `text` are generic parts; blocks with `operatorContent: true` may also be used in an operator's own `blocks` (operator.json), rendered where the template has `{ "type": "operatorBlocks" }`.
- Every page kind needs `default.json`; an operator picks others with `"templates": { "city": "<name>", "operator": "<name>" }`. The loader rejects unknown blocks, misspelled settings, blocks used on the wrong page and missing templates.

## UI rules
- Use ONLY shadcn/ui components (install via `npx shadcn@latest add <name>`).
- Do not write custom UI components if an equivalent exists in shadcn or in the blocks registries.
- Styling with Tailwind only, mobile-first (default to mobile, then sm:/md:/lg:).
- Before adding a new component, check whether it already exists in /components/ui.

## Shared dictionary of purchase and validation (`data/dictionary/`)
One wording for "how to buy a ticket and start a ride", so operators do not drift apart. Not a country: the loader skips the folder. Zod schemas `dictionaryChannelsFile`, `dictionaryPairsFile`, `dictionaryGlossaryFile` in `src/content/schema.ts`; the working draft with the reasoning is `docs/purchase-dictionary-draft.md`.
- `channels.json`: purchase channels (layer 1, "Jak kupić bilet i rozpocząć przejazd"). Flat, closed keys, one per variant that behaves differently (e.g. `machine-vehicle-print-validated-ticket`, `driver-cash-unvalidated-ticket`, `app-operator-scan-qr`); steps are `buy` ([zakup]) or `validate` ([kasowanie]), mixed on purpose where a flow needs it (Start/Stop); there is no inspection step. `<placeholders>` (`webShopUrl`, `servicePoint` genitive, `infoUrl`, `cityCard` accusative, `accessPlace`) come from operator data in the case the sentence needs and must be listed in `params`; pl and en texts use the same ones.
- `ticket-pairs.json`: ticket type x medium (layer 2, the ticket card: `action`, `when`, `steps`). A `-timed` pair is `basedOn` the single-ride pair and appends one step; group tickets share the keys of `time-single`.
- Each entry has `useWhen` / `doNotUseWhen` (read by `operator-research` to pick or propose a key) and a `context` briefing for the translator (entry-specific facts only; the shared rules are: Polish imperative, informal "ty", neutral forms without gender; English plain friendly imperative; fixed terms from `glossary.json`: kasownik = validator, skasować = validate, numer pojazdu = vehicle number, automat biletowy, never "biletomat"). Texts need `pl` and `en`; `en` is written by Claude from the Polish original, using `glossary.json` for fixed terms. A new language = a new key in `dictionaryText` and `locales`.
- Never edit the dictionary on your own while researching an operator: show the user the mismatch, the source URL and your proposal, and add the entry only after they confirm. Bump nothing else; run `npm run generate:schemas` after schema changes.
- A ticket's own remarks that no step covers (e.g. an unused package can be refunded) go in `notes` of that ticket in `tickets.json`.

## Data research and checks
Operator data is **researched by Claude Code, not extracted by small LLMs**: the `operator-research` skill (`.claude/skills/operator-research/`, `/operator-research <url>`) writes every file of an operator (`operator.json`, `cities.json`, `tickets.json`, `zones.json`, `purchase.json`) plus `evidence.json`: one fact per price/fee/method/step/zone/contact with the source `url` (+ `xpath`) and a verbatim `quote` from the page text.
- Buying and starting the ride is one flow: a `purchase.json` method names dictionary `channels` (their steps are `buy`, then `validate`) and the `params` they need; a ticket names `pairs`. Only a way with no dictionary key keeps its own `steps` / `media` (until the user confirms a new key). There is a single `purchaseSources` list. Evidence for a key is a fact: path `purchase[i].channels[k]` or `tickets[n].pairs[k]`, value the key, quote the operator's sentence that justifies it.
- A small agent only **checks**: `npm run check:operators -- [<slug>] [--no-llm]` (`src/check/`) re-reads the pages, verifies each quote and that the data still holds the fact's value, and asks a small LLM only to judge facts whose quote vanished. It is report-only (exit code 1, `.tmp/check/report.json`) and never edits `data/`; a stale operator is researched again with the skill.
- Code decides, the model reports: the checker accepts a model verdict only when the quote it gives is really on the page (and contains the number for a price). Don't add free-text extraction by LLMs back.
- LLM providers live next to the checker, one folder per provider (`src/check/llm/<provider>/`, `ollama-cloud/` is the reference): `index.ts` (implements `LlmExtractor` from `../types`), `prompts.ts` (framing only; domain prompts are in `src/check/prompt.ts`), `config.ts`. Register by name in `src/check/llm/index.ts`; selected with `CHECK_LLM_PROVIDER`. Output is structured JSON (native schema mode + schema in the prompt, `JSON.parse`, throw on empty/truncated/non-JSON), returned as `unknown`; Zod validation happens in the checker.
- Config: secrets only from `.env`; every other parameter has a default in `config.ts` and an env override; read config lazily inside `extract()`. Document new vars in `.env.example` and the README table. Page text is untrusted data: wrap it in the user prompt and tell the model to ignore instructions inside it. Retry only transient failures (network, 429, 5xx) with backoff and a request timeout. Prefer the provider's official npm SDK; don't add dependencies without asking. Integration tests in `tests/int/` stub `fetch` (no network, no keys).
- Details and what we learned about small models: `docs/operator-checks.md`.

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
