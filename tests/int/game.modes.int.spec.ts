import { describe, expect, it } from 'vitest'

import { mulberry32 } from '@/game/core/rng'
import { slowRatio, speeds } from '@/game/core/speed'
import {
  carPieces,
  createState,
  pointerDown,
  pointerMove,
  pointerUp,
  step,
} from '@/game/core/state'
import { MODES } from '@/game/modes'
import en from '../../messages/en.json'
import pl from '../../messages/pl.json'

describe.each(MODES)('mode $id', (mode) => {
  const t = mode.tuning

  it('has a unique id and texts in both languages', () => {
    expect(MODES.filter((m) => m.id === mode.id)).toHaveLength(1)
    for (const messages of [en, pl]) {
      const texts = messages.Game.vehicles[mode.id]
      expect(texts.name).toBeTruthy()
      expect(texts.hint).toBeTruthy()
      expect(texts.canvasLabel).toBeTruthy()
      for (const reason of ['front', 'obstacle', 'signal'] as const)
        expect(texts.reason[reason]).toBeTruthy()
    }
  })

  it('keeps the rules that make the game winnable', () => {
    for (const n of [0, 50, 1000]) {
      expect(speeds(n, t).train).toBeGreaterThan(speeds(n, t).scroll)
      expect(slowRatio(n, t)).toBeGreaterThan(1)
    }
    expect(t.trainRatio).toBeGreaterThan(1)
  })

  it('has sprites that are valid standalone SVG documents of the declared size', () => {
    const sprites = [
      ...mode.locomotive,
      mode.wagon,
      mode.coin,
      mode.validator,
      mode.ticket,
      mode.greenSignal,
      mode.redSignal,
      mode.tree,
      mode.building,
    ]
    for (const s of sprites) {
      expect(s.svg).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" /)
      expect(s.svg).toContain(`width="${s.width}"`)
      expect(s.svg).toContain(`height="${s.height}"`)
      // Rasterized outside the page: no CSS classes or variables
      expect(s.svg).not.toMatch(/class=|var\(/)
    }
  })

  it('runs a minute of play without trouble, and the train has a body', () => {
    const state = createState(400, 700, mulberry32(3))
    const x = 200
    pointerDown(state, x, 600)
    for (let i = 1; i <= 120; i++) pointerMove(state, x + Math.sin(i / 10) * 80, 600 - i * 3)
    pointerUp(state)
    for (let i = 0; i < 3600 && state.phase === 'running'; i++) step(state, 1 / 60, mode)
    expect(carPieces(state, mode)).toHaveLength(mode.locomotive.length + state.wagons)
    expect(Number.isFinite(state.headD)).toBe(true)
  })
})
