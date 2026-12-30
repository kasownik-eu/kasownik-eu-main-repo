import en from '../../messages/en.json'
import pl from '../../messages/pl.json'
import type {
  CityRef,
  CityView,
  OperatorSummary,
  OperatorView,
  PurchaseFlowView,
  RelatedView,
  TicketView,
  ZonesView,
} from '@/content'
import type { Locale } from '@/i18n/routing'
import {
  chooserLines,
  jointLines,
  otherLabel,
  otherOperators,
  relatedInCity,
  sharedAreas,
  sharesPage,
  ticketExchange,
  ticketRule,
} from '@/components/city/cityOperators'
import { reducedIsHalf } from '@/components/city/ticketGroups'

// Plain-text (Markdown) twins of the city and operator pages, for language models and other agents. Pure functions
// from the content views to strings: no file access, no React, no next-intl. Every fixed string is in
// messages/*.json (`Llm`, plus the labels the pages already use), so the Markdown says what the page says.

const MESSAGES = { pl, en } as const
type Messages = typeof pl

// URLs of the HTML page and its Markdown twin, resolved by the caller (routes know the localized paths)
export type PageLinks = { html: string; md: string }
export type Linker = {
  city: (city: Pick<CityRef, 'params'>) => PageLinks
  operator: (operator: Pick<OperatorSummary, 'params'>) => PageLinks
}
export type Context = { locale: Locale; links: Linker }

const fmt = (template: string, values: Record<string, string> = {}) =>
  template.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? '')

// One line of a table cell or a list item
const cell = (value: string | number | null | undefined) =>
  String(value ?? '')
    .replace(/\s*\n\s*/g, ' ')
    .replace(/\|/g, '\\|')
    .trim()

const link = (label: string, url: string) => `[${label}](${url})`

// The banner of every page, in front of everything an agent might quote
const testNotice = (m: Messages) => `> ${m.TestStageNotice.text}`

const section = (level: number, title: string, ...body: (string | null | false | undefined)[]) =>
  [`${'#'.repeat(level)} ${title}`, ...body.filter((part): part is string => Boolean(part))].join(
    '\n\n',
  )

const table = (head: string[], rows: string[][]) =>
  [
    `| ${head.map(cell).join(' | ')} |`,
    `| ${head.map(() => '---').join(' | ')} |`,
    ...rows.map((row) => `| ${row.map(cell).join(' | ')} |`),
  ].join('\n')

const bullets = (items: string[], indent = '') =>
  items.map((item) => `${indent}- ${item}`).join('\n')
const numbered = (items: string[], indent = '') =>
  items.map((item, index) => `${indent}${index + 1}. ${item}`).join('\n')

const price = (value: number | null | undefined, currency: string, locale: Locale, m: Messages) =>
  typeof value === 'number'
    ? `${value.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency}`
    : m.Llm.unknownPrice

const CATEGORIES = ['single', 'short', 'long', 'other'] as const

type Form = { label: string; action: string | null; when: string | null; steps: string[] }

// How a ride is started with a ticket, one entry per form it comes in: the dictionary pairs first, then the
// operator's own description of the forms no pair covers
const formsOf = (ticket: TicketView, operator: OperatorView, m: Messages): Form[] => {
  const label = (type: string) => m.TicketTabs.media[type as keyof Messages['TicketTabs']['media']]
  const forms: Form[] = ticket.validation.map((entry) => ({
    label: label(entry.type),
    action: entry.action,
    when: entry.when,
    steps: entry.steps,
  }))
  const covered = new Set(ticket.validation.map((entry) => entry.type))
  for (const type of ticket.media ?? []) {
    if (covered.has(type)) continue
    const own = operator.ticketMedia.find((item) => item.type === type)
    if (!own) continue
    forms.push({
      label: own.name ? `${label(type)} (${own.name})` : label(type),
      action: own.action ?? null,
      when: own.when ?? null,
      steps: own.steps ?? [],
    })
  }
  return forms
}

const formLines = (forms: Form[]) =>
  forms.map((form) => {
    const head = [form.action, form.when && `(${form.when})`].filter(Boolean).join(' ')
    const first = `- **${form.label}**${head ? `: ${head}` : ''}`
    return form.steps.length ? `${first}\n${numbered(form.steps, '  ')}` : first
  })

const ticketsSection = (operator: OperatorView, level: number, m: Messages, locale: Locale) => {
  const t = m.TicketTabs
  const tickets = operator.tickets
  const hasModes = tickets.some((ticket) => ticket.transportModes?.length)
  const modeName = (mode: string) => m.TransportModes[mode as keyof Messages['TransportModes']]
  const parts: string[] = []
  if (tickets.some((ticket) => ticket.priceReduced != null)) parts.push(t.reducedHint)

  for (const category of CATEGORIES) {
    const rows = tickets.filter((ticket) => ticket.category === category)
    if (!rows.length) continue
    parts.push(
      section(
        level + 1,
        t.tabs[category],
        table(
          [
            t.columns.ticket,
            t.columns.validity,
            t.columns.scope,
            ...(hasModes ? [t.columns.modes] : []),
            t.columns.normal,
            t.columns.reduced,
            t.columns.whereToBuy,
          ],
          rows.map((ticket) => [
            ticket.name,
            ticket.validity ?? '',
            ticket.scope ?? '',
            ...(hasModes ? [(ticket.transportModes ?? []).map(modeName).join(', ')] : []),
            ticket.priceNormal == null && ticket.priceReduced == null && ticket.notes
              ? t.priceInNote
              : price(ticket.priceNormal, operator.currency, locale, m),
            price(ticket.priceReduced, operator.currency, locale, m),
            ticket.whereToBuy ?? '',
          ]),
        ),
        (() => {
          const notes = rows.filter((ticket) => ticket.notes)
          return (
            notes.length > 0 &&
            bullets(notes.map((ticket) => `**${ticket.name}**: ${cell(ticket.notes)}`))
          )
        })(),
      ),
    )
  }

  // The same forms are shared by many tickets: one block per distinct set, not one per ticket
  const groups = new Map<string, { forms: Form[]; names: string[] }>()
  for (const ticket of tickets) {
    const forms = formsOf(ticket, operator, m)
    if (!forms.length) continue
    const key = JSON.stringify(forms)
    const group = groups.get(key) ?? { forms, names: [] }
    group.names.push(ticket.name)
    groups.set(key, group)
  }
  if (groups.size) {
    parts.push(
      section(
        level + 1,
        m.Llm.ticketForms,
        ...[...groups.values()].map(
          ({ forms, names }) =>
            `**${t.columns.ticket}:** ${names.join('; ')}\n\n${formLines(forms).join('\n')}`,
        ),
      ),
    )
  }

  if (operator.luggage.length) {
    parts.push(
      section(
        level + 1,
        t.tabs.luggage,
        table(
          [t.columns.item, t.columns.fee, t.columns.conditions, t.columns.whereToBuy],
          operator.luggage.map((row) => [
            [row.item, row.note].filter(Boolean).join(': '),
            row.feeText ||
              (typeof row.fee === 'number' ? price(row.fee, operator.currency, locale, m) : t.free),
            row.conditions ?? '',
            row.whereToBuy ?? '',
          ]),
        ),
      ),
    )
  }

  const rules = [
    operator.rulesNote,
    operator.rulesUrl && link(m.Llm.rules, operator.rulesUrl),
  ].filter(Boolean)
  if (rules.length) parts.push(section(level + 1, t.rules, rules.join('\n\n')))

  return section(level, t.title, ...parts)
}

const purchaseSection = (operator: OperatorView, level: number, m: Messages) => {
  const p = m.PurchaseMethods
  const methods = operator.purchaseMethods.map((method) => {
    const title = method.title || (method.app ? p.app[method.app] : p.type[method.type])
    const { flows } = method
    const kinds = (method.validation ?? []).map((kind) =>
      kind === 'none' ? method.noValidationText || p.noValidationDefault : p.validationHint[kind],
    )
    const stepLines = (steps: PurchaseFlowView['steps']) =>
      numbered(
        steps.map(
          (step) =>
            `[${step.kind === 'buy' ? m.Llm.stepBuy : m.Llm.stepValidate}] ${cell(step.text)}`,
        ),
      )
    const titled = (flow: PurchaseFlowView) =>
      `**${flow.titles.join(' / ')}**\n\n${stepLines(flow.steps)}`
    return section(
      level + 1,
      title,
      method.subtitle,
      // Several flows are alternatives: each has its own title and its own numbering
      ...(flows.length > 1
        ? [m.Llm.purchaseVariants, ...flows.map(titled)]
        : flows.map((flow) => (flow.titles.length > 1 ? titled(flow) : stepLines(flow.steps)))),
      // Without steps of its own the method only has the short hint of how it is validated
      !flows.some((flow) => flow.steps.some((step) => step.kind === 'validate')) &&
        kinds.length > 0 &&
        `${m.Llm.purchaseValidation}: ${kinds.join(' ')}`,
    )
  })
  if (!methods.length) return null
  return section(level, p.title, ...methods)
}

const zonesSection = (zones: ZonesView | null, level: number, m: Messages) => {
  const z = m.ZoneInfo
  if (!zones) return section(level, z.title, m.Llm.noZones)
  if (!zones.enabled) return section(level, z.title, m.Llm.singleFare)

  const names = zones.items.map((item) => item.name)
  const { diagram } = zones
  const satellites = diagram.type === 'cluster' ? [] : (diagram.satellites ?? [])
  const zoneName = (index: number) => names[index]
  const stop = (name: string, zone: number | number[]) =>
    `${name} (${[zone].flat().map(zoneName).join(' / ')})`

  let drawing: string | null = null
  if (diagram.type === 'rings') {
    drawing = [
      fmt(m.Llm.zoneRings, {
        zones: names.filter((_, index) => !satellites.includes(index)).join(' → '),
      }),
      satellites.length > 0 &&
        fmt(m.Llm.zoneSatellites, { zones: satellites.map(zoneName).join(', ') }),
    ]
      .filter(Boolean)
      .join(' ')
  } else if (diagram.type === 'line') {
    drawing = [
      `${m.Llm.zoneStops}:`,
      bullets(
        diagram.lines.map(
          (line) =>
            `**${line.name}**: ${[
              diagram.hub ? fmt(m.Llm.zoneHubLine, { hub: diagram.hub }) : null,
              ...line.stops.map((entry) => stop(entry.name, entry.zone)),
            ]
              .filter(Boolean)
              .join(' → ')}`,
        ),
      ),
      satellites.length > 0 &&
        fmt(m.Llm.zoneSatellites, { zones: satellites.map(zoneName).join(', ') }),
    ]
      .filter(Boolean)
      .join('\n\n')
  } else {
    drawing = [
      `${m.Llm.zonePlaces}:`,
      bullets(
        names.map(
          (name, index) =>
            `**${name}**: ${diagram.places
              .filter((place) => place.zone === index)
              .map((place) => place.name)
              .join(', ')}`,
        ),
      ),
    ].join('\n\n')
  }

  return section(
    level,
    z.title,
    table(
      [z.zone, z.covers],
      zones.items.map((item) => [item.name, item.covers ?? '']),
    ),
    drawing,
    zones.note && `**${zones.noteTitle || z.noteTitle}**: ${cell(zones.note)}`,
  )
}

const relatedSection = (related: RelatedView[], level: number, m: Messages, ctx: Context) => {
  if (!related.length) return null
  const r = m.RelatedOperators
  return section(
    level,
    r.title,
    bullets(
      related.map((row) =>
        [
          `${link(row.operator.displayName, ctx.links.operator(row.operator).md)} (${r.relation[row.relation]})`,
          `${m.Llm.relatedValidity}: ${r.validity[row.ticketValidity]}`,
          row.coverage,
          row.note,
        ]
          .filter(Boolean)
          .map((part) => cell(part))
          .join('. '),
      ),
    ),
  )
}

const sourcesSection = (operator: OperatorView, level: number, m: Messages) => {
  const items = (operator.sources?.items ?? []).flatMap((item) =>
    item.url ? [`${link(item.label, item.url)}`] : [item.label],
  )
  const lines = [
    operator.verifiedAt && fmt(m.SourceFooter.verified, { date: operator.verifiedAt }),
    operator.sources?.aiAssisted && m.SourceFooter.aiAssisted,
  ].filter(Boolean) as string[]
  if (!items.length && !lines.length) return null
  return section(level, m.SourceFooter.sources, bullets([...lines, ...items]))
}

// What the ticket is worth in the vehicles of another company, and which those are, city by city: the same as above the
// prices of the operator page
const sharedLines = (operator: OperatorView, m: Messages) => {
  const t = m.CityOperators
  return sharedAreas(operator)
    .map(({ name, validity, cities, joint }) => {
      const values = { from: operator.displayName, to: name, operator: name }
      return [
        validity
          ? `**${fmt(t[validity], values)}**`
          : `**${fmt(t.alsoRuns, values)}.** ${fmt(t.unknownPair, values)}`,
        cities.some(({ lines }) => lines) && ` ${fmt(t.inCity.lead, values)}`,
        '\n\n',
        bullets([
          ...cities.map(({ city, lines }) =>
            lines
              ? `${city.name}: ${Array.isArray(lines) ? lines.join(', ') : fmt(t.inCity.except, { lines: lines.except.join(', ') })}`
              : city.name,
          ),
          ...(joint.length ? [fmt(t.inCity.joint, { lines: joint.join(', ') })] : []),
        ]),
      ]
        .filter(Boolean)
        .join('')
    })
    .join('\n\n')
}

// Everything an operator page says, as the sections below `level - 1`: a city page nests it under its own heading
export const operatorSections = (
  operator: OperatorView,
  level: number,
  ctx: Context,
  // On a city page only the ones that concern the city
  related: RelatedView[] = operator.related,
): string[] => {
  const m = MESSAGES[ctx.locale]
  const { locale } = ctx
  const alsoHere = (id: string) =>
    (operator.sharedCities[id]?.operators ?? []).flatMap(({ slug, displayName }) =>
      slug === operator.slug ? [] : displayName,
    )
  const cities = operator.cities.map((city) => {
    const others = alsoHere(city.id).join(', ')
    const name = link(city.name, ctx.links.city(city).md)
    return others ? `${name} (${fmt(m.OperatorPage.alsoOperator, { operator: others })})` : name
  })
  return [
    cities.length > 0 &&
      section(level, m.OperatorPage.servedCities, m.OperatorPage.servedCitiesLead, bullets(cities)),
    purchaseSection(operator, level, m),
    seniors(operator, level, m),
    ticketsSection(operator, level, m, locale),
    zonesSection(operator.zones, level, m),
    relatedSection(related, level, m, ctx),
    sourcesSection(operator, level, m),
  ].filter((part): part is string => Boolean(part))
}

// The same rows as under the prices of the page (QuickAnswer)
const seniors = ({ concessions, tickets }: OperatorView, level: number, m: Messages) => {
  if (!concessions) return null
  const reduced = reducedIsHalf(tickets) ? 'reducedHalf' : 'reduced'
  return section(
    level,
    m.Seniors.title,
    bullets(
      concessions.seniors.map(({ who, fare, document }) =>
        fmt(m.Seniors[fare === 'free' ? 'free' : reduced].replace(/<\/?b>/g, '**'), {
          who,
          document,
        }),
      ),
    ),
    link(m.Llm.concessions, concessions.url),
  )
}

const facts = (operator: OperatorView, m: Messages, locale: Locale) => {
  const modeName = (mode: string) => m.TransportModes[mode as keyof Messages['TransportModes']]
  return bullets(
    [
      operator.websiteUrl && `${m.Llm.website}: ${operator.websiteUrl}`,
      operator.timetableUrl && `${m.Llm.timetable}: ${operator.timetableUrl}`,
      operator.hotline && `${m.Llm.hotline}: ${operator.hotline}`,
      operator.servicePoint && `${m.Llm.servicePoint}: ${cell(operator.servicePoint)}`,
      operator.paymentOnBoard && `${m.Llm.paymentOnBoard}: ${cell(operator.paymentOnBoard)}`,
      operator.paymentInfo &&
        `${operator.paymentOnBoard ? m.Llm.paymentBefore : m.Llm.payment}: ${cell(operator.paymentInfo)}`,
      `${m.Llm.currency}: ${operator.currency}`,
      operator.transportModes.length &&
        `${m.Llm.modes}: ${operator.transportModes.map(modeName).join(', ')}`,
      operator.region && `${m.Llm.region}: ${operator.region}`,
      operator.verifiedAt &&
        `${m.Llm.verified}: ${new Date(operator.verifiedAt).toLocaleDateString(locale, { dateStyle: 'long', timeZone: 'UTC' })}`,
    ].filter((line): line is string => Boolean(line)),
  )
}

const pageLinks = (links: PageLinks, other: PageLinks | null, m: Messages) =>
  bullets([
    `${m.Llm.htmlPage}: ${links.html}`,
    ...(other ? [`${m.Llm.otherLanguage}: ${other.md}`] : []),
  ])

// The Markdown twin of an operator page (`/<locale>/<country>/operator/<slug>/index.html.md`)
export const operatorMarkdown = (
  operator: OperatorView,
  ctx: Context,
  otherLanguage: PageLinks | null = null,
): string => {
  const m = MESSAGES[ctx.locale]
  return [
    `# ${operator.displayName}${operator.name !== operator.displayName ? ` — ${operator.name}` : ''}`,
    testNotice(m),
    operator.sampleData && `> ${m.Llm.sampleWarning}`,
    operator.description,
    pageLinks(ctx.links.operator(operator), otherLanguage, m),
    sharedLines(operator, m),
    facts(operator, m, ctx.locale),
    ...operatorSections(operator, 2, ctx),
    `---\n\n${m.Llm.disclaimer}`,
  ]
    .filter(Boolean)
    .join('\n\n')
    .concat('\n')
}

// What the header of a city page with several operators says about them together: are the tickets shared, whose lines
// they are. Like there, nothing is claimed that the data does not state
const cityOperators = (city: CityView, operators: OperatorView[], m: Messages, ctx: Context) => {
  const t = m.CityOperators
  const modeName = (mode: string) => m.TransportModes[mode as keyof Messages['TransportModes']]
  const exchange = ticketExchange(operators, city)
  const shared = operators.length > 1
  const joint = jointLines(operators, city)
  if (shared && !sharesPage(city)) {
    const [main] = operators
    return section(
      2,
      m.Llm.operatorsInCity,
      bullets([
        `${link(main.displayName, ctx.links.operator(main).md)} (${m.Llm.primaryOperator})`,
        ...otherOperators(operators, city).map(({ operator, lines, validity, note }) => {
          const names = { from: main.displayName, to: operator.displayName }
          const label = fmt(t.other[otherLabel(lines)], {
            lines: lines?.join(', ') ?? '',
            operator: link(operator.displayName, ctx.links.operator(operator).md),
          })
          if (validity === 'invalid') return `${label}, ${t.other.separate}`
          if (validity === null) return `${label}. ${t.unknown}`
          const worth = validity === 'valid' ? t.other.valid : t.partial
          return `${label}. ${note ? cell(note) : fmt(worth, names)}`
        }),
      ]),
      joint.length > 0 && `${fmt(t.inCity.joint, { lines: joint.join(', ') })}.`,
    )
  }
  return section(
    2,
    m.Llm.operatorsInCity,
    shared &&
      (exchange.mutual
        ? exchange.mutual.note
          ? `**${t.whoseTicket}** ${exchange.mutual.note}`
          : t.mutual[exchange.mutual.validity]
        : `${exchange.separate ? t.separate : t.ownTickets} ${t.checkVehicle}`),
    shared &&
      !exchange.mutual &&
      bullets([
        ...exchange.known.map(({ from, to, validity, note }) =>
          [fmt(t[validity], { from: from.displayName, to: to.displayName }), note && cell(note)]
            .filter(Boolean)
            .join(' '),
        ),
        ...(exchange.unknown ? [t.unknown] : []),
      ]),
    bullets(
      operators.map((operator) => {
        const about = [
          shared && linesHere(operator, city, joint, m),
          operator.transportModes.length > 0 &&
            `${m.OperatorHeader.factNetworkModes}: ${operator.transportModes.map(modeName).join(', ')}`,
        ].filter(Boolean)
        // With several operators and none marked as primary, the order says nothing about them
        const main = !shared || city.primary === operator.slug
        return [
          link(operator.displayName, ctx.links.operator(operator).md),
          main && ` (${m.Llm.primaryOperator})`,
          shared && about.length > 0 && `. ${about.join('. ')}`,
        ]
          .filter(Boolean)
          .join('')
      }),
    ),
    joint.length > 0 && `${fmt(t.inCity.joint, { lines: joint.join(', ') })}.`,
  )
}

// The operator's lines in a shared city; those that take either ticket are listed apart
const linesHere = (operator: OperatorView, city: CityView, joint: string[], m: Messages) => {
  const t = m.CityOperators
  const lines = city.lines[operator.slug]?.filter((line) => !joint.includes(line))
  if (lines?.length) return `${t.linesHere}: ${lines.join(', ')}`
  return chooserLines(operator.slug, city, joint) === 'others' && `${t.linesHere}: ${t.otherLines}`
}

// Which vehicles are this operator's and what its ticket is worth in the others: a reader that takes only its part of the
// page must not miss it
const whoseVehicles = (
  operator: OperatorView,
  operators: OperatorView[],
  city: CityView,
  m: Messages,
) => {
  const lines = linesHere(operator, city, jointLines(operators, city), m)
  const others = operators.filter(({ slug }) => slug !== operator.slug)
  return bullets([
    ...(lines ? [lines] : []),
    ...others.map((other) => {
      const rule = ticketRule(operator, other, city)
      const values = {
        from: operator.displayName,
        to: other.displayName,
        operator: other.displayName,
      }
      return rule
        ? [fmt(m.CityOperators[rule.validity], values), rule.note && cell(rule.note)]
            .filter(Boolean)
            .join(' ')
        : `${fmt(m.CityOperators.alsoRuns, values)}. ${fmt(m.CityOperators.unknownPair, values)}`
    }),
  ])
}

// The Markdown twin of a city page: its operators together, then the whole content of those whose page it is
export const cityMarkdown = (
  city: CityView,
  operators: OperatorView[],
  ctx: Context,
  otherLanguage: PageLinks | null = null,
): string => {
  const m = MESSAGES[ctx.locale]
  const verified = city.verifiedAt
    ? `${m.Llm.verified}: ${new Date(city.verifiedAt).toLocaleDateString(ctx.locale, { dateStyle: 'long', timeZone: 'UTC' })}`
    : null
  return [
    `# ${city.name}`,
    testNotice(m),
    operators.some((operator) => operator.sampleData) && `> ${m.Llm.sampleWarning}`,
    pageLinks(ctx.links.city(city), otherLanguage, m),
    bullets(
      [city.region && `${m.Llm.region}: ${city.region}`, verified].filter(Boolean) as string[],
    ),
    cityOperators(city, operators, m, ctx),
    ...(sharesPage(city) ? operators : operators.slice(0, 1)).map((operator) =>
      section(
        2,
        fmt(m.Llm.operatorContent, { operator: operator.displayName }),
        sharesPage(city) && whoseVehicles(operator, operators, city, m),
        operator.description,
        facts(operator, m, ctx.locale),
        ...operatorSections(operator, 3, ctx, relatedInCity(operator.related, city)),
      ),
    ),
    `---\n\n${m.Llm.disclaimer}`,
  ]
    .filter(Boolean)
    .join('\n\n')
    .concat('\n')
}

export type IndexEntry = { name: string; links: PageLinks; note?: string | null }

// /llms.txt (https://llmstxt.org): H1, a blockquote summary, then sections of links
export const llmsTxt = (input: {
  home: Record<Locale, PageLinks>
  lists: Record<Locale, { cities: PageLinks; operators: PageLinks }>
  full: Record<Locale, string>
  sitemap: string
  cities: Record<Locale, IndexEntry[]>
  operators: Record<Locale, IndexEntry[]>
}): string => {
  const locales = Object.keys(MESSAGES) as Locale[]
  const entries = (list: IndexEntry[]) =>
    bullets(
      list.map(
        (entry) =>
          `${link(entry.name, entry.links.md)}${entry.note ? `: ${cell(entry.note)}` : ''}`,
      ),
    )
  const parts = [
    '# Kasownik.eu',
    `> ${MESSAGES.en.Llm.siteSummary}\n> ${MESSAGES.pl.Llm.siteSummary}`,
    `${MESSAGES.en.TestStageNotice.text}\n\n${MESSAGES.pl.TestStageNotice.text}`,
    `${MESSAGES.en.Llm.disclaimer}\n\n${MESSAGES.pl.Llm.disclaimer}`,
    // how to read the site as an agent: plain paragraphs, the llms.txt format allows no heading before the link sections
    ...(['en', 'pl'] as const).map(
      (locale) => `**${MESSAGES[locale].Llm.agentsHeading}**\n\n${MESSAGES[locale].Llm.agents}`,
    ),
  ]
  for (const locale of locales) {
    const m = MESSAGES[locale]
    parts.push(
      section(
        2,
        `${m.Llm.pagesHeading} (${locale})`,
        bullets([
          link(m.Llm.home, input.home[locale].html),
          link(m.Llm.citiesList, input.lists[locale].cities.html),
          link(m.Llm.operatorsList, input.lists[locale].operators.html),
        ]),
      ),
      section(2, `${m.Llm.operatorsHeading} (${locale})`, entries(input.operators[locale])),
    )
  }
  parts.push(
    section(
      2,
      MESSAGES.en.Llm.optionalHeading,
      bullets([
        ...locales.map((locale) =>
          link(`${MESSAGES[locale].Llm.fullText} (${locale})`, input.full[locale]),
        ),
        link(MESSAGES.en.Llm.sitemap, input.sitemap),
      ]),
      // 250 links: an agent that wants one city finds it in the sitemap or from its operator, so they are optional
      ...locales.map(
        (locale) =>
          `**${MESSAGES[locale].Llm.citiesHeading} (${locale})**\n\n${entries(input.cities[locale])}`,
      ),
    ),
  )
  return parts.join('\n\n').concat('\n')
}

// One file with everything, per language: the operators (cities only list them)
export const fullMarkdown = (
  locale: Locale,
  operators: OperatorView[],
  cities: { city: CityView; operators: OperatorView[] }[],
  ctx: Context,
): string => {
  const m = MESSAGES[locale]
  return [
    `# Kasownik.eu (${locale})`,
    `> ${m.Llm.siteSummary}`,
    testNotice(m),
    m.Llm.disclaimer,
    section(
      2,
      m.Llm.citiesHeading,
      bullets(
        cities.map(
          ({ city, operators: list }) =>
            `${link(city.name, ctx.links.city(city).html)}: ${list.map((operator) => operator.displayName).join(', ')}`,
        ),
      ),
    ),
    ...operators.map((operator) =>
      [
        `## ${operator.displayName}${operator.name !== operator.displayName ? ` — ${operator.name}` : ''}`,
        operator.sampleData && `> ${m.Llm.sampleWarning}`,
        operator.description,
        pageLinks(ctx.links.operator(operator), null, m),
        sharedLines(operator, m),
        facts(operator, m, locale),
        ...operatorSections(operator, 3, ctx),
      ]
        .filter(Boolean)
        .join('\n\n'),
    ),
  ]
    .filter(Boolean)
    .join('\n\n')
    .concat('\n')
}
