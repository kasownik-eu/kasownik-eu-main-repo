import { getTranslations, setRequestLocale } from 'next-intl/server'
import { notFound } from 'next/navigation'
import React from 'react'

import { RenderTemplate } from '@/blocks/RenderTemplate'
import { getCity, getCityParams, getOperator, getTemplate } from '@/content'
import { cityHref, type CityParams } from '@/i18n/hrefs'
import type { Locale } from '@/i18n/routing'
import { pageMetadata } from '@/seo/pageMetadata'

type Props = {
  params: Promise<CityParams>
}

// The city is an entry point: the primary operator's content and template fill it, other operators show as related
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
      title: t('cityTitle', { city: city.name }),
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
    const [operator, ...sameCity] = city.operators.map((slug) => getOperator(slug, locale)!)

    return (
      <RenderTemplate
        template={getTemplate('city', operator.templates.city)}
        ctx={{ page: 'city', locale, city, operator, sameCity }}
      />
    )
  },
})
