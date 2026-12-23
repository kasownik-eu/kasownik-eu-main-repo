import { ArrowDownIcon, ArrowRightIcon, CircleCheckIcon, TriangleAlertIcon } from 'lucide-react'
import { getTranslations } from 'next-intl/server'
import Link from 'next/link'
import React from 'react'

import { TicketArt } from '@/components/site/decor'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import type { CityView, OperatorView } from '@/content'
import { cn } from '@/lib/utils'

import { chooserLines, LINES_IN_CHOOSER, ticketExchange } from './cityOperators'
import { initials } from './format'
import { OperatorLink } from './JumpLink'
import { OperatorColumn } from './OperatorChoice'
import { OperatorFacts, OperatorLinks } from './OperatorHeader'
import { OperatorLogo } from './OperatorLogo'
import { quickAnswerParts } from './QuickAnswer'
import { anchorTarget } from './Section'
import { anchorSuffix, columnId } from './sections'

type Props = {
  city: CityView
  // All operators of the city, the one shown at the start first
  operators: OperatorView[]
  // The operator's own page
  pageOf: (operator: OperatorView) => string
}

export const OPERATORS_ID = 'operators'
const chooserId = 'operators-chooser'

// Side by side from md (two) or lg (three), to compare them; the chooser then stands right above the columns and is their
// heading (`heads`). Below that, and with more operators, only the chosen one's column is shown (`others`)
type Layout = { grid: string; cells: string; heads: string; empty: string; others: string }
const layouts: Record<number, Layout> = {
  2: {
    grid: 'md:grid-cols-2',
    cells: 'md:row-span-5 md:grid-rows-subgrid',
    heads: 'md:sr-only',
    empty: 'max-md:hidden',
    others: 'max-md:hidden',
  },
  3: {
    grid: 'lg:grid-cols-3',
    cells: 'lg:row-span-5 lg:grid-rows-subgrid',
    heads: 'lg:sr-only',
    empty: 'max-lg:hidden',
    others: 'max-lg:hidden',
  },
}
const oneAtATime: Layout = { grid: '', cells: '', heads: '', empty: 'hidden', others: 'hidden' }

async function Lines({ lines }: { lines: ReturnType<typeof chooserLines> }) {
  if (!lines) return null
  const t = await getTranslations('CityOperators')
  return (
    <>
      <span>{t('lines')}</span>
      {lines === 'others' ? (
        <strong>{t('otherLines')}</strong>
      ) : (
        lines.map((line) => (
          <Badge
            key={line}
            className="h-auto min-w-7 rounded-md bg-foreground px-1 text-base leading-snug font-bold text-background"
          >
            {line}
          </Badge>
        ))
      )}
    </>
  )
}

// Header of a city where several operators run. Buying the wrong one's ticket is the expensive mistake here, so it goes:
// are the tickets shared, whose vehicle is it (logo, lines), and then the same answers for each of them, none ranked.
// The chooser also decides whose sections follow below the header (OperatorChoice)
export async function CityOperatorsHeader({ city, operators, pageOf }: Props) {
  const t = await getTranslations('CityOperators')
  const tHeader = await getTranslations('OperatorHeader')
  const exchange = ticketExchange(operators, city)
  const layout = layouts[operators.length] ?? oneAtATime
  const linesOf = (operator: OperatorView) => city.lines[operator.slug] ?? []
  const cell = 'flex flex-col bg-card px-4 sm:px-6'

  const columns = await Promise.all(
    operators.map(async (operator) => ({
      operator,
      parts: await quickAnswerParts(operator, { suffix: anchorSuffix(operator.slug, city) }),
    })),
  )

  return (
    <Card id={OPERATORS_ID} tabIndex={-1} className={cn('gap-0 py-0 text-base', anchorTarget)}>
      <div className="relative isolate overflow-hidden bg-highlight px-4 py-3.5 sm:px-6 sm:py-5">
        <TicketArt className="w-[min(240px,60%)]" />
        <h1 className="text-2xl leading-tight font-extrabold tracking-tight text-balance hyphens-auto sm:text-4xl">
          {city.name}
        </h1>
        <div className="mt-1.5 grid max-w-[68ch] grid-cols-[auto_minmax(0,1fr)] gap-x-2 gap-y-1 sm:text-lg">
          <TriangleAlertIcon aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
          <div className="grid gap-1 leading-snug">
            {exchange.mutual ? (
              <p>
                <strong>{t(`mutual.${exchange.mutual.validity}`)}</strong> {exchange.mutual.note}
              </p>
            ) : (
              <>
                <p>
                  <strong>{t(exchange.separate ? 'separate' : 'ownTickets')}</strong>{' '}
                  {t('checkVehicle')}
                </p>
                {!exchange.separate &&
                  exchange.known.map(({ from, to, validity, note }) => (
                    <p key={`${from.slug} ${to.slug}`}>
                      {t(validity, { from: from.displayName, to: to.displayName })} {note}
                    </p>
                  ))}
                {exchange.unknown && <p>{t('unknown')}</p>}
              </>
            )}
          </div>
        </div>
      </div>

      <p id={chooserId} className="border-t-2 px-4 pt-2 text-lg font-bold sm:px-6">
        {t('chooser')}
      </p>
      <ul
        aria-labelledby={chooserId}
        className={cn('grid grid-cols-1 gap-0.5 bg-foreground', layout.grid)}
      >
        {operators.map((operator) => (
          // With very large text the logo stands above the name, so that no name is cut
          <li key={operator.slug} className="@container bg-card">
            <OperatorLink
              operator={operator.slug}
              to={columnId(operator.slug)}
              className="group flex h-full items-center gap-3 px-4 py-2 hover:bg-highlight focus-visible:-outline-offset-3 focus-visible:shadow-none aria-[current]:bg-primary aria-[current]:text-primary-foreground sm:gap-4 sm:px-6 sm:py-4 @max-[13rem]:flex-wrap"
            >
              <OperatorLogo
                logo={operator.logo}
                fallback={operator.shortName || initials(operator.name)}
                label={tHeader('logoAlt', { operator: operator.name })}
                className="size-12 text-base sm:size-16 sm:text-xl"
                padding="p-1 sm:p-1.5"
              />
              <span className="grid min-w-0 flex-1 gap-1 @max-[13rem]:basis-full">
                <span className="text-lg leading-tight font-extrabold sm:text-2xl">
                  {operator.displayName}
                </span>
                <span className="flex flex-wrap items-center gap-1">
                  <Lines lines={chooserLines(operator.slug, city)} />
                </span>
              </span>
              <span aria-hidden="true" className="shrink-0 @max-[13rem]:hidden">
                <ArrowDownIcon className="size-6 group-aria-[current]:hidden" />
                <CircleCheckIcon className="hidden size-6 group-aria-[current]:block" />
              </span>
            </OperatorLink>
          </li>
        ))}
      </ul>

      <div className={cn('grid grid-cols-1 gap-0.5 border-t-2 bg-foreground', layout.grid)}>
        {columns.map(({ operator, parts: { tickets, payment, validation } }) => (
          <OperatorColumn
            key={operator.slug}
            operator={operator.slug}
            whenOther={layout.others}
            id={columnId(operator.slug)}
            tabIndex={-1}
            aria-labelledby={`${columnId(operator.slug)}-title`}
            className={cn('grid grid-cols-1 gap-0.5', layout.cells, anchorTarget)}
          >
            <div className={cn(cell, 'bg-highlight py-3')}>
              <h2
                id={`${columnId(operator.slug)}-title`}
                className={cn('text-xl leading-tight font-extrabold', layout.heads)}
              >
                {operator.displayName}
              </h2>
              <p className="text-sm text-muted-foreground">{operator.name}</p>
            </div>
            {/* An operator without one of the parts keeps the empty cell, so the rows of the columns stay level */}
            {[tickets, payment, validation].map((part, i) => (
              <div
                key={i}
                className={cn(cell, part ? 'pt-3.5 pb-1 sm:pt-5 sm:pb-2' : layout.empty)}
              >
                {part}
              </div>
            ))}
            <div className={cn(cell, 'gap-4 py-4')}>
              <OperatorFacts
                operator={operator}
                column={{
                  lines:
                    linesOf(operator).length > LINES_IN_CHOOSER
                      ? { label: t('linesHere'), value: linesOf(operator).join(', ') }
                      : null,
                }}
              />
              <OperatorLinks operator={operator} />
              {/* Its own page has what this one does not: every city it runs in */}
              <Link
                href={`${pageOf(operator)}#cities`}
                className="inline-flex min-h-11 items-center gap-1.5 self-start font-semibold underline underline-offset-4"
              >
                {t('elsewhere', { operator: operator.displayName })}
                <ArrowRightIcon aria-hidden="true" className="size-4 shrink-0" />
              </Link>
            </div>
          </OperatorColumn>
        ))}
      </div>
    </Card>
  )
}
