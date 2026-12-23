import { describe, expect, it } from 'vitest'

import { slotParts } from '@/blocks/resolve'
import type { Template } from '@/blocks/schema'
import type { PageContext } from '@/blocks/types'
import {
  chooserLines,
  LINES_IN_CHOOSER,
  relatedInCity,
  sharedAreas,
  ticketExchange,
} from '@/components/city/cityOperators'
import { anchorOf, anchorSuffix, sameStop } from '@/components/city/sections'
import type { CityView, OperatorView, RelatedView } from '@/content'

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

describe('the page of a city several operators run in', () => {
  const template = {
    main: [
      { type: 'operatorHeader' },
      { type: 'operatorBlocks' },
      { type: 'tickets' },
      { type: 'notice', text: { pl: 'Strona' } },
      { type: 'zones' },
    ],
  } as Template
  const own = { type: 'notice', text: { pl: 'Tylko B' } }
  const view = (slug: string, blocks: unknown[] = []) => ({ ...operator(slug, []), blocks })
  const [first, second, third] = [view('a'), view('b', [own]), view('c')]
  const ctx = {
    page: 'city',
    locale: 'pl',
    city: { slug: 'katowice', operators: ['a', 'b', 'c'] },
    operator: first,
    sameCity: [second, third],
  } as unknown as PageContext<'city'>

  it('has the sections of every operator, and the blocks of the page itself once', () => {
    const parts = slotParts(template, 'main', ctx)
    expect(
      parts.map((part) =>
        part.operators
          ? part.operators.map(({ operator: slug, blocks }) => [slug, ...blocks.map((b) => b.type)])
          : part.blocks.map((b) => b.type),
      ),
    ).toEqual([
      ['operatorHeader'],
      [
        ['a', 'tickets'],
        ['b', 'notice', 'tickets'], // its own blocks stay with it
        ['c', 'tickets'],
      ],
      ['notice'],
      [
        ['a', 'zones'],
        ['b', 'zones'],
        ['c', 'zones'],
      ],
    ])
  })

  it('gives each part its own operator and the others to switch to', () => {
    const [, part] = slotParts(template, 'main', ctx)
    expect(
      part.operators!.map((own) => [
        own.ctx.operator.slug,
        ...own.ctx.sameCity.map(({ slug }) => slug),
      ]),
    ).toEqual([
      ['a', 'b', 'c'],
      ['b', 'a', 'c'],
      ['c', 'a', 'b'],
    ])
  })

  it('keeps the plain anchors for the first operator and adds the slug for the others', () => {
    const anchors = (slug: string, shared?: Pick<CityView, 'operators'>) =>
      anchorOf('tickets', anchorSuffix(slug, shared))
    expect(anchors('a', ctx.city)).toBe('tickets')
    expect(anchors('b', ctx.city)).toBe('tickets-b')
    expect(anchors('b')).toBe('tickets') // on its own page
  })

  it('switches to the section being read, or to the start of an operator that lacks it', () => {
    const b = {
      slug: 'b',
      stops: [
        { id: 'purchase-b', section: 'purchase' as const, label: '' },
        { id: 'tickets-b', section: 'tickets' as const, label: '' },
      ],
    }
    expect(sameStop('tickets', b)).toBe('tickets-b')
    expect(sameStop('zones', b)).toBe('purchase-b')
    expect(sameStop(undefined, b)).toBe('operator-b')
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
