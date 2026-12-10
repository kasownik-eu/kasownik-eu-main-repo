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

const head =
  section(`<path d="M3 1h19a8 6 0 0 1 8 6 8 6 0 0 1-8 6H3a3 3 0 0 1-3-3V4a3 3 0 0 1 3-3z" fill="#ffdf6b"/>
<rect x="5" y="4" width="15" height="6" rx="1.5" fill="#2b3a55"/><path d="M23 3.5a5 4 0 0 1 0 7z" fill="#fff"/>`)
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
