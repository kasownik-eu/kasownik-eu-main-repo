<p align="center">
  <a href="https://kasownik.eu"><img src="src/app/icon.svg" alt="Kasownik logo" width="96" height="96"></a>
</p>

# [Kasownik.eu](https://kasownik.eu)

**Main site: <https://kasownik.eu>**

<a href="https://forms.gle/DUiS9HLGpmdkWnrz6"><img src="docs/report-error.webp" alt="Widzisz błąd? Napisz nam. Zgłoś błąd"></a>

A static site: `npm run build` turns the JSON files in `data/` into plain HTML in `out/`. There is no database, CMS or
server; any static file host can serve `out/`. Content is edited in git.

## Quick start
Node `^22.23.4` or `>=24.22.1` (see `engines`). No `.env` is needed to run the site (it configures the operator checker and the privacy policy values).

```bash
git clone <repo> && cd transport-helper
npm ci          # uses .npmrc (legacy-peer-deps), so run it in the project folder
npm run dev     # http://localhost:3000
```

`npm run dev` first runs `predev`, which fills the git-ignored folders: `public/media/` (operator images from `data/`) and
`public/og/` (Open Graph images). The first start draws all of them (about a minute for ~340 files), later starts take
a second because only new or changed images are drawn. Then open `/pl/miasta/`.

Before a PR (the same as CI): `npm run validate:data && npm run lint && npm run test:int && npm run build && npm run check:og && npm run check:llm`.

## Commit messages

```
<type>(<country>/<operator-slug>): <description>    operator data
<type>: <description>                               the system itself
```

| Type              | Use for                      | Scope    | Description                                      |
|-------------------|------------------------------|----------|--------------------------------------------------|
| `new-operator`    | a new operator               | required | names the country, voivodeship and served cities |
| `fix-operator`    | a change of an operator      | required | what was changed, added or deleted               |
| `delete-operator` | removal of an operator       | required | why it was removed                               |
| `feat`            | a new feature of the system  | none     | what is new                                      |
| `fix`             | a fix of the system          | none     | what was fixed                                   |
| `skip`            | a system change left out of the changelog | none | what was done                       |

```
new-operator(polska/mzk-opole): Polska, Opolskie, Opole, Dąbrowa and Komprachcice
fix-operator(polska/ztm-gzm): updated single ticket prices
delete-operator(polska/pkm-jaworzno): operator merged into ZTM GZM
feat: add a dark theme
fix: search ignores Polish letters
skip: fix a typo in the README
```

The scope is the country folder and the operator folder (`data/polska/slaskie/ztm-gzm` → `polska/ztm-gzm`).

### What is checked

A `commit-msg` hook (`.githooks/`, switched on by `npm install`) checks each message against the files in the commit,
and CI checks every commit of a pull request again.

- An operator commit changes files of exactly one operator, the one in its scope. One operator per commit.
- The type matches the change: `new-operator` adds its `operator.json`, `delete-operator` removes it, `fix-operator`
  changes an operator that exists before and after.
- An operator commit changes nothing outside `data/`. Shared data (`data/dictionary/`, `country.json`,
  `voivodeship.json`) may come with it.
- `feat`, `fix` and `skip` change no operator folder.
- The description of `new-operator` contains the country, the voivodeship and at least one city from its `cities.json`
  (Polish or English name or slug, case and Polish letters ignored). Of the other descriptions only the presence is
  checked (at least two words for operator types).
- Merge commits are not checked.

To fix a rejected pull request, reword the commits (`git rebase -i origin/develop`) and force-push.

## Changelog and merging

`CHANGELOG.md` is written by `.github/workflows/changelog.yml`; do not add entries by hand (they are overwritten).
There is one section per day (the date of the pull request's newest commit), with only the subsections that have entries:

```markdown
## YYYY-MM-DD

### Added operators

- **{country}/{operator-slug}**: {Operator short name} ({Country}, {Voivodeship}): {City1}, {City2}, {City3} and X more

### Modified existing operators

- **{country}/{operator-slug}**: {changes description}

### Deleted operators

- **{country}/{operator-slug}**: {removal reason}

### Other changes

- **{type}**: {commit description}
```

An added operator's line is built from its data files; the other lines are the commit descriptions. `Other changes`
(`feat`, `fix`) are sorted by type. `skip` commits are not listed.

1. **Pull request to `develop`:** the workflow checks the commits, then commits `Update CHANGELOG.md` with the pull
   request's entries to its branch. Run `git pull` before you push again.
2. **Squash merge into `develop`:** the entries are a file change, so it survives the squash. The pull request may hold
   several commits (one per operator); each has its own line in the changelog. Keep GitHub's default squash message, so
   the commit messages also stay in the commit body.
   The title of the squash commit is the pull request title, which is not checked.
3. **Other open pull requests** now conflict on `CHANGELOG.md`; the workflow merges `develop` into them and adds their
   entries again. A conflict in any other file is left for you.
4. **`develop` → `main` with a merge commit:** nothing to do, `CHANGELOG.md` comes along. Merging `main` back into
   `develop` is not checked.

Pushes made by the workflow do not start other workflows. If `PR checks` becomes a required check, add a fine-grained
token with `contents: write` as the repository secret `CHANGELOG_TOKEN`.

## Content

```
data/
  polska/                       # country (folder name = URL-safe slug)
    country.json                # { code: "PL", name }
    slaskie/                    # voivodeship
      voivodeship.json          # { code: "PL-24", name }
      ztm-gzm/                  # operator; the folder name is its URL slug
        operator.json           # basic info, related operators, source pages
        cities.json             # cities it serves: [{ slug, name, primary?, lines? }]
        purchase.json           # how to buy a ticket and start the ride (each channel is a flow of its own)
        tickets.json            # tickets, luggage, rules
        zones.json              # fare zones and the diagram drawn from them
        images/                 # logo, validator photos ({ "file": "logo.svg" } in the JSON)
```

- Texts shown to users are `{ "pl": "…", "en": "…" }`; `en` is optional and falls back to Polish.
- A city exists once some operator lists it in `cities.json`. Several operators may list the same city (same `slug`
  and `name`); the city page has the whole content of each of them and a switch between them. `"primary": true` marks
  the city's main operator: the page is then its page, with the others as an exception. Without it nobody comes first and
  the header compares them. `"lines"`: every line of the operator there, only for a shared city. A city belongs to the operator's voivodeship unless its entry sets `"voivodeship"`.
- Only `operator.json` is required; the other files and `images/` are optional.
- `npm run validate:data` checks everything (schema, unknown keys, missing images, links between operators, city
  names) and lists every problem with its file. `npm run build` does the same and fails on any problem.
- VS Code autocompletes and validates the files (`.vscode/settings.json` → `schemas/`). After changing
  `src/content/schema.ts`, run `npm run generate:schemas`.
- `images/` are copied to `public/media/<operator>/` before `dev` and `build`; restart `npm run dev` after adding images.

### Purchase dictionary: known gaps

Shared wording for buying and starting a ride lives in `data/dictionary/` (see `CLAUDE.md`). Decisions on what it does not cover yet:
- **City card top-up.** Every city card needs its balance topped up before a ticket can be bought on board (e.g. URBANCARD EP "Elektroniczna Portmonetka" in Wrocław). The dictionary ignores this for now. When it is needed, the city-card keys must also cover the variant with a top-up step (new key or variant, added after the user confirms).
- **Ticket inspection** is out of scope: no inspection steps and no `[kontrola]` label. Do not describe showing the ticket or card to an inspector.
- **Double vs single tap.** Contactless keys are named `*-double-tap` (tap, choose a ticket, tap again; e.g. Brno) and `*-single-tap` (choose a ticket, one tap pays; e.g. Wrocław).

## Templates

Pages are assembled from reusable blocks. Each page kind has templates in `templates/<page>/<name>.json`
(`home`, `city`, `operator`, `cities`, `operators`; `default.json` is required) that list blocks in four slots:
`top` (above `<main>`, breadcrumbs), `hero` (full-width bands at the start of `<main>`, e.g. the home page's yellow
hero), `main` (the content column) and `bottom` (full width, footers):

```json
{
  "top": [{ "type": "breadcrumbs" }],
  "main": [
    { "type": "operatorHeader" },
    { "type": "notice", "tone": "info", "text": { "pl": "Nowy cennik od 1 stycznia.", "en": "New fares from 1 January." } },
    { "type": "tickets" },
    { "type": "relatedOperators", "visible": 3 }
  ],
  "bottom": [{ "type": "sourceFooter" }]
}
```

- Block types, where each may be used and its settings: `src/blocks/schema.ts`; components: `src/blocks/`.
- An operator uses another template with `"templates": { "city": "compact" }` in `operator.json`, and can add its own
  `notice` / `text` blocks in `"blocks": [...]`; they appear where the template has `{ "type": "operatorBlocks" }`.
- Validation is the same as for content: unknown blocks, misspelled settings, blocks on the wrong page and missing
  templates fail `npm run validate:data` and the build. VS Code autocompletes templates too.

## Site search

One search for the whole site (`src/components/search/SiteSearch.tsx`): the home hero and tour, the header button and the
list pages all use the same component, data and matching ([MiniSearch](https://github.com/lucaong/minisearch): prefix,
diacritic-insensitive, typo-tolerant in longer words). On the city and operator lists the same query also filters the list.

- Data: `getSearchData()` (`src/content/index.ts`) builds one document per city and operator; the build writes it to
  `out/search/<locale>.json` (`src/app/(root)/search/[file]/route.ts`). Pages carry only its version, never the data.
- Version: a hash of the documents plus `SEARCH_FORMAT` (`src/search/config.ts`). Bump `SEARCH_FORMAT` when the document
  shape or the MiniSearch options change, so browsers drop their stored copy.
- Browser: fetched on first use (focus, hover, typing) as `/search/<locale>.json?v=<version>`, stored in IndexedDB
  (`kasownik` / `search`, one record per locale). A page with another version fetches again and overwrites the record.
  One index per page is shared by every search bar; above 2000 documents it is built in chunks.

## Development

```bash
npm run dev            # http://localhost:3000 (JSON edits show up on reload)
npm run build          # static site in out/
npm run test:int       # unit/integration tests
npm run test:e2e       # Playwright against next dev
```

URLs are localized by real folders (no middleware in a static export): `/pl/miasta/`, `/en/cities/`, and so on.
`/`, `/pl/` and `/en/` redirect with a meta refresh. Unknown pages are served as `out/404.html` by the host; in
`next dev` they show Next's "missing param in generateStaticParams" error instead.

## Open Graph images
Each city and operator page has its own 1200×630 `og:image` and 1200×600 `twitter:image`; every other page (home, lists) shares one picture per language. They are drawn at build time
(`npm run prebuild`, cached by content hash in `public/og/`; `npm run check:og` checks `out/`). A name or slogan that
does not fit stops the build with `OG image generation failed for <locale>/<type>/<slug>`: shorten the operator's
`displayName` (required in `operator.json`) or the text it names. Rules, spec and troubleshooting: [og/README.md](og/README.md).

## For language models (LLM output)

The site is readable by agents without scraping HTML: `/llms.txt` (index, <https://llmstxt.org>), a Markdown twin of every
city and operator page at `<page URL>index.html.md`, `/pl/llms-full.txt` and `/en/llms-full.txt` (all operators in one file),
`/robots.txt` (everything allowed, AI crawlers included) and `/sitemap.xml` (with hreflang). All of it is generated at
build time from `data/` by route handlers and metadata files in `src/app/` (code in `src/llm/`), so it never drifts from
the pages; `npm run check:llm` verifies `out/`. The host must serve `.md` as `text/markdown; charset=utf-8` (the
`Dockerfile` does).

## Operator research (Claude Code)

`/operator-research <operator website URL>` (skill in `.claude/skills/operator-research/`) researches an operator and
writes **all** its data: the `operator.json` header (name, label, description, logo, transport modes, contact),
`cities.json`, `tickets.json`, `zones.json`, `purchase.json` and `evidence.json`, a verbatim quote from an official page for
every fact (prices, fees, purchase methods and steps, zones, contact). The pages it used are kept in `tariffSources`,
`luggageSources`, `purchaseSources` (buying and starting the ride are one flow) and `zoneSources`. An operator whose
`websiteUrl` has the same host is verified (differences are corrected and reported), otherwise a new folder is created.
Review the result with `git diff data/`.

Helper scripts used by the skill:

```bash
npm run research:context -- <url>                       # verify/discover, existing cities, operators, voivodeships (JSON)
npm run research:check-source -- <url> [xpath] [--full] # fetch + extract a page exactly like the checker does
```

## Operator check

A small agent keeps the researched data honest. `npm run check:operators -- [<slug>] [--no-llm]` re-reads the pages of every
operator with an `evidence.json` and, per fact, checks that

1. the quote is still on the page and the data still holds the fact's value (`ok`, otherwise `drift` / `unverified`),
2. when the quote vanished, a small LLM (`CHECK_LLM_PROVIDER`) says whether the fact is still stated, changed or gone; its
   answer counts only when the quote it gives is really on the page (`confirmed` / `changed` / `not_found`).

It also lists the lines that were added to or removed from a page since the last good check. It never edits `data/`: it prints
a report (also `.tmp/check/report.json`) and exits with `1` when an operator is stale or unreachable, so it can run from cron
or CI. A stale operator is researched again with `/operator-research`. Design notes: `docs/operator-checks.md`.

```cron
0 3 * * 1 cd /path/to/kasownik && npm run check:operators >> /var/log/operator-check.log 2>&1
```

### Configuration (`.env`)

| Variable                                                                                                                                                                                           | Purpose                                                                                    |
|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------|
| `ALLOWED_DEV_ORIGINS`                                                                                                                                                                              | Dev only: extra comma-separated hosts allowed to load JS from `next dev` (LAN IPs and `*.local` are built in) |
| `CHECK_LLM_PROVIDER` | Provider of the checker's small model: `ollama-cloud`, `ollama-local` or `fixture` (returns `<CHECK_LLM_FIXTURE_DIR>/<slug>.check.json`) |
| `CHECK_LLM_FIXTURE_DIR` | Fixture directory, default `tests/fixtures/check` |
| `OLLAMA_API_KEY`                                                                                                                                                                                   | Ollama Cloud API key (secret, required for `ollama-cloud`)                                 |
| `OLLAMA_MODEL`, `OLLAMA_BASE_URL`, `OLLAMA_THINK`, `OLLAMA_TEMPERATURE`, `OLLAMA_SEED`, `OLLAMA_NUM_CTX`, `OLLAMA_NUM_PREDICT`, `OLLAMA_TIMEOUT_MS`, `OLLAMA_MAX_RETRIES`, `OLLAMA_RETRY_DELAY_MS` | Optional overrides; defaults in `src/check/llm/ollama-cloud/config.ts`                   |
| `OLLAMA_LOCAL_MODEL`, `OLLAMA_LOCAL_BASE_URL`, `OLLAMA_LOCAL_THINK`, `OLLAMA_LOCAL_TEMPERATURE`, `OLLAMA_LOCAL_SEED`, `OLLAMA_LOCAL_NUM_CTX`, `OLLAMA_LOCAL_NUM_PREDICT`, `OLLAMA_LOCAL_TIMEOUT_MS`, `OLLAMA_LOCAL_MAX_RETRIES`, `OLLAMA_LOCAL_RETRY_DELAY_MS` | `ollama-local` provider (no API key): the model you pulled with `ollama pull` (default `qwen3:8b`), server URL (default `http://localhost:11434`) and optional overrides; defaults in `src/check/llm/ollama-local/config.ts` |
| `CHECK_CACHE_DIR` | Downloaded page cache and report, default `.tmp/check` (git-ignored) |
| `ADMIN_NAME`, `ADMIN_FIRM`, `ADMIN_ADDRESS`, `ADMIN_NIP`, `ADMIN_REGON`, `ADMIN_EMAIL`, `AI_PROVIDER`, `RETENTION_REPORTS`, `RETENTION_LOGS`, `PRIVACY_POLICY_UPDATED_AT` | Privacy policy texts, read at build time (GitHub: variables of the `develop` / `main` environments); unset = example data from `src/legal/privacyPolicy.ts` |
| `SITE_URL` | Public origin used in absolute URLs, read at build time; default `http://localhost:3000` (deploy workflows: `https://kasownik.eu`) |
| `CONTENT_DIR` | Content folder for the build and the checker, default `data/` |

