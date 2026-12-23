import { getTranslations, setRequestLocale } from 'next-intl/server'
import { notFound } from 'next/navigation'
import React from 'react'

import { RenderTemplate } from '@/blocks/RenderTemplate'
import { JsonLd } from '@/components/site/JsonLd'
import { getOperator, getOperatorParams, getTemplate } from '@/content'
import { operatorHref, type OperatorParams } from '@/i18n/hrefs'
import type { Locale } from '@/i18n/routing'
import { contentPageJsonLd } from '@/seo/jsonLd'
import { pageMetadata, pageUrl } from '@/seo/pageMetadata'

type Props = {
  params: Promise<OperatorParams>
}

// The operator's own page: target of related-carrier cards and home of carriers that serve no city
export const operatorPage = (locale: Locale) => ({
  generateStaticParams: () => getOperatorParams(locale),

  async generateMetadata({ params }: Props) {
    const { country, slug } = await params
    const operator = getOperator(slug, locale, country)
    if (!operator) return {}

    const t = await getTranslations({ locale, namespace: 'Metadata' })
    const places = operator.cities
      .slice(0, 3)
      .map((city) => city.name)
      .join(', ')
    return pageMetadata({
      locale,
      route: operatorHref(operator.params),
      title: t('operatorTitle', { operator: operator.displayName }),
      description:
        operator.pageDescription ??
        (places
          ? t('operatorDescriptionWithPlaces', { operator: operator.displayName, places })
          : t('operatorDescription', { operator: operator.displayName })),
      picture: { type: 'operator', slug: operator.slug, name: operator.displayName },
      date: operator.verifiedAt,
      markdown: true,
    })
  },

  async Page({ params }: Props) {
    setRequestLocale(locale)

    const { country, slug } = await params
    const operator = getOperator(slug, locale, country)
    if (!operator) notFound()

    const [t, tMeta] = await Promise.all([
      getTranslations({ locale, namespace: 'CityPage' }),
      getTranslations({ locale, namespace: 'Metadata' }),
    ])
    const url = pageUrl(operatorHref(operator.params), locale)

    return (
      <>
        <JsonLd
          data={contentPageJsonLd({
            locale,
            url,
            name: tMeta('operatorTitle', { operator: operator.displayName }),
            verifiedAt: operator.verifiedAt,
            about: { type: 'Organization', name: operator.displayName, url: operator.websiteUrl },
            sources: operator.sources?.items?.map((item) => item.url),
            breadcrumbs: [
              { name: t('operators'), url: pageUrl({ pathname: '/operators' }, locale) },
              { name: operator.displayName, url },
            ],
          })}
        />
        <RenderTemplate
          template={getTemplate('operator', operator.templates.operator)}
          ctx={{ page: 'operator', locale, operator }}
        />
      </>
    )
  },
})
