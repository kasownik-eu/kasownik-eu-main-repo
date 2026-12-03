import { textWidth } from './fonts'

// The text size rule of the Open Graph image (og/README.md). Widths are measured on the real font.
//  - name (base 64 px): one line from 64 to 48 px in steps of 2, then two lines from 56 down to 36 px;
//  - slogan (base 48 px): one line from 48 to 36 px, then two lines (40 down to 28 px);
//  - slogan of the shared page picture (base 54 px, og/reference/pages-*.png): one line from 54 to 42 px, then two
//    lines from 40 down to 28 px.
// Lines break at spaces only, never at a hyphen. What does not fit is an error: the build stops with a message
// naming the text instead of printing something cut off.

export const MAX_LINE_WIDTH = 600
export const LINE_HEIGHT = 1.15
// Line height of the slogan in the shared page picture
export const PAGE_LINE_HEIGHT = 1.12

export type Fitted = { lines: string[]; fontSize: number }

export class OgTextError extends Error {}

const RULES = {
  name: { one: [64, 48], two: [56, 36] },
  slogan: { one: [48, 36], two: [40, 28] },
  pageSlogan: { one: [54, 42], two: [40, 28] },
} as const
export type TextKind = keyof typeof RULES

const STEP = 2

// The split into two lines whose longer line is the shortest
const balancedSplit = (words: string[], measure: (text: string) => number) => {
  let best: { lines: string[]; width: number } | null = null
  for (let i = 1; i < words.length; i++) {
    const lines = [words.slice(0, i).join(' '), words.slice(i).join(' ')]
    const width = Math.max(...lines.map(measure))
    if (!best || width < best.width) best = { lines, width }
  }
  return best
}

export const fitText = (text: string, kind: TextKind): Fitted => {
  const value = text.trim().replace(/\s+/g, ' ')
  const rule = RULES[kind]
  for (let size = rule.one[0]; size >= rule.one[1]; size -= STEP) {
    if (textWidth(value, size) <= MAX_LINE_WIDTH) return { lines: [value], fontSize: size }
  }
  const words = value.split(' ')
  for (let size = rule.two[0]; size >= rule.two[1]; size -= STEP) {
    const split = balancedSplit(words, (line) => textWidth(line, size))
    if (split && split.width <= MAX_LINE_WIDTH) return { lines: split.lines, fontSize: size }
  }
  throw new OgTextError(
    `Open Graph ${kind} "${text}" does not fit in two lines of ${MAX_LINE_WIDTH}px at ${rule.two[1]}px. ` +
      (kind === 'name'
        ? 'Shorten it (displayName in operator.json).'
        : 'Shorten the translation (messages Og.slogan).'),
  )
}

export const blockHeight = (lineHeight: number, ...parts: Fitted[]) =>
  parts.reduce((sum, { lines, fontSize }) => sum + lines.length * fontSize * lineHeight, 0)
