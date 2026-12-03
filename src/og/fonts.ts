import { readFileSync } from 'node:fs'
import path from 'node:path'
import opentype, { type Font, type Glyph } from 'opentype.js'

// Roboto 900, one WOFF per script subset (WOFF, not WOFF2: satori reads only WOFF). The order is the fallback order.
// A new language only needs its subset in this list, e.g. `greek`.
const SUBSETS = ['latin', 'latin-ext', 'cyrillic']

const fontFile = (subset: string) =>
  path.join(
    process.cwd(),
    'node_modules',
    '@fontsource',
    'roboto',
    'files',
    `roboto-${subset}-900-normal.woff`,
  )

type Loaded = { data: Buffer; font: Font }
let loaded: Loaded[] | undefined
const load = () =>
  (loaded ??= SUBSETS.map((subset) => {
    const data = readFileSync(fontFile(subset))
    const font = opentype.parse(
      data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer,
    )
    return { data, font }
  }))

// For satori
// Satori does not fall back between fonts of one name, so every subset gets its own name and `FONT_FAMILY`
// lists them in order (the CSS fallback list)
const fontName = (subset: string) => `Roboto ${subset}`
export const FONT_FAMILY = SUBSETS.map((subset) => `"${fontName(subset)}"`).join(', ')
export const satoriFonts = () =>
  load().map(({ data }, i) => ({
    name: fontName(SUBSETS[i]),
    data,
    weight: 900 as const,
    style: 'normal' as const,
  }))

// Real width of a text in px (advance widths and kerning of the font that has each glyph), not a guess from
// the number of characters. `letterSpacing` is in em.
export const textWidth = (text: string, size: number, letterSpacing = 0) => {
  const fonts = load()
  let width = 0
  let previous: { font: Font; glyph: Glyph } | null = null
  for (const char of text) {
    const font = fonts.find(({ font }) => font.charToGlyphIndex(char) > 0)?.font ?? fonts[0].font
    const glyph = font.charToGlyph(char)
    const scale = size / font.unitsPerEm
    if (previous && previous.font === font)
      width += font.getKerningValue(previous.glyph, glyph) * scale
    width += (glyph.advanceWidth ?? 0) * scale + letterSpacing * size
    previous = { font, glyph }
  }
  return width
}
