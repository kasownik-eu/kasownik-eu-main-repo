import { getTranslations } from 'next-intl/server'
import React from 'react'

import {
  CityOperatorsHeader,
  OperatorHeader,
  PurchaseMethods,
  RelatedOperators,
  SectionNav,
  ServedCities,
  SourceFooter,
  TicketTabs,
  ZoneInfo,
} from '@/components/city'
import { otherOperators, relatedInCity } from '@/components/city/cityOperators'
import type { SectionOwner } from '@/components/city/Section'
import {
  anchorOf,
  anchorSuffix,
  columnId,
  hasContact,
  isShown,
  OPERATORS_ID,
  shortNames,
  type Stop,
} from '@/components/city/sections'
import type { OperatorView } from '@/content'
import { cityHref, operatorHref } from '@/i18n/hrefs'
import { getPathname } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'

import { cityOperators } from './resolve'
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

// The page of a city several operators run in has the sections of each: the anchors of all but the first carry the slug
const suffixOf = (ctx: OperatorContext) =>
  ctx.page === 'city' ? anchorSuffix(ctx.operator.slug, ctx.city) : undefined

// Only where operators share the page: on the page of one there is nobody to mix it up with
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
        to: anchorOf(id, anchorSuffix(operator.slug, ctx.city)),
      })),
  }
}

// On a city page the city is the heading. The operators share it where none is the main one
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
    <OperatorHeader
      operator={ctx.operator}
      city={ctx.city.name}
      others={otherOperators([ctx.operator, ...ctx.others], ctx.city)}
    />
  )

export async function SectionNavBlock({ ctx, block }: BlockProps<'sectionNav'>) {
  const t = await getTranslations('SectionNav')
  const several = cityOperators(ctx)
  const stopsOf = (operator: OperatorView): Stop[] => {
    const own = { ...ctx, operator }
    return (
      block.sections
        // In a shared city every phone number is in the header, under its own operator
        .filter(
          (id) => isShown(id, { operator, related: relatedOf(own) }) && !(several && id === 'help'),
        )
        .map((id) => ({
          id: anchorOf(id, suffixOf(own)),
          section: id,
          label: t(`sections.${id}`),
        }))
    )
  }
  if (!several) return <SectionNav label={t('label')} stops={stopsOf(ctx.operator)} />

  const short = shortNames(several)
  return (
    <SectionNav
      label={t('label')}
      stops={[{ id: OPERATORS_ID, label: t('operators') }]}
      switchLabel={t('switch')}
      operators={several.map((operator, index) => ({
        slug: operator.slug,
        name: operator.displayName,
        shortName: short[index],
        stops: stopsOf(operator),
      }))}
    />
  )
}

export const PurchaseMethodsBlock = async ({ ctx }: BlockProps<'purchaseMethods'>) => (
  <PurchaseMethods
    methods={ctx.operator.purchaseMethods}
    operator={ctx.operator}
    owner={await ownerOf(ctx, 'purchase')}
    helpOwner={await ownerOf(ctx, 'help', (operator) => !hasContact(operator))}
    suffix={suffixOf(ctx)}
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
    suffix={suffixOf(ctx)}
  />
)

export const ZonesBlock = async ({ ctx }: BlockProps<'zones'>) => (
  <ZoneInfo
    zones={ctx.operator.zones}
    owner={await ownerOf(ctx, 'zones', ({ zones }) => !zones?.enabled)}
    suffix={suffixOf(ctx)}
  />
)

export const ServedCitiesBlock = ({ ctx }: BlockProps<'servedCities'>) => {
  const { slug, cities, sharedCities } = ctx.operator
  return (
    <ServedCities
      cities={cities.map((city) => {
        const { operators = [], primary } = sharedCities[city.id] ?? {}
        const page = pathOf(cityHref(city.params), ctx.locale)
        return {
          ...city,
          others: operators.flatMap((other) => (other.slug === slug ? [] : other.displayName)),
          // A shared page starts with another operator, but this reader comes from this one. The page of a city with a
          // main operator has only that one
          href:
            operators.length && !primary && operators[0].slug !== slug
              ? `${page}#${columnId(slug)}`
              : page,
        }
      })}
      suffix={suffixOf(ctx)}
    />
  )
}

// On a city page without the city's other operators: its header names them
export const RelatedOperatorsBlock = ({ ctx, block }: BlockProps<'relatedOperators'>) => (
  <RelatedOperators related={relatedOf(ctx)} visible={block.visible} suffix={suffixOf(ctx)} />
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
