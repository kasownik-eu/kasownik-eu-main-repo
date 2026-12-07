import type { locales } from './enums'
import type {
  DictionaryChannelsFile,
  DictionaryGlossaryFile,
  DictionaryPairsFile,
  PurchaseFile,
} from './schema'

// Turns dictionary keys into the texts a page shows. No file access: the loader checks the keys with it, the content
// views (src/content/index.ts) render with it.

type Locale = (typeof locales)[number]
export type Channel = DictionaryChannelsFile[number]
export type Pair = DictionaryPairsFile[number]
export type Params = NonNullable<PurchaseFile[number]['params']>

// `links`: the URL values filled into `text` (`<webShopUrl>`, `<infoUrl>`), which the page renders as links
export type ChannelStep = { kind: 'buy' | 'validate'; text: string; links?: string[] }
export type ResolvedPair = { action: string; when: string | null; steps: string[] }

type Text = { pl: string; en: string }
const pick = (text: Text, locale: Locale) => text[locale]
const pickOptional = (text: { pl: string; en?: string } | null | undefined, locale: Locale) =>
  text ? (text[locale] ?? text.pl) : null

// The step texts for the operator's `access`: a variant when only the app or only a website is offered
const textOf = (step: Channel['steps'][number], params: Params | null | undefined) => {
  const only = params?.access === 'app' || params?.access === 'web' ? params.access : null
  return (only && step.variants?.find((variant) => variant.only === only)?.text) || step.text
}

const placeholders = (text: string) => [...text.matchAll(/<([^<>]*)>/g)].map((match) => match[1])

// The glossary lists the three phrases of `<accessPlace>`; the operator's `access` picks one
const ACCESS_TERM = {
  app: 'w aplikacji',
  web: 'na stronie',
  both: 'w aplikacji lub na stronie',
} as const
export const accessPlaceTerms = Object.values(ACCESS_TERM)

const accessPlace = (
  access: keyof typeof ACCESS_TERM,
  glossary: DictionaryGlossaryFile,
  locale: Locale,
) => {
  const term = glossary.find((entry) => entry.term.pl === ACCESS_TERM[access])
  return term ? pick(term.term, locale) : ACCESS_TERM[access]
}

// Placeholders whose value is a URL
const URL_PARAMS = new Set<string>(['webShopUrl', 'infoUrl'])

// Parameters the channel needs from the method (`access`, `servicePoint`...) that are missing
export const missingParams = (channel: Channel, params: Params | null | undefined) => {
  const missing = new Set<string>()
  const needsAccess = channel.steps.some(
    (step) => step.variants?.length || placeholders(step.text.pl).includes('accessPlace'),
  )
  if (needsAccess && !params?.access) missing.add('access')
  for (const step of channel.steps) {
    for (const name of placeholders(textOf(step, params).pl)) {
      if (name === 'accessPlace') continue
      if (!params?.[name as keyof Params]) missing.add(name)
    }
  }
  return [...missing]
}

export const resolveChannel = (
  channel: Channel,
  params: Params | null | undefined,
  glossary: DictionaryGlossaryFile,
  locale: Locale,
): ChannelStep[] =>
  channel.steps.map((step, index) => {
    let text = pick(textOf(step, params), locale)
    const links: string[] = []
    text = text.replace(/<([^<>]*)>/g, (whole, name: string) => {
      if (name === 'accessPlace')
        return params?.access ? accessPlace(params.access, glossary, locale) : whole
      const value = params?.[name as keyof Params]
      if (typeof value === 'string') {
        if (URL_PARAMS.has(name)) links.push(value)
        return value
      }
      return pickOptional(value as { pl: string; en?: string } | null | undefined, locale) ?? whole
    })
    // The commission belongs to the payment step of the driver channels
    const commission = pickOptional(params?.commission, locale)
    if (channel.channel === 'driver' && index === 1 && commission) text = `${text} ${commission}`
    return links.length ? { kind: step.kind, text, links } : { kind: step.kind, text }
  })

// A pair with `basedOn` takes the texts of its base and appends its own steps
export const resolvePair = (
  pair: Pair,
  pairs: ReadonlyMap<string, Pair>,
  locale: Locale,
): ResolvedPair | null => {
  const base = pair.basedOn ? pairs.get(pair.basedOn) : pair
  if (!base?.action || !base.steps) return null
  return {
    action: pick(base.action, locale),
    when: base.when ? pick(base.when, locale) : null,
    steps: [...base.steps, ...(pair.basedOn ? (pair.appendSteps ?? []) : [])].map((step) =>
      pick(step.text, locale),
    ),
  }
}
