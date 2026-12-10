// Artwork and numbers every vehicle shares: only the train, the colours of the ground and the feel differ per mode
import type { Tuning } from '../core/mode'

import { ticketBody } from '../../lib/pickupSvgs'

export const POWER = 36
export const powerUp = (body: string) => ({
  svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${POWER} ${POWER}" width="${POWER}" height="${POWER}">${body}</svg>`,
  width: POWER,
  height: POWER,
})

// A yellow kasownik as found on a tram pole: display, green light, and a ticket going into the slot
export const validator =
  powerUp(`<rect x="7" y="2" width="22" height="32" rx="5" fill="#ffdf6b" stroke="#2b3a55" stroke-width="2"/>
<rect x="11" y="6" width="14" height="8" rx="1.5" fill="#2b3a55"/><path d="M13.500 10h6" stroke="#8cc7ea" stroke-width="1.8" stroke-linecap="round"/>
<circle cx="22" cy="10" r="1.6" fill="#5fd068"/>
<rect x="14" y="17" width="8" height="10" fill="#fff" stroke="#2b3a55" stroke-width="1.2"/>
<path d="M16 20h4M16 23h4" stroke="#76839a" stroke-width="1.2"/>
<rect x="10" y="26" width="16" height="4" rx="2" fill="#2b3a55"/>`)
// A paper ticket with notched ends, a coloured band and a star
export const ticket = powerUp(ticketBody)

// A railway semaphore: a mast with a dark head and two lamps one above the other, green on top
export const signal = (green: boolean) => {
  const lamp = (cy: number, lit: boolean, on: string, off: string) =>
    (lit ? `<circle cx="18" cy="${cy}" r="7" fill="${on}" opacity=".35"/>` : '') +
    `<circle cx="18" cy="${cy}" r="4.5" fill="${lit ? on : off}"/>` +
    `<path d="M12.500 ${cy - 2}a6 6 0 0 1 11 0" fill="none" stroke="#000" stroke-width="1.5"/>`
  return powerUp(`<ellipse cx="20" cy="34" rx="9" ry="2" fill="#000" opacity=".18"/>
<path d="M16.500 25h3v9h-3z" fill="#76839a"/><path d="M13 33h10v2H13z" fill="#2b3a55"/>
<rect x="10" y="1" width="16" height="26" rx="8" fill="#1f2a3d" stroke="#fff" stroke-width="1"/>
${lamp(8.5, green, '#2fe05a', '#24452f')}${lamp(19.5, !green, '#ff3b30', '#4d2528')}`)
}

export const TILE = 40
export const tile = (body: string) => ({
  svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${TILE} ${TILE}" width="${TILE}" height="${TILE}">${body}</svg>`,
  width: TILE,
  height: TILE,
})

// Obstacles in 2.5D: seen from the front and a little from above, each standing on a shadow inside its own tile
export const tree = tile(`<ellipse cx="23" cy="35" rx="14" ry="4.5" fill="#000" opacity=".18"/>
<path d="M17 25h6l1 11q-4 2-8 0z" fill="#7a5233"/><path d="M20 25h3l1 11q-2 1-4 1z" fill="#5c3c24"/>
<circle cx="20" cy="18" r="15" fill="#3f6b2e"/><circle cx="18" cy="15" r="12" fill="#5a8c40"/>
<circle cx="15" cy="11" r="7" fill="#76a957"/><circle cx="13" cy="9" r="3" fill="#9cc97c"/>`)
// A gabled house: front wall, side wall in shade, one slope of the roof
export const building = tile(`<path d="M5 37h24l10-8v4l-8 7H7z" fill="#000" opacity=".18"/>
<path d="M28 20l9-8v18l-9 8z" fill="#b99f7c"/><path d="M3 20L15.500 7 28 20v18H3z" fill="#eedcb8"/>
<path d="M15.500 7l9-5.500L38 12.500 28 21z" fill="#c0563f"/>
<path d="M2 21L15.500 7 29 21" fill="none" stroke="#8f3b29" stroke-width="3" stroke-linejoin="round"/>
<rect x="12" y="28" width="7" height="10" fill="#7a5233"/>
<path d="M6 23h5v5H6zM20 23h5v5h-5z" fill="#5b7fa6"/><path d="M31 20l3-2.500v6l-3 2.500z" fill="#46627f"/>`)

export const baseTuning: Tuning = {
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
  powerUpSpacing: 4500,
  powerUpDuration: 10,
  slowFactor: 0.55,
  slowRecovery: 2,
  signalSpacing: 1800,
  redShare: 0.5,
  signalReach: 16,
  fastFactor: 1.45,
}
