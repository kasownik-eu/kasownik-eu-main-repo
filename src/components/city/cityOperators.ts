import type { CityRef, CityView, OperatorView, RelatedView } from '@/content'
import type { ticketValidities } from '@/content/enums'

// A city several operators run in: what its page and its Markdown twin say about them together. Pure, no texts.
//
// There are two kinds of such cities, and the data says which (`primary` in cities.json):
// - with a main operator (Katowice): the page is that operator's, like in a city of one, and each other operator is one
//   line of its header (otherOperators);
// - without one (Sopot): nobody comes first, the traveller has to be told whose ticket the trip needs, and choose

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
  const own = row.cities?.find((rule) => rule.city === city)
  const { ticketValidity, note } = own ?? row
  return { validity: ticketValidity, note: note ?? null, jointLines: own?.jointLines ?? [] }
}

// What a ticket of one operator is worth in the vehicles of another one in this city; null: not checked
export const ticketRule = (from: OperatorView, to: OperatorView, city: Pick<CityView, 'slug'>) =>
  ruleIn(from, to.slug, city.slug)

// The lines of the city that take a ticket of any of its operators, whoever runs them: only what every entry says
export const jointLines = (
  operators: Pick<OperatorView, 'slug' | 'related'>[],
  city: Pick<CityView, 'slug'>,
): string[] => {
  const lists = operators.flatMap((from) =>
    operators
      .filter((to) => to.slug !== from.slug)
      .map((to) => ruleIn(from, to.slug, city.slug)?.jointLines ?? []),
  )
  const [first = [], ...others] = lists
  return first.filter((line) => others.every((list) => list.includes(line)))
}

// Whether the operators of a city share its page. Not in a city with a main one
export const sharesPage = (city: Pick<CityView, 'operators' | 'primary'>): boolean =>
  city.operators.length > 1 && !city.primary

export type OtherOperator = {
  operator: OperatorView
  // Its own lines there, without those that take a ticket of either
  lines: string[] | null
  // What a ticket of the main operator is worth there; null: not checked, and that is said
  validity: Exchange['validity'] | null
  note: string | null
  joint: string[]
}

// The operators of a city besides its main one, which comes first in the list
export const otherOperators = (
  operators: OperatorView[],
  city: Pick<CityView, 'slug' | 'lines'>,
): OtherOperator[] => {
  const [main, ...others] = operators
  return others.map((operator) => {
    const rule = ticketRule(main, operator, city)
    const joint = jointLines([main, operator], city)
    const lines = city.lines[operator.slug]?.filter((line) => !joint.includes(line)) ?? []
    return {
      operator,
      lines: lines.length ? lines : null,
      validity: rule?.validity ?? null,
      note: rule?.note ?? null,
      joint,
    }
  })
}

// The message (`CityOperators.other`) that names the operator and its lines
export const otherLabel = (lines: string[] | null) =>
  !lines ? 'none' : lines.length === 1 ? 'one' : 'many'

export const ticketExchange = (
  operators: OperatorView[],
  city: Pick<CityView, 'slug'>,
): TicketExchange => {
  const pairs = operators.flatMap((from) =>
    operators.filter((to) => to.slug !== from.slug).map((to) => ({ from, to })),
  )
  const known = pairs.flatMap(({ from, to }) => {
    const rule = ruleIn(from, to.slug, city.slug)
    return rule ? [{ from, to, validity: rule.validity, note: rule.note }] : []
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

// More lines than this would push the prices off the first screen of a phone: they go to the operator's facts
export const LINES_IN_CHOOSER = 8

// What the chooser says about an operator's lines, because the number on the front is all a traveller sees of a vehicle:
// - its own list, when it is short,
// - 'others' when every other operator of the city has a complete list: a number that is on none of them is this one's,
// - null: we do not know, and nothing is said.
// Without the `joint` ones (jointLines()): either ticket is good there, so they stand apart
export const chooserLines = (
  operator: string,
  city: Pick<CityView, 'operators' | 'lines'>,
  joint: string[] = [],
): string[] | 'others' | null => {
  const own = city.lines[operator]?.filter((line) => !joint.includes(line))
  if (own && own.length <= LINES_IN_CHOOSER) return own.length ? own : null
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

export type SharedArea = {
  // The other operator
  name: string
  // Of this operator's ticket in the other one's vehicles; null: not checked
  validity: Exchange['validity'] | null
  cities: {
    city: CityRef
    // The other one's lines there: a list, all but those, or null when the data does not tell
    lines: string[] | { except: string[] } | null
  }[]
  // Lines where a ticket of either is valid, in any of these cities
  joint: string[]
}

// For an operator's own page: with whom it shares cities, which vehicles there are the other one's, and what its ticket
// is worth in them
export const sharedAreas = (
  operator: Pick<OperatorView, 'slug' | 'related' | 'cities' | 'sharedCities'>,
): SharedArea[] => {
  const areas = new Map<string, SharedArea>()
  for (const city of operator.cities) {
    const shared = operator.sharedCities[city.id]
    for (const other of shared?.operators ?? []) {
      if (other.slug === operator.slug) continue
      const rule = ruleIn(operator, other.slug, city.slug)
      const validity = rule?.validity ?? null
      const joint = rule?.jointLines ?? []
      const operators = shared.operators.map(({ slug }) => slug)
      const lines = chooserLines(other.slug, { operators, lines: shared.lines }, joint)
      const key = `${other.slug} ${validity}`
      const area = areas.get(key) ?? { name: other.displayName, validity, cities: [], joint: [] }
      area.cities.push({
        city,
        lines:
          lines === 'others'
            ? {
                // With the joint ones: they are not the other one's either
                except: operators
                  .filter((slug) => slug !== other.slug)
                  .flatMap((slug) => shared.lines[slug]),
              }
            : lines,
      })
      area.joint = [...new Set([...area.joint, ...joint])]
      areas.set(key, area)
    }
  }
  return [...areas.values()]
}
