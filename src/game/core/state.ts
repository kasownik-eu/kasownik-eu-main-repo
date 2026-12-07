import type { GameMode } from './mode'
import type { Point } from './path'
import type { Rng } from './rng'
import { speeds } from './speed'
import {
  appendStroke,
  createTrack,
  pointAt,
  pruneTrack,
  trackEnd,
  trackLength,
  type Track,
} from './track'

export type Phase = 'idle' | 'running' | 'over'
export type Coin = { x: number; y: number }

// Everything is in world coordinates: x across, y downward along the route. The screen shows the slice
// [scrollY, scrollY + height]; the camera creeps down, so everything on screen drifts up.
export type GameState = {
  phase: Phase
  // Why the run ended
  reason: 'front' | 'coin' | null
  width: number
  height: number
  scrollY: number
  track: Track
  // Distance along the track of the front of the locomotive
  headD: number
  wagons: number
  score: number
  coins: Coin[]
  nextCoinY: number
  // Points of the stroke being drawn that are not on the track yet
  draft: Point[]
  draftLength: number
  // Where the pointer is on screen while it is down
  pointer: Point | null
  rng: Rng
}

export const createState = (width: number, height: number, rng: Rng): GameState => {
  // A starter track reaching above the top edge (room for wagons) and down to the lower part of the screen
  const track = createTrack({ x: width / 2, y: -500 }, { x: width / 2, y: height * 0.85 })
  return {
    phase: 'idle',
    reason: null,
    width,
    height,
    scrollY: 0,
    track,
    headD: 500 + height * 0.3,
    wagons: 0,
    score: 0,
    coins: [],
    nextCoinY: height * 0.75,
    draft: [],
    draftLength: 0,
    pointer: null,
    rng,
  }
}

// Centres of the locomotive (0) and its wagons, as distances along the track
export const carDistances = (state: GameState, mode: GameMode) => {
  const loco = mode.vehicle.width
  const wagon = mode.wagon.width
  const gap = mode.tuning.carGap
  const result = [state.headD - loco / 2]
  for (let i = 0; i < state.wagons; i++) result.push(state.headD - loco - gap - i * (wagon + gap) - wagon / 2)
  return result
}

export const trainLength = (state: GameState, mode: GameMode) =>
  mode.vehicle.width + state.wagons * (mode.tuning.carGap + mode.wagon.width)

const commitDraft = (state: GameState) => {
  if (state.draft.length) appendStroke(state.track, state.draft, state.rng)
  state.draft = []
  state.draftLength = 0
}

// A point of the stroke, given in screen coordinates
const addPoint = (state: GameState, mode: GameMode, sx: number, sy: number) => {
  const p = { x: sx, y: sy + state.scrollY }
  const last = state.draft[state.draft.length - 1] ?? trackEnd(state.track)
  const gap = Math.hypot(p.x - last.x, p.y - last.y)
  if (gap < 3) return
  state.draft.push(p)
  state.draftLength += gap
  // Commit while the pointer is still down: the train may run out of track before the finger lifts
  if (state.draftLength >= mode.tuning.chunk) commitDraft(state)
}

export const pointerDown = (state: GameState, mode: GameMode, sx: number, sy: number) => {
  if (state.phase === 'over') return
  if (state.phase === 'idle') state.phase = 'running'
  state.pointer = { x: sx, y: sy }
  addPoint(state, mode, sx, sy)
}

// A move between frames; extra points (coalesced events) are passed one by one
export const pointerMove = (state: GameState, mode: GameMode, sx: number, sy: number) => {
  if (!state.pointer) return
  state.pointer = { x: sx, y: sy }
  addPoint(state, mode, sx, sy)
}

export const pointerUp = (state: GameState) => {
  state.pointer = null
  commitDraft(state)
}

// One fixed time step
export const step = (state: GameState, dt: number, mode: GameMode) => {
  if (state.phase !== 'running') return
  const { tuning } = mode
  const speed = speeds(state.score, tuning)

  state.scrollY += speed.scroll * dt
  state.headD = Math.min(trackLength(state.track), state.headD + speed.train * dt)
  // A finger held still keeps drawing: the board moves under it
  if (state.pointer) addPoint(state, mode, state.pointer.x, state.pointer.y)

  // Coins come in from below, spaced by scroll distance, so they stay fair as the game speeds up
  while (state.nextCoinY < state.scrollY + state.height + tuning.coinRadius) {
    const m = tuning.coinMargin
    state.coins.push({ x: m + state.rng() * (state.width - 2 * m), y: state.nextCoinY })
    state.nextCoinY += tuning.coinSpacing * (0.7 + 0.6 * state.rng())
  }

  // Only the locomotive picks coins up: its nose or its middle
  const nose = pointAt(state.track, state.headD)
  const middle = pointAt(state.track, state.headD - mode.vehicle.width / 2)
  const reach = tuning.coinRadius + tuning.pickupSlack
  const rest: Coin[] = []
  for (const coin of state.coins) {
    const hit = [nose, middle].some((p) => Math.hypot(p.x - coin.x, p.y - coin.y) < reach)
    if (hit) {
      state.score++
      state.wagons++
    } else rest.push(coin)
  }
  state.coins = rest

  // A wagon that touches the top edge is cut off together with every wagon behind it: no penalty
  const centers = carDistances(state, mode)
  for (let i = 1; i < centers.length; i++) {
    if (pointAt(state.track, centers[i]).y - state.scrollY <= 0) {
      state.wagons = i - 1
      break
    }
  }

  // Lost: the nose or a coin reaches the top edge
  if (nose.y - state.scrollY <= 0) {
    state.phase = 'over'
    state.reason = 'front'
  } else if (state.coins.some((c) => c.y - tuning.coinRadius - state.scrollY <= 0)) {
    state.phase = 'over'
    state.reason = 'coin'
  }

  pruneTrack(state.track, state.headD - trainLength(state, mode) - 100, state.scrollY - 150)
}
