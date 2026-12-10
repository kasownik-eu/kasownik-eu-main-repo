import type { GameMode } from '../core/mode'
import { COIN, coinSvg } from '../../lib/pickupSvgs'
import { baseTuning, building, signal, ticket, tree, validator } from './shared'

// A Polish Pendolino (PKP Intercity ED250) from above, facing +x: white roof, graphite windscreen, red stripe and a
// long pointed nose. Long sections, so it bends less than a tram does and the player has to draw wider curves
const W = 36
const H = 12

const section = (body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${body}</svg>`

const WHITE = '#f6f7f9'
const GRAPHITE = '#3b414b'
const RED = '#d4202c'
const EDGE = '#c5cad2'

// Roof of a passenger car: a graphite strip along the middle and the red band of the livery near each end
const plain =
  section(`<rect x="0" y="1" width="36" height="10" rx="2.500" fill="${WHITE}" stroke="${EDGE}"/>
<rect x="3" y="4.500" width="30" height="3" rx="1.500" fill="${GRAPHITE}"/>
<path d="M2 1.500v9M34 1.500v9" stroke="${RED}" stroke-width="2"/>`)
// The car with the pantograph: a small frame on the roof
const pantograph =
  section(`<rect x="0" y="1" width="36" height="10" rx="2.500" fill="${WHITE}" stroke="${EDGE}"/>
<rect x="3" y="4.500" width="30" height="3" rx="1.500" fill="${GRAPHITE}"/>
<path d="M13 3l6 3-6 3M19 6h6" fill="none" stroke="#8b929c" stroke-width="1.200" stroke-linejoin="round"/>
<path d="M2 1.500v9M34 1.500v9" stroke="${RED}" stroke-width="2"/>`)
// The nose: tapers to a point, graphite windscreen, red tip with a lamp
const head =
  section(`<path d="M2.500 1h17c9 0 16.500 3.500 16.500 5s-7.500 5-16.500 5h-17A2.500 2.500 0 0 1 0 8.500v-5A2.500 2.500 0 0 1 2.500 1z" fill="${WHITE}" stroke="${EDGE}"/>
<path d="M15 3.200c7 .4 12.500 1.700 15 2.800-2.500 1.100-8 2.400-15 2.800z" fill="${GRAPHITE}"/>
<path d="M30 4.400c3 .6 5.500 1.200 6 1.600-.5.400-3 1-6 1.600z" fill="${RED}"/>
<rect x="3" y="4.500" width="9" height="3" rx="1.500" fill="${GRAPHITE}"/><path d="M2 1.500v9" stroke="${RED}" stroke-width="2"/>`)

export const pendolinoMode: GameMode = {
  id: 'pendolino',
  locomotive: [head, pantograph, plain].map((svg) => ({ svg, width: W, height: H })),
  wagon: { svg: plain, width: W, height: H },
  coin: { svg: coinSvg, width: COIN, height: COIN },
  validator,
  ticket,
  greenSignal: signal(true),
  redSignal: signal(false),
  tree,
  building,
  track: {
    rail: '#3b414b',
    railGap: '#f1efe9',
    sleeper: '#8b929c',
    portal: '#1f2a3d',
    deck: '#3a4558',
    deckEdge: '#b9c1cf',
    background: '#d9ecd0',
    dot: '#bddab0',
    water: '#8cc7ea',
    wave: '#cbe8f8',
    mountain: '#a89f91',
    slope: '#bfb7aa',
    slopeShade: '#857b6d',
    snow: '#ffffff',
    snowShade: '#dde3ea',
  },
  // An intercity: quick from the start and quicker still at the end, and a wide-turning, heavy train
  tuning: {
    ...baseTuning,
    scrollBase: 205,
    scrollMax: 370,
    trainMax: 1300,
    followDelay: 0.18,
    carGap: 2,
    hitRadius: 8,
  },
}
