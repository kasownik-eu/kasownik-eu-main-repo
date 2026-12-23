import type { SectionId } from '@/blocks/schema'
import type { OperatorView } from '@/content'

// Which sections have something to show for this operator, for the jump navigation: it must not link to a section whose
// component renders nothing. Mirrors those components (ZoneInfo, ServedCities, RelatedOperators, the help card of
// PurchaseMethods); `npm run check:seo` fails on a link to an anchor that is not on the page

export const hasContact = (operator: OperatorView) =>
  Boolean(operator.hotline || operator.servicePoint)

type PageParts = {
  operator: OperatorView
  // On a city page only those that concern the city (relatedInCity)
  related?: readonly unknown[]
}

export const isShown = (
  id: SectionId,
  { operator, related = operator.related }: PageParts,
): boolean => {
  switch (id) {
    case 'purchase':
    case 'tickets':
      return true // with nothing to list they say so
    case 'help':
      return hasContact(operator)
    case 'zones':
      return operator.zones?.enabled === true // without a description the section has only a sentence: not a stop
    case 'cities':
      return operator.cities.length > 0
    case 'related':
      return related.length > 0
  }
}

// The page of a city several operators run in has these sections once per operator. The first operator keeps the plain
// anchors (#tickets), as on a page with one operator, and the others add their slug (#tickets-pkm-jaworzno)
export const anchorOf = (id: string, suffix?: string) => (suffix ? `${id}-${suffix}` : id)

export const anchorSuffix = (operator: string, city?: { operators: string[] }) =>
  city && city.operators[0] !== operator ? operator : undefined

// The header of such a city (CityOperatorsHeader), and the operator's own part of it
export const OPERATORS_ID = 'operators'
export const columnId = (operator: string) => `operator-${operator}`

export type Stop = { id: string; section?: SectionId; label: string }

// Where the switch of the jump navigation leads: the section being read, but the other operator's. One that does not have
// it (no zones described) is shown from its first section, and above the sections from its short answers in the header
export const sameStop = (
  reading: SectionId | undefined,
  operator: { slug: string; stops: Stop[] },
): string =>
  reading
    ? (operator.stops.find(({ section }) => section === reading) ?? operator.stops[0]).id
    : columnId(operator.slug)

// The names of a city's operators for the switch of the jump navigation on a small screen. The full ones when two of the
// short ones could be mistaken for each other at a glance: the same ("ZTM", "ZTM") or one letter apart ("ZTM", "ZKM")
export const shortNames = (operators: Pick<OperatorView, 'shortName' | 'displayName'>[]) => {
  const short = operators.map(({ shortName, displayName }) => shortName || displayName)
  const alike = (a: string, b: string) =>
    a.length === b.length && [...a].filter((letter, i) => letter !== b[i]).length < 2
  return short.some((a, i) => short.slice(i + 1).some((b) => alike(a, b)))
    ? operators.map(({ displayName }) => displayName)
    : short
}
