import { createHash } from 'node:crypto'

import {
  SEARCH_FORMAT,
  searchDataPath,
  type SearchData,
  type SearchDocument,
  type SearchSource,
} from '@/search/config'

import {
  type ChannelKind,
  defaultLocale,
  type locales,
  type LogoBackground,
  type TicketMediaType,
  type TransportMode,
} from './enums'
import type { Block, PageKind, Template } from '@/blocks/schema'
import { type CityParams, cityId, type OperatorParams } from '@/i18n/hrefs'
import { type RegionSlugs, translateParams } from '@/i18n/regionSlugs'

import { type ChannelStep, resolveChannel, resolvePair } from './dictionary'
import { DEFAULT_TEMPLATE, getCatalog, type RawCity, type RawOperator, regionSlug } from './load'
import type {
  ImageRef,
  LocalizedText,
  OperatorFile,
  PurchaseFile,
  TicketsFile,
  ZonesFile,
} from './schema'

// Read-only access to the JSON content for pages, resolved to one locale

export type Locale = (typeof locales)[number]

// Every { pl, en } becomes a plain string in the requested locale
export type Localized<T> = T extends LocalizedText
  ? string
  : T extends readonly (infer U)[]
    ? Localized<U>[]
    : T extends object
      ? { [K in keyof T]: Localized<T[K]> }
      : T

const isLocalizedText = (value: object): value is LocalizedText =>
  typeof (value as LocalizedText).pl === 'string' &&
  Object.keys(value).every((key) => key === 'pl' || key === 'en')

export const pickLocale = (text: LocalizedText, locale: Locale) =>
  locale === defaultLocale ? text.pl : (text[locale] ?? text.pl)

export const localize = <T>(value: T, locale: Locale): Localized<T> => {
  if (Array.isArray(value)) return value.map((item) => localize(item, locale)) as Localized<T>
  if (value && typeof value === 'object') {
    if (isLocalizedText(value)) return pickLocale(value, locale) as Localized<T>
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, localize(item, locale)]),
    ) as Localized<T>
  }
  return value as Localized<T>
}

export type MediaView = { url: string; alt: string | null }
export type LogoView = MediaView & { background: LogoBackground }
export type CityRef = {
  // "<country>/<voivodeship>/<slug>", unique (the slug alone is not)
  id: string
  slug: string
  name: string
  region: string | null
  // Route params of its page (cityHref)
  params: CityParams
}

export type OperatorSummary = {
  slug: string
  // Route params of its page (operatorHref)
  params: OperatorParams
  name: string
  displayName: string
  shortName: string | null
  logo: LogoView | null
  transportModes: TransportMode[]
  // The voivodeship folder the operator lives in
  region: string | null
  cities: CityRef[]
}

// One complete way through buying a ticket and starting the ride
export type PurchaseFlowView = {
  // Titles of the dictionary channels it describes (several when their steps are the same); empty for the method's own
  // steps
  titles: string[]
  steps: ChannelStep[]
}
export type PurchaseMethodView = Omit<
  Localized<PurchaseFile[number]>,
  'photos' | 'steps' | 'channels' | 'params'
> & {
  // One flow per dictionary channel. They are alternatives (a machine at the stop OR on board, one tap OR Start/Stop):
  // never join them into one numbered list, or a rider would follow two ways to pay one after the other
  flows: PurchaseFlowView[]
  // Whose app it is, set only when the operator has both kinds, so two "Mobile app" methods can be told apart
  app: 'operator' | 'thirdParty' | null
  // Every flow happens inside the vehicle (validator, machine on board, driver). With only some of them on board the
  // method says nothing: next to "validate in the validator" it would send the buyer of an already validated ticket there
  onBoard: boolean
  photos: { image: MediaView; caption: string; alt: string | null }[]
}
const onBoardKind = (key: string) =>
  key === 'vehicle-validated' ? 'validated' : key === 'vehicle-check-validation' ? 'check' : null

// How a ride is started with a ticket on one form of it, from the dictionary pair the ticket names
export type TicketValidationView = {
  type: TicketMediaType
  // Only for a ticket bought in the vehicle: is it validated at purchase, or must the passenger check that
  onBoard: 'validated' | 'check' | null
  action: string
  when: string | null
  steps: string[]
}
export type TicketView = Localized<TicketsFile['tickets'][number]> & {
  validation: TicketValidationView[]
}
export type TicketMediaView = Omit<
  Localized<NonNullable<TicketsFile['media']>[number]>,
  'photo'
> & {
  photo: { image: MediaView; caption: string; alt: string | null } | null
}
export type LuggageView = Localized<NonNullable<TicketsFile['luggage']>[number]>
export type ConcessionsView = Localized<NonNullable<TicketsFile['concessions']>>
export type ZonesView = Localized<ZonesFile>
export type ZonesEnabledView = Extract<ZonesView, { enabled: true }>
export type RelatedView = Omit<
  Localized<NonNullable<OperatorFile['related']>[number]>,
  'operator'
> & {
  operator: OperatorSummary
}
export type SourcesView = Localized<NonNullable<OperatorFile['sources']>>

export type OperatorView = OperatorSummary & {
  sampleData: boolean
  label: string | null
  description: string | null
  // Advertises the whole page; null = the standard sentence from messages is used
  pageDescription: string | null
  websiteUrl: string | null
  timetableUrl: string | null
  zoneCount: number | null
  currency: string
  paymentInfo: string | null
  paymentOnBoard: string | null
  hotline: string | null
  servicePoint: string | null
  verifiedAt: string | null
  purchaseMethods: PurchaseMethodView[]
  tickets: TicketView[]
  // How a ride is started with each form of ticket
  ticketMedia: TicketMediaView[]
  luggage: LuggageView[]
  concessions: ConcessionsView | null
  rulesNote: string | null
  rulesUrl: string | null
  zones: ZonesView | null
  related: RelatedView[]
  // City id -> all its operators in the order of its page and their lines there (cities.json), for the cities another
  // operator runs in too
  sharedCities: Record<
    string,
    {
      operators: { slug: string; displayName: string }[]
      primary: string | null
      lines: CityView['lines']
    }
  >
  sources: SourcesView | null
  // Template names for the operator's city and operator pages
  templates: { city: string; operator: string }
  // The operator's own content parts, still in both locales (blocks are localized when rendered)
  blocks: Block[]
}

export type CityView = CityRef & {
  // Primary operator first
  operators: string[]
  // The operator marked `primary`, null when none is: then none may be called the main one
  primary: string | null
  // Operator slug -> all its lines in this city (cities.json `lines`), for the operators that give them
  lines: Record<string, string[]>
  // The latest `verifiedAt` of its operators (the date the data was last checked against the official pages)
  verifiedAt: string | null
}

// Images are copied to public/media/<operator>/ by src/scripts/copyImages.ts (predev / prebuild)
export const MEDIA_DIR = 'media'
export const mediaPath = (operator: string, file: string) => `/${MEDIA_DIR}/${operator}/${file}`

const text = (value: LocalizedText | null | undefined, locale: Locale) =>
  value ? pickLocale(value, locale) : null

const media = (
  operator: RawOperator,
  image: ImageRef | null | undefined,
  locale: Locale,
): MediaView | null =>
  image ? { url: mediaPath(operator.slug, image.file), alt: text(image.alt, locale) } : null

const logoOf = (operator: RawOperator, locale: Locale): LogoView | null => {
  const { logo } = operator.info
  return logo ? { ...media(operator, logo, locale)!, background: logo.background ?? 'light' } : null
}

const byName = (locale: Locale) => (a: { name: string }, b: { name: string }) =>
  a.name.localeCompare(b.name, locale)

const regionName = (voivodeship: string, locale: Locale) => {
  const region = getCatalog().voivodeships.get(voivodeship)
  return region ? pickLocale(region.name, locale) : null
}

export const getRegionSlugs = (): RegionSlugs => {
  const { countries, voivodeships } = getCatalog()
  const table = (regions: Parameters<typeof regionSlug>[0][]) =>
    regions.map((region) => ({ pl: regionSlug(region, 'pl'), en: regionSlug(region, 'en') }))
  return { country: table(countries), voivodeship: table([...voivodeships.values()]) }
}

// Folder names (the default language) to the URL segments of `locale`; the loader knows every folder
const localParams = <P extends object>(params: P, locale: Locale): P =>
  translateParams(params, getRegionSlugs(), defaultLocale, locale)!

const cityParams = (city: RawCity, locale: Locale): CityParams =>
  localParams({ country: city.country, voivodeship: city.voivodeship, city: city.slug }, locale)

const operatorParams = (operator: RawOperator, locale: Locale): OperatorParams =>
  localParams({ country: operator.country, slug: operator.slug }, locale)

const cityRef = (city: RawCity, locale: Locale): CityRef => ({
  id: city.id,
  slug: city.slug,
  name: pickLocale(city.name, locale),
  region: regionName(city.voivodeship, locale),
  params: cityParams(city, locale),
})

const summary = (operator: RawOperator, locale: Locale): OperatorSummary => {
  const { cities } = getCatalog()
  return {
    slug: operator.slug,
    params: operatorParams(operator, locale),
    name: operator.info.name,
    displayName: pickLocale(operator.info.displayName, locale),
    shortName: operator.info.shortName ?? null,
    logo: logoOf(operator, locale),
    transportModes: operator.info.transportModes ?? [],
    region: regionName(operator.voivodeship, locale),
    cities: operator.cityIds.map((id) => cityRef(cities.get(id)!, locale)).sort(byName(locale)),
  }
}

const ON_BOARD = new Set<ChannelKind>(['contactless', 'driver', 'machine-vehicle'])

// Channels with word-for-word the same steps (the operator's office and a partner's shop) are one flow with both titles,
// not two ways to choose from
const mergeSameFlows = (flows: PurchaseFlowView[]): PurchaseFlowView[] => {
  const bySteps = new Map<string, PurchaseFlowView>()
  for (const { titles, steps } of flows) {
    const key = JSON.stringify(steps)
    const same = bySteps.get(key)
    bySteps.set(key, { titles: [...(same?.titles ?? []), ...titles], steps })
  }
  return [...bySteps.values()]
}

const purchaseMethods = (operator: RawOperator, locale: Locale): PurchaseMethodView[] => {
  const { dictionary } = getCatalog()
  const byKey = new Map(dictionary.channels.map((entry) => [entry.key, entry]))
  const channelsOf = (method: PurchaseFile[number]) =>
    (method.channels ?? []).flatMap((key) => byKey.get(key) ?? [])
  const appOf = (method: PurchaseFile[number]) => {
    if (method.type !== 'app') return null
    const kinds = new Set(channelsOf(method).map((entry) => entry.channel))
    if (kinds.size !== 1) return null
    return kinds.has('app-operator')
      ? 'operator'
      : kinds.has('app-third-party')
        ? 'thirdParty'
        : null
  }
  const apps = new Set(operator.purchase.map(appOf))
  const bothApps = apps.has('operator') && apps.has('thirdParty')

  return operator.purchase.map((method) => {
    const { photos, steps, channels: _keys, params, ...rest } = method
    const channels = channelsOf(method)
    return {
      ...localize(rest, locale),
      flows: channels.length
        ? mergeSameFlows(
            channels.map((channel) => ({
              titles: [channel.title[locale]],
              steps: resolveChannel(channel, params, dictionary.glossary, locale),
            })),
          )
        : steps?.length
          ? [{ titles: [], steps: localize(steps, locale) }]
          : [],
      app: bothApps ? appOf(method) : null,
      onBoard: channels.length
        ? channels.every((channel) => ON_BOARD.has(channel.channel))
        : method.type === 'driver',
      photos: (photos ?? []).map((photo) => ({
        image: media(operator, photo.image, locale)!,
        caption: pickLocale(photo.caption, locale),
        alt: text(photo.alt, locale),
      })),
    }
  })
}

const view = (operator: RawOperator, locale: Locale): OperatorView => {
  const { info, tickets, zones } = operator
  const { operators, cities, dictionary } = getCatalog()
  const pairs = new Map(dictionary.pairs.map((entry) => [entry.key, entry]))

  return {
    ...summary(operator, locale),
    sampleData: Boolean(info.sampleData),
    label: text(info.label, locale),
    description: text(info.description, locale),
    pageDescription: text(info.pageDescription, locale),
    websiteUrl: info.websiteUrl ?? null,
    timetableUrl: info.timetableUrl ?? null,
    zoneCount: info.zoneCount ?? null,
    currency: info.currency || 'PLN',
    paymentInfo: text(info.paymentInfo, locale),
    paymentOnBoard: text(info.paymentOnBoard, locale),
    hotline: info.hotline ?? null,
    servicePoint: text(info.servicePoint, locale),
    verifiedAt: info.verifiedAt ?? null,
    purchaseMethods: purchaseMethods(operator, locale),
    tickets: (tickets?.tickets ?? []).map((ticket) => ({
      ...localize(ticket, locale),
      validation: (ticket.pairs ?? []).flatMap((key) => {
        const pair = pairs.get(key)
        const resolved = pair && resolvePair(pair, pairs, locale)
        return pair && resolved
          ? [{ type: pair.medium, onBoard: onBoardKind(pair.basedOn ?? pair.key), ...resolved }]
          : []
      }),
    })),
    ticketMedia: (tickets?.media ?? []).map(({ photo, ...item }) => ({
      ...localize(item, locale),
      photo: photo
        ? {
            image: media(operator, photo.image, locale)!,
            caption: pickLocale(photo.caption, locale),
            alt: text(photo.alt, locale),
          }
        : null,
    })),
    luggage: localize(tickets?.luggage ?? [], locale),
    concessions: tickets?.concessions ? localize(tickets.concessions, locale) : null,
    rulesNote: text(tickets?.rulesNote, locale),
    rulesUrl: tickets?.rulesUrl ?? null,
    zones: zones ? localize(zones, locale) : null,
    related: (info.related ?? []).map((row) => ({
      ...localize(row, locale),
      operator: summary(operators.get(row.operator)!, locale),
    })),
    sharedCities: Object.fromEntries(
      operator.cityIds
        .map((id) => cities.get(id)!)
        .filter((city) => city.operators.length > 1)
        .map((city) => [
          city.id,
          {
            operators: city.operators.map((slug) => ({
              slug,
              displayName: pickLocale(operators.get(slug)!.info.displayName, locale),
            })),
            primary: city.primary,
            lines: city.lines,
          },
        ]),
    ),
    sources: info.sources ? localize(info.sources, locale) : null,
    templates: {
      city: info.templates?.city ?? DEFAULT_TEMPLATE,
      operator: info.templates?.operator ?? DEFAULT_TEMPLATE,
    },
    blocks: info.blocks ?? [],
  }
}

export const getOperatorSlugs = () => [...getCatalog().operators.keys()]

export const getOperatorParams = (locale: Locale): OperatorParams[] =>
  [...getCatalog().operators.values()].map((operator) => operatorParams(operator, locale))

// With `country` (a page's params) the operator must live in that country; without it, any operator of that slug
export const getOperator = (
  slug: string,
  locale: Locale,
  country?: string,
): OperatorView | null => {
  const operator = getCatalog().operators.get(slug)
  if (!operator || (country && operatorParams(operator, locale).country !== country)) return null
  return view(operator, locale)
}

export const getOperatorSummaries = (locale: Locale): OperatorSummary[] =>
  [...getCatalog().operators.values()]
    .map((operator) => summary(operator, locale))
    .sort(byName(locale))

export const getCityParams = (locale: Locale): CityParams[] =>
  [...getCatalog().cities.values()].map((city) => cityParams(city, locale))

// Another city with the same name in the same language (e.g. Michałowice in two voivodeships): its page title needs the
// region, or both pages would share one title
export const hasNamesake = (city: CityRef, locale: Locale): boolean => {
  let same = 0
  for (const other of getCatalog().cities.values())
    if (pickLocale(other.name, locale) === city.name && ++same > 1) return true
  return false
}

export const getCity = (params: CityParams, locale: Locale): CityView | null => {
  const { cities, operators } = getCatalog()
  // `params` are the URL segments of `locale`
  const folders = translateParams(params, getRegionSlugs(), locale, defaultLocale)
  const city = folders && cities.get(cityId(folders))
  if (!city) return null
  const dates = city.operators.flatMap((id) => operators.get(id)?.info.verifiedAt ?? [])
  return {
    ...cityRef(city, locale),
    operators: city.operators,
    primary: city.primary,
    lines: city.lines,
    verifiedAt: dates.length ? dates.reduce((a, b) => (a > b ? a : b)) : null,
  }
}

// Only cities some operator serves exist at all, so every one has a page
export const getCities = (locale: Locale): CityRef[] =>
  [...getCatalog().cities.values()].map((city) => cityRef(city, locale)).sort(byName(locale))

// Every city and operator in every country, for the site-wide search. Written once per locale to
// /search/<locale>.json (app/(root)/search) and fetched by the browser; pages only carry the version
const POPULAR_COUNT = 3

// Per catalog (dev reloads the catalog on every request) and locale: every page asks for the version
const searchCache = new WeakMap<object, Map<Locale, SearchData>>()

export const getSearchData = (locale: Locale): SearchData => {
  const catalog = getCatalog()
  if (!searchCache.has(catalog)) searchCache.set(catalog, new Map())
  const cached = searchCache.get(catalog)!.get(locale)
  if (cached) return cached

  const { countries, cities, operators } = catalog
  const countryName = (slug: string) => {
    const country = countries.find((entry) => entry.slug === slug)
    return country ? pickLocale(country.name, locale) : null
  }
  const cityList = [...cities.values()]
  const docs: SearchDocument[] = [
    ...cityList.map((city) => ({
      id: `city:${city.id}`,
      kind: 'city' as const,
      slug: city.slug,
      params: cityParams(city, locale),
      name: pickLocale(city.name, locale),
      country: countryName(city.country),
      region: regionName(city.voivodeship, locale),
      keywords: '',
    })),
    ...[...operators.values()].map((operator) => ({
      id: `operator:${operator.slug}`,
      kind: 'operator' as const,
      slug: operator.slug,
      params: operatorParams(operator, locale),
      name: operator.info.name,
      country: countryName(operator.country),
      region: null,
      keywords: [
        operator.info.shortName,
        ...operator.cityIds.map((id) => pickLocale(cities.get(id)!.name, locale)),
      ]
        .filter(Boolean)
        .join(' '),
    })),
  ].sort(byName(locale))

  // No visit statistics in a static site: the cities most operators serve stand in for "popular"
  const popular = [...cityList]
    .sort(
      (a, b) =>
        b.operators.length - a.operators.length ||
        pickLocale(a.name, locale).localeCompare(pickLocale(b.name, locale), locale),
    )
    .slice(0, POPULAR_COUNT)
    .map((city) => `city:${city.id}`)

  // The version changes with the content and with the format, so browsers replace their stored copy
  const version = createHash('sha256')
    .update(JSON.stringify([SEARCH_FORMAT, locale, docs, popular]))
    .digest('hex')
    .slice(0, 16)

  const data: SearchData = { version, locale, docs, popular }
  searchCache.get(catalog)!.set(locale, data)
  return data
}

export const getSearchSource = (locale: Locale): SearchSource => {
  const { version } = getSearchData(locale)
  return { locale, version, url: `${searchDataPath(locale)}?v=${version}` }
}

// The loader guarantees every page kind has a default and that operators only name existing templates
export const getTemplate = (page: PageKind, name: string = DEFAULT_TEMPLATE): Template => {
  const template = getCatalog().templates[page].get(name)
  if (!template) throw new Error(`Template "${name}" for ${page} pages does not exist`)
  return template
}
