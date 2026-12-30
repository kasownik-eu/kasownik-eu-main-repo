import { getTranslations, setRequestLocale } from 'next-intl/server'
import { notFound } from 'next/navigation'
import React from 'react'

import { RenderTemplate } from '@/blocks/RenderTemplate'
import { sharesPage } from '@/components/city/cityOperators'
import { JsonLd } from '@/components/site/JsonLd'
import { getCity, getCityParams, getOperator, getTemplate, hasNamesake } from '@/content'
import { cityHref, type CityParams } from '@/i18n/hrefs'
import type { Locale } from '@/i18n/routing'
import { contentPageJsonLd } from '@/seo/jsonLd'
import { pageMetadata, pageUrl } from '@/seo/pageMetadata'

type Props = {
  params: Promise<CityParams>
}

// Same-name cities elsewhere in Poland get their region in the title, so no two pages share one
const cityTitle = (
  t: Awaited<ReturnType<typeof getTranslations<'Metadata'>>>,
  city: NonNullable<ReturnType<typeof getCity>>,
  locale: Locale,
) =>
  city.region && hasNamesake(city, locale)
    ? t('cityTitleInRegion', { city: city.name, region: city.region })
    : t('cityTitle', { city: city.name })

// The city is an entry point. With a main operator (or only one) it is that operator's page; without one its operators
// share the header, then comes the content of each, one shown at a time. The template is the first one's
export const cityPage = (locale: Locale) => ({
  generateStaticParams: () => getCityParams(locale),

  async generateMetadata({ params }: Props) {
    const city = getCity(await params, locale)
    if (!city) return {}

    const t = await getTranslations({ locale, namespace: 'Metadata' })
    const operators = city.operators
      .slice(0, 3)
      .map((slug) => getOperator(slug, locale)?.displayName)
      .join(', ')
    return pageMetadata({
      locale,
      route: cityHref(city.params),
      title: cityTitle(t, city, locale),
      description: t('cityDescription', { city: city.name, operators }),
      picture: { type: 'city', slug: city.id, name: city.name },
      date: city.verifiedAt,
      markdown: true,
    })
  },

  async Page({ params }: Props) {
    setRequestLocale(locale)

    const city = getCity(await params, locale)
    if (!city) notFound()

    // Every listed operator exists: the content loader rejects dangling references
    const [operator, ...rest] = city.operators.map((slug) => getOperator(slug, locale)!)
    const sameCity = sharesPage(city) ? rest : []
    const others = sharesPage(city) ? [] : rest

    const [t, tMeta] = await Promise.all([
      getTranslations({ locale, namespace: 'CityPage' }),
      getTranslations({ locale, namespace: 'Metadata' }),
    ])
    const url = pageUrl(cityHref(city.params), locale)

    return (
      <>
        <JsonLd
          data={contentPageJsonLd({
            locale,
            url,
            name: cityTitle(tMeta, city, locale),
            verifiedAt: city.verifiedAt, // as article:modified_time and the sitemap: the latest of its operators
            about: { type: 'City', name: city.name },
            // Of the operators whose prices are on the page
            sources: [operator, ...sameCity].flatMap(
              ({ sources }) => sources?.items?.map((item) => item.url) ?? [],
            ),
            // The same trail as the visible breadcrumbs (the country step links to the same list)
            breadcrumbs: [
              { name: t('cities'), url: pageUrl({ pathname: '/cities' }, locale) },
              { name: city.name, url },
            ],
          })}
        />
        <RenderTemplate
          template={getTemplate('city', operator.templates.city)}
          ctx={{ page: 'city', locale, city, operator, sameCity, others }}
        />
      </>
    )
  },
})
