import type { TicketView } from '@/content'
import type { TransportMode } from '@/content/enums'

// Turns a tab's flat list of tickets into the cards of the price list. Pure and without texts of its own: it only
// moves what the data says, and never reads meaning out of a name or a validity (both are free text).
//
// - Tickets validated in exactly the same way share a card, so "how to validate" is said once and not 26 times.
// - What every ticket of a card has in common (scope, where to buy, modes) is said once for the card.
// - A long card is split by scope, when that makes real groups and not one heading per ticket.
// - A note is always next to its tickets, because many say who may buy them: consecutive tickets with the same note form
//   a run with the note above it. Never a footnote: under a long list it is screens away from the price.

export type TicketRow = {
  ticket: TicketView
  // Set only when the card or section heading does not already say it
  scope: string | null
  whereToBuy: string | null
  modes: TransportMode[] | null
}

// Consecutive tickets with the same note (or with none)
export type TicketRun = { note: string | null; rows: TicketRow[] }

export type TicketSection = {
  // Heading of the section; null when the card is one list
  scope: string | null
  runs: TicketRun[]
}

export type TicketGroup = {
  tickets: TicketView[]
  // Common to the whole card; null when its tickets differ (then each row says its own) or say nothing
  scope: string | null
  whereToBuy: string | null
  // `whereToBuy` holds for most tickets only: the others say their own on the row
  whereToBuyVaries: boolean
  modes: TransportMode[] | null
  sections: TicketSection[]
}

const SPLIT_FROM = 6 // tickets in a card
const MIN_PER_SCOPE = 2 // on average

const groupBy = <T>(items: T[], keyOf: (item: T) => string): T[][] => {
  const groups = new Map<string, T[]>()
  for (const item of items) {
    const key = keyOf(item)
    const group = groups.get(key)
    if (group) group.push(item)
    else groups.set(key, [item])
  }
  return [...groups.values()]
}

// The value all tickets share, or null
const common = <T>(
  tickets: TicketView[],
  valueOf: (ticket: TicketView) => T | null | undefined,
) => {
  const first = valueOf(tickets[0]) ?? null
  const key = JSON.stringify(first)
  return tickets.every((ticket) => JSON.stringify(valueOf(ticket) ?? null) === key) ? first : null
}

// Where most of the tickets are sold, or null. One odd ticket must not make twenty rows repeat the same line, but a
// ticket that says nothing must not inherit a place either, so all of them have to name one
const mostlySoldAt = (tickets: TicketView[]) => {
  const [largest] = groupBy(tickets, (ticket) => ticket.whereToBuy ?? '').sort(
    (a, b) => b.length - a.length,
  )
  return tickets.every((ticket) => ticket.whereToBuy) && largest.length > tickets.length / 2
    ? (largest[0].whereToBuy ?? null)
    : null
}

const modesOf = (ticket: TicketView) =>
  ticket.transportModes?.length ? ticket.transportModes : null

const sectionOf = (
  tickets: TicketView[],
  scope: string | null,
  group: Pick<TicketGroup, 'scope' | 'whereToBuy' | 'modes'>,
): TicketSection => {
  const runs: TicketRun[] = []
  for (const ticket of tickets) {
    const row = {
      ticket,
      scope: (scope ?? group.scope) ? null : (ticket.scope ?? null),
      whereToBuy: ticket.whereToBuy === group.whereToBuy ? null : (ticket.whereToBuy ?? null),
      modes: group.modes ? null : modesOf(ticket),
    }
    const note = ticket.notes ?? null
    const last = runs.at(-1)
    if (last?.note === note) last.rows.push(row)
    else runs.push({ note, rows: [row] })
  }
  return { scope, runs }
}

export const groupTickets = (tickets: TicketView[]): TicketGroup[] =>
  groupBy(tickets, (ticket) => JSON.stringify([ticket.validation, ticket.media ?? []])).map(
    (members) => {
      const whereToBuy = mostlySoldAt(members)
      const group = {
        scope: common(members, (ticket) => ticket.scope),
        whereToBuy,
        whereToBuyVaries:
          whereToBuy !== null && members.some((ticket) => ticket.whereToBuy !== whereToBuy),
        modes: common(members, modesOf),
      }
      const byScope = groupBy(members, (ticket) => ticket.scope ?? '')
      const split =
        byScope.length > 1 &&
        members.length >= SPLIT_FROM &&
        members.length / byScope.length >= MIN_PER_SCOPE

      return {
        tickets: members,
        ...group,
        sections: split
          ? byScope.map((rows) => sectionOf(rows, rows[0].scope ?? null, group))
          : [sectionOf(members, null, group)],
      }
    },
  )

// Anchor of a card's "how to validate"
export const stubId = (category: TicketView['category'], index: number) =>
  `validate-${category}-${index + 1}`

// "Reduced" says nothing about how much. Said as "half price" only when it is that for every single ticket
export const reducedIsHalf = (tickets: TicketView[]) => {
  const priced = tickets.filter(
    ({ category, priceNormal }) => category === 'single' && priceNormal != null,
  )
  return (
    priced.length > 0 &&
    priced.every(
      ({ priceNormal, priceReduced }) =>
        priceReduced != null && Math.abs(priceReduced * 2 - priceNormal!) < 0.005,
    )
  )
}

const QUICK = 3

// The first tickets of the price list, for the summary at the top of the page: single rides whose price is one number.
// `note` is set when they all share it; otherwise each ticket shows its own
export const quickTickets = (tickets: TicketView[]) => {
  const first = groupTickets(tickets.filter(({ category }) => category === 'single'))
    .flatMap((group) => group.tickets)
    .filter(({ priceNormal }) => priceNormal != null)
    .slice(0, QUICK)
  return { tickets: first, note: first.length > 1 ? common(first, ({ notes }) => notes) : null }
}
