import { describe, expect, it } from 'vitest'

import {
  getCity,
  getCityParams,
  getOperator,
  getOperatorParams,
  type OperatorView,
} from '@/content'
import { cityMarkdown, llmsTxt, operatorMarkdown, type Context, type Linker } from '@/llm/markdown'

const links: Linker = {
  city: ({ params }) => ({
    html: `https://x/${params.city}/`,
    md: `https://x/${params.city}/index.html.md`,
  }),
  operator: ({ params }) => ({
    html: `https://x/op/${params.slug}/`,
    md: `https://x/op/${params.slug}/index.html.md`,
  }),
}
const ctx = (locale: 'pl' | 'en'): Context => ({ locale, links })

const operators = (locale: 'pl' | 'en') =>
  getOperatorParams(locale).map((params) => getOperator(params.slug, locale, params.country)!)

// The cheapest way to see every code path: render every real operator and city in both languages
describe('Markdown twins of the pages', () => {
  for (const locale of ['pl', 'en'] as const) {
    it(`render every operator in ${locale} without holes`, () => {
      for (const operator of operators(locale)) {
        const md = operatorMarkdown(operator, ctx(locale))
        expect(md.startsWith(`# ${operator.displayName}`)).toBe(true)
        expect(md).toContain('| ---')
        // A hole in the data or a placeholder nobody filled in
        expect(md).not.toMatch(/undefined|\[object|NaN|<[a-zA-Z]+>/)
        // A table row keeps its cells: the number of unescaped pipes is the same in the header and every row
        for (const block of md.split(/\n\n/).filter((part) => part.startsWith('| '))) {
          const counts = new Set(
            block.split('\n').map((line) => line.replace(/\\\|/g, '').split('|').length),
          )
          expect(counts.size).toBe(1)
        }
      }
    })

    it(`render every city in ${locale} with its main operator's content`, () => {
      for (const params of getCityParams(locale)) {
        const city = getCity(params, locale)!
        const list = city.operators.map((slug) => getOperator(slug, locale)!)
        const md = cityMarkdown(city, list, ctx(locale))
        expect(md.startsWith(`# ${city.name}`)).toBe(true)
        expect(md).toContain(`(${locale === 'pl' ? 'Główny przewoźnik' : 'Main operator'})`)
        expect(md).toContain(list[0].displayName)
      }
    })
  }

  it('says that sample data is made up', () => {
    const operator: OperatorView = { ...operators('en')[0], sampleData: true }
    expect(operatorMarkdown(operator, ctx('en'))).toContain('sample data')
  })

  it('describes each zone diagram in words', () => {
    const base = operators('en').find((operator) => operator.zones?.enabled)
    if (!base) return
    const zones = base.zones as Extract<NonNullable<OperatorView['zones']>, { enabled: true }>
    const render = (diagram: typeof zones.diagram) =>
      operatorMarkdown({ ...base, zones: { ...zones, diagram } }, ctx('en'))
    const names = zones.items.map((item) => item.name)

    expect(render({ type: 'rings' })).toContain(names[0])
    expect(
      render({
        type: 'line',
        hub: 'Hub',
        lines: [
          {
            name: 'Line 1',
            stops: [
              { name: 'Stop A', zone: 1 },
              { name: 'Stop B', zone: [1, 0] },
            ],
          },
        ],
      }),
    ).toContain(`Hub (centre) → Stop A (${names[1]}) → Stop B (${names[1]} / ${names[0]})`)
    expect(
      render({
        type: 'cluster',
        places: zones.items.map((_, zone) => ({ name: `Place ${zone}`, zone })),
      }),
    ).toContain(`**${names[0]}**: Place 0`)
  })
})

describe('llms.txt', () => {
  it('tells agents how to read the site, before the link sections', () => {
    const page = { html: 'https://x/', md: 'https://x/index.html.md' }
    const both = { pl: [], en: [] }
    const text = llmsTxt({
      home: { pl: page, en: page },
      lists: { pl: { cities: page, operators: page }, en: { cities: page, operators: page } },
      full: { pl: 'https://x/pl/llms-full.txt', en: 'https://x/en/llms-full.txt' },
      sitemap: 'https://x/sitemap.xml',
      cities: both,
      operators: both,
    })
    for (const needle of [
      'For AI agents',
      'Dla agentów AI',
      'Accept: text/markdown',
      'index.html.md',
    ]) {
      expect(text).toContain(needle)
    }
    expect(text.indexOf('For AI agents')).toBeLessThan(text.indexOf('\n## '))
  })
})
