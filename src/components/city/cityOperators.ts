import type { CityRef, CityView, OperatorView, RelatedView } from '@/content'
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

// The rule for a ticket of an operator in the vehicles of another one, in one city: the city's own rule, if there is one,
// replaces the general one. null: not checked
const ruleIn = (from: Pick<OperatorView, 'related'>, to: string, city: string) => {
  const row = from.related.find(({ operator }) => operator.slug === to)
  if (!row) return null
  const { ticketValidity, note } = row.cities?.find((rule) => rule.city === city) ?? row
  return { validity: ticketValidity, note: note ?? null }
}

export const ticketExchange = (
  operators: OperatorView[],
  city: Pick<CityView, 'slug'>,
): TicketExchange => {
  const pairs = operators.flatMap((from) =>
    operators.filter((to) => to.slug !== from.slug).map((to) => ({ from, to })),
  )
  const known = pairs.flatMap(({ from, to }) => {
    const rule = ruleIn(from, to.slug, city.slug)
    return rule ? [{ from, to, ...rule }] : []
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

export type SharedArea = {
  // The other operator
  name: string
  // Of this operator's ticket in the other one's vehicles; null: not checked
  validity: Exchange['validity'] | null
  cities: CityRef[]
}

// For an operator's own page: with whom it shares cities, and what its ticket is worth in the other one's vehicles there
export const sharedAreas = (
  operator: Pick<OperatorView, 'slug' | 'related' | 'cities' | 'sharedCities'>,
): SharedArea[] => {
  const areas = new Map<string, SharedArea>()
  for (const city of operator.cities)
    for (const other of operator.sharedCities[city.id] ?? []) {
      if (other.slug === operator.slug) continue
      const validity = ruleIn(operator, other.slug, city.slug)?.validity ?? null
      const key = `${other.slug} ${validity}`
      const area = areas.get(key) ?? { name: other.displayName, validity, cities: [] }
      area.cities.push(city)
      areas.set(key, area)
    }
  return [...areas.values()]
}

// More lines than this would push the prices off the first screen of a phone: they go to the operator's facts
export const LINES_IN_CHOOSER = 8

// What the chooser says about an operator's lines, because the number on the front is all a traveller sees of a vehicle:
// - its own list, when it is short,
// - 'others' when every other operator of the city has a complete list: a number that is on none of them is this one's,
// - null: we do not know, and nothing is said
export const chooserLines = (
  operator: string,
  city: Pick<CityView, 'operators' | 'lines'>,
): string[] | 'others' | null => {
  const own = city.lines[operator]
  if (own && own.length <= LINES_IN_CHOOSER) return own
  return city.operators.every((slug) => slug === operator || city.lines[slug]) ? 'others' : null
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
