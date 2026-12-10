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
// From above its front tapers to a blunt point with rounded shoulders. Back to front: the roof with the
// pantograph, the destination display at the top of the windscreen, the big raked windscreen following the taper,
// a pale band under it with a lamp at each shoulder; a mirror sticks out on each side. Drawn at twice the size (viewBox)
const FRONT =
  'M6 2H40C48.500 2 53.800 4.800 56.700 9.600Q59 14 56.700 18.400C53.800 23.200 48.500 26 40 26H6A4 4 0 0 1 2 22V6A4 4 0 0 1 6 2z'
const head = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 28" width="${W}" height="${H}"><defs>
<linearGradient id="g" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#6a80a6"/><stop offset=".5" stop-color="#2b3a55"/><stop offset="1" stop-color="#18213a"/></linearGradient>
</defs>
<path d="${FRONT}" transform="translate(0 1.400)" fill="#d9a92e"/>
<path d="${FRONT}" transform="translate(0 -.3) scale(1 .97)" fill="#ffdf6b"/>
<rect x="8" y="8" width="26" height="12" rx="3" fill="#2b3a55"/>
<path d="M14 6.500v15M26 6.500v15M14 14h12" fill="none" stroke="#fff" stroke-width="2.600" stroke-linecap="round"/>
<path d="M41.500 1.900h3l.6-1.600h-4.200zM41.500 25.700h3l.6 1.700h-4.200z" fill="#2b3a55"/>
<path d="M41.600 4.400H45C49.400 4.400 52.300 6.300 54.300 9.800Q55.900 14 54.300 18.200C52.300 21.700 49.400 23.600 45 23.600H41.600Q40.600 14 41.600 4.400z" fill="url(#g)"/>
<rect x="41.800" y="8.500" width="1.800" height="11" rx=".5" fill="#11161f"/><path d="M42.700 10v8" stroke="#ffb31a" stroke-width=".8" stroke-dasharray="1.200 .6"/>
<path d="M45.500 6.400c2.300 0 4 .8 5.200 2.400" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="1" stroke-linecap="round"/>
<path d="M55.300 10.200Q56.900 14 55.300 17.800" fill="none" stroke="#f6ecd2" stroke-width="1.500" stroke-linecap="round"/>
<ellipse cx="54.300" cy="7.600" rx="1" ry="1.300" fill="#fff" stroke="#c99a1f" stroke-width=".5" transform="rotate(-35 54.300 7.600)"/>
<ellipse cx="54.300" cy="20.400" rx="1" ry="1.300" fill="#fff" stroke="#c99a1f" stroke-width=".5" transform="rotate(35 54.300 20.400)"/>
<path d="M7 3.300h30" stroke="#fff" stroke-opacity=".7" stroke-width="1.100" stroke-linecap="round"/>
</svg>`
const plain = section(`${box}${roof}`)

export const tramMode: GameMode = {
  id: 'tram',
  locomotive: [head, plain, plain].map((svg) => ({ svg, width: W, height: H })),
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
