import type { GameMode } from './mode'
import { isDeadly, pruneObstacles, smash, spawnFeature, touches, type Obstacles } from './obstacles'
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
export const LIFE_EVERY = 100

// `dead`: a life was lost and the run waits for `respawn`; `over`: no lives left
export type Phase = 'idle' | 'running' | 'dead' | 'over'
export type Coin = { x: number; y: number }
export type PowerUpKind = 'validator' | 'ticket'
export type PowerUp = Coin & { kind: PowerUpKind }
export type Signal = Coin & { kind: 'green' | 'red' }

// Things the player should hear. The core only reports them; `events` is drained by whoever plays sound
// (`red`, `top` and `crash` are the causes of a lost life, `over` follows when it was the last one)
export type GameEvent =
  | 'life'
  | 'coin'
  | 'validator'
  | 'ticket'
  | 'green'
  | 'red'
  | 'top'
  | 'crash'
  | 'over'
  | 'bridge'
  | 'tunnel'
  | 'smash'

// Everything is in world coordinates: x across, y downward along the route. The screen shows the slice
// [scrollY, scrollY + height]; the camera creeps down, so everything on screen drifts up.
export type GameState = {
  phase: Phase
  events: GameEvent[]
  // Bridges and tunnels already heard being drawn, as stretches of the track. Distances never shift, unlike where a
  // structure seems to start while it is still growing or merging with a neighbour
  built: { kind: 'bridge' | 'tunnel'; fromD: number; toD: number }[]
  // Why the last life was lost
  reason: 'front' | 'obstacle' | 'signal' | null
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
  powerUps: PowerUp[]
  nextPowerUpY: number
  // Seconds left of each effect: the validator's slow motion, the ticket's invincibility
  slowFor: number
  starFor: number
  signals: Signal[]
  nextSignalY: number
  // Seconds left of a green semaphore's speed-up
  fastFor: number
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
    events: [],
    built: [],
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
    powerUps: [],
    nextPowerUpY: height * 3,
    slowFor: 0,
    starFor: 0,
    signals: [],
    nextSignalY: height * 2.5,
    fastFor: 0,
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
  mode.locomotive.reduce(
    (sum, section) => sum + section.width + mode.tuning.carGap,
    -mode.tuning.carGap,
  )

export const trainLength = (state: GameState, mode: GameMode) =>
  locomotiveLength(mode) + state.wagons * (mode.tuning.carGap + mode.wagon.width)

// Back on the rails after a lost life: new track and train in the middle of the current screen. The board, the
// speed, the coins collected and the wagons stay
export const respawn = (state: GameState, mode: GameMode) => {
  if (state.phase !== 'dead') return
  const { tuning } = mode
  const track = stub(
    state.width,
    state.height,
    state.scrollY,
    Math.max(500, trainLength(state, mode) + 50),
  )
  state.track = track
  state.headD = trackLength(track)
  state.safeD = state.headD
  state.warmup = tuning.respawnRamp
  state.stroke = null
  state.pointer = null
  state.phase = 'idle'
  // Room to set off: nothing at all around the nose. Nothing may kill the new train where it stands either: no tree
  // further up its track
  const nose = trackEnd(track)
  for (const [key, o] of state.obstacles) {
    const alone: Obstacles = new Map([[key, o]])
    const near = touches(alone, nose, CLEARING * tuning.tile, tuning.tile, () => true)
    const onTrack =
      isDeadly(o.kind) &&
      track.pts.some((p) => touches(alone, p, tuning.hitRadius, tuning.tile, isDeadly))
    if (near || onTrack) state.obstacles.delete(key)
  }
  state.powerUps = state.powerUps.filter((c) => c.y > state.scrollY + state.height * START)
  state.signals = state.signals.filter(
    (s) =>
      s.y > state.scrollY + state.height * START &&
      Math.hypot(s.x - nose.x, s.y - nose.y) > CLEARING * tuning.tile,
  )
}

// Not on or next to a tree or a building (unreachable), nor on a mountain (out of sight); water is fine
const blocked = (state: GameState, p: Point, t: GameMode['tuning']) =>
  touches(state.obstacles, p, t.coinRadius + t.pickupSlack, t.tile, isDeadly) ||
  touches(state.obstacles, p, t.coinRadius, t.tile, (kind) => kind === 'mountain')

const die = (state: GameState, reason: NonNullable<GameState['reason']>) => {
  state.lives--
  state.phase = state.lives > 0 ? 'dead' : 'over'
  state.reason = reason
  state.events.push(reason === 'signal' ? 'red' : reason === 'obstacle' ? 'crash' : 'top')
  if (state.phase === 'over') state.events.push('over')
  state.slowFor = 0
  state.starFor = 0
  state.fastFor = 0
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
    if (Math.hypot(direction.x, direction.y) >= SPACING)
      connect(state.track, stroke.last, direction, state.rng)
  }
}

// One fixed time step
export const step = (state: GameState, dt: number, mode: GameMode) => {
  if (state.phase !== 'running') return
  const { tuning } = mode
  // After a respawn the game starts at the speed of a new one and works back up; the train slows with the board
  const full = scrollSpeed(state.score, tuning)
  const warm = 1 - (state.warmup / tuning.respawnRamp) * (1 - tuning.scrollBase / full)
  // A validator slows board and train alike, and lets go gradually
  const brake = (1 - tuning.slowFactor) * Math.min(1, state.slowFor / tuning.slowRecovery)
  // A green semaphore speeds up board and train alike, and eases off the same way
  const rush = 1 + (tuning.fastFactor - 1) * Math.min(1, state.fastFor / tuning.slowRecovery)
  const ease = warm * (1 - brake) * rush
  const scroll = full * ease
  state.warmup = Math.max(0, state.warmup - dt)
  state.slowFor = Math.max(0, state.slowFor - dt)
  state.starFor = Math.max(0, state.starFor - dt)
  state.fastFor = Math.max(0, state.fastFor - dt)
  const reach = tuning.coinRadius + tuning.pickupSlack
  const near = (items: Coin[], p: Point) =>
    items.some((i) => Math.hypot(i.x - p.x, i.y - p.y) < 2 * reach)

  state.scrollY += scroll * dt
  // A finger held still keeps drawing: the board moves under it
  if (state.pointer) addPoint(state, state.pointer.x, state.pointer.y)

  // Obstacles are laid further ahead than coins, so a coin always knows what is around it
  while (state.nextObstacleY < state.scrollY + state.height + 3 * tuning.tile) {
    const row = Math.ceil(state.nextObstacleY / tuning.tile)
    const below = spawnFeature(
      state.obstacles,
      row,
      state.width,
      tuning,
      state.rng,
      state.track.pts,
    )
    state.nextObstacleY =
      below * tuning.tile + obstacleSpacing(state.scrollY, tuning) * (0.7 + 0.6 * state.rng())
  }

  // Coins come in from below, spaced by scroll distance, so they stay fair as the game speeds up
  while (state.nextCoinY < state.scrollY + state.height + tuning.coinRadius) {
    const m = tuning.coinMargin
    for (let attempt = 0; attempt < 10; attempt++) {
      const coin = { x: m + state.rng() * (state.width - 2 * m), y: state.nextCoinY }
      if (blocked(state, coin, tuning) || near(state.signals, coin)) continue
      state.coins.push(coin)
      break
    }
    state.nextCoinY += tuning.coinSpacing * (0.7 + 0.6 * state.rng())
  }

  // Power-ups are rare, placed like coins, and not on top of one
  while (state.nextPowerUpY < state.scrollY + state.height + tuning.coinRadius) {
    const m = tuning.coinMargin
    const kind: PowerUpKind = state.rng() < 0.5 ? 'validator' : 'ticket'
    for (let attempt = 0; attempt < 10; attempt++) {
      const spot = { x: m + state.rng() * (state.width - 2 * m), y: state.nextPowerUpY }
      const taken =
        state.coins.some((c) => Math.hypot(c.x - spot.x, c.y - spot.y) < reach) ||
        near(state.signals, spot)
      if (blocked(state, spot, tuning) || taken) continue
      state.powerUps.push({ ...spot, kind })
      break
    }
    state.nextPowerUpY += tuning.powerUpSpacing * (0.7 + 0.6 * state.rng())
  }

  // Semaphores are placed the same way, away from anything worth picking up and off the track already drawn
  while (state.nextSignalY < state.scrollY + state.height + tuning.coinRadius) {
    const m = tuning.coinMargin
    const kind: Signal['kind'] = state.rng() < tuning.redShare ? 'red' : 'green'
    for (let attempt = 0; attempt < 10; attempt++) {
      const spot = { x: m + state.rng() * (state.width - 2 * m), y: state.nextSignalY }
      const onTrack = state.track.pts.some((p) => Math.hypot(p.x - spot.x, p.y - spot.y) < reach)
      if (
        onTrack ||
        blocked(state, spot, tuning) ||
        near(state.coins, spot) ||
        near(state.powerUps, spot)
      )
        continue
      state.signals.push({ ...spot, kind })
      break
    }
    state.nextSignalY += tuning.signalSpacing * (0.7 + 0.6 * state.rng())
  }

  const end = trackLength(state.track)
  const built = structures(state.track, state.obstacles, tuning)
  // A bridge or a tunnel is heard once, when the player draws it, not when the train gets there. One that is still
  // growing or merges with a neighbour overlaps what was heard already, so it stays quiet
  for (const b of built) {
    const heard = state.built.find(
      (h) => h.kind === b.kind && h.fromD <= b.toD && b.fromD <= h.toD,
    )
    if (heard) {
      heard.fromD = Math.min(heard.fromD, b.fromD)
      heard.toD = Math.max(heard.toD, b.toD)
      continue
    }
    state.built.push({ kind: b.kind, fromD: b.fromD, toD: b.toD })
    state.events.push(b.kind)
  }
  const slowed = isSlowed(built, state.headD, trainLength(state, mode))
  const target = Math.min(
    end,
    state.headD + trainSpeed(state.score, end - state.headD, slowed, tuning) * ease * dt,
  )

  // Drive there in sub-steps. Only the locomotive picks coins up: its nose or its middle
  let crashed = false
  let stopped = false
  do {
    state.headD = Math.min(target, state.headD + SWEEP)
    const nose = pointAt(state.track, state.headD)
    const middle = pointAt(state.track, state.headD - locomotiveLength(mode) / 2)
    const picked = (item: Coin) =>
      [nose, middle].some((p) => Math.hypot(p.x - item.x, p.y - item.y) < reach)
    // A second one of a kind starts its time over
    state.powerUps = state.powerUps.filter((item) => {
      if (!picked(item)) return true
      if (item.kind === 'validator') state.slowFor = tuning.powerUpDuration
      else state.starFor = tuning.powerUpDuration
      state.events.push(item.kind)
      return false
    })
    // Only the nose runs into a semaphore. A ticket knocks a red one down
    state.signals = state.signals.filter((s) => {
      if (Math.hypot(nose.x - s.x, nose.y - s.y) >= tuning.signalReach) return true
      if (s.kind === 'red') stopped ||= state.starFor <= 0
      else {
        state.fastFor = tuning.powerUpDuration
        state.events.push('green')
      }
      return false
    })
    const rest: Coin[] = []
    for (const coin of state.coins) {
      const hit = picked(coin)
      if (hit) {
        state.score++
        state.wagons++
        state.events.push('coin')
        if (state.score % LIFE_EVERY === 0) {
          state.lives++
          state.events.push('life')
        }
      } else rest.push(coin)
    }
    state.coins = rest
    // With a ticket the tram knocks trees and buildings down: none is left under it when the time runs out
    if (state.starFor > 0 && smash(state.obstacles, nose, tuning.hitRadius, tuning.tile))
      state.events.push('smash')
    crashed = touches(state.obstacles, nose, tuning.hitRadius, tuning.tile, isDeadly)
  } while (!crashed && !stopped && state.headD < target)
  const nose = pointAt(state.track, state.headD)

  // A wagon that touches the top edge is cut off together with every wagon behind it: no penalty
  const pieces = carPieces(state, mode)
  for (let i = mode.locomotive.length; i < pieces.length; i++) {
    if (pieces[i].d > state.safeD && pointAt(state.track, pieces[i].d).y - state.scrollY <= 0) {
      state.wagons = i - mode.locomotive.length
      break
    }
  }

  // A missed coin or power-up costs nothing: a power-up is dropped at the top edge, a coin once it is out of sight
  state.powerUps = state.powerUps.filter((p) => p.y - tuning.coinRadius > state.scrollY)
  state.coins = state.coins.filter((c) => c.y + tuning.coinRadius > state.scrollY)
  state.signals = state.signals.filter((s) => s.y + tuning.coinRadius > state.scrollY)

  // A life is lost when the nose hits a tree or a building, or reaches the top edge
  if (crashed) die(state, 'obstacle')
  else if (stopped) die(state, 'signal')
  else if (nose.y - state.scrollY <= 0) die(state, 'front')

  pruneObstacles(state.obstacles, state.scrollY - tuning.tile, tuning.tile)
  pruneTrack(state.track, state.headD - trainLength(state, mode) - 100, state.scrollY - 150)
}
