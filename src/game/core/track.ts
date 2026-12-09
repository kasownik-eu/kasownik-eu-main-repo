import type { Rng } from './rng'

export type Point = { x: number; y: number }

// One growing polyline in world coordinates (y grows downward as the board scrolls). The drawing is turned into
// short Bézier pieces as the pointer moves, each sampled every STEP px and appended: positions already ridden never change, and the train asks
// for "the point at distance d" with a binary search instead of re-evaluating a spline.
export const STEP = 3
const SLEEPER_EVERY = 12
// Points this close along the track never count as crossing each other (neighbours, tight bends)
const NEAR = 48

export type TrackPoint = Point & { angle: number; d: number; sleeper: boolean }

export type Crossing = {
  x: number
  y: number
  kind: 'tunnel' | 'viaduct'
  // Distance along the track of the strand that is on top / underneath
  upperD: number
  lowerD: number
}

export type Track = { pts: TrackPoint[]; crossings: Crossing[]; lastSleeperD: number }

const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

export const trackLength = (track: Track) => track.pts[track.pts.length - 1].d
export const trackEnd = (track: Track): Point => track.pts[track.pts.length - 1]

const push = (track: Track, p: Point, angle: number) => {
  const last = track.pts[track.pts.length - 1]
  const d = last ? last.d + dist(last, p) : 0
  const sleeper = !last || d - track.lastSleeperD >= SLEEPER_EVERY
  if (sleeper) track.lastSleeperD = d
  track.pts.push({ x: p.x, y: p.y, angle, d, sleeper })
}

export const createTrack = (from: Point, to: Point): Track => {
  const track: Track = { pts: [], crossings: [], lastSleeperD: 0 }
  const length = dist(from, to)
  const angle = Math.atan2(to.y - from.y, to.x - from.x)
  const count = Math.max(1, Math.round(length / STEP))
  for (let i = 0; i <= count; i++)
    push(
      track,
      { x: from.x + ((to.x - from.x) * i) / count, y: from.y + ((to.y - from.y) * i) / count },
      angle,
    )
  return track
}

// Index of the last point with d <= distance
export const indexAt = (pts: TrackPoint[], distance: number) => {
  let lo = 0
  let hi = pts.length - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (pts[mid].d <= distance) lo = mid
    else hi = mid - 1
  }
  return lo
}

export const pointAt = (track: Track, distance: number) => {
  const { pts } = track
  const d = Math.min(pts[pts.length - 1].d, Math.max(pts[0].d, distance))
  const i = indexAt(pts, d)
  const a = pts[i]
  const b = pts[Math.min(i + 1, pts.length - 1)]
  const span = b.d - a.d
  const t = span > 0 ? (d - a.d) / span : 0
  // Blend the headings as vectors so they do not jump across ±π
  const angle = Math.atan2(
    Math.sin(a.angle) * (1 - t) + Math.sin(b.angle) * t,
    Math.cos(a.angle) * (1 - t) + Math.cos(b.angle) * t,
  )
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, angle }
}

// Intersection of segments p1-p2 and p3-p4: how far along each (0..1), or null
const intersect = (p1: Point, p2: Point, p3: Point, p4: Point) => {
  const rx = p2.x - p1.x
  const ry = p2.y - p1.y
  const sx = p4.x - p3.x
  const sy = p4.y - p3.y
  const denom = rx * sy - ry * sx
  if (Math.abs(denom) < 1e-9) return null
  const t = ((p3.x - p1.x) * sy - (p3.y - p1.y) * sx) / denom
  const u = ((p3.x - p1.x) * ry - (p3.y - p1.y) * rx) / denom
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? { t, u } : null
}

// Finds where the points appended since `from` cross earlier track, and decides at random whether each crossing is a
// tunnel or a viaduct and which strand is on top
const findCrossings = (track: Track, from: number, rng: Rng) => {
  const { pts } = track
  for (let i = Math.max(1, from); i < pts.length; i++) {
    const a = pts[i - 1]
    const b = pts[i]
    const minX = Math.min(a.x, b.x)
    const maxX = Math.max(a.x, b.x)
    const minY = Math.min(a.y, b.y)
    const maxY = Math.max(a.y, b.y)
    // Segments older than the NEAR window (walk back from the newest allowed one)
    const limit = indexAt(pts, a.d - NEAR)
    for (let j = 1; j <= limit; j++) {
      const c = pts[j - 1]
      const e = pts[j]
      if (Math.max(c.x, e.x) < minX || Math.min(c.x, e.x) > maxX) continue
      if (Math.max(c.y, e.y) < minY || Math.min(c.y, e.y) > maxY) continue
      const hit = intersect(a, b, c, e)
      if (!hit) continue
      const x = a.x + (b.x - a.x) * hit.t
      const y = a.y + (b.y - a.y) * hit.t
      const newD = a.d + (b.d - a.d) * hit.t
      const oldD = c.d + (e.d - c.d) * hit.u
      // A strand running along another one would report a crossing at every step: one per place is enough
      if (track.crossings.some((k) => Math.hypot(k.x - x, k.y - y) < NEAR / 2)) continue
      const newOnTop = rng() < 0.5
      track.crossings.push({
        x,
        y,
        kind: rng() < 0.5 ? 'tunnel' : 'viaduct',
        upperD: newOnTop ? newD : oldD,
        lowerD: newOnTop ? oldD : newD,
      })
    }
  }
}

// Appends a cubic Bézier from the end of the track (nothing already on the track moves)
export const appendCubic = (track: Track, c1: Point, c2: Point, to: Point, rng: Rng) => {
  const start = trackEnd(track)
  const count = Math.ceil((dist(start, c1) + dist(c1, c2) + dist(c2, to)) / STEP)
  const from = track.pts.length
  for (let i = 1; i <= count; i++) {
    const t = i / count
    const u = 1 - t
    const p = {
      x: u * u * u * start.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * to.x,
      y: u * u * u * start.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * to.y,
    }
    const last = track.pts[track.pts.length - 1]
    if (dist(last, p) < 0.5) continue
    push(track, p, Math.atan2(p.y - last.y, p.x - last.x))
  }
  if (track.pts.length > from) findCrossings(track, from, rng)
}

// The same for a quadratic Bézier with one control point
export const appendQuad = (track: Track, control: Point, to: Point, rng: Rng) => {
  const start = trackEnd(track)
  const towards = (p: Point) => ({
    x: p.x + ((control.x - p.x) * 2) / 3,
    y: p.y + ((control.y - p.y) * 2) / 3,
  })
  appendCubic(track, towards(start), towards(to), to, rng)
}

// Joins the end of the track to a new stroke: leaves along the old heading and arrives heading `direction`
export const connect = (track: Track, to: Point, direction: Point, rng: Rng) => {
  const end = track.pts[track.pts.length - 1]
  const reach = dist(end, to) / 3
  const size = Math.hypot(direction.x, direction.y) || 1
  appendCubic(
    track,
    { x: end.x + Math.cos(end.angle) * reach, y: end.y + Math.sin(end.angle) * reach },
    { x: to.x - (direction.x / size) * reach, y: to.y - (direction.y / size) * reach },
    to,
    rng,
  )
}

// Forget the stretch that is far behind the train and off the top of the screen
export const pruneTrack = (track: Track, keepFromD: number, aboveY: number) => {
  const { pts } = track
  let drop = 0
  while (drop < pts.length - 2 && pts[drop + 1].d < keepFromD && pts[drop + 1].y < aboveY) drop++
  if (drop < 50) return
  pts.splice(0, drop)
  const startD = pts[0].d
  track.crossings = track.crossings.filter((c) => Math.max(c.upperD, c.lowerD) >= startD)
}
