import type { GameMode } from '../core/mode'
import { COIN, coinSvg } from '../../lib/pickupSvgs'
import { baseTuning, building, signal, ticket, tree, validator } from './shared'

// Seen from above, facing +x. Short sections so that the tram bends with the track
const W = 30
const H = 14

const section = (body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${body}</svg>`

const box = '<rect x="0" y="1" width="30" height="12" rx="3" fill="#ffdf6b"/>'
const roof = '<rect x="5" y="4" width="20" height="6" rx="1.5" fill="#2b3a55"/>'

// The nose is 2.5D: a shaded side face under the top face, a sloped glossy windscreen and a highlight
const NOSE = 'M3 1h19a8 6 0 0 1 8 6 8 6 0 0 1-8 6H3a3 3 0 0 1-3-3V4a3 3 0 0 1 3-3z'
const head = section(`<defs>
<linearGradient id="g" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#5c7298"/><stop offset=".55" stop-color="#2b3a55"/><stop offset="1" stop-color="#1a2438"/></linearGradient>
</defs>
<g transform="translate(0 .9)"><path d="${NOSE}" fill="#d9a92e"/></g>
<path d="${NOSE}" transform="translate(0 -.2) scale(1 .97)" fill="#ffdf6b"/>
<rect x="5" y="4" width="11" height="6" rx="1.500" fill="#2b3a55"/>
<path d="M15 3.700C20 3.500 25 4.800 27.200 7c-2.200 2.200-7.200 3.500-12.200 3.300q-1.200-3.300 0-6.600z" fill="url(#g)"/>
<path d="M17 4.800c2.500-.1 5 .5 7 1.500" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width=".9" stroke-linecap="round"/>
<path d="M4 2.100h13" stroke="#fff" stroke-opacity=".7" stroke-width=".8" stroke-linecap="round"/>
<circle cx="28" cy="7" r="1" fill="#fff"/>`)
const middle = section(`${box}${roof}
<path d="M11 3.5v7M19 3.5v7M11 7h8" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/>`)
const plain = section(`${box}${roof}`)

export const tramMode: GameMode = {
  id: 'tram',
  locomotive: [head, middle, plain].map((svg) => ({ svg, width: W, height: H })),
  wagon: { svg: plain, width: W, height: H },
  coin: { svg: coinSvg, width: COIN, height: COIN },
  validator,
  ticket,
  greenSignal: signal(true),
  redSignal: signal(false),
  tree,
  building,
  track: {
    rail: '#2b3a55',
    railGap: '#f4f1e8',
    sleeper: '#76839a',
    portal: '#1f2a3d',
    deck: '#3a4558',
    deckEdge: '#b9c1cf',
    background: '#dff0cf',
    dot: '#c3dcae',
    water: '#8cc7ea',
    wave: '#cbe8f8',
    mountain: '#a89f91',
    slope: '#bfb7aa',
    slopeShade: '#857b6d',
    snow: '#ffffff',
    snowShade: '#dde3ea',
  },
  tuning: baseTuning,
}
