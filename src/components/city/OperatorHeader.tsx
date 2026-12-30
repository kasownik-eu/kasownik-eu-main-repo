import { ArrowRightIcon, ExternalLinkIcon, PhoneIcon, TriangleAlertIcon } from 'lucide-react'
import { getFormatter, getTranslations } from 'next-intl/server'
import React from 'react'

import { Button } from '@/components/ui/button'
import { TicketArt } from '@/components/site/decor'
import { Card } from '@/components/ui/card'
import type { OperatorView } from '@/content'
import { operatorHref } from '@/i18n/hrefs'
import { Link } from '@/i18n/navigation'
import { cn } from '@/lib/utils'

import { otherLabel, type OtherOperator, sharedAreas } from './cityOperators'
import { initials } from './format'
import { JumpLink } from './JumpLink'
import { ModeBadges } from './ModeBadges'
import { OperatorLogo } from './OperatorLogo'
import { QuickAnswer } from './QuickAnswer'

type Props = {
  operator: OperatorView
  // City page: the city the page is about
  city?: string
  // City page: the other operators that run there
  others?: OtherOperator[]
}

// One plain line per operator, on purpose without a logo or prices: the page is the main operator's, and this only keeps
// a passenger of the other from buying the wrong ticket
async function OtherOperators({ main, others }: { main: OperatorView; others: OtherOperator[] }) {
  const t = await getTranslations('CityOperators')
  const rule = ({ operator, validity, note, joint }: OtherOperator) => {
    if (validity === null) return t('unknown')
    if (note) return note
    const names = { from: main.displayName, to: operator.displayName }
    const worth = validity === 'valid' ? t('other.valid', names) : t('partial', names)
    return joint.length ? `${worth} ${t('inCity.joint', { lines: joint.join(', ') })}` : worth
  }
  return (
    <ul data-others="" className="col-span-full grid gap-1 text-sm sm:col-start-2 sm:text-base">
      {others.map((other) => (
        <li key={other.operator.slug} className="max-w-[68ch]">
          <Link
            href={operatorHref(other.operator.params)}
            className="inline-block py-1 underline underline-offset-4"
          >
            {t(`other.${otherLabel(other.lines)}`, {
              lines: other.lines?.join(', ') ?? '',
              operator: other.operator.displayName,
            })}
            {other.validity === 'invalid' && `, ${t('other.separate')}`}
            <ArrowRightIcon aria-hidden="true" className="ml-1.5 inline size-4" />
          </Link>
          {other.validity !== 'invalid' && <p className="text-muted-foreground">{rule(other)}</p>}
        </li>
      ))}
    </ul>
  )
}

// Who it is in one line, then the answers (QuickAnswer); the facts and the company itself come last
export async function OperatorHeader({ operator, city, others = [] }: Props) {
  const t = await getTranslations('OperatorHeader')
  const { logo, name, displayName } = operator
  // The name people use; the legal name stays under it
  const names = [...new Set(city ? [displayName, name] : [name])].filter(
    (value) => city || value !== displayName,
  )

  return (
    <Card className="@container gap-0 py-0">
      <div className="relative isolate grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 overflow-hidden bg-highlight p-4 sm:gap-x-6 sm:px-6 @max-[13rem]:grid-cols-1">
        <TicketArt className="w-[min(240px,60%)]" />
        <OperatorLogo
          logo={logo}
          fallback={operator.shortName || initials(operator.name)}
          label={t('logoAlt', { operator: operator.name })}
          className="size-16 text-xl sm:size-20 sm:text-2xl"
          padding="p-2 sm:p-3"
        />

        <div className="min-w-0 self-center">
          {!city && operator.label && (
            <p className="text-sm text-muted-foreground">{operator.label}</p>
          )}
          <h1 className="text-2xl leading-tight font-extrabold tracking-tight text-balance hyphens-auto sm:text-4xl">
            {city ?? displayName}
          </h1>
          {names.length > 0 && (
            <p className="mt-0.5 text-sm text-pretty text-muted-foreground sm:text-base">
              {names.join(' · ')}
            </p>
          )}
        </div>
        {others.length > 0 && <OtherOperators main={operator} others={others} />}
      </div>

      {!city && <SharedAreas operator={operator} />}

      <QuickAnswer operator={operator} />

      <OperatorFacts operator={operator} />

      {(operator.description || operator.websiteUrl || operator.timetableUrl) && (
        <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4 border-t-2 p-4 sm:px-6 sm:py-5">
          {operator.description && (
            <p className="max-w-[68ch] flex-[1_1_24rem] text-muted-foreground">
              {operator.description}
            </p>
          )}
          <OperatorLinks operator={operator} />
        </div>
      )}
    </Card>
  )
}

// On the operator's own page: what its ticket is worth in the vehicles of another company, and which vehicles those are,
// city by city. Before the prices, because they are the prices of the wrong ticket for whoever boards one of them
async function SharedAreas({ operator }: { operator: OperatorView }) {
  const areas = sharedAreas(operator)
  if (!areas.length) return null
  const t = await getTranslations('CityOperators')
  return areas.map(({ name, validity, cities, joint }) => (
    <div
      key={`${name} ${validity}`}
      className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 border-t-2 px-4 py-2.5 text-base leading-snug sm:px-6"
    >
      <TriangleAlertIcon aria-hidden="true" className="mt-0.5 size-5" />
      <div>
        <p>
          <strong>
            {validity
              ? t(validity, { from: operator.displayName, to: name })
              : `${t('alsoRuns', { operator: name })}.`}
          </strong>{' '}
          {!validity && `${t('unknownPair', { from: operator.displayName })} `}
          {cities.some(({ lines }) => lines) && t('inCity.lead', { operator: name })}
        </p>
        <ul className="mt-0.5">
          {cities.map(({ city, lines }) => (
            <li key={city.id}>
              <span className="font-semibold">{city.name}</span>
              {lines &&
                `: ${Array.isArray(lines) ? lines.join(', ') : t('inCity.except', { lines: lines.except.join(', ') })}`}
            </li>
          ))}
        </ul>
        {joint.length > 0 && <p>{t('inCity.joint', { lines: joint.join(', ') })}</p>}
        {validity === 'partial' && (
          <JumpLink
            to="related"
            className="mt-0.5 inline-flex items-center gap-1 font-semibold underline underline-offset-4"
          >
            {t('whenValid')}
            <ArrowRightIcon aria-hidden="true" className="size-4 shrink-0" />
          </JumpLink>
        )}
      </div>
    </div>
  ))
}

type FactsProps = {
  operator: OperatorView
  // Inside a column of the city header (CityOperatorsHeader): no cells of its own, and the modes are named as
  // those of the whole network (a tram of the operator does not mean a tram in this city).
  // `lines`: what the header has no room for there
  column?: { lines: { label: string; value: string } | null }
}

export async function OperatorFacts({ operator, column }: FactsProps) {
  const t = await getTranslations('OperatorHeader')
  const format = await getFormatter()
  // `enabled: false` is a fact (one fare area); no zone data at all only means we have not described the zones
  const zones =
    operator.zoneCount ??
    (operator.zones?.enabled
      ? operator.zones.items.length
      : t(operator.zones ? 'zonesSingle' : 'zonesUnknown'))

  const modes = {
    label: t(column ? 'factNetworkModes' : 'factModes'),
    value: operator.transportModes?.length ? <ModeBadges modes={operator.transportModes} /> : null,
    wide: true,
  }
  const lines = column?.lines ? { ...column.lines, wide: true } : null
  const facts: { label: string; value: React.ReactNode; wide?: boolean }[] = [
    ...(lines ? [lines] : []),
    // The help card of the page is the first operator's: without this a passenger of another one rings the wrong company
    ...(column && operator.hotline
      ? [
          {
            label: t('factHotline', { operator: operator.displayName }),
            value: <PhoneLink number={operator.hotline} />,
            wide: true,
          },
        ]
      : []),
    modes,
    { label: t('factZones'), value: zones },
    {
      label: t('factVerified'),
      value: operator.verifiedAt
        ? format.dateTime(new Date(operator.verifiedAt), { dateStyle: 'medium' })
        : null,
    },
  ]

  return (
    <dl
      aria-label={t('facts')}
      className={cn(
        // Two columns on a phone (34%: never three, or the third cell of the row stays empty), one when the text is very large
        'grid grid-cols-[repeat(auto-fit,minmax(min(100%,max(7rem,34%)),1fr))]',
        column ? 'gap-x-6 gap-y-3' : 'gap-px border-t-2 bg-border lg:grid-cols-3',
      )}
    >
      {facts.map((fact) => (
        <div
          key={fact.label}
          className={cn(
            !column && 'bg-card px-4 py-3 sm:px-6 sm:py-4',
            fact.wide && (column ? 'col-span-full' : 'max-lg:col-span-full'),
          )}
        >
          <dt className="text-sm font-medium text-muted-foreground">{fact.label}</dt>
          <dd className="mt-1 font-semibold">{fact.value ?? t('unknown')}</dd>
        </div>
      ))}
    </dl>
  )
}

export const PhoneLink = ({ number }: { number: string }) => (
  <a
    href={`tel:${number.replace(/\s+/g, '')}`}
    className="inline-flex min-h-11 items-center gap-2 text-xl font-bold underline underline-offset-4"
  >
    <PhoneIcon aria-hidden="true" className="size-5" />
    {number}
  </a>
)

export async function OperatorLinks({ operator }: { operator: OperatorView }) {
  const t = await getTranslations('OperatorHeader')
  const tCommon = await getTranslations('Common')
  const links = [
    { href: operator.websiteUrl, label: t('officialWebsite') },
    { href: operator.timetableUrl, label: t('timetables') },
  ].filter((link) => link.href)

  if (!links.length) return null
  return (
    <div className="flex flex-wrap gap-3 max-sm:w-full">
      {links.map((link) => (
        <Button
          key={link.label}
          variant="outline"
          size="lg"
          className="max-sm:flex-1 max-sm:gap-1.5 max-sm:px-2 max-sm:text-sm"
          nativeButton={false}
          render={<a href={link.href!} target="_blank" rel="noopener noreferrer" />}
        >
          {link.label}
          <ExternalLinkIcon data-icon="inline-end" aria-hidden="true" />
          <span className="sr-only"> {tCommon('opensInNewTab')}</span>
        </Button>
      ))}
    </div>
  )
}
