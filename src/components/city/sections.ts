import type { SectionId } from '@/blocks/schema'
import type { OperatorView } from '@/content'

// Which sections have something to show for this operator, for the jump navigation: it must not link to a section whose
// component renders nothing. Mirrors those components (ZoneInfo, ServedCities, RelatedOperators, the help card of
// PurchaseMethods); `npm run check:seo` fails on a link to an anchor that is not on the page

export const hasContact = (operator: OperatorView) =>
  Boolean(operator.hotline || operator.servicePoint)

type PageParts = {
  operator: OperatorView
  // Operators listed as "in this city" (city pages)
  sameCity?: readonly unknown[]
}

export const isShown = (id: SectionId, { operator, sameCity = [] }: PageParts): boolean => {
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
      return operator.related.length + sameCity.length > 0
  }
}
