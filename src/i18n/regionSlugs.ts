import type { Locale } from './routing'

// next-intl translates the fixed parts of a URL only, so the country and voivodeship values are translated here.
// City and operator slugs are the same in every language. Client-safe: the language switcher gets the table.

type Slugs = Record<Locale, string>
export type RegionSlugs = { country: Slugs[]; voivodeship: Slugs[] }

// Route params of a page in `from`, as the same page has them in `to`; null if a value is no slug of `from`
export const translateParams = <P extends object>(
  params: P,
  table: RegionSlugs,
  from: Locale,
  to: Locale,
): P | null => {
  const result: Record<string, unknown> = { ...(params as Record<string, unknown>) }
  for (const key of ['country', 'voivodeship'] as const) {
    if (result[key] === undefined) continue
    const entry = table[key].find((slugs) => slugs[from] === result[key])
    if (!entry) return null
    result[key] = entry[to]
  }
  return result as P
}
