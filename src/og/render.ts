import { Resvg } from '@resvg/resvg-js'
import satori from 'satori'

import { blockRect, brandLayout, decorSvg } from './decor'
import { blockHeight, fitText, LINE_HEIGHT, OgTextError, PAGE_LINE_HEIGHT } from './fit'
import { FONT_FAMILY, satoriFonts } from './fonts'
import {
  BRAND,
  COLORS,
  DIMENSIONS,
  GEOMETRY,
  layoutOf,
  type Layout,
  type OgSize,
  type OgType,
} from './spec'

type El = { type: string; props: Record<string, unknown> }
const h = (
  type: string,
  style: Record<string, unknown>,
  children?: unknown,
  extra: Record<string, unknown> = {},
): El => ({
  type,
  props: { style: { display: 'flex', ...style }, children, ...extra },
})

const textLine = (
  text: string,
  fontSize: number,
  color: string,
  lineHeight = LINE_HEIGHT,
  letterSpacing = 0,
) =>
  h(
    'div',
    { fontSize, lineHeight, color, letterSpacing, whiteSpace: 'nowrap', fontWeight: 900 },
    text,
  )

export type OgText = { type: OgType; name: string; slogan: string }

// The black block's texts: name + slogan for a city or an operator, the slogan alone for the shared page picture
const blockTexts = (layout: Layout, size: OgSize, { name, slogan }: OgText) => {
  const block = blockRect(layout, size)
  const isPage = layout === 'page'
  const fitName = isPage ? null : fitText(name, 'name')
  const fitSlogan = fitText(slogan, isPage ? 'pageSlogan' : 'slogan')
  const lineHeight = isPage ? PAGE_LINE_HEIGHT : LINE_HEIGHT
  const gap = isPage ? 0 : 16
  const needed =
    blockHeight(lineHeight, ...(fitName ? [fitName, fitSlogan] : [fitSlogan])) + gap + 16
  // The black block has no room for the texts: stop, never overflow
  if (needed > block.h) {
    throw new OgTextError(
      `Open Graph "${isPage ? '' : `${name}" + "`}${slogan}" need ${Math.ceil(needed)}px, the black block is ${block.h}px high. Shorten ${isPage ? 'it' : 'one of them'}.`,
    )
  }
  const lines = (fitted: { lines: string[]; fontSize: number }, color: string) =>
    h(
      'div',
      { flexDirection: 'column', alignItems: 'center' },
      fitted.lines.map((line) => textLine(line, fitted.fontSize, color, lineHeight)),
    )
  return {
    block,
    gap,
    children: [...(fitName ? [lines(fitName, COLORS.white)] : []), lines(fitSlogan, COLORS.yellow)],
  }
}

// The picture as a satori tree: the decor image with the text laid over it
const tree = (size: OgSize, text: OgText) => {
  const layout = layoutOf(text.type)
  const g = GEOMETRY[layout][size]
  const { width, height } = DIMENSIONS[size]
  const { block, gap, children } = blockTexts(layout, size, text)
  const brand = brandLayout(layout, size)
  const decor = `data:image/svg+xml;base64,${Buffer.from(decorSvg(layout, size)).toString('base64')}`

  return h('div', { position: 'relative', width, height, fontFamily: FONT_FAMILY }, [
    h('img', { position: 'absolute', left: 0, top: 0 }, undefined, { src: decor, width, height }),
    h(
      'div',
      {
        position: 'absolute',
        left: g.column.x,
        top: brand.textTop,
        width: g.column.w,
        justifyContent: 'center',
      },
      textLine(BRAND, g.brand.text, COLORS.ink, 1, -0.02 * g.brand.text),
    ),
    h(
      'div',
      {
        position: 'absolute',
        left: block.x,
        top: block.y,
        width: block.w,
        height: block.h,
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap,
      },
      children,
    ),
  ])
}

export const renderOg = async (size: OgSize, text: OgText): Promise<Buffer> => {
  const { width, height } = DIMENSIONS[size]
  const svg = await satori(tree(size, text) as never, { width, height, fonts: satoriFonts() })
  return new Resvg(svg, { fitTo: { mode: 'original' } }).render().asPng()
}
