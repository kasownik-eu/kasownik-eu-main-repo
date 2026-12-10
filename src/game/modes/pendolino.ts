import type { GameMode } from '../core/mode'
import { COIN, coinSvg } from '../../lib/pickupSvgs'
import { baseTuning, building, signal, ticket, tree, validator } from './shared'

// A Polish express train (the ED250 Pendolino) seen from above, facing +x: silver-white roof, a blue stripe along both
// sides and a rounded, light-blue nose under a dark wrap-around windscreen. Long sections, so it bends less than a
// tram does and the player has to draw wider curves. The nose is 2.5D: a shaded side face under the top face, a
// sloped glossy windscreen and a highlight; the cars stay flat
const W = 36
const H = 12

const section = (body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${body}</svg>`

const ROOF = '#eef1f5'
const EDGE = '#c5cdd8'
const BLUE = '#1f6fd1'

// Roof of a passenger car: panel seams and the blue stripe running along both long edges
const roofPlain = `<rect x="0" y="1" width="36" height="10" rx="2.500" fill="${ROOF}" stroke="${EDGE}"/>
<path d="M9 2v8M18 2v8M27 2v8" stroke="${EDGE}" stroke-width=".7"/>
<path d="M1.500 2.200h33M1.500 9.800h33" stroke="${BLUE}" stroke-width="1.300" stroke-linecap="round"/>`
const plain = section(roofPlain)
// The car with the pantograph: a small frame on the roof
const pantograph = section(`${roofPlain}
<path d="M13 3.500l6 2.500-6 2.500M19 6h6" fill="none" stroke="#8b929c" stroke-width="1.200" stroke-linejoin="round"/>`)

// The power car, longer than the others. Seen from above the Pendolino's front is not a point but a broad,
// rounded spoon: the body keeps almost its full width, then closes in a wide U. On it, back to front: a big dark
// cab dome, a windscreen in a silver frame, and the light-blue nose with a dark-blue lip and a lamp at each outer
// corner; the blue side stripes sweep down into the nose. Drawn at twice the size (viewBox) for easier numbers
const HW = 42
const NOSE =
  'M5 1H50C68 1 79.500 2.800 82 7.500Q83.600 12 82 16.500C79.500 21.200 68 23 50 23H5A4 4 0 0 1 1 19V5A4 4 0 0 1 5 1z'
const head = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 84 24" width="${HW}" height="${H}"><defs>
<linearGradient id="n" x1="0" x2="1"><stop offset="0" stop-color="#f2f4f7"/><stop offset=".55" stop-color="#e4e9ef"/><stop offset=".78" stop-color="#a9d7f5"/><stop offset="1" stop-color="#5db2ec"/></linearGradient>
<linearGradient id="s" x1="0" x2="1"><stop offset="0" stop-color="#8d9db0"/><stop offset=".6" stop-color="#2d5aa8"/><stop offset="1" stop-color="#173f8f"/></linearGradient>
<radialGradient id="c" cx=".4" cy=".3" r=".75"><stop offset="0" stop-color="#6f7b8b"/><stop offset=".55" stop-color="#3a434f"/><stop offset="1" stop-color="#252c35"/></radialGradient>
<linearGradient id="g" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#6a84a3"/><stop offset=".5" stop-color="#1b2633"/><stop offset="1" stop-color="#0e151f"/></linearGradient>
</defs>
<path d="${NOSE}" transform="translate(0 1)" fill="url(#s)"/>
<path d="${NOSE}" transform="translate(0 -.3) scale(1 .96)" fill="url(#n)" stroke="${EDGE}" stroke-width="1.200"/>
<path d="M4 3.600H42C55 3.600 66 4.600 75 7.600M4 20.400H42C55 20.400 66 19.400 75 16.400" fill="none" stroke="${BLUE}" stroke-width="2.400" stroke-linecap="round"/>
<path d="M18 4.500h12M34 4.500h6" stroke="#cfd6df" stroke-width="1"/>
<ellipse cx="55" cy="12.800" rx="10" ry="7.200" fill="#000" opacity=".2"/>
<path d="M45 6.500C50 4.600 59 4.600 63.500 6.800Q65.800 12 63.500 17.200C59 19.400 50 19.400 45 17.500Q43.400 12 45 6.500z" fill="url(#c)"/>
<path d="M47.500 7.300C51 6.300 56.500 6.200 60 7.200" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width="1.100" stroke-linecap="round"/>
<path d="M63.800 7.200C67 7.600 70 8.600 71.600 9.800Q72.600 12 71.600 14.200C70 15.400 67 16.400 63.800 16.800Q65.500 12 63.800 7.200z" fill="url(#g)" stroke="#d8dee6" stroke-width=".9"/>
<path d="M66 8.700c1.600.3 3 .8 4.200 1.500" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width=".9" stroke-linecap="round"/>
<path d="M81.600 8.500Q82.800 12 81.600 15.500" fill="none" stroke="#1d4fa8" stroke-width="1.300" stroke-linecap="round"/>
<ellipse cx="78.600" cy="5.400" rx="2.400" ry="1.100" transform="rotate(22 78.600 5.400)" fill="#fff" stroke="#2f7fd0" stroke-width=".6"/>
<ellipse cx="78.600" cy="18.600" rx="2.400" ry="1.100" transform="rotate(-22 78.600 18.600)" fill="#fff" stroke="#2f7fd0" stroke-width=".6"/>
<path d="M5 2.600h30" stroke="#fff" stroke-opacity=".8" stroke-width="1.100" stroke-linecap="round"/>
</svg>`

export const pendolinoMode: GameMode = {
  id: 'pendolino',
  locomotive: [
    { svg: head, width: HW, height: H },
    ...[pantograph, plain].map((svg) => ({ svg, width: W, height: H })),
  ],
  wagon: { svg: plain, width: W, height: H },
  coin: { svg: coinSvg, width: COIN, height: COIN },
  validator,
  ticket,
  greenSignal: signal(true),
  redSignal: signal(false),
  tree,
  building,
  track: {
    rail: '#3b414b',
    railGap: '#f1efe9',
    sleeper: '#8b929c',
    portal: '#1f2a3d',
    deck: '#3a4558',
    deckEdge: '#b9c1cf',
    background: '#d9ecd0',
    dot: '#bddab0',
    water: '#8cc7ea',
    wave: '#cbe8f8',
    mountain: '#a89f91',
    slope: '#bfb7aa',
    slopeShade: '#857b6d',
    snow: '#ffffff',
    snowShade: '#dde3ea',
  },
  // An intercity: quick from the start and quicker still at the end, and a wide-turning, heavy train
  tuning: {
    ...baseTuning,
    scrollBase: 205,
    scrollMax: 370,
    trainMax: 1300,
    followDelay: 0.18,
    carGap: 2,
    hitRadius: 8,
  },
}
