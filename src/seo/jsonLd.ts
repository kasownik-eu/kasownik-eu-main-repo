import { SITE_AUTHOR, SITE_URL } from '@/config/site'

// Schema.org structured data (JSON-LD) of the pages. Pure functions of plain values (no React, no content access), so
// they are unit-tested. Only what the data states: no ratings, no FAQs, no invented profiles (`sameAs`).
// Not emitted: FAQPage (rich results are limited to government and health sites), Dataset (strict requirements).

export type JsonLd = Record<string, unknown>

export const WEBSITE_ID = `${SITE_URL}/#website`
export const ORGANIZATION_ID = `${SITE_URL}/#organization`

const CONTEXT = 'https://schema.org'

// One <script> body: `<` is escaped so a text can never close the tag (Next.js guide for JSON-LD)
export const serializeJsonLd = (data: JsonLd) => JSON.stringify(data).replace(/</g, '\\u003c')

// Home: the site and its publisher
export const homeJsonLd = (input: { locale: string; description: string }): JsonLd => ({
  '@context': CONTEXT,
  '@graph': [
    {
      '@type': 'WebSite',
      '@id': WEBSITE_ID,
      url: SITE_URL,
      name: SITE_AUTHOR,
      description: input.description,
      inLanguage: input.locale,
      publisher: { '@id': ORGANIZATION_ID },
    },
    { '@type': 'Organization', '@id': ORGANIZATION_ID, name: SITE_AUTHOR, url: SITE_URL },
  ],
})

export type Crumb = { name: string; url: string }

export const breadcrumbJsonLd = (crumbs: Crumb[]): JsonLd => ({
  '@type': 'BreadcrumbList',
  itemListElement: crumbs.map((crumb, index) => ({
    '@type': 'ListItem',
    position: index + 1,
    name: crumb.name,
    item: crumb.url,
  })),
})

type ContentPage = {
  locale: string
  url: string
  name: string
  // ISO date the data was checked against the official pages
  verifiedAt?: string | null
  // What the page is about: a city or a carrier
  about: { type: 'City' | 'Organization'; name: string; url?: string | null }
  // The carrier's official pages the data was taken from
  sources?: (string | null | undefined)[]
  breadcrumbs: Crumb[]
}

// City and operator pages: a WebPage with the breadcrumb trail, the verification date and the official sources
export const contentPageJsonLd = (page: ContentPage): JsonLd => {
  const sources = (page.sources ?? []).filter((url): url is string => !!url)
  return {
    '@context': CONTEXT,
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': `${page.url}#webpage`,
        url: page.url,
        name: page.name,
        inLanguage: page.locale,
        isPartOf: { '@id': WEBSITE_ID },
        publisher: { '@id': ORGANIZATION_ID },
        ...(page.verifiedAt ? { dateModified: page.verifiedAt } : {}),
        about: {
          '@type': page.about.type,
          name: page.about.name,
          ...(page.about.url ? { url: page.about.url } : {}),
        },
        ...(sources.length ? { isBasedOn: sources } : {}),
        breadcrumb: { '@id': `${page.url}#breadcrumb` },
      },
      { ...breadcrumbJsonLd(page.breadcrumbs), '@id': `${page.url}#breadcrumb` },
      // The same entities as on the home page, so the graph resolves on its own
      { '@type': 'WebSite', '@id': WEBSITE_ID, url: SITE_URL, name: SITE_AUTHOR },
      { '@type': 'Organization', '@id': ORGANIZATION_ID, name: SITE_AUTHOR, url: SITE_URL },
    ],
  }
}
