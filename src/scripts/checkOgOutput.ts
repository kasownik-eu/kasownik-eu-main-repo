import 'dotenv/config' // SITE_URL from .env, as `next build` reads it; must stay the first import
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

import { getCity, getCityParams, getOperatorParams } from '@/content'
import { SITE_URL } from '@/config/site'
import { routing } from '@/i18n/routing'
import { DIMENSIONS } from '@/og/spec'

// After `next build`, every page of every locale in out/ must point at an existing 1200×630 og:image and a
// 1200×600 twitter:image on SITE_URL, with twitter:card summary_large_image, plus og:url / og:type / description /
// author / publication date (see below):
//  - a city / operator page at its own pictures (og/<locale>/city/<country>/<voivodeship>/<slug>-…,
//    og/<locale>/operator/<slug>-…),
//  - every other page at the ONE picture of its language (og/<locale>/page/…), the same file on all of them.
// Exit code 1 lists what is wrong.

const out = path.resolve('out')

const entityPaths = (locale: (typeof routing.locales)[number]) => {
  const result = new Map<string, string>()
  const add = (
    internal: '/[country]/[voivodeship]/[city]' | '/[country]/operator/[slug]',
    params: Record<string, string>,
    picture: string,
  ) => {
    const entry: string | Record<string, string> = routing.pathnames[internal]
    const template = typeof entry === 'string' ? entry : entry[locale]
    const page = template.replace(/\[(\w+)\]/g, (_, name: string) => params[name])
    result.set(`${locale}${page}`, picture)
  }
  // The URL has the segments of the language, the picture the folder names (the city id)
  for (const params of getCityParams(locale))
    add('/[country]/[voivodeship]/[city]', params, `city/${getCity(params, locale)!.id}-`)
  for (const params of getOperatorParams(locale))
    add('/[country]/operator/[slug]', params, `operator/${params.slug}-`)
  return result
}

const htmlPages = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) return htmlPages(full)
    return entry.name === 'index.html'
      ? [path.relative(out, path.dirname(full)).split(path.sep).join('/')]
      : []
  })

const meta = (html: string, attr: 'property' | 'name', key: string) => {
  const found: string[] = []
  for (const tag of html.match(/<meta\s[^>]*>/g) ?? []) {
    if (!new RegExp(`${attr}="${key}"`).test(tag)) continue
    const content = tag.match(/content="([^"]*)"/)
    if (content) found.push(content[1])
  }
  return found
}

const problems: string[] = []
let pages = 0
let shared = 0
for (const locale of routing.locales) {
  const entities = entityPaths(locale)
  const all = new Set(htmlPages(path.join(out, locale)))
  for (const page of entities.keys()) if (!all.has(page)) problems.push(`${page}: page is missing`)
  const plain = new Map<string, Set<string>>() // image url -> pages sharing it

  for (const page of all) {
    pages++
    const html = readFileSync(path.join(out, page, 'index.html'), 'utf8')
    const one = (attr: 'property' | 'name', key: string) => {
      const values = meta(html, attr, key)
      if (values.length !== 1) problems.push(`${page}: expected one ${key}, found ${values.length}`)
      return values[0]
    }
    const own = entities.get(page)
    const check = (label: string, url: string | undefined, size: keyof typeof DIMENSIONS) => {
      if (!url) return
      const { width, height } = DIMENSIONS[size]
      const prefix = `${SITE_URL}/og/${locale}/${own ?? 'page/'}`
      if (!url.startsWith(prefix))
        problems.push(`${page}: ${label} ${url} does not start with ${prefix}`)
      else if (!url.endsWith(`-${width}x${height}.png`))
        problems.push(`${page}: ${label} ${url} is not ${width}×${height}`)
      else if (!existsSync(path.join(out, url.slice(SITE_URL.length))))
        problems.push(`${page}: ${label} file ${url} does not exist`)
    }
    const og = one('property', 'og:image')
    const twitter = one('name', 'twitter:image')
    check('og:image', og, 'og')
    check('twitter:image', twitter, 'twitter')
    if (one('property', 'og:image:width') !== String(DIMENSIONS.og.width))
      problems.push(`${page}: og:image:width`)
    if (one('property', 'og:image:height') !== String(DIMENSIONS.og.height))
      problems.push(`${page}: og:image:height`)
    one('property', 'og:image:alt')
    if (one('name', 'twitter:card') !== 'summary_large_image')
      problems.push(`${page}: twitter:card`)
    // Facebook debugger wants og:url + og:type; LinkedIn wants a description of 100+ characters, an author and (on
    // articles) a publication date
    const url = one('property', 'og:url')
    if (url && !url.startsWith(`${SITE_URL}/${page}/`)) problems.push(`${page}: og:url ${url}`)
    const type = one('property', 'og:type')
    if (type !== (own ? 'article' : 'website') && !(own && type === 'website'))
      problems.push(`${page}: og:type ${type}`)
    for (const key of ['og:title', 'og:description', 'og:site_name', 'og:locale'] as const)
      one('property', key)
    one('name', 'author')
    const description = one('name', 'description')
    if (description && (description.length < 100 || description.length > 300))
      problems.push(`${page}: description has ${description.length} characters (100–300 wanted)`)
    if (type === 'article') {
      for (const key of ['article:published_time', 'article:modified_time'] as const) {
        if (!/^\d{4}-\d{2}-\d{2}/.test(one('property', key) ?? '')) problems.push(`${page}: ${key}`)
      }
    } else if (own)
      problems.push(`${page}: no article:published_time (the operator has no verifiedAt)`)
    if (!own && og) {
      const key = `${og} ${twitter}`
      plain.set(key, (plain.get(key) ?? new Set()).add(page))
      shared++
    }
  }
  if (plain.size > 1) {
    problems.push(
      `${locale}: the pages without their own picture must share one, found ${plain.size}: ` +
        [...plain.entries()]
          .map(([url, set]) => `${url.split(' ')[0]} (${[...set].join(', ')})`)
          .join('; '),
    )
  }
}

if (problems.length) {
  console.error(problems.join('\n'))
  console.error(`\n${problems.length} problem(s) in ${pages} page(s)`)
  process.exit(1)
}
console.log(`Open Graph metadata OK on ${pages} pages (${shared} share one picture per language)`)
