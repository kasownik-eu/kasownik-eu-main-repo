import { ArrowDownIcon, ArrowRightIcon, CircleCheckIcon, TicketIcon } from 'lucide-react'
import { getFormatter, getTranslations } from 'next-intl/server'
import Link from 'next/link'
import React from 'react'

import { TicketArt } from '@/components/site/decor'
import { Card } from '@/components/ui/card'
import type { CityView, OperatorView } from '@/content'
import { cn } from '@/lib/utils'

import {
  chooserLines,
  jointLines,
  LINES_IN_CHOOSER,
  ticketExchange,
  ticketRule,
} from './cityOperators'
import { initials } from './format'
import { OperatorLink } from './JumpLink'
import { LineBadges } from './LineBadges'
import { OperatorColumn, OperatorPanel } from './OperatorChoice'
import { OperatorFacts, OperatorLinks } from './OperatorHeader'
import { OperatorLogo } from './OperatorLogo'
import { QuickAnswer, quickAnswerParts } from './QuickAnswer'
import { anchorTarget } from './Section'
import { anchorSuffix, columnId, OPERATORS_ID } from './sections'
import { quickTickets } from './ticketGroups'

type Props = {
  city: CityView
  // All operators of the city, the one shown at the start first
  operators: OperatorView[]
  // The operator's own page
  pageOf: (operator: OperatorView) => string
}

const chooserId = 'operators-chooser'

// Header of a city where several operators run. Buying the wrong one's ticket is the expensive mistake here, but the
// question is not the same in every city (cityOperators.ts), so there are two headers. Both also decide whose sections
// follow below (OperatorChoice)
export function CityOperatorsHeader(props: Props) {
  const Answers = props.city.primary ? MainOperator : EqualOperators
  return (
    <Card id={OPERATORS_ID} tabIndex={-1} className={cn('gap-0 py-0 text-base', anchorTarget)}>
      <Answers {...props} />
    </Card>
  )
}

const CityName = ({ children, className }: { children: string; className?: string }) => (
  <h1
    className={cn(
      'text-2xl leading-tight font-extrabold tracking-tight text-balance hyphens-auto sm:text-4xl',
      className,
    )}
  >
    {children}
  </h1>
)

// The city's main operator is what almost everybody rides with: its answers come at once, as in a city with one operator,
// and what the others run is an exception above them. The same card for each operator, one on the screen; the others are
// one tap away and lead back
function MainOperator({ city, operators, pageOf }: Props) {
  return (
    <div className="bg-highlight">
      <CityName className="px-4 pt-3 sm:px-6 sm:pt-5">{city.name}</CityName>
      {operators.map((operator) => (
        <OperatorPanel key={operator.slug} operator={operator.slug}>
          <OperatorCard operator={operator} city={city} operators={operators} pageOf={pageOf} />
        </OperatorPanel>
      ))}
    </div>
  )
}

async function OperatorCard({
  operator,
  city,
  operators,
  pageOf,
}: Props & { operator: OperatorView }) {
  const t = await getTranslations('CityOperators')
  const main = city.primary === operator.slug
  const id = columnId(operator.slug)
  return (
    // The city's name stands right above: a link here scrolls to it, not into the middle of it
    <section
      id={id}
      tabIndex={-1}
      aria-labelledby={`${id}-title`}
      className={cn(anchorTarget, 'scroll-mt-28 sm:scroll-mt-32')}
    >
      <div className="@container px-4 pt-1.5 pb-3 sm:px-6 sm:pt-3 sm:pb-5">
        <div className="flex items-center gap-3 @max-[13rem]:flex-wrap sm:gap-4">
          <Logo operator={operator} />
          <div className="min-w-0 flex-1 @max-[13rem]:basis-full">
            <h2 id={`${id}-title`} className="text-xl leading-tight font-extrabold sm:text-2xl">
              {operator.displayName}
            </h2>
            {main ? (
              <p className="text-sm text-muted-foreground sm:text-base">{t('main')}</p>
            ) : (
              <Lines operator={operator} city={city} operators={operators} />
            )}
          </div>
        </div>
      </div>

      <ul className="grid gap-0.5 border-t-2 bg-foreground">
        {operators
          .filter(({ slug }) => slug !== operator.slug)
          .map((other) => (
            <li key={other.slug} className="@container bg-card">
              <OtherOperator from={operator} to={other} city={city} operators={operators} />
            </li>
          ))}
      </ul>

      <QuickAnswer operator={operator} column={{ suffix: anchorSuffix(operator.slug, city) }} />
      <div className="flex flex-col gap-4 border-t-2 bg-card px-4 py-4 sm:px-6">
        <Facts operator={operator} city={city} pageOf={pageOf} />
      </div>
    </section>
  )
}

type OtherProps = {
  from: OperatorView
  to: OperatorView
  city: CityView
  operators: OperatorView[]
}

// "Lines A, E, J are PKM Jaworzno, and the ticket of ZTM GZM is not valid there": whoever boards one of those needs other
// prices, which is where the row leads
async function OtherOperator({ from, to, city, operators }: OtherProps) {
  const t = await getTranslations('CityOperators')
  const rule = ticketRule(from, to, city)
  const joint = jointLines(operators, city)
  const lines = chooserLines(to.slug, city, joint)
  // What the other operator says about it. For the main one's ticket the answer alone, to keep the prices on the first
  // screen: "not valid" on a few lines. Not valid in most vehicles of the city deserves the reason
  const note = rule?.validity === 'invalid' && city.primary === from.slug ? null : rule?.note
  return (
    <OperatorLink
      operator={to.slug}
      to={columnId(to.slug)}
      className="group flex items-center gap-3 px-4 py-2.5 hover:bg-highlight focus-visible:-outline-offset-3 focus-visible:shadow-none sm:gap-4 sm:px-6 @max-[13rem]:flex-wrap"
    >
      <Logo operator={to} className="size-11 text-sm sm:size-14 sm:text-base" />
      <span className="grid min-w-0 flex-1 gap-0.5 leading-snug @max-[13rem]:basis-full">
        <strong className="leading-snug sm:text-lg">
          {t.rich(lines === null ? 'runsToo' : lines === 'others' ? 'othersOf' : 'linesOf', {
            count: lines?.length ?? 0,
            operator: to.displayName,
            lines: () => (Array.isArray(lines) ? <LineBadges lines={lines} /> : null),
            // Looks like a link on a phone, where there is no room for the arrow
            name: (chunks) => <span className="underline underline-offset-4">{chunks}</span>,
          })}
        </strong>
        {/* A partial rule is told by its note: "partly valid" alone helps nobody */}
        {(rule?.validity !== 'partial' || !note) && (
          <span>
            {t(rule ? `there.${rule.validity}` : 'unknownPair', { from: from.displayName })}
          </span>
        )}
        {note && <span>{note}</span>}
        {!note && joint.length > 0 && (
          <span>
            <LineBadges lines={joint} /> {t('joint')}
          </span>
        )}
      </span>
      <ArrowRightIcon
        aria-hidden="true"
        className="size-6 shrink-0 group-hover:translate-x-0.5 motion-safe:transition-transform max-sm:hidden"
      />
    </OperatorLink>
  )
}

// Side by side from md (two) or lg (three), to compare them. Below that, and with more operators, a list in which only the
// chosen one's answers are open (`closed`); a closed one shows its first prices
type Layout = { grid: string; column: string; closed: string; empty: string; only: string }
const layouts: Record<number, Layout> = {
  2: {
    grid: 'md:grid-cols-2',
    column: 'md:row-span-5 md:grid-rows-subgrid',
    closed: 'max-md:not-group-data-chosen/operator:hidden',
    empty: 'max-md:hidden',
    only: 'md:hidden',
  },
  3: {
    grid: 'lg:grid-cols-3',
    column: 'lg:row-span-5 lg:grid-rows-subgrid',
    closed: 'max-lg:not-group-data-chosen/operator:hidden',
    empty: 'max-lg:hidden',
    only: 'lg:hidden',
  },
}
const list: Layout = {
  grid: '',
  column: '',
  closed: 'not-group-data-chosen/operator:hidden',
  empty: 'hidden',
  only: '',
}

// Without a main operator nobody comes first: whose ticket the trip needs, whose vehicle it is (logo, lines), and the
// same answers for each of them, none marked before the reader chooses one
async function EqualOperators({ city, operators, pageOf }: Props) {
  const t = await getTranslations('CityOperators')
  const layout = layouts[operators.length] ?? list
  const joint = jointLines(operators, city)
  const cell = 'flex flex-col bg-card px-4 sm:px-6'

  const columns = await Promise.all(
    operators.map(async (operator) => ({
      operator,
      parts: await quickAnswerParts(operator, { suffix: anchorSuffix(operator.slug, city) }),
    })),
  )

  return (
    <>
      <div className="relative isolate overflow-hidden bg-highlight px-4 py-3 sm:px-6 sm:py-5">
        <TicketArt className="w-[min(240px,60%)]" />
        <CityName>{city.name}</CityName>
        <div className="mt-1 grid max-w-[68ch] grid-cols-[auto_minmax(0,1fr)] gap-x-2 sm:text-lg">
          <TicketIcon aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
          <Exchange city={city} operators={operators} />
        </div>
      </div>

      <div className="border-t-2 px-4 pt-2 pb-1.5 sm:px-6">
        <p id={chooserId} className="text-lg leading-snug font-bold">
          {t('chooser')}
        </p>
        {joint.length > 0 && (
          <p className="leading-snug">
            <LineBadges lines={joint} /> {t('joint')}
          </p>
        )}
      </div>
      <div
        role="group"
        aria-labelledby={chooserId}
        className={cn('grid grid-cols-1 gap-0.5 border-t-2 bg-foreground', layout.grid)}
      >
        {columns.map(({ operator, parts: { tickets, payment, validation } }) => (
          <OperatorColumn
            key={operator.slug}
            operator={operator.slug}
            id={columnId(operator.slug)}
            tabIndex={-1}
            aria-labelledby={`${columnId(operator.slug)}-title`}
            className={cn('group/operator grid grid-cols-1 gap-0.5', layout.column, anchorTarget)}
          >
            {/* With very large text the logo stands above the name, so that no name is cut */}
            <div className="@container bg-card">
              <OperatorLink
                operator={operator.slug}
                to={columnId(operator.slug)}
                className="group flex h-full items-center gap-3 px-4 py-2.5 hover:bg-highlight focus-visible:-outline-offset-3 focus-visible:shadow-none aria-[current]:bg-primary aria-[current]:text-primary-foreground sm:gap-4 sm:px-6 sm:py-4 @max-[13rem]:flex-wrap"
              >
                <Logo operator={operator} />
                <span className="grid min-w-0 flex-1 gap-0.5 @max-[13rem]:basis-full">
                  <h2
                    id={`${columnId(operator.slug)}-title`}
                    className="text-lg leading-tight font-extrabold sm:text-2xl"
                  >
                    {operator.displayName}
                  </h2>
                  <Lines operator={operator} city={city} operators={operators} />
                  <span className={cn('group-aria-[current]:hidden', layout.only)}>
                    <FirstPrices operator={operator} />
                  </span>
                </span>
                <span aria-hidden="true" className="shrink-0 @max-[13rem]:hidden">
                  <ArrowDownIcon className="size-6 group-aria-[current]:hidden" />
                  <CircleCheckIcon className="hidden size-6 group-aria-[current]:block" />
                </span>
              </OperatorLink>
            </div>
            {/* An operator without one of the parts keeps the empty cell, so the rows of the columns stay level */}
            {[tickets, payment, validation].map((part, i) => (
              <div
                key={i}
                data-answers=""
                className={cn(
                  cell,
                  layout.closed,
                  part ? 'pt-3.5 pb-1 sm:pt-5 sm:pb-2' : layout.empty,
                )}
              >
                {part}
              </div>
            ))}
            <div data-answers="" className={cn(cell, layout.closed, 'gap-4 py-4')}>
              <Facts operator={operator} city={city} pageOf={pageOf} />
            </div>
          </OperatorColumn>
        ))}
      </div>
    </>
  )
}

// Is a ticket of one good with the other? The rule for the trip where there is one, else what the data says of each pair
async function Exchange({ city, operators }: Pick<Props, 'city' | 'operators'>) {
  const t = await getTranslations('CityOperators')
  const { mutual, separate, known, unknown } = ticketExchange(operators, city)
  if (mutual)
    return (
      <p className="leading-snug">
        <strong>{mutual.note ? t('whoseTicket') : t(`mutual.${mutual.validity}`)}</strong>{' '}
        {mutual.note}
      </p>
    )
  return (
    <div className="grid gap-1 leading-snug">
      <p>
        <strong>{t(separate ? 'separate' : 'ownTickets')}</strong> {t('checkVehicle')}
      </p>
      {!separate &&
        known.map(({ from, to, validity, note }) => (
          <p key={`${from.slug} ${to.slug}`}>
            {t(validity, { from: from.displayName, to: to.displayName })} {note}
          </p>
        ))}
      {unknown && <p>{t('unknown')}</p>}
    </div>
  )
}

// The first prices of an operator whose answers are closed: nobody has to open one to see that the other has prices too
async function FirstPrices({ operator }: { operator: OperatorView }) {
  const format = await getFormatter()
  return quickTickets(operator.tickets).tickets.map(({ name, priceNormal }, index) => (
    <React.Fragment key={index}>
      {' '}
      <span className="mr-3 inline-block">
        {name}{' '}
        <strong className="whitespace-nowrap tabular-nums">
          {format.number(priceNormal!, { style: 'currency', currency: operator.currency })}
        </strong>
      </span>
    </React.Fragment>
  ))
}

async function Lines({
  operator,
  city,
  operators,
}: Pick<Props, 'city' | 'operators'> & { operator: OperatorView }) {
  const t = await getTranslations('CityOperators')
  const lines = chooserLines(operator.slug, city, jointLines(operators, city))
  if (!lines) return null
  return (
    <span className="flex flex-wrap items-center gap-1">
      <span>{t('lines')}</span>{' '}
      {lines === 'others' ? <strong>{t('otherLines')}</strong> : <LineBadges lines={lines} />}
    </span>
  )
}

async function Logo({ operator, className }: { operator: OperatorView; className?: string }) {
  const t = await getTranslations('OperatorHeader')
  return (
    <OperatorLogo
      logo={operator.logo}
      fallback={operator.shortName || initials(operator.name)}
      label={t('logoAlt', { operator: operator.name })}
      className={cn('size-12 text-base sm:size-16 sm:text-xl', className)}
      padding="p-1 sm:p-1.5"
    />
  )
}

// The company itself, after the answers
async function Facts({
  operator,
  city,
  pageOf,
}: Pick<Props, 'city' | 'pageOf'> & { operator: OperatorView }) {
  const t = await getTranslations('CityOperators')
  const lines = city.lines[operator.slug] ?? []
  return (
    <>
      <p className="text-muted-foreground">{operator.name}</p>
      <OperatorFacts
        operator={operator}
        column={{
          lines:
            lines.length > LINES_IN_CHOOSER
              ? { label: t('linesHere'), value: lines.join(', ') }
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
    </>
  )
}
