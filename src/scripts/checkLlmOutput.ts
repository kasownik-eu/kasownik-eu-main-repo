import 'dotenv/config' // SITE_URL from .env, as `next build` reads it; must stay the first import
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

import { SITE_NOINDEX, SITE_URL } from '@/config/site'
import { getCityParams, getOperatorParams } from '@/content'
import { cityHref, operatorHref } from '@/i18n/hrefs'
import { routing } from '@/i18n/routing'
import { MARKDOWN_FILE, MARKDOWN_TYPE } from '@/llm/files'
import { pageUrl } from '@/seo/pageMetadata'

// After `next build`, the site must be readable by language models (see "LLM output" in CLAUDE.md):
//  - robots.txt names the sitemap; sitemap.xml lists exactly the exported pages (no more, no fewer; noindex pages are left out);
//  - every city and operator page of every language has its Markdown twin (<page URL>index.html.md) and advertises it with
//    <link rel="alternate" type="text/markdown">;
//  - llms.txt and the per-language llms-full.txt exist, and every link on this site in them, in the sitemap and in any
//    Markdown file points to a file in out/.
// Exit code 1 lists what is wrong.

const out = path.resolve('out')
const problems: string[] = []
const fail = (message: string) => problems.push(message)

// out/ path of a URL on this site: a folder URL is served from its index.html
const fileOf = (url: string) => {
  const { pathname } = new URL(url)
  return path.join(out, pathname.endsWith('/') ? `${pathname}index.html` : pathname)
}
const read = (file: string) => (existsSync(file) ? readFileSync(file, 'utf8') : null)

const htmlPages = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) return htmlPages(full)
    return entry.name === 'index.html'
      ? [`${SITE_URL}/${path.relative(out, path.dirname(full)).split(path.sep).join('/')}/`]
      : []
  })

const siteLink = new RegExp(`${SITE_URL.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[^\\s)<>"']*`, 'g')
const linksIn = (text: string) => [...text.matchAll(siteLink)].map((match) => match[0])

const robots = read(path.join(out, 'robots.txt'))
if (!robots) fail('robots.txt is missing')
else {
  // Staging (SITE_NOINDEX): every page is noindex, so there is no sitemap line and the sitemap is empty
  if (!SITE_NOINDEX && !robots.includes(`Sitemap: ${SITE_URL}/sitemap.xml`))
    fail('robots.txt does not name the sitemap')
  if (/^\s*Disallow:\s*\/\s*$/m.test(robots)) fail('robots.txt blocks the whole site')
}

// sitemap.xml == the exported indexable pages (the redirect page at / and the 404 are not pages of the site)
const sitemap = read(path.join(out, 'sitemap.xml'))
if (!sitemap) fail('sitemap.xml is missing')
else {
  const listed = new Set([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]))
  const exported = new Set(
    htmlPages(out).filter(
      (url) =>
        routing.locales.some((l) => url.startsWith(`${SITE_URL}/${l}/`)) &&
        // Hidden pages (the game) are noindex and stay out of the sitemap
        !/<meta name="robots" content="noindex/.test(read(fileOf(url)) ?? ''),
    ),
  )
  for (const url of exported) if (!listed.has(url)) fail(`sitemap.xml lacks the page ${url}`)
  for (const url of listed)
    if (!exported.has(url)) fail(`sitemap.xml lists ${url}, which is not exported`)
}

let twins = 0
for (const locale of routing.locales) {
  const pages = [
    ...getCityParams(locale).map((params) => pageUrl(cityHref(params), locale)),
    ...getOperatorParams(locale).map((params) => pageUrl(operatorHref(params), locale)),
  ]
  for (const url of pages) {
    const md = `${url}${MARKDOWN_FILE}`
    const body = read(fileOf(md))
    if (!body?.startsWith('# ')) fail(`${md}: the Markdown twin is missing or has no title`)
    else {
      twins++
      for (const target of linksIn(body))
        if (!existsSync(fileOf(target))) fail(`${md}: the link ${target} points to no file in out/`)
    }
    const html = read(fileOf(url)) ?? ''
    const tag = html.match(new RegExp(`<link[^>]*type="${MARKDOWN_TYPE}"[^>]*>`))?.[0]
    if (!tag?.includes(`href="${md}"`))
      fail(`${url}: no <link rel="alternate" type="${MARKDOWN_TYPE}" href="${md}">`)
  }
}

const llms = read(path.join(out, 'llms.txt'))
if (!llms) fail('llms.txt is missing')
else {
  if (!llms.startsWith('# ')) fail('llms.txt must start with an H1 title')
  for (const target of new Set(linksIn(llms)))
    if (!existsSync(fileOf(target))) fail(`llms.txt: the link ${target} points to no file in out/`)
  for (const locale of routing.locales)
    if (!llms.includes(`${SITE_URL}/${locale}/llms-full.txt`))
      fail(`llms.txt does not link /${locale}/llms-full.txt`)
}
for (const locale of routing.locales) {
  const full = read(path.join(out, locale, 'llms-full.txt'))
  if (!full) fail(`${locale}/llms-full.txt is missing`)
  else
    for (const target of new Set(linksIn(full)))
      if (!existsSync(fileOf(target)))
        fail(`${locale}/llms-full.txt: the link ${target} points to no file in out/`)
}

if (problems.length) {
  console.error(
    `check:llm found ${problems.length} problem(s):\n${problems.map((p) => `  - ${p}`).join('\n')}`,
  )
  process.exit(1)
}
console.log(
  `check:llm OK: ${twins} Markdown pages, llms.txt, llms-full.txt, sitemap.xml, robots.txt`,
)
