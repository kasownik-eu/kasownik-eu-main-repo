import type { GameMode } from '../core/mode'
import { COIN, coinSvg } from '../../lib/pickupSvgs'
import { tramHead, tramPlain, TRAM_H, TRAM_W } from '../../lib/tramSvgs'
import { baseTuning, building, signal, ticket, tree, validator } from './shared'

export const tramMode: GameMode = {
  id: 'tram',
  locomotive: [tramHead, tramPlain, tramPlain].map((svg) => ({
    svg,
    width: TRAM_W,
    height: TRAM_H,
  })),
  wagon: { svg: tramPlain, width: TRAM_W, height: TRAM_H },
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
