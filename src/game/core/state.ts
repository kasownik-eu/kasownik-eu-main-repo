import type { GameMode } from './mode'
import { isDeadly, pruneObstacles, spawnFeature, touches, type Obstacles } from './obstacles'
import type { Rng } from './rng'
import { obstacleSpacing, scrollSpeed, trainSpeed } from './speed'
import { isSlowed, structures } from './structures'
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

// The nose moves in sub-steps no longer than this, so that a fast train cannot jump over a coin or a tree
const SWEEP = 6
// Pointer samples closer than this are ignored: it damps hand jitter
const SPACING = 8
// The starter stub ends this far down the screen, leaving the rest free to draw on
const START = 0.28
export const LIVES = 3
// A respawn clears every obstacle this many tiles around the new nose
const CLEARING = 2
// Every this many coins earn one more life, with no limit
export const LIFE_EVERY = 50

// `dead`: a life was lost and the run waits for `respawn`; `over`: no lives left
export type Phase = 'idle' | 'running' | 'dead' | 'over'
export type Coin = { x: number; y: number }

// Everything is in world coordinates: x across, y downward along the route. The screen shows the slice
// [scrollY, scrollY + height]; the camera creeps down, so everything on screen drifts up.
export type GameState = {
  phase: Phase
  // Why the last life was lost
  reason: 'front' | 'coin' | 'obstacle' | null
  width: number
  height: number
  scrollY: number
  track: Track
  // Distance along the track of the front of the locomotive
  headD: number
  wagons: number
  // After a respawn, wagons up to this distance are still pulling in from above the screen and are not cut off
  safeD: number
  // Seconds left of the gentle start after a respawn
  warmup: number
  score: number
  lives: number
  coins: Coin[]
  nextCoinY: number
  obstacles: Obstacles
  nextObstacleY: number
  // The stroke in progress: its last sample, and whether it has been joined to the track yet
  stroke: { last: Point; joined: boolean } | null
  // Where the pointer is on screen while it is down
  pointer: Point | null
  rng: Rng
}

export const createState = (width: number, height: number, rng: Rng): GameState => {
  // The train waits at the end of the stub
  const track = stub(width, height, 0, 500)
  return {
    phase: 'idle',
    reason: null,
    width,
    height,
    scrollY: 0,
    track,
    headD: trackLength(track),
    wagons: 0,
    safeD: 0,
    warmup: 0,
    score: 0,
    lives: LIVES,
    coins: [],
    nextCoinY: height * 0.75,
    obstacles: new Map(),
    // Below the first screen: obstacles scroll into view, never appear in it
    nextObstacleY: height * 1.1,
    stroke: null,
    pointer: null,
    rng,
  }
}

// The stub a train starts on: it comes in from above the top edge, `above` px over the screen
const stub = (width: number, height: number, scrollY: number, above: number) =>
  createTrack({ x: width / 2, y: scrollY - above }, { x: width / 2, y: scrollY + height * START })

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

// Back on the rails after a lost life: new track and train in the middle of the current screen. The board, the
// speed, the coins collected and the wagons stay
export const respawn = (state: GameState, mode: GameMode) => {
  if (state.phase !== 'dead') return
  const { tuning } = mode
  const track = stub(state.width, state.height, state.scrollY, Math.max(500, trainLength(state, mode) + 50))
  state.track = track
  state.headD = trackLength(track)
  state.safeD = state.headD
  state.warmup = tuning.respawnRamp
  state.stroke = null
  state.pointer = null
  state.phase = 'idle'
  // Room to set off: nothing at all around the nose. Nothing may kill the new train where it stands either: no tree
  // further up its track, no coin already at the top
  const nose = trackEnd(track)
  for (const [key, o] of state.obstacles) {
    const alone: Obstacles = new Map([[key, o]])
    const near = touches(alone, nose, CLEARING * tuning.tile, tuning.tile, () => true)
    const onTrack = isDeadly(o.kind) && track.pts.some((p) => touches(alone, p, tuning.hitRadius, tuning.tile, isDeadly))
    if (near || onTrack)
      state.obstacles.delete(key)
  }
  state.coins = state.coins.filter((c) => c.y > state.scrollY + state.height * START)
}

const die = (state: GameState, reason: NonNullable<GameState['reason']>) => {
  state.lives--
  state.phase = state.lives > 0 ? 'dead' : 'over'
  state.reason = reason
  state.stroke = null
  state.pointer = null
}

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
  if (state.phase === 'dead' || state.phase === 'over') return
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
  // After a respawn the game starts at the speed of a new one and works back up; the train slows with the board
  const full = scrollSpeed(state.score, tuning)
  const ease = 1 - (state.warmup / tuning.respawnRamp) * (1 - tuning.scrollBase / full)
  const scroll = full * ease
  state.warmup = Math.max(0, state.warmup - dt)
  const reach = tuning.coinRadius + tuning.pickupSlack

  state.scrollY += scroll * dt
  // A finger held still keeps drawing: the board moves under it
  if (state.pointer) addPoint(state, state.pointer.x, state.pointer.y)

  // Obstacles are laid further ahead than coins, so a coin always knows what is around it
  while (state.nextObstacleY < state.scrollY + state.height + 3 * tuning.tile) {
    const row = Math.ceil(state.nextObstacleY / tuning.tile)
    const below = spawnFeature(state.obstacles, row, state.width, tuning, state.rng, state.track.pts)
    state.nextObstacleY = below * tuning.tile + obstacleSpacing(state.scrollY, tuning) * (0.7 + 0.6 * state.rng())
  }

  // Coins come in from below, spaced by scroll distance, so they stay fair as the game speeds up
  while (state.nextCoinY < state.scrollY + state.height + tuning.coinRadius) {
    const m = tuning.coinMargin
    // Not on or next to a tree or a building (unreachable), nor on a mountain (out of sight); water is fine
    for (let attempt = 0; attempt < 10; attempt++) {
      const coin = { x: m + state.rng() * (state.width - 2 * m), y: state.nextCoinY }
      const blocked =
        touches(state.obstacles, coin, reach, tuning.tile, isDeadly) ||
        touches(state.obstacles, coin, tuning.coinRadius, tuning.tile, (kind) => kind === 'mountain')
      if (blocked) continue
      state.coins.push(coin)
      break
    }
    state.nextCoinY += tuning.coinSpacing * (0.7 + 0.6 * state.rng())
  }

  const end = trackLength(state.track)
  const built = structures(state.track, state.obstacles, tuning)
  const slowed = isSlowed(built, state.headD, trainLength(state, mode))
  const target = Math.min(end, state.headD + trainSpeed(state.score, end - state.headD, slowed, tuning) * ease * dt)

  // Drive there in sub-steps. Only the locomotive picks coins up: its nose or its middle
  let crashed = false
  do {
    state.headD = Math.min(target, state.headD + SWEEP)
    const nose = pointAt(state.track, state.headD)
    const middle = pointAt(state.track, state.headD - locomotiveLength(mode) / 2)
    const rest: Coin[] = []
    for (const coin of state.coins) {
      const hit = [nose, middle].some((p) => Math.hypot(p.x - coin.x, p.y - coin.y) < reach)
      if (hit) {
        state.score++
        state.wagons++
        if (state.score % LIFE_EVERY === 0) state.lives++
      } else rest.push(coin)
    }
    state.coins = rest
    crashed = touches(state.obstacles, nose, tuning.hitRadius, tuning.tile, isDeadly)
  } while (!crashed && state.headD < target)
  const nose = pointAt(state.track, state.headD)

  // A wagon that touches the top edge is cut off together with every wagon behind it: no penalty
  const pieces = carPieces(state, mode)
  for (let i = mode.locomotive.length; i < pieces.length; i++) {
    if (pieces[i].d > state.safeD && pointAt(state.track, pieces[i].d).y - state.scrollY <= 0) {
      state.wagons = i - mode.locomotive.length
      break
    }
  }

  // A life is lost when the nose hits a tree or a building, or the nose or a coin reaches the top edge
  if (crashed) die(state, 'obstacle')
  else if (nose.y - state.scrollY <= 0) die(state, 'front')
  else if (state.coins.some((c) => c.y - tuning.coinRadius - state.scrollY <= 0)) die(state, 'coin')

  pruneObstacles(state.obstacles, state.scrollY - tuning.tile, tuning.tile)
  pruneTrack(state.track, state.headD - trainLength(state, mode) - 100, state.scrollY - 150)
}
