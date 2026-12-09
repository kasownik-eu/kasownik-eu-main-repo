import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'

import { SITE_AUTHOR, SITE_NOINDEX, SITE_URL } from '@/config/site'
import { getRegionSlugs } from '@/content'
import type { cityHref, operatorHref } from '@/i18n/hrefs'
import { getPathname } from '@/i18n/navigation'
import { translateParams } from '@/i18n/regionSlugs'
import { PRIVACY_PATHNAME } from '@/lib/links'
import { routing, type Locale } from '@/i18n/routing'
import { MARKDOWN_FILE, MARKDOWN_TYPE } from '@/llm/files'
import { ogMetadata, type OgInput } from '@/og/meta'

// One place that builds the metadata of every page, so none of them forgets a tag. A page's `openGraph` replaces the
// layout's (Next.js merges top-level keys only), therefore every page states the whole set: og:type, og:url,
// og:title, og:description, og:site_name, og:locale and the picture.

export type Route =
  | { pathname: '/' | '/cities' | '/operators' | '/game' | typeof PRIVACY_PATHNAME }
  | ReturnType<typeof cityHref>
  | ReturnType<typeof operatorHref>

const OG_LOCALE: Record<Locale, string> = { pl: 'pl_PL', en: 'en_US' }

// Absolute URL of the page with the trailing slash the static export serves it under
export const pageUrl = (route: Route, locale: Locale) => {
  const pathname = getPathname({ href: route as never, locale })
  return `${SITE_URL}${pathname.endsWith('/') ? pathname : `${pathname}/`}`
}

type Options = {
  locale: Locale
  route: Route
  title: string
  description: string
  // City and operator pages have a picture of their own; the rest share the one of their language
  picture?: Pick<OgInput, 'type' | 'slug' | 'name'>
  // ISO date the content was last checked against the official pages. With it the page is an `article` (LinkedIn and
  // Facebook read the publication date from article:* tags); without it, a plain `website`
  date?: string | null
  // The page has a Markdown twin (<URL>index.html.md) for language models: advertised as <link rel="alternate">
  markdown?: boolean
  // Hidden pages (the game) stay out of search results; on staging (SITE_NOINDEX) every page does
  noindex?: boolean
  // Languages the page exists in, when not all of them
  locales?: readonly Locale[]
}

export const pageMetadata = async ({
  locale,
  route,
  title,
  description,
  picture,
  date,
  markdown,
  noindex,
  locales = routing.locales,
}: Options): Promise<Metadata> => {
  const og = await getTranslations({ locale, namespace: 'Og' })
  const slogan = og('slogan')
  const images = picture
    ? ogMetadata({ locale, slogan, ...picture }, og('alt', { name: picture.name }))
    : ogMetadata(
        { locale, type: 'page', slug: 'site', name: '', slogan },
        og('siteAlt', { slogan }),
      )
  const url = pageUrl(route, locale)
  // `route` has the URL segments of this page's language; the other languages have their own
  const routeIn = (target: Locale): Route =>
    'params' in route
      ? ({
          ...route,
          params: translateParams(route.params, getRegionSlugs(), locale, target)!,
        } as Route)
      : route

  return {
    title,
    description,
    ...(noindex || SITE_NOINDEX ? { robots: { index: false, follow: false } } : {}),
    authors: [{ name: SITE_AUTHOR, url: SITE_URL }],
    alternates: {
      canonical: url,
      languages: {
        ...Object.fromEntries(locales.map((l) => [l, pageUrl(routeIn(l), l)])),
        // A page that exists in several languages names the default one for everybody else; a one-language page
        // (the privacy policy) has nothing to choose between
        ...(locales.length > 1 && locales.includes(routing.defaultLocale)
          ? { 'x-default': pageUrl(routeIn(routing.defaultLocale), routing.defaultLocale) }
          : {}),
      },
      ...(markdown ? { types: { [MARKDOWN_TYPE]: `${url}${MARKDOWN_FILE}` } } : {}),
    },
    openGraph: {
      ...(date
        ? { type: 'article' as const, publishedTime: date, modifiedTime: date }
        : { type: 'website' as const }),
      url,
      title,
      description,
      siteName: SITE_AUTHOR,
      locale: OG_LOCALE[locale],
      alternateLocale: locales.filter((l) => l !== locale).map((l) => OG_LOCALE[l]),
      ...images.openGraph,
    },
    twitter: { title, description, ...images.twitter },
  }
}
