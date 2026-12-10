import type { GameMode } from '../core/mode'
import { metroMode } from './metro'
import { pendolinoMode } from './pendolino'
import { tramMode } from './tram'

// Playable vehicles, in the order the picker shows them. Each id has its texts under `Game.vehicles` in messages/*.json
export const MODES: GameMode[] = [tramMode, pendolinoMode, metroMode]
export const DEFAULT_MODE = tramMode
