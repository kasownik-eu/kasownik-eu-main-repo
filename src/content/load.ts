import { existsSync, readdirSync, readFileSync, statSync } from 'fs'
import path from 'path'
import { z } from 'zod'

import {
  allowsPage,
  pageKinds,
  type PageKind,
  type Template,
  templateFile,
  templateSlots,
} from '@/blocks/schema'
import { cityId } from '@/i18n/hrefs'
import { routing } from '@/i18n/routing'

import { accessPlaceTerms, missingParams } from './dictionary'
import { CITY_SLUG } from './primitives'
import {
  citiesFile,
  dictionaryChannelsFile,
  type DictionaryChannelsFile,
  dictionaryGlossaryFile,
  type DictionaryGlossaryFile,
  dictionaryPairsFile,
  type DictionaryPairsFile,
  countryFile,
  evidenceFile,
  type EvidenceFile,
  type CitiesFile,
  type CountryFile,
  type ImageRef,
  operatorFile,
  type OperatorFile,
  purchaseFile,
  type PurchaseFile,
  ticketsFile,
  type TicketsFile,
  voivodeshipFile,
  type VoivodeshipFile,
  zonesFile,
  type ZonesFile,
} from './schema'

// data/<country>/<voivodeship>/<operator>/{operator,cities,purchase,tickets,zones,evidence}.json + images/
export const OPERATOR_FILES = {
  info: 'operator.json',
  cities: 'cities.json',
  purchase: 'purchase.json',
  tickets: 'tickets.json',
  zones: 'zones.json',
  evidence: 'evidence.json',
} as const
export const IMAGES_DIR = 'images'
// data/dictionary/: the shared wording of purchase channels and ticket pairs; not a country, so the loader skips it
export const DICTIONARY_DIR = 'dictionary'
export const DICTIONARY_FILES = {
  channels: 'channels.json',
  pairs: 'ticket-pairs.json',
  glossary: 'glossary.json',
} as const
const COUNTRY_FILE = 'country.json'
const VOIVODESHIP_FILE = 'voivodeship.json'

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/

// Country and voivodeship folders are URL segments next to the static ones of the routes ("/pl/miasta",
// "/pl/<country>/operator/…"): a folder with such a name would be shadowed by them
const reservedSegments = (position: 1 | 2) =>
  new Set(
    Object.values(routing.pathnames).flatMap((value) =>
      (typeof value === 'string' ? [value] : Object.values(value)).flatMap((pathname) => {
        const segments = pathname.split('/')
        const dynamicBefore = segments.slice(1, position).every((part) => part.startsWith('['))
        const segment = segments[position]
        return segment && dynamicBefore && !segment.startsWith('[') ? [segment] : []
      }),
    ),
  )

export type Country = CountryFile & { slug: string }
export type Voivodeship = VoivodeshipFile & { slug: string; country: string }

export type RawOperator = {
  slug: string
  // Absolute path of the operator folder
  dir: string
  country: string
  voivodeship: string
  info: OperatorFile
  cities: CitiesFile
  purchase: PurchaseFile
  tickets: TicketsFile | null
  zones: ZonesFile | null
  // Quotes backing the facts, written by the operator-research skill, read by the checker
  evidence: EvidenceFile | null
  // Ids of its cities, in the order of cities.json
  cityIds: string[]
}

export type RawCity = {
  // "<country>/<voivodeship>/<slug>": slugs repeat across voivodeships
  id: string
  slug: string
  name: CitiesFile[number]['name']
  country: string
  voivodeship: string
  // Primary operator first, then by name
  operators: string[]
  // The operator marked `primary`; null when none is, and then the order says nothing about them
  primary: string | null
  // Operator slug -> its lines in this city, for the operators that give them
  lines: Record<string, string[]>
}

// The URL segment of a country or voivodeship in one language
export const regionSlug = (
  region: Pick<Country, 'slug' | 'slugs'>,
  locale: (typeof routing.locales)[number],
) =>
  locale === routing.defaultLocale ? region.slug : (region.slugs?.[locale as 'en'] ?? region.slug)

export type Dictionary = {
  channels: DictionaryChannelsFile
  pairs: DictionaryPairsFile
  glossary: DictionaryGlossaryFile
}

export type Catalog = {
  dictionary: Dictionary
  countries: Country[]
  voivodeships: Map<string, Voivodeship>
  operators: Map<string, RawOperator>
  // By city id
  cities: Map<string, RawCity>
  // templates/<page>/<name>.json
  templates: Record<PageKind, Map<string, Template>>
}

export const DEFAULT_TEMPLATE = 'default'

export class ContentError extends Error {
  constructor(readonly problems: string[]) {
    super(`Invalid content or templates:\n${problems.map((p) => `  - ${p}`).join('\n')}`)
    this.name = 'ContentError'
  }
}

export const contentDir = () => path.resolve(process.env.CONTENT_DIR || 'data')
export const templatesDir = () => path.resolve(process.env.TEMPLATES_DIR || 'templates')

const subdirs = (dir: string) =>
  readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
    .map((entry) => entry.name)
    .sort()

// Collects every problem instead of stopping at the first one, so one build run lists all of them
// Problems name files relative to `root`, after `label` (e.g. "templates/city/default.json")
const createReader = (root: string, problems: string[], label = '') => {
  const rel = (file: string) => label + path.relative(root, file) || '.'

  function read<S extends z.ZodType>(file: string, schema: S, optional: true): z.infer<S> | null
  function read<S extends z.ZodType>(
    file: string,
    schema: S,
    optional?: false,
  ): z.infer<S> | undefined
  function read<S extends z.ZodType>(file: string, schema: S, optional = false) {
    if (!existsSync(file)) {
      if (!optional) problems.push(`${rel(file)}: file is missing`)
      return optional ? null : undefined
    }
    let json: unknown
    try {
      json = JSON.parse(readFileSync(file, 'utf8'))
    } catch (err) {
      problems.push(`${rel(file)}: not valid JSON (${(err as Error).message})`)
      return undefined
    }
    const parsed = schema.safeParse(json)
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const at = issue.path.length ? ` at ${issue.path.join('.')}` : ''
        problems.push(`${rel(file)}${at}: ${issue.message}`)
      }
      return undefined
    }
    return parsed.data
  }

  return { read, rel }
}

const imagesOf = (op: Pick<RawOperator, 'info' | 'purchase' | 'tickets'>): ImageRef[] => [
  ...(op.info.logo ? [op.info.logo] : []),
  ...op.purchase.flatMap((method) => (method.photos ?? []).map((photo) => photo.image)),
  ...(op.tickets?.media ?? []).flatMap((item) => (item.photo ? [item.photo.image] : [])),
]

// templates/<page>/<name>.json; every page kind needs a "default"
const loadTemplates = (root: string, problems: string[]) => {
  const { read, rel } = createReader(root, problems, 'templates/')
  const templates = Object.fromEntries(
    pageKinds.map((page) => [page, new Map()]),
  ) as Catalog['templates']
  if (!existsSync(root)) {
    problems.push(`templates folder ${root} does not exist`)
    return templates
  }

  for (const page of subdirs(root)) {
    if (!(pageKinds as readonly string[]).includes(page)) {
      problems.push(
        `${rel(path.join(root, page))}: unknown page (expected ${pageKinds.join(', ')})`,
      )
      continue
    }
    const files = readdirSync(path.join(root, page)).filter((file) => file.endsWith('.json'))
    for (const file of files) {
      const name = path.basename(file, '.json')
      const location = path.join(root, page, file)
      if (!SLUG.test(name)) {
        problems.push(
          `${rel(location)}: template names are slugs (lowercase letters, digits and hyphens)`,
        )
        continue
      }
      const template = read(location, templateFile)
      if (!template) continue
      for (const slot of templateSlots) {
        template[slot]?.forEach((block, index) => {
          if (!allowsPage(block.type, page as PageKind)) {
            problems.push(
              `${rel(location)} at ${slot}.${index}: block "${block.type}" cannot be used on ${page} pages`,
            )
          }
        })
      }
      templates[page as PageKind].set(name, template)
    }
  }
  for (const page of pageKinds) {
    if (!templates[page].has(DEFAULT_TEMPLATE)) {
      problems.push(`${rel(path.join(root, page, `${DEFAULT_TEMPLATE}.json`))}: file is missing`)
    }
  }
  return templates
}

// data/dictionary/{channels,ticket-pairs,glossary}.json; keys are unique and `basedOn` points at a base pair of the same medium
const loadDictionary = (root: string, problems: string[]): Dictionary => {
  const dir = path.join(root, DICTIONARY_DIR)
  const { read, rel } = createReader(root, problems)
  const channels = read(path.join(dir, DICTIONARY_FILES.channels), dictionaryChannelsFile, true)
  const pairs = read(path.join(dir, DICTIONARY_FILES.pairs), dictionaryPairsFile, true)
  const glossary = read(path.join(dir, DICTIONARY_FILES.glossary), dictionaryGlossaryFile, true)

  const duplicates = (file: string, keys: string[]) => {
    const seen = new Set<string>()
    for (const key of keys) {
      if (seen.has(key)) problems.push(`${rel(path.join(dir, file))}: key "${key}" is used twice`)
      seen.add(key)
    }
  }
  duplicates(
    DICTIONARY_FILES.channels,
    (channels ?? []).map((entry) => entry.key),
  )
  duplicates(
    DICTIONARY_FILES.pairs,
    (pairs ?? []).map((entry) => entry.key),
  )

  const byKey = new Map((pairs ?? []).map((entry) => [entry.key, entry]))
  for (const entry of pairs ?? []) {
    if (!entry.basedOn) continue
    const base = byKey.get(entry.basedOn)
    const at = `${rel(path.join(dir, DICTIONARY_FILES.pairs))}: pair "${entry.key}"`
    if (!base) problems.push(`${at} is based on "${entry.basedOn}", which does not exist`)
    else if (base.basedOn)
      problems.push(`${at} is based on "${base.key}", which is itself based on another pair`)
    else if (base.medium !== entry.medium)
      problems.push(
        `${at} has medium "${entry.medium}" but its base "${base.key}" has "${base.medium}"`,
      )
  }
  const terms = new Set((glossary ?? []).map((entry) => entry.term.pl))
  if (channels?.length)
    for (const term of accessPlaceTerms)
      if (!terms.has(term))
        problems.push(
          `${rel(path.join(dir, DICTIONARY_FILES.glossary))}: the term "${term}" (value of <accessPlace>) is missing`,
        )
  return { channels: channels ?? [], pairs: pairs ?? [], glossary: glossary ?? [] }
}

export const loadCatalog = (root = contentDir(), templatesRoot = templatesDir()): Catalog => {
  if (!existsSync(root)) throw new ContentError([`content folder ${root} does not exist`])

  const problems: string[] = []
  const { read, rel } = createReader(root, problems)
  const catalog: Catalog = {
    dictionary: loadDictionary(root, problems),
    countries: [],
    voivodeships: new Map(),
    operators: new Map(),
    cities: new Map(),
    templates: loadTemplates(templatesRoot, problems),
  }
  const checkSlug = (dir: string) => {
    if (SLUG.test(path.basename(dir))) return true
    problems.push(`${rel(dir)}: folder names are URL slugs (lowercase letters, digits and hyphens)`)
    return false
  }

  const reserved = { country: reservedSegments(1), voivodeship: reservedSegments(2) }
  const checkReserved = (dir: string, kind: keyof typeof reserved) => {
    if (!reserved[kind].has(path.basename(dir))) return true
    problems.push(
      `${rel(dir)}: "${path.basename(dir)}" is a fixed part of the site's URLs, not a ${kind}`,
    )
    return false
  }

  for (const countrySlug of subdirs(root).filter((name) => name !== DICTIONARY_DIR)) {
    const countryDir = path.join(root, countrySlug)
    if (!checkSlug(countryDir) || !checkReserved(countryDir, 'country')) continue
    const country = read(path.join(countryDir, COUNTRY_FILE), countryFile)
    if (country) catalog.countries.push({ ...country, slug: countrySlug })

    for (const voivodeshipSlug of subdirs(countryDir)) {
      const voivodeshipDir = path.join(countryDir, voivodeshipSlug)
      if (!checkSlug(voivodeshipDir) || !checkReserved(voivodeshipDir, 'voivodeship')) continue
      const voivodeship = read(path.join(voivodeshipDir, VOIVODESHIP_FILE), voivodeshipFile)
      if (voivodeship) {
        if (catalog.voivodeships.has(voivodeshipSlug)) {
          problems.push(
            `${rel(voivodeshipDir)}: voivodeship "${voivodeshipSlug}" also exists in another country`,
          )
        }
        catalog.voivodeships.set(voivodeshipSlug, {
          ...voivodeship,
          slug: voivodeshipSlug,
          country: countrySlug,
        })
      }

      for (const operatorSlug of subdirs(voivodeshipDir)) {
        const dir = path.join(voivodeshipDir, operatorSlug)
        if (!checkSlug(dir)) continue

        const known = new Set<string>([...Object.values(OPERATOR_FILES), IMAGES_DIR])
        for (const entry of readdirSync(dir)) {
          if (!known.has(entry) && !entry.startsWith('.')) {
            problems.push(
              `${rel(path.join(dir, entry))}: unknown file (expected ${[...known].join(', ')})`,
            )
          }
        }

        const info = read(path.join(dir, OPERATOR_FILES.info), operatorFile)
        const cities = read(path.join(dir, OPERATOR_FILES.cities), citiesFile, true) ?? []
        const purchase = read(path.join(dir, OPERATOR_FILES.purchase), purchaseFile, true) ?? []
        const tickets = read(path.join(dir, OPERATOR_FILES.tickets), ticketsFile, true)
        const zones = read(path.join(dir, OPERATOR_FILES.zones), zonesFile, true)
        const evidence = read(path.join(dir, OPERATOR_FILES.evidence), evidenceFile, true)
        if (!info) continue

        const existing = catalog.operators.get(operatorSlug)
        if (existing) {
          problems.push(
            `${rel(dir)}: operator "${operatorSlug}" already exists in ${rel(existing.dir)}`,
          )
          continue
        }
        const operator: RawOperator = {
          slug: operatorSlug,
          dir,
          country: countrySlug,
          voivodeship: voivodeshipSlug,
          info,
          cities,
          purchase,
          tickets,
          zones,
          evidence,
          cityIds: [],
        }
        for (const image of imagesOf(operator)) {
          const file = path.join(dir, IMAGES_DIR, image.file)
          if (!existsSync(file) || !statSync(file).isFile())
            problems.push(`${rel(file)}: image is missing`)
        }
        catalog.operators.set(operatorSlug, operator)
      }
    }
  }

  // Cross-file checks: relations point to existing operators, a city looks the same in every operator listing it
  const primaries = new Map<string, string[]>()
  for (const operator of catalog.operators.values()) {
    const file = rel(path.join(operator.dir, OPERATOR_FILES.cities))

    for (const related of operator.info.related ?? []) {
      if (!catalog.operators.has(related.operator)) {
        problems.push(
          `${rel(path.join(operator.dir, OPERATOR_FILES.info))}: related operator "${related.operator}" does not exist`,
        )
      } else if (related.operator === operator.slug) {
        problems.push(
          `${rel(path.join(operator.dir, OPERATOR_FILES.info))}: an operator cannot be related to itself`,
        )
      }
      const partner = catalog.operators.get(related.operator)
      for (const { city } of (partner && related.cities) ?? []) {
        if (![operator, partner!].every(({ cities }) => cities.some(({ slug }) => slug === city)))
          problems.push(
            `${rel(path.join(operator.dir, OPERATOR_FILES.info))}: the ticket rule for "${city}" needs a city that both "${operator.slug}" and "${related.operator}" serve`,
          )
      }
    }

    for (const [page, name] of Object.entries(operator.info.templates ?? {})) {
      if (name && !catalog.templates[page as PageKind].has(name)) {
        problems.push(
          `${rel(path.join(operator.dir, OPERATOR_FILES.info))}: template "${name}" does not exist in templates/${page}/`,
        )
      }
    }

    // A ticket's forms are described once in the file's `media` list, each form at most once
    if (operator.tickets) {
      const ticketsRel = rel(path.join(operator.dir, OPERATOR_FILES.tickets))
      const described = new Set<string>()
      for (const entry of operator.tickets.media ?? []) {
        if (described.has(entry.type))
          problems.push(`${ticketsRel}: media "${entry.type}" is described twice`)
        described.add(entry.type)
      }
      operator.tickets.tickets.forEach((ticket, index) => {
        for (const type of ticket.media ?? []) {
          if (!described.has(type))
            problems.push(
              `${ticketsRel} at tickets.${index}: media "${type}" is not described in "media"`,
            )
        }
        if (new Set(ticket.media ?? []).size !== (ticket.media ?? []).length)
          problems.push(`${ticketsRel} at tickets.${index}: a media type is listed twice`)
      })
    }

    // Dictionary keys: they exist, and the method supplies every parameter its channels use
    const channelsByKey = new Map(catalog.dictionary.channels.map((entry) => [entry.key, entry]))
    const pairsByKey = new Map(catalog.dictionary.pairs.map((entry) => [entry.key, entry]))
    const purchaseRel = rel(path.join(operator.dir, OPERATOR_FILES.purchase))
    operator.purchase.forEach((method, index) => {
      for (const key of method.channels ?? []) {
        const channel = channelsByKey.get(key)
        if (!channel) {
          problems.push(`${purchaseRel} at ${index}.channels: "${key}" is not in the dictionary`)
          continue
        }
        for (const name of missingParams(channel, method.params))
          problems.push(`${purchaseRel} at ${index}.params: "${key}" needs "${name}"`)
      }
      if (
        method.channels?.length &&
        method.params?.access &&
        method.params.access !== 'app' &&
        !method.params.webShopUrl
      )
        problems.push(
          `${purchaseRel} at ${index}.params: access "${method.params.access}" needs webShopUrl`,
        )
    })
    if (operator.tickets) {
      const ticketsRel = rel(path.join(operator.dir, OPERATOR_FILES.tickets))
      operator.tickets.tickets.forEach((ticket, index) => {
        const mediums = new Set<string>()
        for (const key of ticket.pairs ?? []) {
          const pair = pairsByKey.get(key)
          if (!pair) {
            problems.push(
              `${ticketsRel} at tickets.${index}.pairs: "${key}" is not in the dictionary`,
            )
            continue
          }
          if (mediums.has(pair.medium))
            problems.push(
              `${ticketsRel} at tickets.${index}.pairs: two pairs for medium "${pair.medium}"`,
            )
          mediums.add(pair.medium)
        }
        // A form is described by a pair or by the operator's own `media`, not both
        for (const type of ticket.media ?? [])
          if (mediums.has(type))
            problems.push(
              `${ticketsRel} at tickets.${index}: medium "${type}" has a pair and is also in media`,
            )
      })
    }

    for (const entry of operator.cities) {
      const voivodeship = entry.voivodeship ?? operator.voivodeship
      const country = catalog.voivodeships.get(voivodeship)?.country
      if (!country) {
        problems.push(
          `${file}: city "${entry.slug}" points to unknown voivodeship "${voivodeship}"`,
        )
        continue
      }
      const id = cityId({ country, voivodeship, city: entry.slug })
      if (operator.cityIds.includes(id)) {
        problems.push(`${file}: city "${entry.slug}" (${voivodeship}) is listed twice`)
        continue
      }
      operator.cityIds.push(id)

      const city = catalog.cities.get(id)
      if (!city) {
        catalog.cities.set(id, {
          id,
          slug: entry.slug,
          name: entry.name,
          country,
          voivodeship,
          operators: [operator.slug],
          primary: null,
          lines: entry.lines ? { [operator.slug]: entry.lines } : {},
        })
      } else {
        if (JSON.stringify(city.name) !== JSON.stringify(entry.name)) {
          problems.push(
            `${file}: city "${entry.slug}" (${voivodeship}) has a different name than in operator "${city.operators[0]}"`,
          )
        }
        city.operators.push(operator.slug)
        if (entry.lines) city.lines[operator.slug] = entry.lines
      }
      if (entry.primary) primaries.set(id, [...(primaries.get(id) ?? []), operator.slug])
    }
  }

  // Namesakes in one voivodeship share the slug of the name and differ by a number: "nowa-wies", "nowa-wies_2".
  // A number on a city without a namesake is a mistake (its URL would suggest one)
  const namesakes = new Map<string, RawCity[]>()
  for (const city of catalog.cities.values()) {
    const key = `${city.country}/${city.voivodeship}/${city.name.pl}`
    namesakes.set(key, [...(namesakes.get(key) ?? []), city])
  }
  for (const group of namesakes.values()) {
    const bases = new Set(group.map((city) => city.slug.match(CITY_SLUG)![1]))
    const where = `${group[0].voivodeship}: city "${group[0].name.pl}"`
    if (group.length === 1) {
      if (group[0].slug.includes('_'))
        problems.push(
          `${where} has slug "${group[0].slug}", but _N is only for a namesake in the same voivodeship`,
        )
    } else if (bases.size > 1) {
      problems.push(
        `${where} has slugs ${group.map((city) => `"${city.slug}"`).join(', ')}; namesakes use one slug plus _2, _3…`,
      )
    }
  }

  // Translated URL segments: unique and free of the fixed parts of the URLs, like the folder names
  for (const locale of routing.locales) {
    if (locale === routing.defaultLocale) continue
    const regions = { country: catalog.countries, voivodeship: [...catalog.voivodeships.values()] }
    for (const kind of ['country', 'voivodeship'] as const) {
      const taken = new Map<string, string>()
      for (const region of regions[kind]) {
        const value = regionSlug(region, locale)
        const at = `${kind} "${region.slug}" has the "${locale}" slug "${value}"`
        if (reserved[kind].has(value))
          problems.push(`${at}, which is a fixed part of the site's URLs`)
        const other = taken.get(value)
        if (other) problems.push(`${at}, already used by "${other}"`)
        taken.set(value, region.slug)
      }
    }
  }

  const byName = (a: string, b: string) =>
    catalog.operators.get(a)!.info.name.localeCompare(catalog.operators.get(b)!.info.name, 'pl')
  for (const city of catalog.cities.values()) {
    const primary = primaries.get(city.id) ?? []
    if (primary.length > 1) {
      problems.push(
        `city "${city.id}" is marked primary by several operators: ${primary.join(', ')}`,
      )
    }
    city.primary = primary[0] ?? null
    for (const slug of city.operators.length === 1 ? Object.keys(city.lines) : []) {
      problems.push(
        `city "${city.id}" has "lines" of "${slug}", but no other operator runs there: there is nothing to tell apart`,
      )
    }
    city.operators.sort((a, b) => (a === primary[0] ? -1 : b === primary[0] ? 1 : byName(a, b)))
  }

  if (problems.length) throw new ContentError(problems)
  return catalog
}

// Built once per process for production builds. `next dev` re-reads after a second, so JSON edits show up
// without loading everything again for each of the hundreds of calls one page makes
const DEV_TTL_MS = 1000
let cached: { key: string; catalog: Catalog; loadedAt: number } | null = null
export const getCatalog = (): Catalog => {
  const root = contentDir()
  const templates = templatesDir()
  const key = `${root}\0${templates}`
  const stale =
    process.env.NODE_ENV === 'development' && cached && Date.now() - cached.loadedAt > DEV_TTL_MS
  if (cached?.key !== key || stale)
    cached = { key, catalog: loadCatalog(root, templates), loadedAt: Date.now() }
  return cached.catalog
}
