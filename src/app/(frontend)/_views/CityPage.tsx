import { getTranslations, setRequestLocale } from 'next-intl/server'
import { notFound } from 'next/navigation'
import React from 'react'

import { RenderTemplate } from '@/blocks/RenderTemplate'
import { getCity, getCitySlugs, getOperator, getTemplate } from '@/content'
import type { Locale } from '@/i18n/routing'
import { ogMetadata } from '@/og/meta'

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
    const og = await getTranslations({ locale, namespace: 'Og' })
    const title = t('cityTitle', { city: city.name })
    const images = ogMetadata(
      { locale, type: 'city', slug: city.slug, name: city.name, slogan: og('slogan') },
      og('alt', { name: city.name }),
    )
    return {
      title,
      openGraph: { title, ...images.openGraph },
      twitter: { title, ...images.twitter },
    }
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
