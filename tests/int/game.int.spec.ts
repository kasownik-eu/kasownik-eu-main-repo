import { describe, expect, it } from 'vitest'

import { buildPath, type Point } from '@/game/core/path'

const jitteryLine = (): Point[] =>
  Array.from({ length: 200 }, (_, i) => ({ x: i * 2, y: 100 + (i % 2 ? 0.4 : -0.4) }))

describe('buildPath', () => {
  it('turns a noisy stroke into a smooth path of about the stroke length', () => {
    const path = buildPath(jitteryLine())!
    expect(path).not.toBeNull()
    expect(path.length).toBeGreaterThan(390)
    expect(path.length).toBeLessThan(410)
  })

  it('samples by distance: a point at distance d is d away from the start along a straight line', () => {
    const path = buildPath([{ x: 0, y: 0 }, { x: 300, y: 0 }])!
    const p = path.at(150)
    expect(p.x).toBeCloseTo(150, 0)
    expect(p.y).toBeCloseTo(0, 1)
    expect(p.angle).toBeCloseTo(0, 3)
  })

  it('points the vehicle along the direction of travel and clamps past the ends', () => {
    const path = buildPath([{ x: 0, y: 0 }, { x: 0, y: 200 }])!
    expect(path.at(100).angle).toBeCloseTo(Math.PI / 2, 3)
    expect(path.at(-5).y).toBeCloseTo(0, 1)
    expect(path.at(9999).y).toBeCloseTo(200, 1)
  })

  it('spaces samples evenly even when the stroke was drawn at uneven speed', () => {
    // A quarter circle (radius 200) recorded with very uneven point spacing
    const uneven: Point[] = [0, 0.02, 0.05, 0.3, 0.35, 0.9, 0.95, 1].map((t) => ({
      x: 200 * Math.sin((t * Math.PI) / 2),
      y: 200 * (1 - Math.cos((t * Math.PI) / 2)),
    }))
    const samples = buildPath(uneven, { tolerance: 0.1 })!.sample(10)
    const gaps = samples.slice(1).map((s, i) => Math.hypot(s.x - samples[i].x, s.y - samples[i].y))
    expect(Math.max(...gaps) / Math.min(...gaps)).toBeLessThan(1.3)
  })

  it('rejects taps and degenerate strokes', () => {
    expect(buildPath([])).toBeNull()
    expect(buildPath([{ x: 5, y: 5 }])).toBeNull()
    expect(buildPath([{ x: 5, y: 5 }, { x: 8, y: 6 }])).toBeNull()
  })
})
