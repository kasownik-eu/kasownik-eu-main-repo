import { describe, expect, it } from 'vitest'

import { mulberry32 } from '@/game/core/rng'
import { speeds } from '@/game/core/speed'
import { carPieces, createState, pointerDown, pointerMove, pointerUp, step, type GameState } from '@/game/core/state'
import { appendQuad, createTrack, pointAt, trackEnd, trackLength } from '@/game/core/track'
import { tramMode as mode } from '@/game/modes/tram'

const W = 400
const H = 700
const running = (): GameState => {
  const state = createState(W, H, mulberry32(7))
  state.phase = 'running'
  state.nextCoinY = 1e9 // no random coins unless a test places them
  return state
}
const dt = 1 / 60

describe('speed curve', () => {
  const t = mode.tuning
  it('holds for the first coins, then grows ever more slowly, and is capped', () => {
    const v = (n: number) => speeds(n, t).scroll
    const first = t.speedUpAfter
    expect(v(first)).toBe(v(0))
    expect(v(first + 1)).toBeGreaterThan(v(first))
    expect(v(first + 10)).toBeGreaterThan(v(first + 1))
    expect(v(first + 2) - v(first + 1)).toBeGreaterThan(v(first + 21) - v(first + 20))
    expect(v(1e9)).toBe(t.scrollMax)
  })
  it('lets the train outrun the board, always', () => {
    for (const n of [0, 1, 10, 1000]) expect(speeds(n, t).train).toBeGreaterThan(speeds(n, t).scroll)
  })
})

describe('step', () => {
  it('waits for the first stroke, then the train rides along the track', () => {
    const state = createState(W, H, mulberry32(1))
    state.nextCoinY = 1e9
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
    expect(state.phase).toBe('over')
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

  it('loses when a coin touches the top border', () => {
    const state = running()
    state.coins.push({ x: 50, y: state.scrollY + mode.tuning.coinRadius - 1 })
    step(state, 0, mode)
    expect(state.phase).toBe('over')
    expect(state.reason).toBe('coin')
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

describe('drawing', () => {
  const widest = (state: GameState) => {
    const { pts } = state.track
    return Math.max(...pts.slice(1).map((p, i) => Math.hypot(p.x - pts[i].x, p.y - pts[i].y)))
  }
  // Largest turn between neighbouring track points, in radians
  const sharpest = (state: GameState) => {
    const { pts } = state.track
    return Math.max(...pts.slice(1).map((p, i) => Math.abs(Math.atan2(Math.sin(p.angle - pts[i].angle), Math.cos(p.angle - pts[i].angle)))))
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
