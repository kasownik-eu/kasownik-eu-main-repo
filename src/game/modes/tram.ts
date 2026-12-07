import type { GameMode } from '../core/mode'

const W = 112
const H = 14

// Same tram as the footer strip, with fixed colours
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
<g fill="#76839a"><rect x="32" y="3" width="7" height="8"/><rect x="69" y="3" width="7" height="8"/></g>
<g fill="#ffdf6b"><rect x="0" y="1" width="34" height="12" rx="3"/><rect x="37" y="1" width="34" height="12" rx="3"/>
<path d="M77 1h25a8 6 0 0 1 8 6 8 6 0 0 1-8 6H77a3 3 0 0 1-3-3V4a3 3 0 0 1 3-3z"/></g>
<g fill="#2b3a55"><rect x="7" y="4" width="20" height="6" rx="1.5"/><rect x="44" y="4" width="20" height="6" rx="1.5"/><rect x="80" y="4" width="16" height="6" rx="1.5"/></g>
<path d="M50 3.5v7M58 3.5v7M50 7h8" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/>
<path d="M101 3.5a5 4 0 0 1 0 7z" fill="#fff"/></svg>`

const WAGON_W = 44
const wagonSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WAGON_W} ${H}" width="${WAGON_W}" height="${H}">
<g fill="#76839a"><rect x="14" y="3" width="7" height="8"/></g>
<rect x="1" y="1" width="42" height="12" rx="3" fill="#ffdf6b"/>
<rect x="6" y="4" width="14" height="6" rx="1.5" fill="#2b3a55"/><rect x="24" y="4" width="14" height="6" rx="1.5" fill="#2b3a55"/>
<path d="M21 3.5v7" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/></svg>`

const COIN = 28
const coinSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${COIN} ${COIN}" width="${COIN}" height="${COIN}">
<circle cx="14" cy="14" r="12.5" fill="#f5b800" stroke="#b07d00" stroke-width="2"/>
<circle cx="14" cy="14" r="8" fill="none" stroke="#fff3b0" stroke-width="1.6"/>
<path d="M10 9.5a6 6 0 0 1 4-1.5" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/></svg>`

export const tramMode: GameMode = {
  id: 'tram',
  vehicle: { svg, width: W, height: H },
  wagon: { svg: wagonSvg, width: WAGON_W, height: H },
  coin: { svg: coinSvg, width: COIN, height: COIN },
  track: {
    rail: '#2b3a55',
    railGap: '#f4f1e8',
    sleeper: '#76839a',
    draft: '#76839a',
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
    trainRatio: 2,
    coinRadius: 14,
    pickupSlack: 16,
    coinSpacing: 260,
    coinMargin: 40,
    carGap: 4,
    chunk: 70,
    crossingRadius: 34,
  },
}
