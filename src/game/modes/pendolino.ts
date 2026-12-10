import type { GameMode } from '../core/mode'
import { COIN, coinSvg } from '../../lib/pickupSvgs'
import { baseTuning, building, signal, ticket, tree, validator } from './shared'

// A Polish express train (the ED250 Pendolino) seen from above, facing +x: silver-white roof, a blue stripe along both
// sides and a rounded, light-blue nose under a dark wrap-around windscreen. Long sections, so it bends less than a
// tram does and the player has to draw wider curves. The nose is 2.5D: a shaded side face under the top face, a
// sloped glossy windscreen and a highlight; the cars stay flat
const W = 36
const H = 12

const section = (body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${body}</svg>`

const ROOF = '#eef1f5'
const EDGE = '#c5cdd8'
const BLUE = '#1f6fd1'

// Roof of a passenger car: panel seams and the blue stripe running along both long edges
const roofPlain = `<rect x="0" y="1" width="36" height="10" rx="2.500" fill="${ROOF}" stroke="${EDGE}"/>
<path d="M9 2v8M18 2v8M27 2v8" stroke="${EDGE}" stroke-width=".7"/>
<path d="M1.500 2.200h33M1.500 9.800h33" stroke="${BLUE}" stroke-width="1.300" stroke-linecap="round"/>`
const plain = section(roofPlain)
// The car with the pantograph: a small frame on the roof
const pantograph = section(`${roofPlain}
<path d="M13 3.500l6 2.500-6 2.500M19 6h6" fill="none" stroke="#8b929c" stroke-width="1.200" stroke-linejoin="round"/>`)

// The whole outline of the nose, rounded off at the tip
const NOSE =
  'M2.500 0.500H19C27 0.500 33 2.400 34.800 4.600c.9 1.100.9 1.700 0 2.800C33 9.600 27 11.500 19 11.500H2.500A2.500 2.500 0 0 1 0 9V3A2.500 2.500 0 0 1 2.500 0.500z'
const head = section(`<defs>
<linearGradient id="n" x1="0" x2="1"><stop offset="0" stop-color="#f4f6f9"/><stop offset=".5" stop-color="#eaf0f6"/><stop offset=".82" stop-color="#8fcdf4"/><stop offset="1" stop-color="#3b97e6"/></linearGradient>
<linearGradient id="g" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#46607d"/><stop offset=".5" stop-color="#16212f"/><stop offset="1" stop-color="#0c131d"/></linearGradient>
</defs>
<g transform="translate(0 .5)"><path d="${NOSE}" fill="#8d9db0"/></g>
<path d="${NOSE}" transform="translate(0 -.2) scale(1 .94)" fill="url(#n)" stroke="${EDGE}" stroke-width=".7"/>
<path d="M2 2.200h18C26 2.200 30.500 3.500 33.500 5.300M2 9.600h18C26 9.600 30.500 8.300 33.500 6.700" fill="none" stroke="${BLUE}" stroke-width="1.300" stroke-linecap="round"/>
<path d="M15 3.400C21.500 3 27.500 4.200 31 5.500c.4.400.4.600 0 1-3.500 1.300-9.500 2.500-16 2.100q-1.400-2.600 0-5.200z" fill="url(#g)"/>
<path d="M17 4.300c3.500-.2 7 .3 10 1.100" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width=".9" stroke-linecap="round"/>
<path d="M3 1.600h13" stroke="#fff" stroke-opacity=".8" stroke-width=".8" stroke-linecap="round"/>
<ellipse cx="34" cy="6" rx=".9" ry="1.100" fill="#fff"/>`)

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
