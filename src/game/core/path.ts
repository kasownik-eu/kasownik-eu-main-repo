import { CurveInterpolator } from 'curve-interpolator'
import simplify from 'simplify-js'

export type Point = { x: number; y: number }
export type PathSample = Point & { angle: number }

// A drawn track, ready to ride: the smoothed curve sampled by distance travelled (not by control point), so a
// vehicle moving at a constant speed along it looks constant on screen whatever the drawing speed was.
export type TrackPath = {
  length: number
  at(distance: number): PathSample
  // Evenly spaced samples (for drawing sleepers and rails)
  sample(step: number): PathSample[]
}

type Options = {
  // Douglas-Peucker tolerance in px: raw pointer jitter below it is dropped
  tolerance?: number
  // Shorter strokes are taps, not tracks
  minLength?: number
}

export const buildPath = (
  raw: Point[],
  { tolerance = 3, minLength = 40 }: Options = {},
): TrackPath | null => buildExactPath(simplify(raw, tolerance, true), minLength)

// The curve through exactly these points (no thinning): used when a point must stay where it is
export const buildExactPath = (points: Point[], minLength = 0): TrackPath | null => {
  if (points.length < 2) return null

  const curve = new CurveInterpolator(
    points.map((p): [number, number] => [p.x, p.y]),
    { tension: 0.5 },
  )
  const length = curve.length
  if (!Number.isFinite(length) || length < minLength) return null

  const at = (distance: number): PathSample => {
    const u = Math.min(1, Math.max(0, distance / length))
    const [x, y] = curve.getPointAt(u) as number[]
    const [tx, ty] = curve.getTangentAt(u) as number[]
    return { x, y, angle: Math.atan2(ty, tx) }
  }
  const sample = (step: number) => {
    const count = Math.max(1, Math.round(length / step))
    return Array.from({ length: count + 1 }, (_, i) => at((i / count) * length))
  }
  return { length, at, sample }
}
