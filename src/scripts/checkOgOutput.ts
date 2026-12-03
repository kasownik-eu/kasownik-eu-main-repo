import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'

import { getCitySlugs, getOperatorSlugs } from '@/content'
import { SITE_URL } from '@/config/site'
import { routing } from '@/i18n/routing'
import { GEOMETRY } from '@/og/spec'

// After `next build`: every city and operator page in out/ must point at an existing 1200×630 og:image and a
// 1200×600 twitter:image on SITE_URL, with twitter:card summary_large_image. Exit code 1 lists what is wrong.

const out = path.resolve('out')
const pathOf = (
  internal: '/city/[slug]' | '/operator/[slug]',
  locale: (typeof routing.locales)[number],
  slug: string,
) => {
  const entry = routing.pathnames[internal] as Record<string, string>
  return entry[locale].replace('[slug]', slug)
}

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
for (const locale of routing.locales) {
  const targets = [
    ...getCitySlugs().map((slug) => ({ internal: '/city/[slug]' as const, slug })),
    ...getOperatorSlugs().map((slug) => ({ internal: '/operator/[slug]' as const, slug })),
  ]
  for (const { internal, slug } of targets) {
    const page = `${locale}${pathOf(internal, locale, slug)}`
    const file = path.join(out, page, 'index.html')
    if (!existsSync(file)) {
      problems.push(`${page}: page is missing`)
      continue
    }
    pages++
    const html = readFileSync(file, 'utf8')
    const one = (attr: 'property' | 'name', key: string) => {
      const values = meta(html, attr, key)
      if (values.length !== 1) problems.push(`${page}: expected one ${key}, found ${values.length}`)
      return values[0]
    }
    const check = (label: string, url: string | undefined, width: number, height: number) => {
      if (!url) return
      if (!url.startsWith(`${SITE_URL}/og/`))
        problems.push(`${page}: ${label} ${url} is not under ${SITE_URL}/og/`)
      else if (!url.endsWith(`-${width}x${height}.png`))
        problems.push(`${page}: ${label} ${url} is not ${width}×${height}`)
      else if (!existsSync(path.join(out, url.slice(SITE_URL.length))))
        problems.push(`${page}: ${label} file ${url} does not exist`)
    }
    check('og:image', one('property', 'og:image'), GEOMETRY.og.width, GEOMETRY.og.height)
    if (one('property', 'og:image:width') !== String(GEOMETRY.og.width))
      problems.push(`${page}: og:image:width`)
    if (one('property', 'og:image:height') !== String(GEOMETRY.og.height))
      problems.push(`${page}: og:image:height`)
    one('property', 'og:image:alt')
    check(
      'twitter:image',
      one('name', 'twitter:image'),
      GEOMETRY.twitter.width,
      GEOMETRY.twitter.height,
    )
    if (one('name', 'twitter:card') !== 'summary_large_image')
      problems.push(`${page}: twitter:card`)
  }
}

if (problems.length) {
  console.error(problems.join('\n'))
  console.error(`\n${problems.length} problem(s) in ${pages} page(s)`)
  process.exit(1)
}
console.log(`Open Graph metadata OK on ${pages} city and operator pages`)
