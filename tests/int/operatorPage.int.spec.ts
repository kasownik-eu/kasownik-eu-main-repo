import { describe, expect, it } from 'vitest'

import { templateFile } from '@/blocks/schema'
import { isShown } from '@/components/city/sections'
import {
  groupTickets,
  quickTickets,
  reducedIsHalf,
  type TicketSection,
} from '@/components/city/ticketGroups'
import { validationOptions, validationSummary } from '@/components/city/validationOptions'
import { getOperator, getOperatorSlugs, type OperatorView, type TicketView } from '@/content'
import { operatorMarkdown, type Linker } from '@/llm/markdown'

const pair = (type: 'paper' | 'app', action = 'Skasuj') => ({
  type,
  onBoard: null,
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
const rowsOf = (section: TicketSection) => section.runs.flatMap(({ rows }) => rows)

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
      rowsOf(group.sections[0]).map(({ scope, whereToBuy, modes }) => [scope, whereToBuy, modes]),
    ).toEqual([
      [null, 'automat', null],
      [null, 'kiosk', null],
    ])
  })

  it('do not lift a value some ticket of the card lacks', () => {
    const [group] = groupTickets([ticket('A', { whereToBuy: 'automat' }), ticket('B')])
    expect(group.whereToBuy).toBeNull()
    expect(rowsOf(group.sections[0])[0].whereToBuy).toBe('automat')
  })

  it('say once where most of the tickets are sold, and the exceptions on their rows', () => {
    const sold = (whereToBuy: string) => ticket(whereToBuy, { whereToBuy })
    const [group] = groupTickets([sold('automat'), sold('automat'), sold('kiosk')])
    expect(group).toMatchObject({ whereToBuy: 'automat', whereToBuyVaries: true })
    expect(rowsOf(group.sections[0]).map((row) => row.whereToBuy)).toEqual([null, null, 'kiosk'])
    // All the same: nothing to except
    expect(groupTickets([sold('automat'), sold('automat')])[0].whereToBuyVaries).toBe(false)
    // A ticket that names no place must not seem to be sold where the others are
    const [silent] = groupTickets([sold('automat'), sold('automat'), ticket('?')])
    expect(silent).toMatchObject({ whereToBuy: null, whereToBuyVaries: false })
  })

  it('split a long card by scope, but not into one heading per ticket', () => {
    const zones = (scopes: string[]) => scopes.map((scope, i) => ticket(`T${i}`, { scope }))
    const [split] = groupTickets(zones(['A', 'B', 'A', 'B', 'A', 'B']))
    expect(split.sections.map((section) => [section.scope, rowsOf(section).length])).toEqual([
      ['A', 3],
      ['B', 3],
    ])
    const [flat] = groupTickets(zones(['A', 'B', 'C', 'D', 'E', 'A']))
    expect(flat.sections).toHaveLength(1)
    expect(rowsOf(flat.sections[0])[1].scope).toBe('B')
  })

  it('keep a note next to its tickets: one run per stretch of tickets that share it', () => {
    const note = (notes?: string) => ticket('T', { notes })
    const [group] = groupTickets([note('x'), note('x'), note('y'), note(), note('x')])
    expect(group.sections[0].runs.map((run) => [run.note, run.rows.length])).toEqual([
      ['x', 2],
      ['y', 1],
      [null, 1],
      ['x', 1],
    ])
  })

  it('lose nothing of any real operator', () => {
    for (const { slug, tickets } of operators) {
      const shown = groupTickets(tickets).flatMap((group) =>
        group.sections.flatMap((section) =>
          section.runs.flatMap(({ note, rows }) =>
            rows.map((row) => ({
              ticket: row.ticket,
              scope: row.scope ?? section.scope ?? group.scope,
              where: row.whereToBuy ?? group.whereToBuy,
              modes: row.modes ?? group.modes,
              note,
            })),
          ),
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

describe('the summary at the top', () => {
  it('has the first priced single tickets of the price list, for every operator', () => {
    for (const { slug, tickets } of operators) {
      const quick = quickTickets(tickets).tickets
      expect(quick.length, slug).toBeGreaterThan(0)
      expect(quick.length, slug).toBeLessThanOrEqual(3)
      for (const { category, priceNormal } of quick) {
        expect(category, slug).toBe('single')
        expect(priceNormal, slug).toBeGreaterThan(0)
      }
    }
  })

  it('says a note once only when all its tickets share it', () => {
    const paid = (notes?: string) => ticket('T', { priceNormal: 4, notes })
    expect(quickTickets([paid('x'), paid('x')]).note).toBe('x')
    expect(quickTickets([paid('x'), paid('y')]).note).toBeNull()
    expect(quickTickets([paid('x')]).note).toBeNull()
  })

  it('calls a reduced ticket half price only when every single ticket is exactly that', () => {
    const at = (priceNormal: number, priceReduced?: number) =>
      ticket('T', { priceNormal, priceReduced })
    expect(reducedIsHalf([at(4.6, 2.3), at(3.7, 1.85)])).toBe(true)
    expect(reducedIsHalf([at(4.6, 2.3), at(5, 3)])).toBe(false)
    expect(reducedIsHalf([at(4.6, 2.3), at(5)])).toBe(false)
    expect(reducedIsHalf([])).toBe(false)
  })

  it('names a way to validate only when it holds for every single ticket of that form', () => {
    for (const { slug, tickets, ticketMedia } of operators) {
      const options = tickets
        .filter(({ category }) => category === 'single')
        .flatMap((one) => validationOptions(one, ticketMedia, (type) => type))
      for (const { label, action, onBoard } of validationSummary(options)) {
        if (onBoard) continue
        const actions = new Set(options.filter((o) => o.label === label).map((o) => o.action))
        expect(action, `${slug} ${label}`).toBe(actions.size === 1 ? [...actions][0] : null)
      }
    }
    // Tapped once for a 30-minute ticket, on entry and exit for a single ride
    const bialystok = getOperator('bkm-bialystok', 'pl')!
    const card = validationSummary(
      bialystok.tickets.flatMap((one) =>
        validationOptions(one, bialystok.ticketMedia, (type) => type),
      ),
    ).filter(({ action }) => action === null)
    expect(card.length).toBeGreaterThan(0)
  })

  it('tells the holder of a ticket bought on board whether anything is left to do', () => {
    const onBoard = (slug: string) => {
      const { tickets, ticketMedia } = getOperator(slug, 'pl')!
      const single = tickets.filter(({ category }) => category === 'single')
      return validationSummary(
        single.flatMap((one) => validationOptions(one, ticketMedia, (type) => type)),
      ).find(({ label }) => label === 'vehicle')?.onBoard
    }
    expect(onBoard('mpk-lodz')).toBe('validated')
    expect(onBoard('pkm-jaworzno')).toBe('check')
    // Drivers of GZM sell nothing
    expect(onBoard('ztm-gzm')).toBeUndefined()
  })

  it('tells about the platform gate of the Warsaw metro', () => {
    expect(quickTickets(getOperator('ztm-warszawa', 'pl')!.tickets).note).toContain('W metrze')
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
    expect(isShown('zones', { operator: unknown })).toBe(false) // one sentence is not a stop
    expect(isShown('help', { operator: unknown })).toBe(false)
    expect(isShown('related', { operator })).toBe(false)
    expect(isShown('related', { operator, related: [operator] })).toBe(true)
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
