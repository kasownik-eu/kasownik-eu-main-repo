import { SITE_URL } from '@/config/site'
import {
  getCities,
  getCity,
  getCityParams,
  getOperator,
  getOperatorParams,
  getOperatorSummaries,
  getRegionSlugs,
  type CityView,
  type OperatorView,
} from '@/content'
import { cityHref, operatorHref, type CityParams, type OperatorParams } from '@/i18n/hrefs'
import { translateParams } from '@/i18n/regionSlugs'
import { routing, type Locale } from '@/i18n/routing'
import { pageUrl, type Route } from '@/seo/pageMetadata'

import { MARKDOWN_FILE } from './files'
import {
  cityMarkdown,
  fullMarkdown,
  llmsTxt,
  operatorMarkdown,
  type Context,
  type IndexEntry,
  type Linker,
  type PageLinks,
} from './markdown'

// Wires the pure Markdown renderers to the content and the localized URLs. Everything is read at build time: the
// routes under app/ export these as static files.

export const markdownUrl = (route: Route, locale: Locale) =>
  `${pageUrl(route, locale)}${MARKDOWN_FILE}`

const both = (route: Route, locale: Locale): PageLinks => ({
  html: pageUrl(route, locale),
  md: markdownUrl(route, locale),
})

const linker = (locale: Locale): Linker => ({
  city: (city) => both(cityHref(city.params), locale),
  operator: (operator) => both(operatorHref(operator.params), locale),
})

const context = (locale: Locale): Context => ({ locale, links: linker(locale) })

const otherLocale = (locale: Locale) => routing.locales.find((l) => l !== locale)!

// The same page in the other language (its URL segments differ: polska / poland)
const twin = <P extends object>(params: P, locale: Locale): P =>
  translateParams(params, getRegionSlugs(), locale, otherLocale(locale))!

export const cityMarkdownFor = (params: CityParams, locale: Locale): string | null => {
  const city = getCity(params, locale)
  if (!city) return null
  const other = otherLocale(locale)
  return cityMarkdown(
    city,
    city.operators.map((slug) => getOperator(slug, locale)!),
    context(locale),
    linker(other).city({ params: twin(city.params, locale) }),
  )
}

export const operatorMarkdownFor = (params: OperatorParams, locale: Locale): string | null => {
  const operator = getOperator(params.slug, locale, params.country)
  if (!operator) return null
  return operatorMarkdown(
    operator,
    context(locale),
    linker(otherLocale(locale)).operator({ params: twin(operator.params, locale) }),
  )
}

const everyOperator = (locale: Locale): OperatorView[] =>
  getOperatorParams(locale).map((params) => getOperator(params.slug, locale, params.country)!)

const everyCity = (locale: Locale): { city: CityView; operators: OperatorView[] }[] =>
  getCityParams(locale).map((params) => {
    const city = getCity(params, locale)!
    return { city, operators: city.operators.map((slug) => getOperator(slug, locale)!) }
  })

export const fullMarkdownFor = (locale: Locale): string =>
  fullMarkdown(locale, everyOperator(locale), everyCity(locale), context(locale))

export const fullTextUrl = (locale: Locale) => `${SITE_URL}/${locale}/llms-full.txt`

export const llmsTxtContent = (): string => {
  const perLocale = <T>(make: (locale: Locale) => T) =>
    Object.fromEntries(routing.locales.map((locale) => [locale, make(locale)])) as Record<Locale, T>
  const links = (locale: Locale) => linker(locale)
  return llmsTxt({
    home: perLocale((locale) => both({ pathname: '/' }, locale)),
    lists: perLocale((locale) => ({
      cities: both({ pathname: '/cities' }, locale),
      operators: both({ pathname: '/operators' }, locale),
    })),
    full: perLocale(fullTextUrl),
    sitemap: `${SITE_URL}/sitemap.xml`,
    operators: perLocale((locale): IndexEntry[] =>
      getOperatorSummaries(locale).map((operator) => ({
        name: operator.displayName,
        links: links(locale).operator(operator),
        note: operator.cities
          .slice(0, 6)
          .map((city) => city.name)
          .join(', '),
      })),
    ),
    cities: perLocale((locale): IndexEntry[] =>
      getCities(locale).map((city) => ({
        name: city.name,
        links: links(locale).city(city),
        note: city.region,
      })),
    ),
  })
}
