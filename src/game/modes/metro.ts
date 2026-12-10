import type { GameMode } from '../core/mode'
import { COIN, coinSvg } from '../../lib/pickupSvgs'
import { baseTuning, building, signal, ticket, tree, validator } from './shared'

// A London Underground tube train from above, facing +x, in 2.5D like the obstacles: a light grey roof, round in
// section (darker towards the edges), the red door pairs showing at both of its edges, and below it the side wall,
// white with red doors and a blue band at the bottom. The cab ends in a flat red face with a dark windscreen, the
// door window in the middle and a lamp at each corner. Short cars, so it bends sharply, like a tram. Drawn at twice
// the size (viewBox) for easier numbers
const W = 26
const H = 11

const section = (body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W * 2} ${H * 2}" width="${W}" height="${H}"><defs>
<linearGradient id="r" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#c3c9d1"/><stop offset=".25" stop-color="#eceff2"/><stop offset=".6" stop-color="#e3e7eb"/><stop offset="1" stop-color="#b9c0c9"/></linearGradient>
</defs>${body}</svg>`

const RED = '#dc241f'
const BLUE = '#0019a8'
const WALL = '#f5f6f8'

// Door pairs, as x ranges along the car
const DOORS = [
  [7, 15],
  [33, 41],
]
// The side wall seen below the roof: white, red doors, blue band
const wall = (length: number) =>
  `<rect x="0" y="4" width="${length}" height="18" rx="2.500" fill="${WALL}"/>
<rect x="0" y="19.600" width="${length}" height="2.400" fill="${BLUE}"/>
${DOORS.map(([a, b]) => `<rect x="${a}" y="15.500" width="${b - a}" height="4.100" fill="${RED}"/><path d="M${(a + b) / 2} 15.500v4.100" stroke="#8e1512" stroke-width=".6"/>`).join('')}`
// The roof, round in section, with the tops of the red doors at both edges
const roof = (length: number) =>
  `<rect x="0" y=".5" width="${length}" height="16" rx="2.500" fill="url(#r)" stroke="#9aa2ad" stroke-width=".8"/>
${DOORS.map(([a, b]) => `<rect x="${a}" y="1" width="${b - a}" height="1.800" fill="${RED}"/><rect x="${a}" y="14.200" width="${b - a}" height="1.800" fill="${RED}"/>`).join('')}`
// Ends of a car: the dark gangway
const ends = (length: number) =>
  `<rect x="0" y="1.500" width="1.400" height="19" fill="#4b525c"/><rect x="${length - 1.4}" y="1.500" width="1.400" height="19" fill="#4b525c"/>`
// Small vents along the middle of the roof
const vents =
  '<rect x="20" y="6.700" width="4" height="3" rx=".6" fill="#aab2bc"/><rect x="28" y="6.700" width="4" height="3" rx=".6" fill="#aab2bc"/>'

const car = section(`${wall(52)}${roof(52)}${vents}${ends(52)}`)

// The cab: the roof stops short of the front, the red end wraps over it, then the flat red face with its windows
const head = section(`${wall(52)}
<rect x="42" y="4" width="10" height="18" fill="${RED}"/><rect x="42" y="19.600" width="10" height="2.400" fill="#1d2a6b"/>
${roof(45)}${vents}
<rect x="1" y="1.500" width="1.400" height="19" fill="#4b525c"/>
<path d="M40.500 .5h7v16h-7z" fill="${RED}"/><path d="M41.500 1.600h5" stroke="#fff" stroke-opacity=".35" stroke-width=".8" stroke-linecap="round"/>
<path d="M47.500 .5h2.800a1.700 1.700 0 0 1 1.700 1.700v17.600a1.700 1.700 0 0 1-1.700 1.700h-2.800z" fill="#b81c18"/>
<rect x="48.300" y="2.400" width="2.600" height="5.600" rx=".8" fill="#141b24"/><rect x="48.300" y="9.300" width="2.600" height="3.400" rx=".6" fill="#141b24"/><rect x="48.300" y="14" width="2.600" height="5.600" rx=".8" fill="#141b24"/>
<path d="M48.800 3.200v3.500M48.800 14.800v3.500" stroke="#fff" stroke-opacity=".4" stroke-width=".6" stroke-linecap="round"/>
<circle cx="51" cy="1.700" r=".9" fill="#fff"/><circle cx="51" cy="20.300" r=".9" fill="#fff"/>`)

export const metroMode: GameMode = {
  id: 'metro',
  locomotive: [head, car].map((svg) => ({ svg, width: W, height: H })),
  wagon: { svg: car, width: W, height: H },
  coin: { svg: coinSvg, width: COIN, height: COIN },
  validator,
  ticket,
  greenSignal: signal(true),
  redSignal: signal(false),
  tree,
  building,
  track: {
    rail: '#2b2f36',
    railGap: '#ece8e0',
    sleeper: '#7c8089',
    portal: '#1f2a3d',
    deck: '#3a4558',
    deckEdge: '#b9c1cf',
    background: '#e4e2dc',
    dot: '#d3d0c8',
    water: '#8cc7ea',
    wave: '#cbe8f8',
    mountain: '#a89f91',
    slope: '#bfb7aa',
    slopeShade: '#857b6d',
    snow: '#ffffff',
    snowShade: '#dde3ea',
  },
  // A tube: nimble, a little slower overall, the cars tight behind each other
  tuning: {
    ...baseTuning,
    scrollBase: 160,
    scrollMax: 290,
    trainRatio: 3.2,
    carGap: 1,
    hitRadius: 6,
  },
}
