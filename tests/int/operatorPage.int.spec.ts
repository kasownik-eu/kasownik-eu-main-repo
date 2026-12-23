import { describe, expect, it } from 'vitest'

import { templateFile } from '@/blocks/schema'
import { isShown } from '@/components/city/sections'
import { groupTickets } from '@/components/city/ticketGroups'
import { getOperator, getOperatorSlugs, type OperatorView, type TicketView } from '@/content'
import { operatorMarkdown, type Linker } from '@/llm/markdown'

const pair = (type: 'paper' | 'app', action = 'Skasuj') => ({
  type,
  action,
  when: null,
  steps: ['Krok'],
})
const ticket = (name: string, rest: Partial<TicketView> = {}): TicketView => ({
  category: 'single',
  name,
  validation: [pair('paper')],
  ...rest,
})
const names = (tickets: TicketView[]) => tickets.map(({ name }) => name)

const operators = getOperatorSlugs().map((slug) => getOperator(slug, 'pl')!)

describe('price list cards', () => {
  it('put tickets validated the same way in one card, in the order of the data', () => {
    const groups = groupTickets([
      ticket('A'),
      ticket('B', { validation: [pair('app')] }),
      ticket('C'),
      ticket('D', { validation: [pair('paper', 'Podpisz')] }),
    ])
    expect(groups.map((group) => names(group.tickets))).toEqual([['A', 'C'], ['B'], ['D']])
  })

  it('say what all tickets of a card share once, and leave the rest on the rows', () => {
    const [group] = groupTickets([
      ticket('A', { scope: 'Sieć', whereToBuy: 'automat', transportModes: ['bus'] }),
      ticket('B', { scope: 'Sieć', whereToBuy: 'kiosk', transportModes: ['bus'] }),
    ])
    expect(group).toMatchObject({ scope: 'Sieć', whereToBuy: null, modes: ['bus'] })
    expect(
      group.sections[0].rows.map(({ scope, whereToBuy, modes }) => [scope, whereToBuy, modes]),
    ).toEqual([
      [null, 'automat', null],
      [null, 'kiosk', null],
    ])
  })

  it('do not lift a value some ticket of the card lacks', () => {
    const [group] = groupTickets([ticket('A', { whereToBuy: 'automat' }), ticket('B')])
    expect(group.whereToBuy).toBeNull()
    expect(group.sections[0].rows[0].whereToBuy).toBe('automat')
  })

  it('split a long card by scope, but not into one heading per ticket', () => {
    const zones = (scopes: string[]) => scopes.map((scope, i) => ticket(`T${i}`, { scope }))
    const [split] = groupTickets(zones(['A', 'B', 'A', 'B', 'A', 'B']))
    expect(split.sections.map(({ scope, rows }) => [scope, rows.length])).toEqual([
      ['A', 3],
      ['B', 3],
    ])
    const [flat] = groupTickets(zones(['A', 'B', 'C', 'D', 'E', 'A']))
    expect(flat.sections).toHaveLength(1)
    expect(flat.sections[0].rows[1].scope).toBe('B')
  })

  it('keep a single note on its ticket, number a repeated one and lift one that all share', () => {
    const note = (notes?: string) => ticket('T', { notes })
    const [mixed] = groupTickets([note('x'), note('x'), note('y'), note()])
    expect(mixed.sections[0]).toMatchObject({ note: null, footnotes: ['x'] })
    expect(mixed.sections[0].rows.map((row) => [row.note, row.footnote])).toEqual([
      [null, 1],
      [null, 1],
      ['y', null],
      [null, null],
    ])
    const [shared] = groupTickets([note('x'), note('x')])
    expect(shared.sections[0]).toMatchObject({ note: 'x', footnotes: [] })
    // One ticket alone keeps its note on the row
    expect(groupTickets([note('x')])[0].sections[0]).toMatchObject({ note: null, footnotes: [] })
  })

  it('lose nothing of any real operator', () => {
    for (const { slug, tickets } of operators) {
      const shown = groupTickets(tickets).flatMap((group) =>
        group.sections.flatMap((section) =>
          section.rows.map((row) => ({
            ticket: row.ticket,
            scope: row.scope ?? section.scope ?? group.scope,
            where: row.whereToBuy ?? group.whereToBuy,
            modes: row.modes ?? group.modes,
            note: row.note ?? section.note ?? section.footnotes[(row.footnote ?? 0) - 1] ?? null,
          })),
        ),
      )
      expect(new Set(shown.map((row) => row.ticket)).size, slug).toBe(tickets.length)
      expect(shown, slug).toHaveLength(tickets.length)
      for (const row of shown) {
        expect(row.scope, row.ticket.name).toBe(row.ticket.scope ?? null)
        expect(row.where, row.ticket.name).toBe(row.ticket.whereToBuy ?? null)
        expect(row.note, row.ticket.name).toBe(row.ticket.notes ?? null)
        expect(row.modes ?? [], row.ticket.name).toEqual(row.ticket.transportModes ?? [])
      }
    }
  })
})

describe('ways to buy', () => {
  const card = getOperator('ztm-gzm', 'pl')!.purchaseMethods.find(
    ({ type }) => type === 'contactless',
  )!

  it('are separate flows, never one list of steps', () => {
    // One tap for a chosen ticket, or Start/Stop: following both would mean paying twice
    expect(card.flows.flatMap((flow) => flow.titles)).toEqual([
      'Karta lub telefon: wybierz bilet i zbliż raz',
      'Karta lub telefon: Start/Stop',
    ])
    expect(card.flows.map((flow) => flow.steps.length)).toEqual([3, 4])
    expect(card.onBoard).toBe(true)
  })

  it('are one flow when the steps are word for word the same', () => {
    for (const { slug, purchaseMethods } of operators)
      for (const { flows } of purchaseMethods) {
        const steps = flows.map((flow) => JSON.stringify(flow.steps))
        expect(new Set(steps).size, slug).toBe(steps.length)
      }
    const office = getOperator('mpk-lodz', 'pl')!.purchaseMethods.find(
      ({ type }) => type === 'office',
    )!
    expect(office.flows).toHaveLength(1)
    // Both titles stay: the reader learns that a kiosk works like the operator's own office
    expect(office.flows[0].titles).toEqual([
      'Punkt obsługi pasażera lub kasa biletowa operatora',
      'Punkt sprzedaży partnera (kiosk, sklep)',
    ])
  })

  it('start their numbering again in the Markdown twin', () => {
    const link = () => ({ html: 'https://x/', md: 'https://x/index.html.md' })
    const links: Linker = { city: link, operator: link }
    const md = operatorMarkdown(getOperator('ztm-gzm', 'pl')!, { locale: 'pl', links })
    const section = md.slice(md.indexOf('### Płatność kartą'), md.indexOf('### Automat biletowy'))
    expect(section.match(/^1\. /gm)).toHaveLength(2)
    expect(section).toContain('**Karta lub telefon: Start/Stop**')
    expect(section).not.toMatch(/^5\. /m)
  })

  it('tell the operator’s app from the others only when it has both', () => {
    const apps = (slug: string) =>
      getOperator(slug, 'pl')!.purchaseMethods.flatMap(({ type, app }) =>
        type === 'app' ? [app] : [],
      )
    expect(apps('ztm-gzm')).toEqual(['operator', 'thirdParty'])
    expect(apps('ztm-kielce')).toEqual([null])
  })
})

describe('the jump navigation', () => {
  it('leaves out sections that show nothing', () => {
    const operator = operators.find(({ zones }) => zones && !zones.enabled)!
    expect(isShown('zones', { operator })).toBe(false)
    const unknown: OperatorView = { ...operator, zones: null, hotline: null, servicePoint: null }
    expect(isShown('zones', { operator: unknown })).toBe(true) // says that we have no description yet
    expect(isShown('help', { operator: unknown })).toBe(false)
    expect(isShown('related', { operator })).toBe(false)
    expect(isShown('related', { operator, sameCity: [operator] })).toBe(true)
  })

  it('may only list sections its template has', () => {
    const template = (blocks: string[]) =>
      templateFile.safeParse({
        main: [
          { type: 'sectionNav', sections: ['tickets', 'cities'] },
          ...blocks.map((type) => ({ type })),
        ],
      })
    expect(template(['tickets', 'servedCities']).success).toBe(true)
    const missing = template(['tickets'])
    expect(missing.error?.issues[0]).toMatchObject({
      path: ['main', 0, 'sections', 1],
      message: expect.stringContaining('servedCities'),
    })
  })
})
