// Coin and ticket artwork shared by the game and the footer's platform hint. Kept out of src/game so the
// footer does not download game code.

export const COIN = 28
export const coinSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${COIN} ${COIN}" width="${COIN}" height="${COIN}">
<circle cx="14" cy="14" r="12.5" fill="#f5b800" stroke="#b07d00" stroke-width="2"/>
<circle cx="14" cy="14" r="8" fill="none" stroke="#fff3b0" stroke-width="1.6"/>
<path d="M10 9.5a6 6 0 0 1 4-1.5" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/></svg>`

export const ticketBody = `<g transform="rotate(-18 18 18)">
<path d="M3 9h30v6a3 3 0 0 0 0 6v6H3v-6a3 3 0 0 0 0-6z" fill="#fff6dc" stroke="#c2255c" stroke-width="2" stroke-linejoin="round"/>
<path d="M8 10v16" stroke="#c2255c" stroke-width="3" stroke-dasharray="2 2"/>
<path d="M20 11.500l2 4.200 4.600.6-3.400 3.200.9 4.600-4.100-2.300-4.100 2.300.9-4.600-3.400-3.200 4.600-.6z" fill="#f5b800" stroke="#b07d00" stroke-width="1" stroke-linejoin="round"/></g>`

export const ticketSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36" width="36" height="36">${ticketBody}</svg>`

export const svgDataUri = (svg: string) =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
