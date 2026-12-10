import type { GameMode } from '../core/mode'
import { COIN, coinSvg } from '../../lib/pickupSvgs'
import { baseTuning, building, signal, ticket, tree, validator } from './shared'

// A London Underground tube train from above, facing +x: silver roof with ribbed air-conditioning units, red front
// with a white lamp and the roundel on the cab roof. Short, stubby cars, so it bends sharply, like a tram
const W = 24
const H = 11

const section = (body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${body}</svg>`

const SILVER = '#d5dae1'
const EDGE = '#8f98a6'
const RED = '#dc241f'
const BLUE = '#0019a8'

// A car roof: two ribbed units and a red and blue door stripe along the side
const units = `<rect x="3" y="3" width="7" height="5" rx="1" fill="#b4bcc8"/><rect x="14" y="3" width="7" height="5" rx="1" fill="#b4bcc8"/>
<path d="M5 3.500v4M7 3.500v4M16 3.500v4M18 3.500v4" stroke="#8f98a6" stroke-width=".7"/>`
const stripe = `<path d="M0 1.500h24" stroke="${RED}" stroke-width="1"/><path d="M0 9.500h24" stroke="${RED}" stroke-width="1"/>`
const plain = section(
  `<rect x="0" y="0.500" width="24" height="10" rx="2" fill="${SILVER}" stroke="${EDGE}" stroke-width=".8"/>${units}${stripe}`,
)
// The cab: a blunt, slightly rounded nose in red, with the roundel on the roof. The nose is 2.5D: a shaded side face
// under the top face, a sloped glossy windscreen and a highlight
const NOSE = 'M2 .5h14c5 0 8 1.500 8 5s-3 5-8 5H2a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2z'
const head = section(`<defs>
<linearGradient id="g" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#55657b"/><stop offset=".55" stop-color="#232a35"/><stop offset="1" stop-color="#12161d"/></linearGradient>
</defs>
<g transform="translate(0 .5)"><path d="${NOSE}" fill="#9099a8"/></g>
<path d="${NOSE}" transform="scale(1 .96)" fill="${SILVER}" stroke="${EDGE}" stroke-width=".8"/>
<path d="M17 1.200c4 .5 6.200 2 6.200 4.300s-2.200 3.800-6.200 4.300z" fill="${RED}"/>
<path d="M17.300 2.600c2.900.4 4.500 1.500 4.700 2.900-.2 1.400-1.800 2.500-4.700 2.900z" fill="url(#g)"/>
<path d="M18.500 3.600c1.300.2 2.300.7 2.800 1.400" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width=".8" stroke-linecap="round"/>
<circle cx="9.500" cy="5.500" r="3.200" fill="none" stroke="${RED}" stroke-width="1.300"/><rect x="5.800" y="4.900" width="7.400" height="1.300" fill="${BLUE}"/>
<path d="M0 1.500h4M0 9.500h4" stroke="${RED}" stroke-width="1"/>`)
// The middle of the train: a second ribbed roof, same as the rest
const middle = plain

export const metroMode: GameMode = {
  id: 'metro',
  locomotive: [head, middle].map((svg) => ({ svg, width: W, height: H })),
  wagon: { svg: plain, width: W, height: H },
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
