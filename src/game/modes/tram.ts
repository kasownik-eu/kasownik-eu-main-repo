import type { GameMode } from '../core/mode'

// Seen from above, facing +x. Short sections so that the tram bends with the track
const W = 30
const H = 14

const section = (body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${body}</svg>`

const box = '<rect x="0" y="1" width="30" height="12" rx="3" fill="#ffdf6b"/>'
const roof = '<rect x="5" y="4" width="20" height="6" rx="1.5" fill="#2b3a55"/>'

const head = section(`<path d="M3 1h19a8 6 0 0 1 8 6 8 6 0 0 1-8 6H3a3 3 0 0 1-3-3V4a3 3 0 0 1 3-3z" fill="#ffdf6b"/>
<rect x="5" y="4" width="15" height="6" rx="1.5" fill="#2b3a55"/><path d="M23 3.5a5 4 0 0 1 0 7z" fill="#fff"/>`)
const middle = section(`${box}${roof}
<path d="M11 3.5v7M19 3.5v7M11 7h8" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/>`)
const plain = section(`${box}${roof}`)

const COIN = 28
const coinSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${COIN} ${COIN}" width="${COIN}" height="${COIN}">
<circle cx="14" cy="14" r="12.5" fill="#f5b800" stroke="#b07d00" stroke-width="2"/>
<circle cx="14" cy="14" r="8" fill="none" stroke="#fff3b0" stroke-width="1.6"/>
<path d="M10 9.5a6 6 0 0 1 4-1.5" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/></svg>`

export const tramMode: GameMode = {
  id: 'tram',
  locomotive: [head, middle, plain].map((svg) => ({ svg, width: W, height: H })),
  wagon: { svg: plain, width: W, height: H },
  coin: { svg: coinSvg, width: COIN, height: COIN },
  track: {
    rail: '#2b3a55',
    railGap: '#f4f1e8',
    sleeper: '#76839a',
    hill: '#7a9a5b',
    portal: '#1f2a3d',
    deck: '#3a4558',
    deckEdge: '#b9c1cf',
    background: '#ffffff',
    dot: '#e3e6ec',
  },
  tuning: {
    scrollBase: 70,
    scrollGain: 0.4,
    scrollMax: 230,
    speedUpAfter: 5,
    trainRatio: 3,
    coinRadius: 14,
    pickupSlack: 16,
    coinSpacing: 170,
    coinMargin: 40,
    carGap: 3,
    crossingRadius: 34,
  },
}
