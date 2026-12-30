import { describe, expect, it } from 'vitest'

import en from '../../messages/en.json'
import pl from '../../messages/pl.json'

import {
  getCity,
  getCityParams,
  getOperator,
  getOperatorParams,
  type OperatorView,
} from '@/content'
import { quickTickets } from '@/components/city/ticketGroups'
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
const testStage = { pl: pl.TestStageNotice.text, en: en.TestStageNotice.text }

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
        expect(md).toContain(`> ${testStage[locale]}`)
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
        expect(md).toContain(`> ${testStage[locale]}`)
        // With several operators, only the one the data marks as primary is called the main one
        expect(md.includes(`(${locale === 'pl' ? 'Główny przewoźnik' : 'Main operator'})`)).toBe(
          list.length === 1 || city.primary !== null,
        )
        expect(md).not.toMatch(/undefined|\[object|NaN|\{\w+\}/)
        for (const operator of list) {
          expect(md).toContain(operator.displayName)
          const [first] = quickTickets(operator.tickets).tickets
          // Beside a main operator the others are only named: their prices are on their own pages
          if (!city.primary || city.primary === operator.slug) expect(md).toContain(first.name)
        }
      }
    })
  }

  it('says whose tickets are valid where, and which lines are whose, in a city of two operators', () => {
    const twin = (
      voivodeship: string,
      slug: string,
      edit = (operator: OperatorView): OperatorView => operator,
    ) => {
      const city = getCity({ country: 'polska', voivodeship, city: slug }, 'pl')!
      const list = city.operators.map((operator) => edit(getOperator(operator, 'pl')!))
      return cityMarkdown(city, list, ctx('pl'))
    }
    const katowice = twin('slaskie', 'katowice')
    expect(katowice).toMatch(/Linie A, E, J: \[PKM Jaworzno\]\(\S+\), osobny bilet/)
    expect(katowice).not.toContain('strefy: PKM Jaworzno')
    expect(twin('slaskie', 'jaworzno')).toMatch(/Linia 220: \[ZTM GZM\]\(\S+\), osobny bilet/)
    // Each city of the Tri-City has its own rule
    const sopot = twin('pomorskie', 'sopot')
    expect(sopot).toContain('Do Gdańska lub Gdyni: bilet tego, czyja jest linia')
    expect(sopot).toContain('Linie w tym mieście: 117, 122, 143')
    // Shared with the other operator: nobody's own
    expect(sopot).toContain('N1: bilet dowolnego z nich.')
    expect(sopot).toContain('Linie w tym mieście: pozostałe miejskie')
    expect(twin('pomorskie', 'zukowo')).toContain('Na linii 171: bilet dowolnego z nich')
    expect(twin('pomorskie', 'gdansk')).toContain('Na liniach 171 i N1: bilet dowolnego z nich')
    // Without an entry in the data nothing is claimed
    const unknown = twin('pomorskie', 'sopot', (operator) => ({ ...operator, related: [] }))
    expect(unknown).toContain('Nie mamy jeszcze informacji')
    expect(unknown).not.toContain('nieważny')
    // GZM meets PKM Jaworzno in Katowice, not in Gliwice, whose twin only says so in the list of GZM's cities
    const gliwice = twin('slaskie', 'gliwice')
    expect(gliwice).toMatch(/\[Katowice\]\([^)]*\) \(też PKM Jaworzno\)/)
    expect(gliwice.replaceAll('(też PKM Jaworzno)', '')).not.toContain('PKM Jaworzno')
  })

  it('says how to pay on board, and what pensioners pay with which document, for every operator of a city', () => {
    const city = getCity({ country: 'polska', voivodeship: 'pomorskie', city: 'sopot' }, 'pl')!
    const list = city.operators.map((operator) => getOperator(operator, 'pl')!)
    const md = cityMarkdown(city, list, ctx('pl'))
    for (const operator of list) {
      expect(md).toContain(`Płatność w pojeździe: ${operator.paymentOnBoard}`)
      for (const { who, document } of operator.concessions!.seniors) {
        expect(md).toContain(`**${who}: `)
        expect(md).toContain(`Weź ${document}.`)
      }
      expect(md).toContain(operator.concessions!.url)
    }
    // An operator without them claims nothing
    const bare = list.map((operator) => ({ ...operator, paymentOnBoard: null, concessions: null }))
    const without = cityMarkdown(city, bare, ctx('pl'))
    expect(without).not.toContain('Płatność w pojeździe')
    expect(without).not.toContain('Emeryci i seniorzy')
  })

  it('has the whole price list of every operator of a city, not only of the first one', () => {
    const city = getCity({ country: 'polska', voivodeship: 'pomorskie', city: 'sopot' }, 'pl')!
    const list = city.operators.map((operator) => getOperator(operator, 'pl')!)
    const md = cityMarkdown(city, list, ctx('pl'))
    const [first, second] = list.map(({ displayName }) => md.indexOf(`strefy: ${displayName}`))
    expect(first).toBeGreaterThan(0)
    expect(second).toBeGreaterThan(first)
    const parts = [md.slice(first, second), md.slice(second)]
    list.forEach((operator, index) => {
      for (const { name } of operator.tickets) expect(parts[index]).toContain(`| ${name} |`)
      expect(parts[index]).toContain(operator.hotline)
    })
  })

  it('warns on the page of an operator where another one runs too', () => {
    const twin = (slug: string) => operatorMarkdown(getOperator(slug, 'pl')!, ctx('pl'))
    const pkm = twin('pkm-jaworzno')
    expect(pkm).toContain(
      '**Bilet PKM Jaworzno w pojazdach ZTM GZM: nieważny.** Linie miejskie ZTM GZM:',
    )
    expect(pkm).toContain('- Jaworzno: 220\n')
    expect(pkm).toContain('- Katowice: wszystkie oprócz A, E, J\n')
    expect(pkm).toMatch(/\[Katowice\]\([^)]*\) \(też ZTM GZM\)/)
    expect(twin('ztm-gdansk')).toContain(
      'Bilet ZTM Gdańsk w pojazdach ZKM Gdynia: ważny częściowo.',
    )
    expect(twin('mpk-krakow')).not.toContain('Linie miejskie')
  })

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
      testStage.pl,
      testStage.en,
    ]) {
      expect(text).toContain(needle)
    }
    expect(text.indexOf('For AI agents')).toBeLessThan(text.indexOf('\n## '))
  })
})
