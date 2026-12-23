import type { TicketView } from '@/content'
import type { TransportMode } from '@/content/enums'

// Turns a tab's flat list of tickets into the cards of the price list. Pure and without texts of its own: it only
// moves what the data says, and never reads meaning out of a name or a validity (both are free text).
//
// - Tickets validated in exactly the same way share a card, so "how to validate" is said once and not 26 times.
// - What every ticket of a card has in common (scope, where to buy, modes) is said once for the card.
// - A long card is split by scope, when that makes real groups and not one heading per ticket.
// - A note shared by a whole section is said once above it; one shared by some of its tickets becomes a numbered
//   footnote; one ticket's own note stays with the ticket (some carry prices or say who may buy it).

export type TicketRow = {
  ticket: TicketView
  // Set only when the card or section heading does not already say it
  scope: string | null
  whereToBuy: string | null
  modes: TransportMode[] | null
  note: string | null
  // Number of the section's footnote, from 1
  footnote: number | null
}

export type TicketSection = {
  // Heading of the section; null when the card is one list
  scope: string | null
  // Applies to every ticket of the section
  note: string | null
  rows: TicketRow[]
  footnotes: string[]
}

export type TicketGroup = {
  tickets: TicketView[]
  // Common to the whole card; null when its tickets differ (then each row says its own) or say nothing
  scope: string | null
  whereToBuy: string | null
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

const modesOf = (ticket: TicketView) =>
  ticket.transportModes?.length ? ticket.transportModes : null

const sectionOf = (
  tickets: TicketView[],
  scope: string | null,
  group: Pick<TicketGroup, 'scope' | 'whereToBuy' | 'modes'>,
): TicketSection => {
  const note = tickets.length > 1 ? common(tickets, (ticket) => ticket.notes) : null
  const uses = new Map<string, number>()
  for (const { notes } of tickets) if (notes) uses.set(notes, (uses.get(notes) ?? 0) + 1)
  const footnotes = note ? [] : [...uses].filter(([, count]) => count > 1).map(([text]) => text)

  return {
    scope,
    note,
    footnotes,
    rows: tickets.map((ticket) => {
      const footnote = ticket.notes ? footnotes.indexOf(ticket.notes) + 1 : 0
      return {
        ticket,
        scope: (scope ?? group.scope) ? null : (ticket.scope ?? null),
        whereToBuy: group.whereToBuy ? null : (ticket.whereToBuy ?? null),
        modes: group.modes ? null : modesOf(ticket),
        note: note || footnote ? null : (ticket.notes ?? null),
        footnote: footnote || null,
      }
    }),
  }
}

export const groupTickets = (tickets: TicketView[]): TicketGroup[] =>
  groupBy(tickets, (ticket) => JSON.stringify([ticket.validation, ticket.media ?? []])).map(
    (members) => {
      const group = {
        scope: common(members, (ticket) => ticket.scope),
        whereToBuy: common(members, (ticket) => ticket.whereToBuy),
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
