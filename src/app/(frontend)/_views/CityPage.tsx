import { getTranslations, setRequestLocale } from 'next-intl/server'
import { notFound } from 'next/navigation'
import React from 'react'

import { RenderTemplate } from '@/blocks/RenderTemplate'
import { getCity, getCitySlugs, getOperator, getTemplate } from '@/content'
import type { Locale } from '@/i18n/routing'
import { pageMetadata } from '@/seo/pageMetadata'

type Props = {
  params: Promise<{ slug: string }>
}

// The city is an entry point: the primary operator's content and template fill it, other operators show as related
export const cityPage = (locale: Locale) => ({
  generateStaticParams: () => getCitySlugs().map((slug) => ({ slug })),

  async generateMetadata({ params }: Props) {
    const city = getCity((await params).slug, locale)
    if (!city) return {}

    const t = await getTranslations({ locale, namespace: 'Metadata' })
    const operators = city.operators
      .slice(0, 3)
      .map((slug) => getOperator(slug, locale)?.displayName)
      .join(', ')
    return pageMetadata({
      locale,
      route: { pathname: '/city/[slug]', params: { slug: city.slug } },
      title: t('cityTitle', { city: city.name }),
      description: t('cityDescription', { city: city.name, operators }),
      picture: { type: 'city', slug: city.slug, name: city.name },
      date: city.verifiedAt,
    })
  },

  async Page({ params }: Props) {
    setRequestLocale(locale)

    const city = getCity((await params).slug, locale)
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
