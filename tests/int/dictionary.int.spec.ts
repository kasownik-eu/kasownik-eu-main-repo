import path from 'path'
import { describe, expect, it } from 'vitest'

import { missingParams, resolveChannel, resolvePair } from '@/content/dictionary'
import { dictionaryChannelsFile, dictionaryPairsFile } from '@/content/schema'
import { loadCatalog } from '@/content/load'

const text = (pl: string, en = pl) => ({ pl, en })
const channel = (steps: { pl: string; en: string }[], params?: string[]) => ({
  key: 'office',
  channel: 'office',
  title: text('T'),
  useWhen: text('U'),
  doNotUseWhen: text('D'),
  context: 'ctx',
  params,
  steps: steps.map((t) => ({ kind: 'buy', text: t })),
})

describe('shared dictionary', () => {
  const { dictionary } = loadCatalog(path.resolve('data'))

  it('has unique keys and every pair based on an existing pair', () => {
    expect(dictionary.channels.length).toBeGreaterThan(0)
    const keys = dictionary.pairs.map((pair) => pair.key)
    expect(new Set(keys).size).toBe(keys.length)
    for (const pair of dictionary.pairs.filter((pair) => pair.basedOn))
      expect(keys).toContain(pair.basedOn)
  })

  it('requires every placeholder to be declared in params, and every param to be used', () => {
    expect(
      dictionaryChannelsFile.safeParse([channel([text('Idź na <infoUrl>')], ['infoUrl'])]).success,
    ).toBe(true)
    expect(dictionaryChannelsFile.safeParse([channel([text('Idź na <infoUrl>')])]).success).toBe(
      false,
    )
    expect(dictionaryChannelsFile.safeParse([channel([text('Idź')], ['infoUrl'])]).success).toBe(
      false,
    )
  })

  it('needs steps, or basedOn with appended steps', () => {
    const base = {
      key: 'x',
      ticketType: 'time-single',
      medium: 'paper',
      title: text('T'),
      useWhen: text('U'),
      doNotUseWhen: text('D'),
      context: 'ctx',
    }
    expect(dictionaryPairsFile.safeParse([base]).success).toBe(false)
    expect(
      dictionaryPairsFile.safeParse([{ ...base, action: text('A'), steps: [{ text: text('S') }] }])
        .success,
    ).toBe(true)
    expect(
      dictionaryPairsFile.safeParse([{ ...base, basedOn: 'y', steps: [{ text: text('S') }] }])
        .success,
    ).toBe(false)
    expect(
      dictionaryPairsFile.safeParse([{ ...base, basedOn: 'y', appendSteps: [{ text: text('S') }] }])
        .success,
    ).toBe(true)
  })
})

describe('dictionary schema checks', () => {
  it('rejects texts whose Polish and English placeholders differ', () => {
    expect(
      dictionaryChannelsFile.safeParse([
        channel([{ pl: 'Idź na <infoUrl>', en: 'Go to the site' }], ['infoUrl']),
      ]).success,
    ).toBe(false)
  })

  it('rejects duplicate step variants', () => {
    const variant = { only: 'app', text: text('A') }
    const entry = channel([text('S')])
    entry.steps[0] = { ...entry.steps[0], variants: [variant, variant] } as never
    expect(dictionaryChannelsFile.safeParse([entry]).success).toBe(false)
  })
})

describe('resolving dictionary keys', () => {
  const { dictionary } = loadCatalog(path.resolve('data'))
  const channel = (key: string) => dictionary.channels.find((entry) => entry.key === key)!

  it('picks the step variant and fills <accessPlace> from the operator access', () => {
    const entry = channel('app-operator-activate-in-vehicle')
    const both = resolveChannel(
      entry,
      { access: 'both', webShopUrl: 'https://x.pl' },
      dictionary.glossary,
      'pl',
    )
    expect(both[0].text).toContain('albo wejdź na stronę https://x.pl')
    expect(both[2].text).toBe(
      'Zaraz po wejściu do pojazdu aktywuj bilet w aplikacji lub na stronie.',
    )
    const app = resolveChannel(entry, { access: 'app' }, dictionary.glossary, 'en')
    expect(app[0].text).toBe('Before boarding, download the app and log in or create an account.')
    expect(app[2].text).toBe('Activate the ticket in the app right after boarding.')
    const web = resolveChannel(
      entry,
      { access: 'web', webShopUrl: 'https://x.pl' },
      dictionary.glossary,
      'pl',
    )
    expect(web[0].text).toBe(
      'Przed wejściem do pojazdu wejdź na stronę https://x.pl i zaloguj się lub załóż konto.',
    )
  })

  it('reports the parameters a channel still needs', () => {
    expect(missingParams(channel('app-operator-scan-qr'), null).sort()).toEqual([
      'access',
      'webShopUrl',
    ])
    expect(missingParams(channel('app-operator-scan-qr'), { access: 'app' })).toEqual([])
    expect(missingParams(channel('app-operator-scan-qr'), { access: 'web' })).toEqual([
      'webShopUrl',
    ])
    expect(missingParams(channel('city-card-office'), { cityCard: { pl: 'x' } }).sort()).toEqual([
      'infoUrl',
      'servicePoint',
    ])
    expect(missingParams(channel('office'), null)).toEqual([])
  })

  it('appends the commission to the payment step of a driver channel', () => {
    const steps = resolveChannel(
      channel('driver-card-validated-ticket'),
      { commission: { pl: 'Prowizja 1 zł.' } },
      dictionary.glossary,
      'pl',
    )
    expect(steps[1].text).toBe(
      'Zapłać kierowcy kartą. Kierowca nie przyjmuje gotówki. Prowizja 1 zł.',
    )
  })

  it('gives a -timed pair the texts of its base plus one step', () => {
    const pairs = new Map(dictionary.pairs.map((entry) => [entry.key, entry]))
    const base = resolvePair(pairs.get('paper-unvalidated')!, pairs, 'pl')!
    const timed = resolvePair(pairs.get('paper-unvalidated-timed')!, pairs, 'pl')!
    expect(timed.action).toBe(base.action)
    expect(timed.steps).toEqual([...base.steps, expect.stringContaining('Jednorazowe skasowanie')])
  })
})
