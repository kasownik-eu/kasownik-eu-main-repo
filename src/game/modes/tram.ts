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

const TILE = 40
const tile = (body: string) => ({
  svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${TILE} ${TILE}" width="${TILE}" height="${TILE}">${body}</svg>`,
  width: TILE,
  height: TILE,
})

// Obstacles in 2.5D: seen from the front and a little from above, each standing on a shadow inside its own tile
const tree = tile(`<ellipse cx="23" cy="35" rx="14" ry="4.5" fill="#000" opacity=".18"/>
<path d="M17 25h6l1 11q-4 2-8 0z" fill="#7a5233"/><path d="M20 25h3l1 11q-2 1-4 1z" fill="#5c3c24"/>
<circle cx="20" cy="18" r="15" fill="#3f6b2e"/><circle cx="18" cy="15" r="12" fill="#5a8c40"/>
<circle cx="15" cy="11" r="7" fill="#76a957"/><circle cx="13" cy="9" r="3" fill="#9cc97c"/>`)
// A gabled house: front wall, side wall in shade, one slope of the roof
const building = tile(`<path d="M5 37h24l10-8v4l-8 7H7z" fill="#000" opacity=".18"/>
<path d="M28 20l9-8v18l-9 8z" fill="#b99f7c"/><path d="M3 20L15.500 7 28 20v18H3z" fill="#eedcb8"/>
<path d="M15.500 7l9-5.500L38 12.500 28 21z" fill="#c0563f"/>
<path d="M2 21L15.500 7 29 21" fill="none" stroke="#8f3b29" stroke-width="3" stroke-linejoin="round"/>
<rect x="12" y="28" width="7" height="10" fill="#7a5233"/>
<path d="M6 23h5v5H6zM20 23h5v5h-5z" fill="#5b7fa6"/><path d="M31 20l3-2.500v6l-3 2.500z" fill="#46627f"/>`)

export const tramMode: GameMode = {
  id: 'tram',
  locomotive: [head, middle, plain].map((svg) => ({ svg, width: W, height: H })),
  wagon: { svg: plain, width: W, height: H },
  coin: { svg: coinSvg, width: COIN, height: COIN },
  tree,
  building,
  track: {
    rail: '#2b3a55',
    railGap: '#f4f1e8',
    sleeper: '#76839a',
    portal: '#1f2a3d',
    deck: '#3a4558',
    deckEdge: '#b9c1cf',
    background: '#ffffff',
    dot: '#e3e6ec',
    water: '#8cc7ea',
    wave: '#cbe8f8',
    mountain: '#a89f91',
    slope: '#bfb7aa',
    slopeShade: '#857b6d',
    snow: '#ffffff',
    snowShade: '#dde3ea',
  },
  tuning: {
    scrollBase: 177,
    scrollMax: 324,
    scrollFullAt: 150,
    trainRatio: 3,
    followDelay: 0.15,
    trainMax: 1100,
    respawnRamp: 3,
    slowRatio: 1.6,
    slowRatioMax: 3,
    coinRadius: 14,
    pickupSlack: 22,
    coinSpacing: 170,
    coinMargin: 40,
    carGap: 3,
    crossingRadius: 34,
    tile: TILE,
    obstacleSpacing: 260,
    obstacleSpacingMin: 60,
    obstacleRamp: 6000,
    hitRadius: 7,
  },
}
