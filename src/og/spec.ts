// Geometry of the Open Graph images ("3B" layout, geometry tables in og/README.md). No dependencies on fonts
// or renderers, so the pages can import it for their metadata.

export const OG_SIZES = ['og', 'twitter'] as const
export type OgSize = (typeof OG_SIZES)[number]
// `page`: the one picture per language that every other page shares (home, lists): brand + slogan, no name
export type OgType = 'city' | 'operator' | 'page'
// Two layouts: a name block (city, operator) and a slogan-only block (page)
export type Layout = 'entity' | 'page'
export const layoutOf = (type: OgType): Layout => (type === 'page' ? 'page' : 'entity')
export const DIMENSIONS: Record<OgSize, { width: number; height: number }> = {
  og: { width: 1200, height: 630 },
  twitter: { width: 1200, height: 600 },
}

export const OG_DIR = 'og'
export const MAX_FILE_BYTES = 300 * 1024
export const BRAND = 'Kasownik.eu'

// Every measure is in pixels of the final image
export type Geometry = {
  width: number
  height: number
  // The right column: brand block on top, black name block below
  column: { x: number; y: number; w: number; h: number }
  brand: { h: number; icon: number; iconRadius: number; text: number; gap: number }
  block: { h: number }
  machine: {
    x: number
    y: number
    w: number
    h: number
    paper: { x: number; y: number; w: number; h: number; r: number }
    lines: { x: number; y: number; w: number }[]
    dashes: { x: number; y: number; w: number; dash: number; gap: number }
    body: { y: number; r: number }
    slot: { x: number; y: number; w: number; h: number }
    arrow: { x: number; y: number; half: number }
    screen: { x: number; y: number; w: number; h: number }
    check: number
    lamps: { xs: number[]; y: number; size: number }
  }
}

const ENTITY: Record<OgSize, Geometry> = {
  og: {
    width: 1200,
    height: 630,
    column: { x: 456, y: 76, w: 668, h: 478 },
    brand: { h: 228, icon: 120, iconRadius: 26, text: 90, gap: 18 },
    block: { h: 230 },
    machine: {
      x: 80,
      y: 160,
      w: 300,
      h: 430,
      paper: { x: 88, y: 8, w: 125, h: 188, r: 10 },
      lines: [
        { x: 102, y: 28, w: 95 },
        { x: 102, y: 44, w: 65 },
        { x: 102, y: 85, w: 80 },
      ],
      dashes: { x: 91, y: 66, w: 118, dash: 9, gap: 6 },
      body: { y: 125, r: 25 },
      slot: { x: 70, y: 148, w: 160, h: 18 },
      arrow: { x: 140, y: 175, half: 10 },
      screen: { x: 28, y: 205, w: 245, h: 100 },
      check: 72,
      lamps: { xs: [85, 139, 192], y: 332, size: 22 },
    },
  },
  twitter: {
    width: 1200,
    height: 600,
    column: { x: 456, y: 66, w: 668, h: 468 },
    brand: { h: 224, icon: 112, iconRadius: 24, text: 88, gap: 14 },
    block: { h: 224 },
    machine: {
      x: 85,
      y: 154,
      w: 283,
      h: 406,
      paper: { x: 83, y: 7, w: 118, h: 177, r: 9 },
      lines: [
        { x: 97, y: 26, w: 90 },
        { x: 97, y: 41, w: 61 },
        { x: 97, y: 80, w: 76 },
      ],
      dashes: { x: 86, y: 63, w: 111, dash: 8, gap: 6 },
      body: { y: 118, r: 24 },
      slot: { x: 66, y: 139, w: 151, h: 17 },
      arrow: { x: 132, y: 165, half: 9 },
      screen: { x: 26, y: 194, w: 231, h: 94 },
      check: 68,
      lamps: { xs: [80, 131, 182], y: 314, size: 21 },
    },
  },
}

// Slogan-only layout (og/README.md, "Obrazek zwykłych stron"): bigger brand, a low black block with one line of slogan
const page = (
  size: OgSize,
  brand: Geometry['brand'],
  blockH: number,
  machineX: number,
): Geometry => ({
  ...ENTITY[size],
  brand,
  block: { h: blockH },
  machine: { ...ENTITY[size].machine, x: machineX },
})

export const GEOMETRY: Record<Layout, Record<OgSize, Geometry>> = {
  entity: ENTITY,
  page: {
    og: page('og', { h: 342, icon: 168, iconRadius: 37, text: 100, gap: 26 }, 112, 77),
    twitter: page('twitter', { h: 336, icon: 164, iconRadius: 36, text: 98, gap: 24 }, 108, 85),
  },
}

export const COLORS = {
  ink: '#111111',
  yellow: '#FFC400',
  white: '#FFFFFF',
  lamp: '#22C55E',
  lampRim: '#86EFAC',
  check: '#15803D',
  panel: '#3A4558',
}
