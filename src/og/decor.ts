import { readFileSync } from 'node:fs'
import path from 'node:path'

import { COLORS, GEOMETRY, type Layout, type OgSize } from './spec'

// Everything of the picture that is not text, as one SVG: the ticket, the perforation, the validator, the app icon
// and the black block. Text is laid over it by the template. SVG draws what satori's CSS subset cannot:
// repeating dashes (stroke-dasharray) and box-shadow rings (a larger shape behind).

// Content of src/app/icon.svg (the app icon, the single source), 64×64
const iconMarkup = () => {
  const svg = readFileSync(path.join(process.cwd(), 'src', 'app', 'icon.svg'), 'utf8')
  return svg.slice(svg.indexOf('>') + 1, svg.lastIndexOf('</svg>'))
}

// Where the brand block puts its icon and its title (the column's top block, content centred)
export const brandLayout = (layout: Layout, size: OgSize) => {
  const { column, brand } = GEOMETRY[layout][size]
  const content = brand.icon + brand.gap + brand.text
  const top = column.y + (brand.h - content) / 2
  return { centerX: column.x + column.w / 2, iconTop: top, textTop: top + brand.icon + brand.gap }
}

export const blockRect = (layout: Layout, size: OgSize) => {
  const { column, block } = GEOMETRY[layout][size]
  return { x: column.x, y: column.y + column.h - block.h, w: column.w, h: block.h }
}

const machine = (layout: Layout, size: OgSize) => {
  const { machine: m } = GEOMETRY[layout][size]
  const { ink, white, yellow, lamp, lampRim, check, panel } = COLORS
  const screenCx = m.screen.x + m.screen.w / 2
  const screenCy = m.screen.y + m.screen.h / 2
  const k = m.check / 24
  const lamps = m.lamps.xs
    .map((x) => {
      const r = m.lamps.size / 2
      const cx = x + r
      const cy = m.lamps.y + r
      return (
        `<circle cx="${cx}" cy="${cy}" r="${r + 6}" fill="rgba(34,197,94,0.28)"/>` +
        `<circle cx="${cx}" cy="${cy}" r="${r - 1}" fill="${lamp}" stroke="${lampRim}" stroke-width="2"/>`
      )
    })
    .join('')
  const lines = m.lines
    .map((l) => `<rect x="${l.x}" y="${l.y}" width="${l.w}" height="6" fill="${ink}"/>`)
    .join('')
  const { paper, body, slot, arrow, screen, dashes } = m
  return (
    `<g transform="translate(${m.x} ${m.y})">` +
    `<rect x="${paper.x + 2}" y="${paper.y + 2}" width="${paper.w - 4}" height="${paper.h - 4}" rx="${paper.r - 2}" fill="${white}" stroke="${ink}" stroke-width="4"/>` +
    lines +
    `<line x1="${dashes.x}" y1="${dashes.y + 2}" x2="${dashes.x + dashes.w}" y2="${dashes.y + 2}" stroke="${ink}" stroke-width="4" stroke-dasharray="${dashes.dash} ${dashes.gap}"/>` +
    `<path d="M0 ${m.h} V${body.y + body.r} A${body.r} ${body.r} 0 0 1 ${body.r} ${body.y} H${m.w - body.r} A${body.r} ${body.r} 0 0 1 ${m.w} ${body.y + body.r} V${m.h} Z" fill="${ink}"/>` +
    `<rect x="${slot.x + 1}" y="${slot.y + 1}" width="${slot.w - 2}" height="${slot.h - 2}" rx="${slot.h / 2 - 1}" fill="#000000" stroke="${panel}" stroke-width="2"/>` +
    `<polygon points="${arrow.x},${arrow.y} ${arrow.x + arrow.half * 2},${arrow.y} ${arrow.x + arrow.half},${arrow.y + 12}" fill="${yellow}"/>` +
    `<rect x="${screen.x + 1}" y="${screen.y + 1}" width="${screen.w - 2}" height="${screen.h - 2}" rx="11" fill="${white}" stroke="${panel}" stroke-width="2"/>` +
    `<path transform="translate(${screenCx - m.check / 2} ${screenCy - m.check / 2}) scale(${k})" d="M20 6 9 17l-5-5" fill="none" stroke="${check}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>` +
    lamps +
    `</g>`
  )
}

export const decorSvg = (layout: Layout, size: OgSize) => {
  const g = GEOMETRY[layout][size]
  const { ink, yellow } = COLORS
  const { brand } = g
  const { centerX, iconTop } = brandLayout(layout, size)
  const iconX = centerX - brand.icon / 2
  const ring = 6
  const radius = brand.iconRadius
  const block = blockRect(layout, size)
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${g.width}" height="${g.height}" viewBox="0 0 ${g.width} ${g.height}">` +
    `<rect width="${g.width}" height="${g.height}" fill="${ink}"/>` +
    `<rect x="40" y="40" width="${g.width - 80}" height="${g.height - 80}" rx="28" fill="${yellow}"/>` +
    machine(layout, size) +
    `<line x1="416" y1="80" x2="416" y2="${g.height - 80}" stroke="${ink}" stroke-width="4" stroke-dasharray="18 14"/>` +
    `<circle cx="416" cy="40" r="28" fill="${ink}"/><circle cx="416" cy="${g.height - 40}" r="28" fill="${ink}"/>` +
    `<rect x="${iconX - ring}" y="${iconTop - ring}" width="${brand.icon + 2 * ring}" height="${brand.icon + 2 * ring}" rx="${radius + ring}" fill="${ink}"/>` +
    `<svg x="${iconX}" y="${iconTop}" width="${brand.icon}" height="${brand.icon}" viewBox="0 0 64 64">${iconMarkup()}</svg>` +
    `<rect x="${block.x}" y="${block.y}" width="${block.w}" height="${block.h}" rx="20" fill="${ink}"/>` +
    `</svg>`
  )
}
