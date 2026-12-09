import { describe, expect, it } from 'vitest'

import { recordScore } from '@/game/core/highScore'
import { addObstacle, isDeadly, isWater, touches } from '@/game/core/obstacles'
import { mulberry32 } from '@/game/core/rng'
import { obstacleSpacing, slowRatio, speeds, trainSpeed } from '@/game/core/speed'
import { isSlowed, structures } from '@/game/core/structures'
import {
  carPieces,
  createState,
  LIFE_EVERY,
  pointerDown,
  pointerMove,
  pointerUp,
  respawn,
  step,
  type GameState,
} from '@/game/core/state'
import { appendQuad, createTrack, pointAt, trackEnd, trackLength } from '@/game/core/track'
import { tramMode as mode } from '@/game/modes/tram'

const W = 400
const H = 700
const running = (): GameState => {
  const state = createState(W, H, mulberry32(7))
  state.phase = 'running'
  state.nextCoinY = 1e9 // no random coins unless a test places them
  state.nextObstacleY = 1e9
  state.nextPowerUpY = 1e9
  state.nextSignalY = 1e9
  return state
}
const dt = 1 / 60

describe('speed curve', () => {
  const t = mode.tuning
  it('grows by the same step for every coin, up to the maximum at scrollFullAt', () => {
    const v = (n: number) => speeds(n, t).scroll
    expect(v(0)).toBe(t.scrollBase)
    expect(v(1) - v(0)).toBeCloseTo(v(t.scrollFullAt) - v(t.scrollFullAt - 1), 5)
    expect(v(1)).toBeGreaterThan(v(0))
    expect(v(t.scrollFullAt)).toBe(t.scrollMax)
    expect(v(1e9)).toBe(t.scrollMax)
  })
  it('lets the train outrun the board, always', () => {
    for (const n of [0, 1, 10, 1000])
      expect(speeds(n, t).train).toBeGreaterThan(speeds(n, t).scroll)
  })
})

describe('step', () => {
  it('waits for the first stroke, then the train rides along the track', () => {
    const state = createState(W, H, mulberry32(1))
    state.nextCoinY = 1e9
    state.nextObstacleY = 1e9
    const head = state.headD
    step(state, dt, mode)
    expect(state.headD).toBe(head)
    pointerDown(state, 100, 300)
    pointerUp(state)
    expect(state.phase).toBe('running')
    step(state, dt, mode)
    expect(state.headD).toBeGreaterThan(head)
    expect(state.scrollY).toBeGreaterThan(0)
  })

  it('stops at the end of the track', () => {
    const state = running()
    state.headD = trackLength(state.track) - 1
    for (let i = 0; i < 10; i++) step(state, dt, mode)
    expect(state.headD).toBe(trackLength(state.track))
  })

  it('a coin on the nose is collected: score and one more wagon', () => {
    const state = running()
    const nose = pointAt(state.track, state.headD)
    state.coins.push({ x: nose.x, y: nose.y })
    step(state, dt, mode)
    expect(state.coins).toHaveLength(0)
    expect(state.score).toBe(1)
    expect(state.wagons).toBe(1)
    expect(carPieces(state, mode)).toHaveLength(mode.locomotive.length + 1)
  })

  it('loses when the front touches the top border', () => {
    const state = running()
    state.scrollY = pointAt(state.track, state.headD).y + 1
    step(state, 0, mode)
    expect(state.phase).toBe('dead')
    expect(state.reason).toBe('front')
  })

  it('a wagon touching the top is cut off with everything behind it, and the game goes on', () => {
    const state = running()
    state.wagons = 3
    // The stub is straight, so the pieces are stacked upward from the nose
    const second = carPieces(state, mode)[mode.locomotive.length + 1]
    state.scrollY = pointAt(state.track, second.d).y + 1
    step(state, 0, mode)
    expect(state.phase).toBe('running')
    expect(state.wagons).toBe(1)
  })

  it('a missed coin costs nothing and is dropped once out of sight', () => {
    const state = running()
    state.coins.push(
      { x: 50, y: state.scrollY },
      { x: 50, y: state.scrollY - mode.tuning.coinRadius },
    )
    step(state, 0, mode)
    expect(state.phase).toBe('running')
    expect(state.coins).toEqual([{ x: 50, y: state.scrollY }])
  })

  it('spawns coins below the screen, by scroll distance', () => {
    const state = createState(W, H, mulberry32(3))
    state.phase = 'running'
    step(state, dt, mode)
    expect(state.coins.length).toBeGreaterThan(0)
    for (const c of state.coins) {
      expect(c.x).toBeGreaterThanOrEqual(mode.tuning.coinMargin)
      expect(c.x).toBeLessThanOrEqual(W - mode.tuning.coinMargin)
    }
  })

  it('keeps drawing while the finger is held still (the board moves under it)', () => {
    const state = running()
    pointerDown(state, 100, 400)
    const length = trackLength(state.track)
    for (let i = 0; i < 120; i++) step(state, dt, mode)
    expect(trackLength(state.track)).toBeGreaterThan(length)
  })
})

describe('power-ups', () => {
  const t = mode.tuning
  const take = (state: GameState, kind: 'validator' | 'ticket') => {
    const { x, y } = pointAt(state.track, state.headD)
    state.powerUps.push({ x, y, kind })
    step(state, 0, mode)
  }
  const moved = (state: GameState) => {
    const before = state.scrollY
    state.track = createTrack({ x: W / 2, y: before }, { x: W / 2, y: before + 5000 })
    state.headD = 500
    step(state, dt, mode)
    return (state.scrollY - before) / dt
  }

  it('picking one up starts its time, without score or wagons', () => {
    const state = running()
    take(state, 'validator')
    take(state, 'ticket')
    expect(state).toMatchObject({
      slowFor: t.powerUpDuration,
      starFor: t.powerUpDuration,
      score: 0,
      wagons: 0,
    })
    expect(state.powerUps).toHaveLength(0)
  })

  it('a validator slows the board, then lets go', () => {
    const state = running()
    take(state, 'validator')
    expect(moved(state)).toBeCloseTo(t.scrollBase * t.slowFactor, 5)
    for (let s = 0; s < t.powerUpDuration; s += dt) moved(state)
    expect(moved(state)).toBeCloseTo(t.scrollBase, 5)
  })

  it('with a ticket the tram knocks a tree down; without one the tree kills again', () => {
    const state = running()
    const T = t.tile
    state.track = createTrack({ x: 5.5 * T, y: -500 }, { x: 5.5 * T, y: 4.5 * T })
    state.headD = trackLength(state.track)
    take(state, 'ticket')
    addObstacle(state.obstacles, 5, 4, 'tree')
    step(state, 0, mode)
    expect(state.phase).toBe('running')
    expect(state.obstacles.size).toBe(0)
    state.starFor = 0
    addObstacle(state.obstacles, 5, 4, 'tree')
    step(state, 0, mode)
    expect(state.phase).toBe('dead')
  })

  it('a missed power-up costs nothing, and a lost life ends the effects', () => {
    const state = running()
    state.powerUps.push({ x: 50, y: state.scrollY, kind: 'ticket' })
    step(state, 0, mode)
    expect(state.phase).toBe('running')
    expect(state.powerUps).toHaveLength(0)
    take(state, 'ticket')
    state.scrollY = pointAt(state.track, state.headD).y + 1
    step(state, 0, mode)
    expect(state).toMatchObject({ phase: 'dead', starFor: 0 })
  })

  it('appear below the screen as the board scrolls', () => {
    const kinds = new Set<string>()
    for (let seed = 1; seed <= 10; seed++) {
      const state = createState(W, H, mulberry32(seed))
      state.phase = 'running'
      state.scrollY = state.nextPowerUpY - H
      step(state, 0, mode)
      for (const p of state.powerUps) {
        expect(p.y).toBeGreaterThanOrEqual(state.scrollY + H)
        kinds.add(p.kind)
      }
    }
    expect([...kinds].sort()).toEqual(['ticket', 'validator'])
  })
})

describe('semaphores', () => {
  const t = mode.tuning
  const meet = (state: GameState, kind: 'green' | 'red', aside = 0) => {
    const { x, y } = pointAt(state.track, state.headD)
    state.signals.push({ x: x + aside, y, kind })
    step(state, 0, mode)
  }
  const moved = (state: GameState) => {
    const before = state.scrollY
    state.track = createTrack({ x: W / 2, y: before }, { x: W / 2, y: before + 5000 })
    state.headD = 500
    step(state, dt, mode)
    return (state.scrollY - before) / dt
  }

  it('red costs a life, but not from the side', () => {
    const state = running()
    meet(state, 'red', t.signalReach + 4)
    expect(state.phase).toBe('running')
    meet(state, 'red')
    expect(state).toMatchObject({ phase: 'dead', reason: 'signal', lives: 2 })
  })

  it('a ticket knocks a red one down', () => {
    const state = running()
    state.starFor = 5
    meet(state, 'red')
    expect(state.phase).toBe('running')
    expect(state.signals).toHaveLength(0)
  })

  it.each([0, t.scrollFullAt])(
    'green speeds up for a while only, without coins or wagons (%i coins)',
    (score) => {
      const state = running()
      state.score = score
      const normal = speeds(score, t).scroll
      meet(state, 'green')
      expect(state).toMatchObject({ score, wagons: 0 })
      expect(moved(state)).toBeCloseTo(normal * t.fastFactor, 5)
      for (let s = 0; s < t.powerUpDuration; s += dt) moved(state)
      expect(moved(state)).toBeCloseTo(normal, 5)
    },
  )

  it('are never put on the track already drawn, and a respawn clears those by the nose', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const state = createState(W, H, mulberry32(seed))
      state.phase = 'running'
      state.track = createTrack({ x: W / 2, y: 0 }, { x: W / 2, y: 20 * H })
      state.headD = 100
      state.scrollY = state.nextSignalY - H
      step(state, 0, mode)
      for (const s of state.signals) expect(Math.abs(s.x - W / 2)).toBeGreaterThan(t.signalReach)
    }
    const state = running()
    state.phase = 'dead'
    state.signals.push({ x: W / 2, y: H * 0.28 + 10, kind: 'red' })
    respawn(state, mode)
    expect(state.signals).toHaveLength(0)
  })
})

describe('lives', () => {
  const crashFront = (state: GameState) => {
    state.scrollY = pointAt(state.track, state.headD).y + 1
    step(state, 0, mode)
  }

  it('three per game; the last one ends it', () => {
    const state = running()
    expect(state.lives).toBe(3)
    for (const left of [2, 1]) {
      crashFront(state)
      expect(state).toMatchObject({ phase: 'dead', lives: left })
      pointerDown(state, 100, 300)
      expect(state.phase).toBe('dead')
      respawn(state, mode)
      state.phase = 'running'
    }
    crashFront(state)
    expect(state).toMatchObject({ phase: 'over', lives: 0 })
    respawn(state, mode)
    expect(state.phase).toBe('over')
  })

  it('respawn puts the train back on screen and keeps the board, the coins and the wagons', () => {
    const state = running()
    state.score = 40
    crashFront(state)
    // More than fit between the top edge and the end of the new track
    state.wagons = 8
    const { scrollY } = state
    const T = mode.tuning.tile
    const end = scrollY + H * 0.28
    addObstacle(state.obstacles, Math.floor(W / 2 / T), Math.floor(end / T), 'tree')
    addObstacle(state.obstacles, 0, Math.floor(end / T), 'tree')
    // Within two tiles of the new nose even water goes
    addObstacle(state.obstacles, Math.floor((W / 2 + 1.5 * T) / T), Math.floor(end / T), 'lake')
    state.coins = [
      { x: 50, y: scrollY + 5 },
      { x: 50, y: scrollY + H - 50 },
    ]
    respawn(state, mode)
    expect(state).toMatchObject({ phase: 'idle', score: 40, wagons: 8, scrollY, lives: 2 })
    expect(trackEnd(state.track)).toMatchObject({ x: W / 2, y: end })
    expect(state.obstacles.size).toBe(1)
    expect(state.coins).toHaveLength(2)
    state.phase = 'running'
    step(state, 0, mode)
    expect(state).toMatchObject({ phase: 'running', wagons: 8 })
  })

  it('starts gently after a respawn and is back at full speed a few seconds later', () => {
    const state = running()
    state.score = 50
    crashFront(state)
    respawn(state, mode)
    state.phase = 'running'
    const moved = () => {
      const before = state.scrollY
      // Keep the train and its track out of harm's way
      state.track = createTrack({ x: W / 2, y: before }, { x: W / 2, y: before + 5000 })
      state.headD = 500
      step(state, dt, mode)
      return (state.scrollY - before) / dt
    }
    expect(moved()).toBeCloseTo(mode.tuning.scrollBase, 0)
    for (let t = 0; t < mode.tuning.respawnRamp; t += dt) moved()
    expect(moved()).toBeCloseTo(speeds(50, mode.tuning).scroll, 5)
  })

  it('remembers the best score, and does without storage', () => {
    const data = new Map<string, string>()
    const storage = () =>
      ({
        getItem: (k: string) => data.get(k) ?? null,
        setItem: (k: string, v: string) => data.set(k, v),
      }) as unknown as Storage
    expect(recordScore('tram', 12, storage)).toEqual({ best: 12, isRecord: true })
    expect(recordScore('tram', 7, storage)).toEqual({ best: 12, isRecord: false })
    const blocked = () => {
      throw new Error('blocked')
    }
    expect(recordScore('tram', 3, blocked)).toEqual({ best: 3, isRecord: false })
  })

  it('every LIFE_EVERY-th coin adds a life, also above three', () => {
    const state = running()
    state.score = LIFE_EVERY - 1
    const nose = pointAt(state.track, state.headD)
    state.coins.push({ x: nose.x, y: nose.y })
    step(state, 0, mode)
    expect(state.lives).toBe(4)
  })
})

describe('drawing', () => {
  const widest = (state: GameState) => {
    const { pts } = state.track
    return Math.max(...pts.slice(1).map((p, i) => Math.hypot(p.x - pts[i].x, p.y - pts[i].y)))
  }
  // Largest turn between neighbouring track points, in radians
  const sharpest = (state: GameState) => {
    const { pts } = state.track
    return Math.max(
      ...pts
        .slice(1)
        .map((p, i) =>
          Math.abs(Math.atan2(Math.sin(p.angle - pts[i].angle), Math.cos(p.angle - pts[i].angle))),
        ),
    )
  }

  it('starts as a short stub with the train at its end, in the upper part of the screen', () => {
    const state = createState(W, H, mulberry32(1))
    expect(trackEnd(state.track).y).toBeLessThan(H / 3)
    expect(state.headD).toBe(trackLength(state.track))
  })

  it('grows with every pointer sample, not in big chunks', () => {
    const state = running()
    pointerDown(state, W / 2, 230)
    let length = trackLength(state.track)
    for (let y = 242; y < 340; y += 12) {
      pointerMove(state, W / 2, y)
      expect(trackLength(state.track)).toBeGreaterThan(length)
      length = trackLength(state.track)
    }
  })

  it('a fast, sparse stroke is still a dense, continuous track without sharp kinks', () => {
    const state = running()
    pointerDown(state, W / 2, 230)
    for (let i = 1; i <= 8; i++) pointerMove(state, W / 2 + Math.sin(i) * 90, 230 + i * 55)
    pointerUp(state)
    expect(widest(state)).toBeLessThan(7)
    expect(sharpest(state)).toBeLessThan(0.6)
  })

  it('keeps the old end where it was', () => {
    const state = running()
    const end = { ...trackEnd(state.track) }
    const length = trackLength(state.track)
    pointerDown(state, 300, 400)
    pointerUp(state)
    expect(pointAt(state.track, length).x).toBeCloseTo(end.x, 3)
    expect(pointAt(state.track, length).y).toBeCloseTo(end.y, 3)
    expect(trackEnd(state.track)).toMatchObject({ x: 300, y: 400 })
  })
})

describe('crossings', () => {
  it('track drawn across itself makes exactly one tunnel or viaduct', () => {
    const track = createTrack({ x: 200, y: -100 }, { x: 200, y: 600 })
    const rng = mulberry32(5)
    appendQuad(track, { x: 300, y: 700 }, { x: 300, y: 300 }, rng)
    appendQuad(track, { x: 300, y: 300 }, { x: 100, y: 300 }, rng)
    expect(track.crossings).toHaveLength(1)
    const [c] = track.crossings
    expect(['tunnel', 'viaduct']).toContain(c.kind)
    expect(Math.abs(c.x - 200)).toBeLessThan(5)
    expect(c.upperD).not.toBe(c.lowerD)
  })

  it('a straight extension makes none', () => {
    const track = createTrack({ x: 200, y: 0 }, { x: 200, y: 300 })
    appendQuad(track, { x: 200, y: 400 }, { x: 200, y: 500 }, mulberry32(5))
    expect(track.crossings).toHaveLength(0)
  })
})

describe('obstacles', () => {
  const T = mode.tuning.tile
  const underNose = (state: GameState) => {
    const nose = pointAt(state.track, state.headD)
    return [Math.floor(nose.x / T), Math.floor(nose.y / T)] as const
  }

  it.each(['tree', 'building'] as const)('the nose touching a %s ends the run', (kind) => {
    const state = running()
    // The stub runs down the middle of the board: centre it in a column, so the nose is well inside the tile
    state.track = createTrack({ x: 5.5 * T, y: -500 }, { x: 5.5 * T, y: 4.5 * T })
    state.headD = trackLength(state.track)
    addObstacle(state.obstacles, ...underNose(state), kind)
    step(state, 0, mode)
    expect(state.phase).toBe('dead')
    expect(state.reason).toBe('obstacle')
  })

  it.each(['lake', 'river', 'mountain'] as const)('a %s is crossed without harm', (kind) => {
    const state = running()
    addObstacle(state.obstacles, ...underNose(state), kind)
    step(state, 0, mode)
    expect(state.phase).toBe('running')
  })

  it('nothing deadly is put on track drawn out of sight below the screen', () => {
    for (let seed = 1; seed <= 15; seed++) {
      const state = createState(W, H, mulberry32(seed))
      state.phase = 'running'
      // Zigzag far below the bottom edge
      for (let i = 0; i < 12; i++) {
        pointerDown(state, i % 2 ? 20 : W - 20, H + 100 + i * 80)
        pointerUp(state)
      }
      for (let screen = 0; screen <= 2; screen++) {
        state.scrollY = screen * H
        step(state, 0, mode)
        state.phase = 'running'
        const hit = state.track.pts.some((p) =>
          touches(state.obstacles, p, mode.tuning.hitRadius, T, isDeadly),
        )
        expect(hit).toBe(false)
      }
    }
  })

  it('a tree is hit where it is drawn, not at the corner of its tile', () => {
    const state = running()
    addObstacle(state.obstacles, 2, 2, 'tree')
    expect(touches(state.obstacles, { x: 2 * T + 1, y: 2 * T + 1 }, 7, T, isDeadly)).toBe(false)
    expect(touches(state.obstacles, { x: 2 * T - 5, y: 2.5 * T }, 9, T, isDeadly)).toBe(true)
  })

  it('one reaching the top edge is only forgotten', () => {
    const state = running()
    addObstacle(state.obstacles, 0, -3, 'tree')
    step(state, 0, mode)
    expect(state.phase).toBe('running')
    expect(state.obstacles.size).toBe(0)
  })

  it('come from below the first screen, and no coin is blocked by them', () => {
    const kinds = new Set<string>()
    for (let seed = 1; seed <= 40; seed++) {
      const state = createState(W, H, mulberry32(seed))
      state.phase = 'running'
      step(state, 0, mode)
      for (const o of state.obstacles.values()) expect(o.row * T).toBeGreaterThanOrEqual(H)
      // Fly over a long stretch of board: the track is irrelevant here
      for (let screen = 1; screen <= 10; screen++) {
        state.coins = []
        state.phase = 'running'
        state.scrollY = screen * H
        state.nextCoinY = Math.max(state.nextCoinY, state.scrollY + 100)
        step(state, 0, mode)
        for (const o of state.obstacles.values()) kinds.add(o.kind)
        for (const c of state.coins) {
          const reach = mode.tuning.coinRadius + mode.tuning.pickupSlack
          expect(touches(state.obstacles, c, reach, T, isDeadly)).toBe(false)
          expect(
            touches(state.obstacles, c, mode.tuning.coinRadius, T, (k) => k === 'mountain'),
          ).toBe(false)
        }
      }
    }
    expect([...kinds].sort()).toEqual(['building', 'lake', 'mountain', 'river', 'tree'])
    expect(isWater('river')).toBe(true)
  })
})

describe('train speed', () => {
  const t = mode.tuning
  const straight = (to: number) => createTrack({ x: 220, y: -500 }, { x: 220, y: to })

  it('catches up with a long stroke in well under a second', () => {
    const state = running()
    state.track = straight(600)
    state.headD = 696
    for (let i = 0; i < 45; i++) step(state, dt, mode)
    expect(trackLength(state.track) - state.headD).toBeLessThan(20)
  })

  it('never falls behind the board, slowed or not', () => {
    for (const n of [0, 10, 1000])
      expect(trainSpeed(n, 0, true, t)).toBeGreaterThan(speeds(n, t).scroll)
  })

  it('is held back by bridges and tunnels less as the coins add up', () => {
    expect(slowRatio(0, t)).toBe(t.slowRatio)
    expect(slowRatio(t.scrollFullAt / 2, t)).toBeCloseTo((t.slowRatio + t.slowRatioMax) / 2, 5)
    expect(slowRatio(1e9, t)).toBe(t.slowRatioMax)
  })

  it('does not jump over a tree or a coin when fast', () => {
    const state = running()
    state.track = straight(600)
    state.headD = 600
    addObstacle(state.obstacles, 5, 4, 'tree')
    state.coins.push({ x: 220, y: 130 })
    step(state, 0.2, mode)
    expect(state.reason).toBe('obstacle')
    expect(state.score).toBe(1)
  })

  it.each(['river', 'mountain'] as const)(
    'is held back by a %s while its front half is on it',
    (kind) => {
      const obstacles = new Map()
      for (let row = 5; row < 9; row++) addObstacle(obstacles, 5, row, kind)
      const list = structures(straight(600), obstacles, t)
      expect(list).toHaveLength(1)
      // The track starts at y = -500, the tiles span y = 200..360: d = 700..860
      expect(isSlowed(list, 690, 100)).toBe(false)
      expect(isSlowed(list, 710, 100)).toBe(true)
      expect(isSlowed(list, 900, 100)).toBe(true)
      expect(isSlowed(list, 920, 100)).toBe(false)
      // A longer train pays for longer
      expect(isSlowed(list, 920, 200)).toBe(true)
    },
  )

  it('stays one tunnel when the track wobbles along the edge of the mountain', () => {
    const obstacles = new Map()
    for (let row = 4; row < 10; row++) addObstacle(obstacles, 5, row, 'mountain')
    const edge = 5 * t.tile
    const track = createTrack({ x: edge + 2, y: -500 }, { x: edge + 2, y: 600 })
    // Every few points slip just outside the tile
    track.pts.forEach((p, i) => (p.x = i % 8 < 3 ? edge - 2 : edge + 2))
    expect(structures(track, obstacles, t)).toHaveLength(1)
  })

  it('keeps two mountains apart', () => {
    const obstacles = new Map()
    for (const row of [4, 8]) addObstacle(obstacles, 5, row, 'mountain')
    expect(structures(straight(600), obstacles, t)).toHaveLength(2)
  })

  it('joins a crossing tunnel and the mountain right after it', () => {
    const obstacles = new Map()
    for (let row = 6; row < 9; row++) addObstacle(obstacles, 5, row, 'mountain')
    const track = straight(600)
    // The mountain starts at d = 740; the crossing tunnel ends 15 px before
    const lowerD = 725 - t.crossingRadius
    track.crossings.push({ x: 220, y: lowerD - 500, kind: 'tunnel', upperD: 100, lowerD })
    const list = structures(track, obstacles, t)
    expect(list).toHaveLength(1)
    expect(isSlowed(list, list[0].toD + 60, 100)).toBe(false)
  })

  it('is held back by a crossing too', () => {
    const track = straight(600)
    track.crossings.push({ x: 220, y: 200, kind: 'viaduct', upperD: 700, lowerD: 900 })
    const list = structures(track, new Map(), t)
    expect(isSlowed(list, 700, 100)).toBe(true)
    expect(isSlowed(list, 800, 100)).toBe(false)
  })

  it('obstacles get denser the longer the run, down to a floor', () => {
    expect(obstacleSpacing(0, t)).toBe(t.obstacleSpacing)
    expect(obstacleSpacing(t.obstacleRamp, t)).toBeLessThan(t.obstacleSpacing)
    expect(obstacleSpacing(1e9, t)).toBe(t.obstacleSpacingMin)
  })
})

describe('sound events', () => {
  it('reports a coin, a heart and a power-up, and a death with its cause then game over', () => {
    const state = running()
    state.lives = 1
    state.score = LIFE_EVERY - 1
    const p = pointAt(state.track, state.headD + 5)
    state.coins.push({ x: p.x, y: p.y })
    state.powerUps.push({ x: p.x, y: p.y, kind: 'validator' })
    for (let i = 0; i < 10; i++) step(state, dt, mode)
    expect(state.events).toEqual(expect.arrayContaining(['coin', 'life', 'validator']))
    state.events.length = 0
    state.lives = 1
    const ahead = pointAt(state.track, state.headD + 4)
    state.signals.push({ x: ahead.x, y: ahead.y, kind: 'red' })
    for (let i = 0; i < 10; i++) step(state, dt, mode)
    expect(state.phase).toBe('over')
    expect(state.events.slice(-2)).toEqual(['red', 'over'])
  })

  it('reports a bridge once, when the track is laid over water', () => {
    const state = running()
    const p = pointAt(state.track, state.headD + 20)
    const T = mode.tuning.tile
    addObstacle(state.obstacles, Math.floor(p.x / T), Math.floor(p.y / T), 'lake')
    step(state, dt, mode)
    for (let i = 0; i < 40; i++) step(state, dt, mode)
    expect(state.events.filter((e) => e === 'bridge')).toHaveLength(1)
  })

  it('reports a smashed obstacle on a ticket, and no death', () => {
    const state = running()
    const T = mode.tuning.tile
    state.track = createTrack({ x: 5.5 * T, y: -500 }, { x: 5.5 * T, y: 4.5 * T })
    state.headD = trackLength(state.track)
    state.starFor = 10
    addObstacle(state.obstacles, 5, 4, 'tree')
    step(state, 0, mode)
    expect(state.events).toContain('smash')
    expect(state.phase).toBe('running')
  })
})
