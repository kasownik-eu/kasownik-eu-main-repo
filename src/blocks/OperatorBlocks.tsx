import { getTranslations } from 'next-intl/server'
import React from 'react'

import {
  CityOperatorsHeader,
  OPERATORS_ID,
  OperatorHeader,
  PurchaseMethods,
  RelatedOperators,
  SectionNav,
  ServedCities,
  SourceFooter,
  TicketTabs,
  ZoneInfo,
} from '@/components/city'
import { relatedInCity } from '@/components/city/cityOperators'
import type { SectionOwner } from '@/components/city/Section'
import { hasContact, isShown } from '@/components/city/sections'
import type { OperatorView } from '@/content'
import { cityHref, operatorHref } from '@/i18n/hrefs'
import { getPathname } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'

import type { SectionId } from './schema'
import type { BlockProps, PageContext } from './types'

// Thin wrappers: the operator modules in src/components/city fed from the page context

type OperatorContext = PageContext<'city' | 'operator'>

const pathOf = (href: Parameters<typeof getPathname>[0]['href'], locale: Locale) => {
  const path = getPathname({ href, locale })
  return path.endsWith('/') ? path : `${path}/`
}
const pageOf = (operator: OperatorView, locale: Locale) =>
  pathOf(operatorHref(operator.params), locale)

const relatedOf = (ctx: OperatorContext) =>
  ctx.page === 'city' ? relatedInCity(ctx.operator.related, ctx.city) : ctx.operator.related

// Only where several operators run: with one there is nobody to mix it up with
const ownerOf = async (
  ctx: OperatorContext,
  id: SectionId,
  // An operator whose page does not have the section
  lacks: (operator: OperatorView) => boolean = () => false,
): Promise<SectionOwner | undefined> => {
  if (ctx.page !== 'city' || !ctx.sameCity.length) return undefined
  const t = await getTranslations('SectionNav')
  return {
    name: ctx.operator.displayName,
    others: ctx.sameCity
      .filter((operator) => !lacks(operator))
      .map((operator) => ({
        label: `${operator.displayName}: ${t(`sections.${id}`)}`,
        href: `${pageOf(operator, ctx.locale)}#${id}`,
      })),
  }
}

// On a city page the city is the heading, and all its operators share it
export const OperatorHeaderBlock = ({ ctx }: BlockProps<'operatorHeader'>) =>
  ctx.page !== 'city' ? (
    <OperatorHeader operator={ctx.operator} />
  ) : ctx.sameCity.length ? (
    <CityOperatorsHeader
      city={ctx.city}
      operators={[ctx.operator, ...ctx.sameCity]}
      pageOf={(operator) => pageOf(operator, ctx.locale)}
    />
  ) : (
    <OperatorHeader operator={ctx.operator} city={ctx.city.name} />
  )

export async function SectionNavBlock({ ctx, block }: BlockProps<'sectionNav'>) {
  const t = await getTranslations('SectionNav')
  const parts = { operator: ctx.operator, related: relatedOf(ctx) }
  const shared = ctx.page === 'city' && ctx.sameCity.length > 0

  return (
    <SectionNav
      label={t('label')}
      items={[
        ...(shared ? [{ id: OPERATORS_ID, label: t('operators') }] : []),
        ...block.sections
          // In a shared city every phone number is in the header, under its own operator
          .filter((id) => isShown(id, parts) && !(shared && id === 'help'))
          // The sections below the header are one operator's: a passenger of the other must see that before tapping
          .map((id) => ({
            id,
            label:
              shared && id !== 'related'
                ? `${ctx.operator.shortName || ctx.operator.displayName}: ${t(`sections.${id}`)}`
                : t(`sections.${id}`),
          })),
      ]}
    />
  )
}

export const PurchaseMethodsBlock = async ({ ctx }: BlockProps<'purchaseMethods'>) => (
  <PurchaseMethods
    methods={ctx.operator.purchaseMethods}
    operator={ctx.operator}
    owner={await ownerOf(ctx, 'purchase')}
    helpOwner={await ownerOf(ctx, 'help', (operator) => !hasContact(operator))}
  />
)

export const TicketsBlock = async ({ ctx }: BlockProps<'tickets'>) => (
  <TicketTabs
    tickets={ctx.operator.tickets}
    media={ctx.operator.ticketMedia}
    luggage={ctx.operator.luggage}
    rulesNote={ctx.operator.rulesNote}
    rulesUrl={ctx.operator.rulesUrl}
    concessionsUrl={ctx.operator.concessions?.url}
    currency={ctx.operator.currency}
    owner={await ownerOf(ctx, 'tickets')}
  />
)

export const ZonesBlock = async ({ ctx }: BlockProps<'zones'>) => (
  <ZoneInfo
    zones={ctx.operator.zones}
    owner={await ownerOf(ctx, 'zones', ({ zones }) => !zones?.enabled)}
  />
)

export const ServedCitiesBlock = ({ ctx }: BlockProps<'servedCities'>) => {
  const { slug, cities, sharedCities } = ctx.operator
  return (
    <ServedCities
      cities={cities.map((city) => {
        const operators = sharedCities[city.id] ?? []
        const page = pathOf(cityHref(city.params), ctx.locale)
        return {
          ...city,
          others: operators.flatMap((other) => (other.slug === slug ? [] : other.displayName)),
          // A shared city's page may start with another operator, but this reader comes from this one
          href: operators.length && operators[0].slug !== slug ? `${page}#operator-${slug}` : page,
        }
      })}
    />
  )
}

// On a city page without the city's other operators: its header shows them
export const RelatedOperatorsBlock = ({ ctx, block }: BlockProps<'relatedOperators'>) => (
  <RelatedOperators related={relatedOf(ctx)} visible={block.visible} />
)

export const SourceFooterBlock = ({ ctx }: BlockProps<'sourceFooter'>) => (
  <SourceFooter
    origins={(ctx.page === 'city' ? [ctx.operator, ...ctx.sameCity] : [ctx.operator]).map(
      ({ displayName, sources, verifiedAt }, _, all) => ({
        name: all.length > 1 ? displayName : undefined,
        sources,
        verifiedAt,
      }),
    )}
  />
)
