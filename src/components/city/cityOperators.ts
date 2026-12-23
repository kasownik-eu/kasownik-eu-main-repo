import type { CityView, OperatorView, RelatedView } from '@/content'
import type { ticketValidities } from '@/content/enums'

// A city several operators run in: what its page and its Markdown twin say about them together. Pure, no texts

// Whether a ticket of `from` is valid with `to`, from the `related` entry of `from` (operator.json)
export type Exchange = {
  from: OperatorView
  to: OperatorView
  validity: (typeof ticketValidities)[number]
  note: string | null
}

export type TicketExchange = {
  // No ticket of any of them is valid with any other: checked for every pair, in both directions
  separate: boolean
  known: Exchange[]
  // Two operators with the same rule both ways, stated once; null for more operators, different rules or none
  mutual: { validity: 'valid' | 'partial'; note: string | null } | null
  // Some pair has no entry. It means "we have not checked", never "not valid"
  unknown: boolean
}

export const ticketExchange = (
  operators: OperatorView[],
  // Its own rule, if there is one, replaces the general one
  city: Pick<CityView, 'slug'>,
): TicketExchange => {
  const pairs = operators.flatMap((from) =>
    operators.filter((to) => to.slug !== from.slug).map((to) => ({ from, to })),
  )
  const known = pairs.flatMap(({ from, to }) => {
    const row = from.related.find(({ operator }) => operator.slug === to.slug)
    if (!row) return []
    const { ticketValidity, note } = row.cities?.find((rule) => rule.city === city.slug) ?? row
    return [{ from, to, validity: ticketValidity, note: note ?? null }]
  })
  const unknown = known.length < pairs.length
  const [there, back] = known
  const same =
    operators.length === 2 &&
    !unknown &&
    there.validity === back.validity &&
    there.note === back.note
  return {
    known,
    unknown,
    mutual:
      same && there.validity !== 'invalid' ? { validity: there.validity, note: there.note } : null,
    separate: !unknown && known.every(({ validity }) => validity === 'invalid'),
  }
}

// `related` is written once per operator, but a city page shows only what concerns the city: not the operators its
// header already shows, and not one that shares the operator's area somewhere else (GZM meets PKM Jaworzno in Katowice,
// not in Gliwice)
export const relatedInCity = (
  related: RelatedView[],
  city: Pick<CityView, 'id' | 'operators'>,
): RelatedView[] =>
  related.filter(
    ({ operator, relation }) =>
      !city.operators.includes(operator.slug) &&
      !(
        relation === 'sharedArea' &&
        operator.cities.length > 0 &&
        !operator.cities.some(({ id }) => id === city.id)
      ),
  )
