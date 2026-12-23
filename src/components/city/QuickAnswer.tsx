import { ArrowRightIcon } from 'lucide-react'
import { getFormatter, getTranslations } from 'next-intl/server'
import Link from 'next/link'
import React from 'react'

import type { OperatorView, TicketView } from '@/content'
import { cn } from '@/lib/utils'

import { JumpLink } from './JumpLink'
import { groupTickets, quickTickets, stubId } from './ticketGroups'
import { validationOptions, validationSummary } from './validationOptions'

type Props = { operator: OperatorView }

const heading = 'text-[0.8125rem] font-bold tracking-wider uppercase'
const more =
  'mt-auto inline-flex min-h-11 items-center gap-1.5 self-start font-semibold underline underline-offset-4'

type MoreProps = {
  // Anchor of the section, on this page or on `page`
  to: string
  page?: string
  children: React.ReactNode
}

function More({ to, page, children }: MoreProps) {
  const content = (
    <>
      {children}
      <ArrowRightIcon aria-hidden="true" className="size-4 shrink-0" />
    </>
  )
  return page ? (
    <Link href={`${page}#${to}`} className={more}>
      {content}
    </Link>
  ) : (
    <JumpLink to={to} className={more}>
      {content}
    </JumpLink>
  )
}

// What a traveller at the stop needs, before anything about the company: a few prices, how to pay, how to validate,
// each with a link to the whole section. The tickets are simply the first ones of the price list: never call them the
// cheapest or the best, the data does not say that
export async function QuickAnswer({ operator }: Props) {
  const { tickets, payment, validation } = await quickAnswerParts(operator)
  const parts = [tickets, payment, validation].filter(Boolean)

  if (!parts.length) return null
  return (
    <div
      className={cn(
        'grid gap-0.5 border-t-2 bg-foreground',
        parts.length === 3 && 'md:grid-cols-2 lg:grid-cols-3',
        parts.length === 2 && 'md:grid-cols-2',
      )}
    >
      {parts.map((part, index) => (
        <div
          key={index}
          className={cn(
            'flex flex-col bg-card px-4 pt-3.5 pb-1 sm:px-6 sm:pt-5 sm:pb-2',
            parts.length === 3 && index === 2 && 'md:max-lg:col-span-2',
          )}
        >
          {part}
        </div>
      ))}
    </div>
  )
}

// The three answers, each null when the data has nothing for it. With `column` they stand under the operator's own
// heading, next to the other operators of the city (CityOperatorsHeader); `page` is then the operator's page, when its
// full content is there and not on this one
export async function quickAnswerParts(operator: OperatorView, column?: { page?: string }) {
  const Heading = column ? 'h3' : 'h2'
  const page = column?.page
  const t = await getTranslations('QuickAnswer')
  const tTickets = await getTranslations('TicketTabs')
  const format = await getFormatter()

  const { tickets, note } = quickTickets(operator.tickets)
  const scopes = new Set(tickets.map((ticket) => ticket.scope))
  const single = operator.tickets.filter(({ category }) => category === 'single')
  const optionsOf = (ticket: TicketView) =>
    validationOptions(ticket, operator.ticketMedia, (type) => tTickets(`media.${type}`))
  const forms = validationSummary(single.flatMap(optionsOf))
  const firstStub = groupTickets(single).findIndex(
    ({ tickets: [ticket] }) => optionsOf(ticket).length,
  )

  return {
    tickets:
      tickets.length > 0 ? (
        <>
          <div className="flex flex-wrap items-baseline justify-between gap-x-4">
            <Heading className={heading}>{t('tickets')}</Heading>
            <p className="text-[0.8125rem] font-medium text-muted-foreground">{t('price')}</p>
          </div>
          <ul className="mt-1.5">
            {tickets.map((ticket, index) => (
              <li key={index} className="border-line-soft py-1.5 not-last:border-b">
                <p className="flex items-baseline justify-between gap-4">
                  <span className="min-w-0 leading-snug font-semibold text-pretty">
                    {ticket.name}
                  </span>
                  <span className="text-lg leading-tight font-extrabold whitespace-nowrap tabular-nums">
                    {format.number(ticket.priceNormal!, {
                      style: 'currency',
                      currency: operator.currency,
                    })}
                  </span>
                </p>
                {scopes.size > 1 && ticket.scope && (
                  <p className="text-sm text-muted-foreground">{ticket.scope}</p>
                )}
                {!note && ticket.notes && <p className="mt-0.5 text-sm">{ticket.notes}</p>}
              </li>
            ))}
          </ul>
          {note && <p className="mt-1 border-l-4 border-primary pl-3 text-sm">{note}</p>}
          <More to="tickets" page={page}>
            {t('allTickets', { count: operator.tickets.length })}
          </More>
        </>
      ) : null,
    payment: operator.paymentInfo ? (
      <>
        <Heading className={heading}>{t('payment')}</Heading>
        <p className="mt-1.5 text-pretty">{operator.paymentInfo}</p>
        <More to="purchase" page={page}>
          {t('howToBuy')}
        </More>
      </>
    ) : null,
    validation:
      forms.length > 0 ? (
        <>
          <Heading className={heading}>{t('validation')}</Heading>
          <dl className="mt-1.5 grid gap-1">
            {forms.map(({ label, action }, index) => (
              <div key={index}>
                <dt className="inline font-semibold">{label}: </dt>
                <dd className="inline">{action ?? t('depends')}</dd>
              </div>
            ))}
          </dl>
          <More to={stubId('single', firstStub)} page={page}>
            {t('howToValidate')}
          </More>
        </>
      ) : null,
  }
}
