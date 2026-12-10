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

// The cab, after a low-floor city tram of the Citadis 100 kind, in 2.5D (a shaded side face under the top face).
// From above its front is almost flat, a shallow arc with rounded corners. Back to front: the roof, the
// destination display at the top of the windscreen, the big raked windscreen across nearly the whole width, a pale
// band under it with a lamp at each corner; a mirror sticks out on each side. Drawn at twice the size (viewBox)
const FRONT =
  'M6 2H51C55.500 2 57.200 3.800 57.800 7.500Q58.900 14 57.800 20.500C57.200 24.200 55.500 26 51 26H6A4 4 0 0 1 2 22V6A4 4 0 0 1 6 2z'
const head = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 28" width="${W}" height="${H}"><defs>
<linearGradient id="g" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#6a80a6"/><stop offset=".5" stop-color="#2b3a55"/><stop offset="1" stop-color="#18213a"/></linearGradient>
</defs>
<path d="${FRONT}" transform="translate(0 1.400)" fill="#d9a92e"/>
<path d="${FRONT}" transform="translate(0 -.3) scale(1 .97)" fill="#ffdf6b"/>
<rect x="10" y="8" width="22" height="12" rx="3" fill="#2b3a55"/>
<path d="M45.500 1.800h3l.6-1.600h-4.200zM45.500 25.700h3l.6 1.700h-4.200z" fill="#2b3a55"/>
<path d="M45.200 4.200H50.500C53.300 4.200 54.800 5.400 55.400 8Q56.200 14 55.400 20C54.800 22.600 53.300 23.800 50.500 23.800H45.200Q44.200 14 45.200 4.200z" fill="url(#g)"/>
<rect x="45.400" y="8.500" width="1.800" height="11" rx=".5" fill="#11161f"/><path d="M46.300 10v8" stroke="#ffb31a" stroke-width=".8" stroke-dasharray="1.200 .6"/>
<path d="M49 6.200c2.400 0 4 .9 4.700 2.600" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="1" stroke-linecap="round"/>
<path d="M55.900 5.800Q57.600 14 55.900 22.200" fill="none" stroke="#f6ecd2" stroke-width="1.600" stroke-linecap="round"/>
<ellipse cx="56.400" cy="5.600" rx="1.100" ry="1.400" fill="#fff" stroke="#c99a1f" stroke-width=".5"/>
<ellipse cx="56.400" cy="22.400" rx="1.100" ry="1.400" fill="#fff" stroke="#c99a1f" stroke-width=".5"/>
<path d="M7 3.300h30" stroke="#fff" stroke-opacity=".7" stroke-width="1.100" stroke-linecap="round"/>
</svg>`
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
