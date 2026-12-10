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

// The power car is longer than the others: the cab sits on a raised hump, with a small windscreen in front of it,
// and the long, sloping nose ends in a blunt, rounded, light-blue tip with a lamp on each side
const HW = 44
const NOSE =
  'M2.500 .500H20C30 .500 37.500 2.600 41.600 4.200c1.900.8 1.900 2.800 0 3.600C37.500 9.400 30 11.500 20 11.500H2.500A2.500 2.500 0 0 1 0 9V3A2.500 2.500 0 0 1 2.500.500z'
const head = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${HW} ${H}" width="${HW}" height="${H}"><defs>
<linearGradient id="n" x1="0" x2="1"><stop offset="0" stop-color="#f2f4f7"/><stop offset=".5" stop-color="#e6ebf1"/><stop offset=".72" stop-color="#bfe0f6"/><stop offset="1" stop-color="#5fb4ee"/></linearGradient>
<linearGradient id="s" x1="0" x2="1"><stop offset="0" stop-color="#8d9db0"/><stop offset=".6" stop-color="#4f78b8"/><stop offset="1" stop-color="#1f5fbf"/></linearGradient>
<radialGradient id="c" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#7a8696"/><stop offset=".6" stop-color="#38414d"/><stop offset="1" stop-color="#232a33"/></radialGradient>
<linearGradient id="g" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#5a7392"/><stop offset=".5" stop-color="#18222f"/><stop offset="1" stop-color="#0c131d"/></linearGradient>
</defs>
<g transform="translate(0 .5)"><path d="${NOSE}" fill="url(#s)"/></g>
<path d="${NOSE}" transform="translate(0 -.2) scale(1 .94)" fill="url(#n)" stroke="${EDGE}" stroke-width=".7"/>
<path d="M2 2.200h18C28 2.200 35 3.300 40.500 4.900M2 9.600h18C28 9.600 35 8.500 40.500 6.900" fill="none" stroke="${BLUE}" stroke-width="1.300" stroke-linecap="round"/>
<path d="M20.500 3.300c2.500-.3 4.500.5 4.900 2.500-.4 2-2.400 2.800-4.900 2.500l-.5-.2v-4.600z" fill="#000" opacity=".2" transform="translate(.4 .5)"/>
<path d="M16.500 3C19 2.700 23.500 2.900 25 4.300c.5.5.5 2.500 0 3-1.500 1.400-6 1.600-8.500 1.300-1-.1-1-5.500 0-5.600z" fill="url(#c)"/>
<path d="M25.600 3.900c2.400.2 4.600.8 6 1.600.3.200.3.500 0 .7-1.400.8-3.600 1.400-6 1.600-.4-1.300-.4-2.600 0-3.900z" fill="url(#g)"/>
<path d="M26.500 4.700c1.500.1 2.800.4 3.800.8" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width=".7" stroke-linecap="round"/>
<path d="M17.500 3.800c2-.3 4-.2 5.500.3" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width=".7" stroke-linecap="round"/>
<path d="M3 1.600h13" stroke="#fff" stroke-opacity=".8" stroke-width=".8" stroke-linecap="round"/>
<ellipse cx="38.300" cy="3.900" rx="1.700" ry=".7" transform="rotate(14 38.300 3.900)" fill="#fff" stroke="#3f8fd6" stroke-width=".4"/>
<ellipse cx="38.300" cy="8.100" rx="1.700" ry=".7" transform="rotate(-14 38.300 8.100)" fill="#fff" stroke="#3f8fd6" stroke-width=".4"/>
</svg>`

export const pendolinoMode: GameMode = {
  id: 'pendolino',
  locomotive: [
    { svg: head, width: HW, height: H },
    ...[pantograph, plain].map((svg) => ({ svg, width: W, height: H })),
  ],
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
