import type { GameMode } from '../core/mode'
import { metroMode } from './metro'
import { trainMode } from './train'
import { tramMode } from './tram'

// Playable vehicles, in the order the picker shows them. Each id has its texts under `Game.vehicles` in messages/*.json
export const MODES: GameMode[] = [tramMode, trainMode, metroMode]
export const DEFAULT_MODE = tramMode
