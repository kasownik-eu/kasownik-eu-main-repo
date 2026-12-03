import { Resvg } from '@resvg/resvg-js'
import satori from 'satori'

import { blockRect, brandLayout, decorSvg } from './decor'
import { blockHeight, fitText, LINE_HEIGHT, OgTextError } from './fit'
import { FONT_FAMILY, satoriFonts } from './fonts'
import { BRAND, COLORS, GEOMETRY, type OgSize } from './spec'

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

export type OgText = { name: string; slogan: string }

// The picture as a satori tree: the decor image with the text laid over it
const tree = (size: OgSize, { name, slogan }: OgText) => {
  const g = GEOMETRY[size]
  const fitName = fitText(name, 'name')
  const fitSlogan = fitText(slogan, 'slogan')
  const block = blockRect(size)
  const needed = blockHeight(fitName, fitSlogan) + 16
  // The black block has no room for the texts: stop, never overflow
  if (needed + 16 > block.h) {
    throw new OgTextError(
      `Open Graph "${name}" + "${slogan}" need ${Math.ceil(needed + 16)}px, the black block is ${block.h}px high. Shorten one of them.`,
    )
  }
  const brand = brandLayout(size)
  const decor = `data:image/svg+xml;base64,${Buffer.from(decorSvg(size)).toString('base64')}`

  return h(
    'div',
    { position: 'relative', width: g.width, height: g.height, fontFamily: FONT_FAMILY },
    [
      h('img', { position: 'absolute', left: 0, top: 0 }, undefined, {
        src: decor,
        width: g.width,
        height: g.height,
      }),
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
          gap: 16,
        },
        [
          h(
            'div',
            { flexDirection: 'column', alignItems: 'center' },
            fitName.lines.map((line) => textLine(line, fitName.fontSize, COLORS.white)),
          ),
          h(
            'div',
            { flexDirection: 'column', alignItems: 'center' },
            fitSlogan.lines.map((line) => textLine(line, fitSlogan.fontSize, COLORS.yellow)),
          ),
        ],
      ),
    ],
  )
}

export const renderOg = async (size: OgSize, text: OgText): Promise<Buffer> => {
  const { width, height } = GEOMETRY[size]
  const svg = await satori(tree(size, text) as never, { width, height, fonts: satoriFonts() })
  return new Resvg(svg, { fitTo: { mode: 'original' } }).render().asPng()
}
