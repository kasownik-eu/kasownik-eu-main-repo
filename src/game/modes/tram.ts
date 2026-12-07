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

export const tramMode: GameMode = {
  id: 'tram',
  vehicle: { svg, width: W, height: H },
  track: {
    rail: '#2b3a55',
    railGap: '#f4f1e8',
    sleeper: '#76839a',
    sleeperStep: 12,
    draft: '#76839a',
  },
}
