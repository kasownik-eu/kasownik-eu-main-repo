import 'dotenv/config' // SITE_URL, SITE_NOINDEX... from .env, as `next build` reads them; must stay the first import
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

import {
  INDEXNOW_KEY,
  INDEXNOW_KEY_FILE,
  SITE_NOINDEX,
  SITE_URL,
  SITE_VERIFICATION,
} from '@/config/site'
import { routing } from '@/i18n/routing'

import { priceListProblems, sharedCityProblems } from './checkPriceLists'

// After `next build`, every page must be correct for search engines (see "SEO" in CLAUDE.md):
//  - an indexable page of a language has one <h1>, a canonical URL equal to its own, hreflang for each of its languages
//    plus x-default (a one-language page has only its own), and JSON-LD that parses (city and operator pages: WebPage +
//    BreadcrumbList, home: WebSite + Organization);
//  - no id is on a page twice (a city several operators run in has the sections of each);
//  - links to a place on the same page (the jump navigation of city and operator pages) lead to an element that exists,
//    and so do links to a place on another page (the other operators of a city);
//  - with SITE_NOINDEX every page is noindex; without it only the hidden pages (the game) are;
//  - the price list of an operator page holds exactly the tickets of the data, and a city several operators run in
//    has the whole price list of each, their first prices and their lines (checkPriceLists.ts);
//  - the ownership tags and the IndexNow key file exist when their variables are set.
// Exit code 1 lists what is wrong.

const out = path.resolve('out')
const problems: string[] = []
const fail = (message: string) => problems.push(message)

const pages = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) return pages(full)
    return entry.name === 'index.html' ? [full] : []
  })

const urlOf = (file: string) =>
  `${SITE_URL}/${path.relative(out, path.dirname(file)).split(path.sep).join('/')}/`
const attr = (tag: string, name: string) =>
  tag.match(new RegExp(`\\s${name}="([^"]*)"`, 'i'))?.[1]?.replace(/&amp;/g, '&')

let checked = 0
let jsonLdBlocks = 0
for (const file of pages(out)) {
  const url = urlOf(file)
  const pathname = new URL(url).pathname
  const locale = routing.locales.find((l) => pathname.startsWith(`/${l}/`))
  if (!locale) continue // "/" (redirect page) and 404 are not pages of the site
  const html = readFileSync(file, 'utf8')
  const noindex = /<meta name="robots" content="[^"]*noindex/.test(html)

  if (SITE_NOINDEX && !noindex) fail(`${url}: SITE_NOINDEX is set but the page is indexable`)
  if (!SITE_NOINDEX && noindex && !pathname.includes('/game') && !pathname.includes('/gra'))
    fail(`${url}: the page is noindex but SITE_NOINDEX is not set`)
  if (noindex) continue
  checked++

  const h1 = (html.match(/<h1[\s>]/g) ?? []).length
  if (h1 !== 1) fail(`${url}: ${h1} <h1> elements, expected exactly 1`)

  const body = html.replace(/<script[\s\S]*?<\/script>/g, '')
  const ids = [...body.matchAll(/<[a-z][^>]*?\sid="([^"]+)"/gi)].map((m) => m[1])
  for (const id of new Set(ids.filter((id, i) => ids.indexOf(id) !== i)))
    fail(`${url}: two elements have the id "${id}"`)
  for (const id of new Set([...body.matchAll(/\shref="#([^"]+)"/g)].map((m) => m[1])))
    if (!body.includes(` id="${id}"`))
      fail(`${url}: a link points to #${id}, which is not on the page`)
  for (const [, page, id] of body.matchAll(/\shref="(\/[^"#]*)#([^"]+)"/g)) {
    const target = path.join(out, page, 'index.html')
    if (!existsSync(target)) fail(`${url}: a link points to ${page}, which is not a page`)
    else if (!readFileSync(target, 'utf8').includes(` id="${id}"`))
      fail(`${url}: a link points to ${page}#${id}, which is not on that page`)
  }

  const links = [...html.matchAll(/<link\b[^>]*>/g)].map((m) => m[0])
  const canonical = links.find((l) => attr(l, 'rel') === 'canonical')
  if (!canonical) fail(`${url}: no canonical link`)
  else if (attr(canonical, 'href') !== url) fail(`${url}: canonical is ${attr(canonical, 'href')}`)

  const alternates = new Map(
    links
      .filter((l) => attr(l, 'rel') === 'alternate' && attr(l, 'hreflang'))
      .map((l) => [attr(l, 'hreflang')!, attr(l, 'href')!]),
  )
  const isPrivacy = pathname.includes('polityka-prywatnosci')
  if (!isPrivacy) {
    for (const l of [...routing.locales, 'x-default'])
      if (!alternates.has(l)) fail(`${url}: no hreflang="${l}" link`)
    if (alternates.get(locale) !== url)
      fail(`${url}: its own hreflang is ${alternates.get(locale)}`)
    if (alternates.get('x-default') !== alternates.get(routing.defaultLocale))
      fail(`${url}: x-default does not point to the ${routing.defaultLocale} page`)
  } else if (alternates.size !== 1 || alternates.get(locale) !== url)
    fail(`${url}: a one-language page may only have its own hreflang (no x-default)`)

  const types: string[] = []
  for (const match of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    jsonLdBlocks++
    try {
      const data = JSON.parse(match[1])
      for (const node of data['@graph'] ?? [data]) types.push(node['@type'])
    } catch {
      fail(`${url}: JSON-LD does not parse`)
    }
  }
  const need = (...wanted: string[]) => {
    for (const type of wanted) if (!types.includes(type)) fail(`${url}: JSON-LD has no ${type}`)
  }
  const segments = pathname.split('/').filter(Boolean)
  if (segments.length === 1)
    need('WebSite', 'Organization') // /pl/, /en/
  else if (
    segments.length >= 3 &&
    !['miasta', 'cities', 'przewoznicy', 'operators', 'gra', 'game'].includes(segments[1]) &&
    !isPrivacy
  )
    need('WebPage', 'BreadcrumbList') // a city (/<lang>/<country>/<region>/<city>/) or an operator (/<lang>/<country>/operator/<slug>/)
}

const root = existsSync(path.join(out, 'index.html'))
  ? readFileSync(path.join(out, 'index.html'), 'utf8')
  : ''
const tag = (name: string, value?: string) =>
  value && !new RegExp(`<meta name="${name}" content="${value}"`).test(root)
if (tag('google-site-verification', SITE_VERIFICATION.google))
  fail('/: google-site-verification tag is missing')
if (tag('msvalidate.01', SITE_VERIFICATION.bing)) fail('/: msvalidate.01 tag is missing')
if (INDEXNOW_KEY) {
  const keyFile = path.join(out, INDEXNOW_KEY_FILE)
  if (!existsSync(keyFile) || readFileSync(keyFile, 'utf8').trim() !== INDEXNOW_KEY)
    fail(`${INDEXNOW_KEY_FILE} is missing or holds another key`)
} else if (existsSync(path.join(out, INDEXNOW_KEY_FILE)))
  fail(`${INDEXNOW_KEY_FILE} exists without INDEXNOW_KEY`)

for (const problem of [...priceListProblems(out), ...sharedCityProblems(out)]) fail(problem)

if (checked === 0 && !SITE_NOINDEX)
  fail('no indexable page found in out/ (run `npm run build` first)')

if (problems.length) {
  console.error(
    `check:seo found ${problems.length} problem(s):\n${problems.map((p) => `  - ${p}`).join('\n')}`,
  )
  process.exit(1)
}
console.log(
  `check:seo OK: ${checked} indexable pages, ${jsonLdBlocks} JSON-LD blocks${SITE_NOINDEX ? ' (SITE_NOINDEX: every page noindex)' : ''}`,
)
