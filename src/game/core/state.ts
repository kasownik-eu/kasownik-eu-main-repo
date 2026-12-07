import type { GameMode } from './mode'
import type { Rng } from './rng'
import { speeds } from './speed'
import {
  appendQuad,
  connect,
  createTrack,
  pointAt,
  pruneTrack,
  trackEnd,
  trackLength,
  type Point,
  type Track,
} from './track'

// Pointer samples closer than this are ignored: it damps hand jitter
const SPACING = 8
// The starter stub ends this far down the screen, leaving the rest free to draw on
const START = 0.28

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
  // The stroke in progress: its last sample, and whether it has been joined to the track yet
  stroke: { last: Point; joined: boolean } | null
  // Where the pointer is on screen while it is down
  pointer: Point | null
  rng: Rng
}

export const createState = (width: number, height: number, rng: Rng): GameState => {
  // A stub coming in from above the top edge (room for wagons), with the train waiting at its end
  const track = createTrack({ x: width / 2, y: -500 }, { x: width / 2, y: height * START })
  return {
    phase: 'idle',
    reason: null,
    width,
    height,
    scrollY: 0,
    track,
    headD: trackLength(track),
    wagons: 0,
    score: 0,
    coins: [],
    nextCoinY: height * 0.75,
    stroke: null,
    pointer: null,
    rng,
  }
}

// Every piece of the train, front to back: the sections of the locomotive, then the wagons. `d` is the distance of
// the piece's centre along the track
export const carPieces = (state: GameState, mode: GameMode) => {
  const defs = [...mode.locomotive, ...Array.from({ length: state.wagons }, () => mode.wagon)]
  let front = state.headD
  return defs.map((def) => {
    const d = front - def.width / 2
    front -= def.width + mode.tuning.carGap
    return { d, length: def.width }
  })
}

const locomotiveLength = (mode: GameMode) =>
  mode.locomotive.reduce((sum, section) => sum + section.width + mode.tuning.carGap, -mode.tuning.carGap)

export const trainLength = (state: GameState, mode: GameMode) =>
  locomotiveLength(mode) + state.wagons * (mode.tuning.carGap + mode.wagon.width)

// A point of the stroke, given in screen coordinates. The track follows the midpoints between samples, with each
// sample as the control point: smooth however fast or unevenly the pointer moves
const addPoint = (state: GameState, sx: number, sy: number) => {
  const p = { x: sx, y: sy + state.scrollY }
  const stroke = state.stroke
  if (!stroke) {
    state.stroke = { last: p, joined: false }
    return
  }
  const { last } = stroke
  if (Math.hypot(p.x - last.x, p.y - last.y) < SPACING) return
  const middle = { x: (last.x + p.x) / 2, y: (last.y + p.y) / 2 }
  if (stroke.joined) appendQuad(state.track, last, middle, state.rng)
  else connect(state.track, middle, { x: p.x - last.x, y: p.y - last.y }, state.rng)
  state.stroke = { last: p, joined: true }
}

export const pointerDown = (state: GameState, sx: number, sy: number) => {
  if (state.phase === 'over') return
  if (state.phase === 'idle') state.phase = 'running'
  state.pointer = { x: sx, y: sy }
  state.stroke = null
  addPoint(state, sx, sy)
}

// A move between frames; extra points (coalesced events) are passed one by one
export const pointerMove = (state: GameState, sx: number, sy: number) => {
  if (!state.pointer) return
  state.pointer = { x: sx, y: sy }
  addPoint(state, sx, sy)
}

export const pointerUp = (state: GameState) => {
  const { stroke } = state
  state.pointer = null
  state.stroke = null
  if (!stroke) return
  // Finish at the last sample; a plain tap lays track straight to the spot
  if (stroke.joined) appendQuad(state.track, stroke.last, stroke.last, state.rng)
  else {
    const end = trackEnd(state.track)
    const direction = { x: stroke.last.x - end.x, y: stroke.last.y - end.y }
    if (Math.hypot(direction.x, direction.y) >= SPACING) connect(state.track, stroke.last, direction, state.rng)
  }
}

// One fixed time step
export const step = (state: GameState, dt: number, mode: GameMode) => {
  if (state.phase !== 'running') return
  const { tuning } = mode
  const speed = speeds(state.score, tuning)

  state.scrollY += speed.scroll * dt
  state.headD = Math.min(trackLength(state.track), state.headD + speed.train * dt)
  // A finger held still keeps drawing: the board moves under it
  if (state.pointer) addPoint(state, state.pointer.x, state.pointer.y)

  // Coins come in from below, spaced by scroll distance, so they stay fair as the game speeds up
  while (state.nextCoinY < state.scrollY + state.height + tuning.coinRadius) {
    const m = tuning.coinMargin
    state.coins.push({ x: m + state.rng() * (state.width - 2 * m), y: state.nextCoinY })
    state.nextCoinY += tuning.coinSpacing * (0.7 + 0.6 * state.rng())
  }

  // Only the locomotive picks coins up: its nose or its middle
  const nose = pointAt(state.track, state.headD)
  const middle = pointAt(state.track, state.headD - locomotiveLength(mode) / 2)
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
  const pieces = carPieces(state, mode)
  for (let i = mode.locomotive.length; i < pieces.length; i++) {
    if (pointAt(state.track, pieces[i].d).y - state.scrollY <= 0) {
      state.wagons = i - mode.locomotive.length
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
