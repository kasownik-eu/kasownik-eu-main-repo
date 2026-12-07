import { describe, expect, it } from 'vitest'

import { mulberry32 } from '@/game/core/rng'
import { speeds } from '@/game/core/speed'
import { carDistances, createState, pointerDown, pointerUp, step, type GameState } from '@/game/core/state'
import { appendStroke, createTrack, pointAt, trackEnd, trackLength } from '@/game/core/track'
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
  it('grows with every coin, ever more slowly, and is capped', () => {
    const v = (n: number) => speeds(n, t).scroll
    expect(v(1)).toBeGreaterThan(v(0))
    expect(v(10)).toBeGreaterThan(v(1))
    expect(v(2) - v(1)).toBeGreaterThan(v(21) - v(20))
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
    pointerDown(state, mode, 100, 300)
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

  it('a coin on the nose is collected: score, one more wagon, faster', () => {
    const state = running()
    const nose = pointAt(state.track, state.headD)
    state.coins.push({ x: nose.x, y: nose.y })
    const before = speeds(state.score, mode.tuning).scroll
    step(state, dt, mode)
    expect(state.coins).toHaveLength(0)
    expect(state.score).toBe(1)
    expect(state.wagons).toBe(1)
    expect(speeds(state.score, mode.tuning).scroll).toBeGreaterThan(before)
    expect(carDistances(state, mode)).toHaveLength(2)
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
    const [, , second] = carDistances(state, mode)
    state.scrollY = pointAt(state.track, second).y + 1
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
    pointerDown(state, mode, 100, 400)
    const length = trackLength(state.track)
    for (let i = 0; i < 120; i++) step(state, dt, mode)
    expect(trackLength(state.track)).toBeGreaterThan(length)
  })
})

describe('track', () => {
  it('appending keeps the old end exactly where it was and is continuous', () => {
    const track = createTrack({ x: 200, y: 0 }, { x: 200, y: 300 })
    const end = { ...trackEnd(track) }
    const length = trackLength(track)
    expect(appendStroke(track, [{ x: 260, y: 360 }, { x: 330, y: 420 }], mulberry32(1))).toBe(true)
    expect(pointAt(track, length).x).toBeCloseTo(end.x, 3)
    expect(pointAt(track, length).y).toBeCloseTo(end.y, 3)
    for (let i = 1; i < track.pts.length; i++)
      expect(Math.hypot(track.pts[i].x - track.pts[i - 1].x, track.pts[i].y - track.pts[i - 1].y)).toBeLessThan(6)
  })

  it('a stroke crossing the track makes exactly one crossing, a tunnel or a viaduct', () => {
    const track = createTrack({ x: 200, y: -100 }, { x: 200, y: 600 })
    appendStroke(track, [{ x: 300, y: 600 }, { x: 300, y: 300 }, { x: 100, y: 300 }], mulberry32(5))
    expect(track.crossings).toHaveLength(1)
    const [c] = track.crossings
    expect(['tunnel', 'viaduct']).toContain(c.kind)
    // The spline rounds the corner of the stroke, so the crossing is near, not exactly at, y = 300
    expect(Math.abs(c.x - 200)).toBeLessThan(5)
    expect(Math.abs(c.y - 300)).toBeLessThan(25)
    expect(c.upperD).not.toBe(c.lowerD)
  })

  it('a straight extension makes no crossing', () => {
    const track = createTrack({ x: 200, y: 0 }, { x: 200, y: 300 })
    appendStroke(track, [{ x: 200, y: 500 }], mulberry32(5))
    expect(track.crossings).toHaveLength(0)
  })
})
