import path from 'path'
import { describe, expect, it } from 'vitest'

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
