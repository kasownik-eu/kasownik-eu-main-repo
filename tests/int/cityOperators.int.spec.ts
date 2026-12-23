import { describe, expect, it } from 'vitest'

import { relatedInCity, ticketExchange } from '@/components/city/cityOperators'
import type { OperatorView, RelatedView } from '@/content'

const city = (id: string) => ({ id }) as OperatorView['cities'][number]
const operator = (slug: string, cities: string[], related: unknown[] = []) =>
  ({ slug, displayName: slug, cities: cities.map(city), related }) as unknown as OperatorView
const row = (to: OperatorView, ticketValidity: string, relation = 'sharedArea') =>
  ({ operator: to, relation, ticketValidity, note: null, coverage: null }) as RelatedView

const a = operator('a', ['katowice', 'gliwice'])
const b = operator('b', ['katowice', 'jaworzno'])
const c = operator('c', ['katowice'])
const withRows = (base: OperatorView, ...related: RelatedView[]) => ({ ...base, related })

describe('tickets of the operators of one city', () => {
  it('are separate only when that is known for every pair in both directions', () => {
    const both = ticketExchange([withRows(a, row(b, 'invalid')), withRows(b, row(a, 'invalid'))])
    expect(both).toMatchObject({ separate: true, unknown: false })

    const oneWay = ticketExchange([withRows(a, row(b, 'invalid')), b])
    expect(oneWay).toMatchObject({ separate: false, unknown: true })
    expect(oneWay.known).toHaveLength(1)

    const third = ticketExchange([
      withRows(a, row(b, 'invalid')),
      withRows(b, row(a, 'invalid')),
      c,
    ])
    expect(third).toMatchObject({ separate: false, unknown: true })
  })

  it('are not separate when one of them is valid with another', () => {
    const exchange = ticketExchange([
      withRows(a, row(b, 'partial')),
      withRows(b, row(a, 'invalid')),
    ])
    expect(exchange).toMatchObject({ separate: false, unknown: false })
    expect(exchange.known.map(({ from, to, validity }) => [from.slug, to.slug, validity])).toEqual([
      ['a', 'b', 'partial'],
      ['b', 'a', 'invalid'],
    ])
  })

  it('are unknown without any entry: never "not valid"', () => {
    expect(ticketExchange([a, b])).toEqual({ separate: false, known: [], unknown: true })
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
