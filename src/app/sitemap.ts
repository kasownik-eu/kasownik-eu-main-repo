import type { MetadataRoute } from 'next'

import { getCity, getCityParams, getOperator, getOperatorParams, getRegionSlugs } from '@/content'
import { SITE_NOINDEX } from '@/config/site'
import { cityHref, operatorHref } from '@/i18n/hrefs'
import { routing, type Locale } from '@/i18n/routing'
import { pageUrl, type Route } from '@/seo/pageMetadata'
import { translateParams } from '@/i18n/regionSlugs'
import { PRIVACY_PATHNAME } from '@/lib/links'

// Every page of every language with its hreflang alternates; the date is the day the data was checked against the
// official pages. Static export: written once at build time.
export const dynamic = 'force-static'

type Entry = MetadataRoute.Sitemap[number]

export default function sitemap(): MetadataRoute.Sitemap {
  // Staging: every page is noindex, so the sitemap lists nothing
  if (SITE_NOINDEX) return []

  const main = routing.defaultLocale
  const entries: Entry[] = []
  const add = (route: (locale: Locale) => Route, lastModified?: string | null) => {
    for (const locale of routing.locales) {
      entries.push({
        url: pageUrl(route(locale), locale),
        ...(lastModified ? { lastModified } : {}),
        alternates: {
          languages: {
            ...Object.fromEntries(routing.locales.map((l) => [l, pageUrl(route(l), l)])),
            'x-default': pageUrl(route(main), main),
          },
        },
      })
    }
  }

  add(() => ({ pathname: '/' }))
  add(() => ({ pathname: '/cities' }))
  add(() => ({ pathname: '/operators' }))

  // Polish only, so no alternates
  entries.push({ url: pageUrl({ pathname: PRIVACY_PATHNAME }, 'pl') })

  const regions = getRegionSlugs()
  const inLocale = <P extends object>(params: P, to: Locale) =>
    translateParams(params, regions, main, to)!
  // Folder names are the default language: the URL segments of every language come from them
  for (const params of getCityParams(main)) {
    const city = getCity(params, main)!
    add((locale) => cityHref(inLocale(city.params, locale)), city.verifiedAt)
  }
  for (const params of getOperatorParams(main)) {
    const operator = getOperator(params.slug, main, params.country)!
    add((locale) => operatorHref(inLocale(operator.params, locale)), operator.verifiedAt)
  }
  return entries
}
