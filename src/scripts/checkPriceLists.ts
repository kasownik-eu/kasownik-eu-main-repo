import { readFileSync } from 'node:fs'
import path from 'node:path'

import { JSDOM } from 'jsdom'

import { jointLines, otherLabel, otherOperators, sharesPage } from '@/components/city/cityOperators'
import { anchorOf, anchorSuffix, columnId, OPERATORS_ID } from '@/components/city/sections'
import { quickTickets } from '@/components/city/ticketGroups'
import {
  getCity,
  getCityParams,
  getOperator,
  getOperatorParams,
  type Locale,
  type OperatorView,
  type TicketView,
} from '@/content'
import { cityHref, operatorHref } from '@/i18n/hrefs'
import { routing } from '@/i18n/routing'
import en from '@/../messages/en.json'
import pl from '@/../messages/pl.json'
import { pageUrl } from '@/seo/pageMetadata'

const messages = { pl, en }
const clean = (text: string | null | undefined) => (text ?? '').replace(/\s+/g, ' ').trim()

const documentOf = (out: string, url: string) => {
  const html = readFileSync(path.join(out, new URL(url).pathname, 'index.html'), 'utf8')
  return new JSDOM(html.replace(/<script[\s\S]*?<\/script>/g, '')).window.document
}

// A price list, row by row: each ticket of the data is in it once, under its own tab, with each price under its own
// label, its validity and its note. A page where the two prices are swapped still contains every number, so looking for
// the numbers proves nothing. `list`: the element with the operator's price list
const listProblems = (
  list: Element | null,
  operator: OperatorView,
  locale: Locale,
  url: string,
): string[] => {
  const problems: string[] = []
  const t = messages[locale].TicketTabs
  const money = new Intl.NumberFormat(locale, { style: 'currency', currency: operator.currency })

  const expected = (ticket: TicketView) =>
    JSON.stringify({
      category: ticket.category,
      name: clean(ticket.name),
      normal: ticket.priceNormal == null ? '' : clean(money.format(ticket.priceNormal)),
      reduced: ticket.priceReduced == null ? '' : clean(money.format(ticket.priceReduced)),
      validity: clean(ticket.validity),
      note: clean(ticket.notes),
    })

  const rows = [...(list?.querySelectorAll('[data-ticket]') ?? [])].map((row) => {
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
    if (at < 0) problems.push(`${url}: not in the price list as in the data: ${expected(ticket)}`)
    else left.splice(at, 1)
  }
  for (const row of left) problems.push(`${url}: in the price list but not in the data: ${row}`)
  return problems
}

// Every operator page; those of the cities several operators run in are in sharedCityProblems. The page of a city with
// one operator renders the same component from the same data
export const priceListProblems = (out: string): string[] =>
  routing.locales.flatMap((locale) =>
    getOperatorParams(locale).flatMap((params) => {
      const url = pageUrl(operatorHref(params), locale)
      const list = documentOf(out, url).querySelector('#tickets')
      return listProblems(list, getOperator(params.slug, locale)!, locale, url)
    }),
  )

// The page of a city several operators run in. With a main one: a line per other operator in its header, with its lines and
// a link to its page, and nothing else of it. Without: every operator has its column in the header, with its own first prices and
// the lines the data gives it, and its own whole price list in its own part of the page, of which only the first one's is
// shown at the start; a city of one operator has none of this
export const sharedCityProblems = (out: string): string[] => {
  const problems: string[] = []
  for (const locale of routing.locales)
    for (const params of getCityParams(locale)) {
      const city = getCity(params, locale)!
      const url = pageUrl(cityHref(params), locale)
      const html = readFileSync(path.join(out, new URL(url).pathname, 'index.html'), 'utf8')
      const shared = sharesPage(city)
      if (html.includes(' id="operators"') !== shared)
        problems.push(`${url}: ${city.operators.length} operators, but the shared header says else`)
      const others = shared
        ? []
        : otherOperators(
            city.operators.map((slug) => getOperator(slug, locale)!),
            city,
          )
      if (html.includes(' data-others=""') !== others.length > 0)
        problems.push(`${url}: ${others.length} other operators, but the header says else`)
      if (!shared && !others.length) continue

      const { document } = new JSDOM(html.replace(/<script[\s\S]*?<\/script>/g, '')).window
      if (others.length)
        problems.push(
          ...listProblems(
            document.querySelector('#tickets'),
            getOperator(city.operators[0], locale)!,
            locale,
            url,
          ),
        )
      others.forEach(({ operator, lines }, index) => {
        const link = document.querySelectorAll('[data-others] > li')[index]?.querySelector('a')
        const label = messages[locale].CityOperators.other[otherLabel(lines)]
          .replace('{lines}', lines?.join(', ') ?? '')
          .replace('{operator}', operator.displayName)
        const page = new URL(pageUrl(operatorHref(operator.params), locale)).pathname
        if (!clean(link?.textContent).startsWith(clean(label)))
          problems.push(`${url}: the header lacks "${label}"`)
        if (link?.getAttribute('href')?.replace(/\/?$/, '/') !== page)
          problems.push(`${url}: the line of ${operator.slug} does not lead to its page`)
      })
      if (!shared) continue

      const header = clean(document.getElementById(OPERATORS_ID)?.textContent)
      const parts = [...document.querySelectorAll('div[data-operator]')]
      const shown = parts.filter((part) => !part.hasAttribute('hidden'))
      if (new Set(shown.map((part) => part.getAttribute('data-operator'))).size !== 1)
        problems.push(`${url}: ${shown.length} operators are shown at the start, expected one`)
      if (shown[0]?.getAttribute('data-operator') !== city.operators[0])
        problems.push(`${url}: the operator shown at the start is not ${city.operators[0]}`)
      const joint = jointLines(
        city.operators.map((slug) => getOperator(slug, locale)!),
        city,
      )
      for (const line of joint)
        if (!header.includes(line)) problems.push(`${url}: the header lacks the joint line ${line}`)
      for (const slug of city.operators) {
        const operator = getOperator(slug, locale)!
        const money = new Intl.NumberFormat(locale, {
          style: 'currency',
          currency: operator.currency,
        })
        const column = document.getElementById(columnId(slug))
        const list = document.getElementById(anchorOf('tickets', anchorSuffix(slug, city)))
        if (list?.closest('[data-operator]')?.getAttribute('data-operator') !== slug)
          problems.push(`${url}: the price list of ${slug} is not in its own part of the page`)
        problems.push(...listProblems(list, operator, locale, url))
        const rows = [...(column?.querySelectorAll('li') ?? [])].map((li) => clean(li.textContent))
        if (clean(column?.querySelector('h2')?.textContent) !== clean(operator.displayName))
          problems.push(`${url}: no column of ${slug}`)
        // Reachable from the header
        const link = document.querySelector(`#${OPERATORS_ID} a[href="#${columnId(slug)}"]`)
        if (!link) problems.push(`${url}: the header has no link to ${slug}`)
        // Nobody may be marked before the reader chooses
        if (link?.getAttribute('aria-current') === 'true')
          problems.push(`${url}: ${slug} is marked, nobody chose it`)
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
        // A long list is among the facts, a short one stands as badges in the link; the joint lines are nobody's
        const own = city.lines[slug]?.filter((line) => !joint.includes(line)) ?? []
        const badges = [...(link?.querySelectorAll('[data-slot=badge]') ?? [])].map((badge) =>
          clean(badge.textContent),
        )
        if (
          badges.join() !== own.join() &&
          !clean(column?.textContent).includes(city.lines[slug]?.join(', ') ?? '')
        )
          problems.push(`${url}: the lines of ${slug} are not ${own.join(', ')}`)
      }
    }
  return problems
}
