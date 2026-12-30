import { ArrowDownIcon, ClockIcon, InfoIcon, MapPinIcon } from 'lucide-react'
import { getFormatter, getTranslations } from 'next-intl/server'
import React from 'react'

import { StubNotches } from '@/components/site/decor'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import type { LuggageView, TicketMediaView, TicketView } from '@/content'
import { cn } from '@/lib/utils'

import { JumpLink } from './JumpLink'
import { ModeBadges } from './ModeBadges'
import { anchorTarget, Section, type SectionOwner } from './Section'
import { anchorOf } from './sections'
import {
  groupTickets,
  stubId,
  type TicketGroup,
  type TicketRow,
  type TicketRun,
  type TicketSection,
} from './ticketGroups'
import { TicketValidation } from './TicketValidation'
import { validationOptions } from './validationOptions'

type Props = {
  tickets: TicketView[]
  // How a ride is started with each form of ticket; a ticket lists the forms it comes in
  media: TicketMediaView[]
  luggage: LuggageView[]
  rulesNote?: string | null
  rulesUrl?: string | null
  // The operator's list of who may travel reduced or free; without it the regulations have to do
  concessionsUrl?: string | null
  currency: string
  owner?: SectionOwner
  // anchorSuffix() of the operator
  suffix?: string
}

// Fixed tab order: single, short, long, luggage, other (a tab with nothing to list is hidden)
const tabOrder = ['single', 'short', 'long', 'luggage', 'other'] as const

// Below lg the instruction comes after the prices: a card with more tickets than this links down to it from its top
const longCard = 6

const fieldLabel = 'text-[0.8125rem] text-muted-foreground'
const ticketCard =
  '@container gap-0 overflow-visible py-0 text-base shadow-[3px_3px_0_0_var(--foreground)]'
// Name and prices: two columns on phones (the reduced price under the standard one), three from md. The price columns fit
// "PLN 3,249.00"
const rowGrid =
  'grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 px-4 sm:px-5 md:grid-cols-[minmax(0,1fr)_7.75rem_7.75rem] @max-[13rem]:grid-cols-1'
const priceText =
  'text-xl leading-tight font-extrabold tracking-tight whitespace-nowrap tabular-nums'

export async function TicketTabs({
  tickets,
  media,
  luggage,
  rulesNote,
  rulesUrl,
  concessionsUrl,
  currency,
  owner,
  suffix,
}: Props) {
  const entitledUrl = concessionsUrl || rulesUrl
  const t = await getTranslations('TicketTabs')
  const tCommon = await getTranslations('Common')
  const format = await getFormatter()

  const price = (value: number) => format.number(value, { style: 'currency', currency })
  const fee = (row: LuggageView) => row.feeText || (row.fee ? price(row.fee) : t('free'))

  // A tab is shown only when it has something to list
  const tabs = tabOrder.filter((id) =>
    id === 'luggage' ? luggage.length > 0 : tickets.some((ticket) => ticket.category === id),
  )

  const validationLabels = {
    heading: t('validation.heading'),
    group: t('validation.group'),
    showSteps: t('validation.showSteps'),
    hideSteps: t('validation.hideSteps'),
    popupTitle: t('validation.popupTitle'),
    have: t('validation.have'),
    close: t('validation.close'),
  }
  // A price the data does not have is left out, never drawn as a dash: "Reduced —" reads as "no reduced fare", which we
  // do not know. A ticket priced per stop has its price in the note
  const prices = ({ priceNormal, priceReduced, notes }: TicketView) =>
    priceNormal == null && priceReduced == null ? (
      <p className="max-w-28 text-right text-sm font-semibold md:col-span-2 md:col-start-2 md:max-w-none">
        {notes ? t('priceInNote') : t('priceUnknown')}
      </p>
    ) : (
      <dl className="text-right md:contents @max-[13rem]:mt-1 @max-[13rem]:text-left">
        {priceNormal != null && (
          <div className="md:col-start-2">
            <dt className="sr-only">{t('columns.normal')}</dt>
            <dd className={priceText}>{price(priceNormal)}</dd>
          </div>
        )}
        {priceReduced != null && (
          <div className="md:col-start-3">
            {/* The only price of its row keeps its label: it must not pass for the standard one */}
            <dt className={cn(fieldLabel, 'inline', priceNormal != null && 'md:sr-only')}>
              {t('columns.reduced')}{' '}
            </dt>
            <dd
              className={cn(
                'inline font-semibold whitespace-nowrap tabular-nums md:text-xl md:leading-tight',
                priceNormal == null && 'max-md:block max-md:text-xl max-md:font-extrabold',
              )}
            >
              {price(priceReduced)}
            </dd>
          </div>
        )}
      </dl>
    )

  const noteText = 'border-l-4 border-primary pl-3 text-sm'
  const ticketRow = (row: TicketRow, index: number, Name: 'h3' | 'h4', note: string | null) => {
    const { ticket } = row
    return (
      <li
        key={index}
        data-ticket=""
        className={cn(rowGrid, 'border-line-soft py-3.5 not-last:border-b')}
      >
        <div className="min-w-0">
          <Name className="text-[1.0625rem] leading-snug font-bold text-pretty wrap-anywhere">
            {ticket.name}
          </Name>
          {(ticket.validity || row.scope) && (
            <p className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-sm text-muted-foreground">
              {ticket.validity && (
                <span className="inline-flex items-baseline gap-1.5">
                  <ClockIcon aria-hidden="true" className="size-3.5 shrink-0 self-center" />
                  <span>
                    <span className="sr-only">{t('columns.validity')}: </span>
                    <span data-validity="">{ticket.validity}</span>
                  </span>
                </span>
              )}
              {row.scope && (
                <span className="inline-flex items-baseline gap-1.5">
                  <MapPinIcon aria-hidden="true" className="size-3.5 shrink-0 translate-y-0.5" />
                  <span>
                    <span className="sr-only">{t('columns.scope')}: </span>
                    {row.scope}
                  </span>
                </span>
              )}
            </p>
          )}
          {row.modes && (
            <div className="mt-2">
              <ModeBadges modes={row.modes} />
            </div>
          )}
        </div>
        {prices(ticket)}
        {row.whereToBuy && (
          <p className="col-span-full mt-1.5 max-w-[68ch] text-sm text-muted-foreground md:col-span-1">
            {t('whereToBuy', { where: row.whereToBuy })}
          </p>
        )}
        {note && (
          <p data-note="" className={cn(noteText, 'col-span-full mt-2 max-w-[68ch]')}>
            {note}
          </p>
        )}
      </li>
    )
  }

  // A note shared by a run of tickets stands above them; the yellow line shows where the run ends
  const ticketRun = (
    { note, rows }: TicketRun,
    index: number,
    Name: 'h3' | 'h4',
    whole: boolean,
  ) =>
    note && rows.length > 1 ? (
      <li
        key={index}
        data-run=""
        className={cn('not-last:border-b not-last:border-line-soft', !whole && 'flex')}
      >
        {!whole && <span aria-hidden="true" className="w-1 shrink-0 bg-primary" />}
        <div className="min-w-0 flex-1">
          <p
            className={cn('border-b border-line-soft px-4 py-3 text-sm sm:px-5', !whole && 'pl-3')}
          >
            <span className="block max-w-[68ch]">
              <strong>{t('noteFor', { count: rows.length })}</strong>{' '}
              <span data-note="">{note}</span>
            </span>
          </p>
          <ul>{rows.map((row, i) => ticketRow(row, i, Name, null))}</ul>
        </div>
      </li>
    ) : (
      rows.map((row, i) => ticketRow(row, i, Name, note))
    )

  const ticketSection = ({ scope, runs }: TicketSection, index: number) => (
    <div key={index} className={cn(index > 0 && 'border-t-2')}>
      {scope && (
        <h3 className="flex items-center gap-2 bg-muted px-4 py-2.5 font-bold sm:px-5">
          <MapPinIcon aria-hidden="true" className="size-4 shrink-0" />
          {scope}
        </h3>
      )}
      <ul>{runs.map((run, i) => ticketRun(run, i, scope ? 'h4' : 'h3', runs.length === 1))}</ul>
    </div>
  )

  // What all tickets of a card have in common, under its rows
  const groupFacts = ({ scope, modes, whereToBuy, whereToBuyVaries }: TicketGroup) =>
    (scope || modes || whereToBuy) && (
      <dl className="mt-auto flex flex-wrap gap-x-8 gap-y-3 border-t-2 px-4 py-3.5 text-sm sm:px-5">
        {scope && (
          <div>
            <dt className={fieldLabel}>{t('columns.scope')}</dt>
            <dd className="mt-0.5 font-medium">{scope}</dd>
          </div>
        )}
        {modes && (
          <div>
            <dt className={fieldLabel}>{t('columns.modes')}</dt>
            <dd className="mt-1">
              <ModeBadges modes={modes} />
            </dd>
          </div>
        )}
        {whereToBuy && (
          <div className="min-w-0 flex-[1_1_16rem]">
            <dt className={fieldLabel}>
              {t(whereToBuyVaries ? 'whereToBuyMostly' : 'columns.whereToBuy')}
            </dt>
            <dd className="mt-0.5 font-medium">{whereToBuy}</dd>
          </div>
        )}
      </dl>
    )

  // Side panel of the step-by-step popup: the ticket the steps are for, or the list of them
  const popupSummary = ({ tickets: members, whereToBuy, whereToBuyVaries }: TicketGroup) => {
    const cost = ({ priceNormal, priceReduced }: TicketView) =>
      priceNormal != null
        ? price(priceNormal)
        : priceReduced != null && `${t('columns.reduced')} ${price(priceReduced)}`
    const where = whereToBuy && (
      <p className="border-t-2 border-foreground pt-3 text-sm font-medium">
        {t(whereToBuyVaries ? 'whereToBuyMostly' : 'columns.whereToBuy')}: {whereToBuy}
      </p>
    )
    if (members.length > 1)
      return (
        <div className="grid min-h-0 gap-3">
          <p className="font-bold">{t('validation.appliesTo')}</p>
          <ul
            tabIndex={0}
            aria-label={t('validation.appliesTo')}
            className="grid max-h-[45vh] overflow-y-auto border-t-2 border-foreground"
          >
            {members.map((ticket, index) => (
              <li
                key={index}
                className="flex items-baseline justify-between gap-3 border-foreground/30 py-2 not-last:border-b"
              >
                <span className="min-w-0 font-medium">{ticket.name}</span>
                <span className="font-bold whitespace-nowrap tabular-nums">{cost(ticket)}</span>
              </li>
            ))}
          </ul>
          {where}
        </div>
      )

    const [ticket] = members
    return (
      <div className="grid gap-4">
        <div>
          {ticket.validity && (
            <Badge className="h-auto gap-1.5 rounded-full border-2 border-border bg-highlight px-2.5 py-0.5 text-[0.8125rem] font-bold whitespace-normal text-foreground">
              <ClockIcon aria-hidden="true" />
              {ticket.validity}
            </Badge>
          )}
          {ticket.scope && <p className="mt-2 font-semibold">{ticket.scope}</p>}
        </div>
        <dl className="grid gap-3.5">
          {(
            [
              ['normal', ticket.priceNormal],
              ['reduced', ticket.priceReduced],
            ] as const
          ).map(
            ([key, value]) =>
              value != null && (
                <div key={key}>
                  <dt className="text-[0.8125rem] font-semibold">{t(`columns.${key}`)}</dt>
                  <dd className="text-4xl leading-tight font-extrabold tracking-tight tabular-nums">
                    {price(value)}
                  </dd>
                </div>
              ),
          )}
        </dl>
        <ModeBadges modes={ticket.transportModes} />
        {where}
      </div>
    )
  }

  // A card is a strip of tickets with one stub: the prices, and next to them (below on phones) how to validate them all
  const ticketPanel = (rows: TicketView[], category: TicketView['category']) => (
    <div className="grid grid-cols-1 gap-6">
      {groupTickets(rows).map((group, index) => {
        const options = validationOptions(group.tickets[0], media, (type) => t(`media.${type}`))
        const count = group.tickets.length
        const stub = anchorOf(stubId(category, index), suffix)
        return (
          <Card
            key={index}
            className={cn(ticketCard, options.length > 0 && 'lg:grid lg:grid-cols-[1fr_22rem]')}
          >
            {/* Clips the grey headings to the card's round corners (`clip`, not `hidden`: the column names are sticky) */}
            <div className="flex min-w-0 flex-col overflow-clip rounded-t-xl lg:rounded-tr-none lg:rounded-bl-xl">
              {options.length > 0 && count > longCard && (
                <JumpLink
                  to={stub}
                  className="flex min-h-11 items-center gap-1.5 border-b-2 bg-highlight px-4 font-semibold underline underline-offset-4 focus-visible:-outline-offset-3 focus-visible:shadow-none sm:px-5 lg:hidden"
                >
                  {t('validation.popupTitle')}
                  <ArrowDownIcon aria-hidden="true" className="size-4" />
                </JumpLink>
              )}
              <div
                aria-hidden="true"
                className={cn(
                  rowGrid,
                  'sticky top-13.5 z-10 hidden border-b-2 bg-card py-2 md:grid',
                  fieldLabel,
                )}
              >
                <span>{t('columns.ticket')}</span>
                <span className="text-right">{t('columns.normal')}</span>
                <span className="text-right">{t('columns.reduced')}</span>
              </div>
              {group.sections.map(ticketSection)}
              {groupFacts(group)}
            </div>
            {options.length > 0 && (
              <div
                id={stub}
                tabIndex={-1}
                className={cn(
                  'relative rounded-b-xl border-t-2 border-dashed bg-highlight lg:rounded-l-none lg:rounded-r-xl lg:border-t-0 lg:border-l-2',
                  anchorTarget,
                )}
              >
                <StubNotches />
                <TicketValidation
                  title={count > 1 ? t('validation.groupTitle', { count }) : group.tickets[0].name}
                  ofGroup={count > 1}
                  options={options}
                  labels={validationLabels}
                  summary={popupSummary(group)}
                />
              </div>
            )}
          </Card>
        )
      })}
    </div>
  )

  const luggagePanel = (
    <Card className={ticketCard}>
      <ul>
        {luggage.map((row, index) => (
          <li
            key={index}
            className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-2 border-line-soft px-4 py-4 not-last:border-b sm:px-5"
          >
            <div className="min-w-0">
              <h3 className="text-[1.0625rem] leading-snug font-bold">{row.item}</h3>
              {row.note && <p className="mt-0.5 text-sm text-muted-foreground">{row.note}</p>}
            </div>
            <p className={cn(priceText, 'max-w-36 text-right whitespace-normal sm:max-w-60')}>
              <span className="sr-only">{t('columns.fee')}: </span>
              {fee(row)}
            </p>
            {(row.conditions || row.whereToBuy || !!row.transportModes?.length) && (
              <div className="col-span-full grid max-w-[72ch] gap-2 text-[0.9375rem]">
                {row.conditions && <p>{row.conditions}</p>}
                {row.whereToBuy && (
                  <p className="text-sm text-muted-foreground">
                    {t('whereToBuy', { where: row.whereToBuy })}
                  </p>
                )}
                <ModeBadges modes={row.transportModes} />
              </div>
            )}
          </li>
        ))}
      </ul>
    </Card>
  )

  return (
    <Section id={anchorOf('tickets', suffix)} title={t('title')} lead={t('lead')} owner={owner}>
      {tabs.length === 0 ? (
        <p className="text-muted-foreground">{t('empty')}</p>
      ) : (
        <Tabs defaultValue={tabs[0]} className="gap-5">
          {tickets.some((ticket) => ticket.priceReduced != null) && (
            <p className="-mt-2 max-w-[68ch]">
              {t('reducedHint')}{' '}
              {entitledUrl &&
                t.rich(concessionsUrl ? 'reducedList' : 'reducedCheck', {
                  link: (chunks) => (
                    <a
                      href={entitledUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold underline underline-offset-3"
                    >
                      {chunks}
                      <span className="sr-only"> {tCommon('opensInNewTab')}</span>
                    </a>
                  ),
                })}
            </p>
          )}
          <TabsList
            aria-label={t('tabsLabel')}
            className="h-auto w-full flex-wrap justify-start gap-2 rounded-2xl p-2 group-data-horizontal/tabs:h-auto sm:w-fit"
          >
            {tabs.map((id) => (
              <TabsTrigger
                key={id}
                value={id}
                className="min-h-11 flex-none rounded-[10px] border-foreground bg-background px-4 text-[0.9375rem] font-semibold whitespace-normal group-data-[variant=default]/tabs-list:data-active:shadow-[2px_2px_0_0_var(--foreground)]"
              >
                {t(`tabs.${id}`)}
              </TabsTrigger>
            ))}
          </TabsList>

          {/* keepMounted: the prices of every tab are in the HTML, not only the first tab's */}
          {tabs.map((id) => (
            <TabsContent
              key={id}
              value={id}
              data-category={id}
              tabIndex={0}
              keepMounted
              className="text-base"
            >
              <p className="mb-4 text-muted-foreground">{t(`intro.${id}`)}</p>
              {id === 'luggage'
                ? luggagePanel
                : ticketPanel(
                    tickets.filter((ticket) => ticket.category === id),
                    id,
                  )}
            </TabsContent>
          ))}
        </Tabs>
      )}

      {(rulesNote || rulesUrl) && (
        <Alert role="note" className="mt-6 px-4 py-3">
          <InfoIcon aria-hidden="true" />
          <AlertTitle>{t('rules')}</AlertTitle>
          <AlertDescription>
            {rulesNote}{' '}
            {rulesUrl && (
              <a href={rulesUrl} target="_blank" rel="noopener noreferrer">
                {t('rulesLink')}
                <span className="sr-only"> {tCommon('opensInNewTab')}</span>
              </a>
            )}
          </AlertDescription>
        </Alert>
      )}
    </Section>
  )
}
