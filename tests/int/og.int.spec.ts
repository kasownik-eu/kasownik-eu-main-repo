// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { fitText, MAX_LINE_WIDTH, OgTextError } from '@/og/fit'
import { textWidth } from '@/og/fonts'
import { ogFiles } from '@/og/meta'
import { renderOg } from '@/og/render'
import { MAX_FILE_BYTES } from '@/og/spec'

import en from '../../messages/en.json'
import pl from '../../messages/pl.json'

describe('Open Graph text size rule', () => {
  it('keeps a short name on one line at the base size', () => {
    expect(fitText('Katowice', 'name')).toEqual({ lines: ['Katowice'], fontSize: 64 })
    expect(fitText('MPK Kraków', 'name')).toMatchObject({ lines: ['MPK Kraków'], fontSize: 64 })
  })

  it('shrinks a long name on one line, in steps of 2 px, down to 48 px', () => {
    const fitted = fitText('MZK Gorzów Wielkopolski', 'name')
    expect(fitted.lines).toHaveLength(1)
    expect(fitted.fontSize).toBeLessThan(64)
    expect(fitted.fontSize).toBeGreaterThanOrEqual(48)
    expect(fitted.fontSize % 2).toBe(0)
    expect(textWidth(fitted.lines[0], fitted.fontSize)).toBeLessThanOrEqual(MAX_LINE_WIDTH)
    // the next size up would not fit
    expect(textWidth(fitted.lines[0], fitted.fontSize + 2)).toBeGreaterThan(MAX_LINE_WIDTH)
  })

  it('wraps a name that needs more than one line at 48 px at spaces, from 56 px down', () => {
    const name = 'Komunikacja Beskidzka Bielsko-Biała'
    const fitted = fitText(name, 'name')
    expect(fitted.lines).toEqual(['Komunikacja Beskidzka', 'Bielsko-Biała'])
    expect(fitted.fontSize).toBeLessThanOrEqual(56)
    expect(fitted.fontSize).toBeGreaterThanOrEqual(36)
    for (const line of fitted.lines)
      expect(textWidth(line, fitted.fontSize)).toBeLessThanOrEqual(MAX_LINE_WIDTH)
    // spaces only: the hyphenated word stays whole and nothing is lost
    expect(fitted.lines.join(' ')).toBe(name)
  })

  it('fails on a name that does not fit in two lines, naming it', () => {
    const name =
      'Przedsiębiorstwo Komunikacji Miejskiej Spółka z ograniczoną odpowiedzialnością we Wrocławiu'
    expect(() => fitText(name, 'name')).toThrow(OgTextError)
    expect(() => fitText(name, 'name')).toThrow(/Przedsiębiorstwo Komunikacji Miejskiej/)
    // one word wider than a line cannot be wrapped, and is never broken at a hyphen
    expect(() =>
      fitText('Zakład-Komunikacji-Miejskiej-w-Bielsku-Białej-Spółka-Akcyjna', 'name'),
    ).toThrow(OgTextError)
  })

  it('fits the slogans of every language on one line', () => {
    for (const messages of [pl, en]) {
      expect(fitText(messages.Og.slogan, 'slogan')).toMatchObject({ fontSize: 48 })
    }
  })

  it('wraps and fails slogans by the same rule', () => {
    expect(
      fitText('Bilety krok po kroku w komunikacji miejskiej całej Polski', 'slogan').lines,
    ).toHaveLength(2)
    expect(() => fitText('Bilety '.repeat(30), 'slogan')).toThrow(/slogan/)
  })

  it('measures every script of the font (Latin Extended and Cyrillic)', () => {
    expect(textWidth('Biała', 64)).toBeGreaterThan(0)
    expect(textWidth('Біла Церква', 64)).toBeGreaterThan(textWidth('Біла', 64))
  })
})

describe('Open Graph images', () => {
  const input = {
    locale: 'pl',
    type: 'city',
    slug: 'katowice',
    name: 'Katowice',
    slogan: 'Bilety krok po kroku',
  } as const

  it('names files by locale, type, slug, content hash and size', () => {
    const files = ogFiles(input)
    expect(files.og.url).toMatch(/^\/og\/pl\/city\/katowice-[0-9a-f]{10}-1200x630\.png$/)
    expect(files.twitter.url).toMatch(/^\/og\/pl\/city\/katowice-[0-9a-f]{10}-1200x600\.png$/)
    expect(files.og.url).not.toBe(ogFiles({ ...input, name: 'Katowice Zachód' }).og.url)
    expect(files.og.url).not.toBe(ogFiles({ ...input, slogan: 'Tickets' }).og.url)
    expect(files.og.url).toBe(ogFiles({ ...input }).og.url)
  })

  it.each([
    ['og', 1200, 630],
    ['twitter', 1200, 600],
  ] as const)('draws a %s PNG of %i×%i px under the size limit', async (size, width, height) => {
    const png = await renderOg(size, { name: 'MZK Bielsko-Biała', slogan: 'Bilety krok po kroku' })
    expect(png.subarray(1, 4).toString()).toBe('PNG')
    expect(png.readUInt32BE(16)).toBe(width)
    expect(png.readUInt32BE(20)).toBe(height)
    expect(png.length).toBeLessThan(MAX_FILE_BYTES)
  })

  it('refuses a name that does not fit instead of drawing it', async () => {
    await expect(
      renderOg('og', { name: 'X '.repeat(80), slogan: 'Bilety krok po kroku' }),
    ).rejects.toThrow(OgTextError)
  })
})
