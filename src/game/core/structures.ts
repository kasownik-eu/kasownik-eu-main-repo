import type { Tuning } from './mode'
import { isWater, obstacleAt, type Obstacles } from './obstacles'
import { trackLength, type Track } from './track'

// A stretch of track on a bridge or in a tunnel, as distances along the track. Both kinds of cause end up here, so
// they look and drive the same: water and mountains, and the track crossing itself.
export type Structure = {
  kind: 'bridge' | 'tunnel'
  fromD: number
  toD: number
  // The far side is not drawn yet
  open: boolean
}

export const structures = (track: Track, obstacles: Obstacles, t: Tuning): Structure[] => {
  const found: Structure[] = track.crossings.map((c) => {
    const kind = c.kind === 'viaduct' ? 'bridge' : 'tunnel'
    const d = c.kind === 'viaduct' ? c.upperD : c.lowerD
    return { kind, fromD: d - t.crossingRadius, toD: d + t.crossingRadius, open: false }
  })

  let run: Structure | null = null
  for (const p of track.pts) {
    const under = obstacleAt(obstacles, p, t.tile)
    const kind = under === 'mountain' ? 'tunnel' : under && isWater(under) ? 'bridge' : null
    if (!kind) continue
    if (run && run.kind === kind && p.d - run.toD < t.tile / 2) run.toD = p.d
    else found.push((run = { kind, fromD: p.d, toD: p.d, open: false }))
  }
  return merge(found, t.tile / 2, trackLength(track))
}

// Pieces of one kind that overlap or nearly touch are one structure: a crossing beside a mountain, or track along the
// edge of a tile, would otherwise have portals on top of each other
const merge = (pieces: Structure[], gap: number, end: number) => {
  const merged: Structure[] = []
  const latest: Partial<Record<Structure['kind'], Structure>> = {}
  for (const piece of pieces.sort((a, b) => a.fromD - b.fromD)) {
    const previous = latest[piece.kind]
    if (previous && piece.fromD - previous.toD < gap)
      previous.toD = Math.max(previous.toD, piece.toD)
    else merged.push((latest[piece.kind] = piece))
  }
  // Only a piece over a tile can reach the very end of the track and still go on
  for (const s of merged) s.open = s.toD === end
  return merged
}

// A train is held back while any of its front half (nose at headD) is on a bridge or in a tunnel
export const isSlowed = (list: Structure[], headD: number, length: number) =>
  list.some((s) => s.fromD <= headD && s.toD >= headD - length / 2)
