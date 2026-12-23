import { readFileSync } from 'node:fs'
import path from 'node:path'

import { JSDOM } from 'jsdom'

import { quickTickets } from '@/components/city/ticketGroups'
import { getCity, getCityParams, getOperator, getOperatorParams, type TicketView } from '@/content'
import { cityHref, operatorHref } from '@/i18n/hrefs'
import { routing } from '@/i18n/routing'
import en from '@/../messages/en.json'
import pl from '@/../messages/pl.json'
import { pageUrl } from '@/seo/pageMetadata'

const messages = { pl, en }
const clean = (text: string | null | undefined) => (text ?? '').replace(/\s+/g, ' ').trim()

// Every operator page, row by row: each ticket of the data is in the price list once, under its own tab, with each price
// under its own label, its validity and its note. A page where the two prices are swapped still contains every number,
// so looking for the numbers proves nothing. City pages render the same component
export const priceListProblems = (out: string): string[] => {
  const problems: string[] = []
  for (const locale of routing.locales)
    for (const params of getOperatorParams(locale)) {
      const operator = getOperator(params.slug, locale)!
      const url = pageUrl(operatorHref(params), locale)
      const t = messages[locale].TicketTabs
      const money = new Intl.NumberFormat(locale, {
        style: 'currency',
        currency: operator.currency,
      })
      const html = readFileSync(path.join(out, new URL(url).pathname, 'index.html'), 'utf8')
      const { document } = new JSDOM(html.replace(/<script[\s\S]*?<\/script>/g, '')).window

      const expected = (ticket: TicketView) =>
        JSON.stringify({
          category: ticket.category,
          name: clean(ticket.name),
          normal: ticket.priceNormal == null ? '' : clean(money.format(ticket.priceNormal)),
          reduced: ticket.priceReduced == null ? '' : clean(money.format(ticket.priceReduced)),
          validity: clean(ticket.validity),
          note: clean(ticket.notes),
        })

      const rows = [...document.querySelectorAll('#tickets [data-ticket]')].map((row) => {
        const price = (label: string) =>
          clean(
            [...row.querySelectorAll('dt')].find((dt) => clean(dt.textContent) === label)
              ?.nextElementSibling?.textContent,
          )
        const run = row.parentElement?.closest('[data-run]')
        return JSON.stringify({
          category: row.closest('[data-category]')?.getAttribute('data-category'),
          name: clean(row.querySelector('h3, h4')?.textContent),
          normal: price(t.columns.normal),
          reduced: price(t.columns.reduced),
          validity: clean(row.querySelector('[data-validity]')?.textContent),
          note: clean(
            (row.querySelector('[data-note]') ?? run?.querySelector('[data-note]'))?.textContent,
          ),
        })
      })

      const left = [...rows]
      for (const ticket of operator.tickets) {
        const at = left.indexOf(expected(ticket))
        if (at < 0)
          problems.push(`${url}: not in the price list as in the data: ${expected(ticket)}`)
        else left.splice(at, 1)
      }
      for (const row of left) problems.push(`${url}: in the price list but not in the data: ${row}`)
    }
  return problems
}

// The page of a city several operators run in: every operator has its column in the header, with its own first prices,
// and the lines the data gives it; a city of one operator has no such header
export const sharedCityProblems = (out: string): string[] => {
  const problems: string[] = []
  for (const locale of routing.locales)
    for (const params of getCityParams(locale)) {
      const city = getCity(params, locale)!
      const url = pageUrl(cityHref(params), locale)
      const html = readFileSync(path.join(out, new URL(url).pathname, 'index.html'), 'utf8')
      const shared = city.operators.length > 1
      if (html.includes(' id="operators"') !== shared)
        problems.push(`${url}: ${city.operators.length} operators, but the shared header says else`)
      if (!shared) continue

      const { document } = new JSDOM(html.replace(/<script[\s\S]*?<\/script>/g, '')).window
      const chooser = [...document.querySelectorAll('#operators > ul > li')]
      for (const [index, slug] of city.operators.entries()) {
        const operator = getOperator(slug, locale)!
        const money = new Intl.NumberFormat(locale, {
          style: 'currency',
          currency: operator.currency,
        })
        const column = document.getElementById(`operator-${slug}`)
        const rows = [...(column?.querySelectorAll('li') ?? [])].map((li) => clean(li.textContent))
        const row = chooser[index]
        if (clean(column?.querySelector('h2')?.textContent) !== clean(operator.displayName))
          problems.push(`${url}: no column of ${slug}`)
        if (row?.querySelector('a')?.getAttribute('href') !== `#operator-${slug}`)
          problems.push(`${url}: the chooser has no ${slug} at place ${index + 1}`)
        for (const { name, priceNormal } of quickTickets(operator.tickets).tickets)
          if (
            !rows.some(
              (text) =>
                text.startsWith(clean(name)) && text.includes(clean(money.format(priceNormal!))),
            )
          )
            problems.push(`${url}: the column of ${slug} lacks "${name}" with its price`)
        for (const text of [
          operator.paymentOnBoard,
          operator.hotline,
          ...(operator.concessions?.seniors.flatMap(({ who, document }) => [who, document]) ?? []),
        ])
          if (text && !clean(column?.textContent).includes(clean(text)))
            problems.push(`${url}: the column of ${slug} lacks "${text}"`)
        const lines = city.lines[slug]
        const listed = [...(row?.querySelectorAll('[data-slot=badge]') ?? [])].map((badge) =>
          clean(badge.textContent),
        )
        if (
          lines &&
          listed.join() !== lines.join() &&
          !clean(column?.textContent).includes(lines.join(', '))
        )
          problems.push(`${url}: the lines of ${slug} are not ${lines.join(', ')}`)
      }
    }
  return problems
}
