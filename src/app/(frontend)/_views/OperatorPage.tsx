import { getTranslations, setRequestLocale } from 'next-intl/server'
import { notFound } from 'next/navigation'
import React from 'react'

import { RenderTemplate } from '@/blocks/RenderTemplate'
import { getOperator, getOperatorSlugs, getTemplate } from '@/content'
import type { Locale } from '@/i18n/routing'
import { pageMetadata } from '@/seo/pageMetadata'

type Props = {
  params: Promise<{ slug: string }>
}

// The operator's own page: target of related-carrier cards and home of carriers that serve no city
export const operatorPage = (locale: Locale) => ({
  generateStaticParams: () => getOperatorSlugs().map((slug) => ({ slug })),

  async generateMetadata({ params }: Props) {
    const operator = getOperator((await params).slug, locale)
    if (!operator) return {}

    const t = await getTranslations({ locale, namespace: 'Metadata' })
    const places = operator.cities
      .slice(0, 3)
      .map((city) => city.name)
      .join(', ')
    return pageMetadata({
      locale,
      route: { pathname: '/operator/[slug]', params: { slug: operator.slug } },
      title: t('operatorTitle', { operator: operator.name }),
      description:
        operator.pageDescription ??
        (places
          ? t('operatorDescriptionWithPlaces', { operator: operator.displayName, places })
          : t('operatorDescription', { operator: operator.displayName })),
      picture: { type: 'operator', slug: operator.slug, name: operator.displayName },
      date: operator.verifiedAt,
    })
  },

  async Page({ params }: Props) {
    setRequestLocale(locale)

    const operator = getOperator((await params).slug, locale)
    if (!operator) notFound()

    return (
      <RenderTemplate
        template={getTemplate('operator', operator.templates.operator)}
        ctx={{ page: 'operator', locale, operator }}
      />
    )
  },
})
