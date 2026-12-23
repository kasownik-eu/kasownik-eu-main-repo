import { describe, expect, it } from 'vitest'

import {
  chooserLines,
  LINES_IN_CHOOSER,
  relatedInCity,
  sharedAreas,
  ticketExchange,
} from '@/components/city/cityOperators'
import type { OperatorView, RelatedView } from '@/content'

const city = (id: string) => ({ id }) as OperatorView['cities'][number]
const operator = (slug: string, cities: string[], related: unknown[] = []) =>
  ({ slug, displayName: slug, cities: cities.map(city), related }) as unknown as OperatorView
const row = (to: OperatorView, ticketValidity: string, relation = 'sharedArea') =>
  ({ operator: to, relation, ticketValidity, note: null, coverage: null }) as RelatedView

const a = operator('a', ['katowice', 'gliwice'])
const b = operator('b', ['katowice', 'jaworzno'])
const c = operator('c', ['katowice'])
const katowice = { slug: 'katowice' }
const withRows = (base: OperatorView, ...related: RelatedView[]) => ({ ...base, related })

describe('tickets of the operators of one city', () => {
  it('are separate only when that is known for every pair in both directions', () => {
    const both = ticketExchange(
      [withRows(a, row(b, 'invalid')), withRows(b, row(a, 'invalid'))],
      katowice,
    )
    expect(both).toMatchObject({ separate: true, unknown: false })

    const oneWay = ticketExchange([withRows(a, row(b, 'invalid')), b], katowice)
    expect(oneWay).toMatchObject({ separate: false, unknown: true })
    expect(oneWay.known).toHaveLength(1)

    const third = ticketExchange(
      [withRows(a, row(b, 'invalid')), withRows(b, row(a, 'invalid')), c],
      katowice,
    )
    expect(third).toMatchObject({ separate: false, unknown: true })
  })

  it('are not separate when one of them is valid with another', () => {
    const exchange = ticketExchange(
      [withRows(a, row(b, 'partial')), withRows(b, row(a, 'invalid'))],
      katowice,
    )
    expect(exchange).toMatchObject({ separate: false, unknown: false })
    expect(exchange.known.map(({ from, to, validity }) => [from.slug, to.slug, validity])).toEqual([
      ['a', 'b', 'partial'],
      ['b', 'a', 'invalid'],
    ])
  })

  it('follow the rule of the city where it has its own, and state a mutual rule once', () => {
    const rule = (to: OperatorView, note: string | null) => ({
      ...row(to, 'invalid'),
      cities: [{ city: 'sopot', ticketValidity: 'partial' as const, note }],
    })
    const pair = [withRows(a, rule(b, 'singles')), withRows(b, rule(a, 'singles'))]
    expect(ticketExchange(pair, { slug: 'sopot' })).toMatchObject({
      separate: false,
      mutual: { validity: 'partial', note: 'singles' },
    })
    expect(ticketExchange(pair, { slug: 'katowice' })).toMatchObject({
      separate: true,
      mutual: null,
    })
    const different = [withRows(a, rule(b, 'singles')), withRows(b, rule(a, 'periods'))]
    expect(ticketExchange(different, { slug: 'sopot' }).mutual).toBeNull()
  })

  it('are unknown without any entry: never "not valid"', () => {
    expect(ticketExchange([a, b], katowice)).toEqual({
      separate: false,
      known: [],
      unknown: true,
      mutual: null,
    })
  })
})

describe('whose line it is', () => {
  const lines = (list: Record<string, string[]>) => ({ operators: ['a', 'b', 'c'], lines: list })
  const long = Array.from({ length: LINES_IN_CHOOSER + 1 }, (_, i) => String(i))

  it('is the operator’s own list when it is short', () => {
    expect(chooserLines('a', lines({ a: ['1', '2'] }))).toEqual(['1', '2'])
  })

  it('is "the others" only when every other operator has a complete list', () => {
    expect(chooserLines('a', lines({ b: ['1'], c: long }))).toBe('others')
    expect(chooserLines('a', lines({ a: long, b: ['1'], c: ['2'] }))).toBe('others')
    expect(chooserLines('a', lines({ b: ['1'] }))).toBeNull()
    expect(chooserLines('a', lines({ a: long }))).toBeNull()
  })
})

describe('related operators on a city page', () => {
  const rows = [row(b, 'invalid'), row(c, 'valid', 'regional')]

  it('leave out those the header shows', () => {
    expect(relatedInCity(rows, { id: 'katowice', operators: ['a', 'b', 'c'] })).toEqual([])
  })

  it('leave out one that shares the area in another city', () => {
    const shown = relatedInCity(rows, { id: 'gliwice', operators: ['a'] })
    expect(shown.map(({ operator: { slug } }) => slug)).toEqual(['c'])
  })
})

describe('an operator’s own page', () => {
  const named = (slug: string) => ({ slug, displayName: slug.toUpperCase() })
  const page = (related: RelatedView[], sharedCities: OperatorView['sharedCities']) => ({
    slug: 'a',
    related,
    cities: ['katowice', 'gliwice', 'sopot'].map((slug) => ({ ...city(slug), slug })),
    sharedCities,
  })
  const summary = (operators: ReturnType<typeof sharedAreas>) =>
    operators.map(({ name, validity, cities }) => [name, validity, cities.map(({ slug }) => slug)])

  it('says in which cities others run, and what its ticket is worth in their vehicles there', () => {
    const rule = {
      ...row(b, 'invalid'),
      cities: [{ city: 'sopot', ticketValidity: 'partial' as const, note: null }],
    }
    const shared = [named('a'), named('b')]
    expect(
      summary(sharedAreas(page([rule], { katowice: shared, gliwice: shared, sopot: shared }))),
    ).toEqual([
      ['B', 'invalid', ['katowice', 'gliwice']],
      ['B', 'partial', ['sopot']],
    ])
  })

  it('says nothing without a shared city, and "not checked" without an entry', () => {
    expect(sharedAreas(page([row(b, 'invalid')], {}))).toEqual([])
    expect(summary(sharedAreas(page([], { katowice: [named('b'), named('a')] })))).toEqual([
      ['B', null, ['katowice']],
    ])
  })
})
