import type { GameMode } from '../core/mode'
import { isDeadly, isWater, type Obstacle } from '../core/obstacles'
import { carPieces, type GameState } from '../core/state'
import { structures, type Structure } from '../core/structures'
import { indexAt, pointAt, type TrackPoint } from '../core/track'
import type { Sprite, Sprites } from './sprites'

// Polyline through the points that are on screen (a run is broken where the track leaves the view)
const trace = (ctx: CanvasRenderingContext2D, pts: TrackPoint[], lo: number, hi: number) => {
  ctx.beginPath()
  let pen = false
  for (const p of pts) {
    if (p.y < lo || p.y > hi) {
      pen = false
      continue
    }
    if (pen) ctx.lineTo(p.x, p.y)
    else ctx.moveTo(p.x, p.y)
    pen = true
  }
}

const rails = (ctx: CanvasRenderingContext2D, pts: TrackPoint[], mode: GameMode, lo: number, hi: number) => {
  // A wide dark line with a lighter one on top leaves a double line: the two rails
  ctx.strokeStyle = mode.track.rail
  ctx.lineWidth = 9
  trace(ctx, pts, lo, hi)
  ctx.stroke()
  ctx.strokeStyle = mode.track.railGap
  ctx.lineWidth = 5
  trace(ctx, pts, lo, hi)
  ctx.stroke()
}

// The track between two distances
const slice = (state: GameState, fromD: number, toD: number) => {
  const { pts } = state.track
  return pts.slice(indexAt(pts, fromD), indexAt(pts, toD) + 2)
}

const bridge = (ctx: CanvasRenderingContext2D, pts: TrackPoint[], mode: GameMode) => {
  ctx.lineCap = 'butt'
  for (const [colour, width] of [
    [mode.track.deckEdge, 24],
    [mode.track.deck, 18],
  ] as const) {
    ctx.strokeStyle = colour
    ctx.lineWidth = width
    trace(ctx, pts, -Infinity, Infinity)
    ctx.stroke()
  }
  ctx.lineCap = 'round'
  rails(ctx, pts, mode, -Infinity, Infinity)
}

// A dashed line shows the way through, between a portal at each end
const tunnel = (ctx: CanvasRenderingContext2D, pts: TrackPoint[], mode: GameMode, s: Structure) => {
  ctx.lineCap = 'butt'
  ctx.setLineDash([6, 8])
  ctx.strokeStyle = mode.track.portal
  ctx.lineWidth = 3
  trace(ctx, pts, -Infinity, Infinity)
  ctx.stroke()
  ctx.setLineDash([])
  ctx.lineWidth = 7
  ctx.beginPath()
  // No far portal while the way out is not drawn yet
  for (const p of s.open ? [pts[0]] : [pts[0], pts[pts.length - 1]]) {
    const nx = -Math.sin(p.angle) * 14
    const ny = Math.cos(p.angle) * 14
    ctx.moveTo(p.x - nx, p.y - ny)
    ctx.lineTo(p.x + nx, p.y + ny)
  }
  ctx.stroke()
  ctx.lineCap = 'round'
}

// Water and mountain tiles fill their cell, so neighbours merge into one shape
const ground = (ctx: CanvasRenderingContext2D, o: Obstacle, mode: GameMode) => {
  const T = mode.tuning.tile
  const x = o.col * T
  const y = o.row * T
  if (isWater(o.kind)) {
    ctx.fillStyle = mode.track.water
    ctx.fillRect(x, y, T + 0.5, T + 0.5)
    return
  }
  ctx.fillStyle = mode.track.mountain
  ctx.fillRect(x, y, T + 0.5, T + 0.5)
  ctx.fillStyle = mode.track.peak
  ctx.beginPath()
  ctx.moveTo(x + T * 0.2, y + T * 0.75)
  ctx.lineTo(x + T * 0.5, y + T * 0.2)
  ctx.lineTo(x + T * 0.8, y + T * 0.75)
  ctx.fill()
}

// A piece rests on two wheelsets: both stay on the rails and the body lies along the line between them
const drawCar = (ctx: CanvasRenderingContext2D, sprite: Sprite, state: GameState, d: number) => {
  const front = pointAt(state.track, d + sprite.width * 0.35)
  const rear = pointAt(state.track, d - sprite.width * 0.35)
  const apart = Math.hypot(front.x - rear.x, front.y - rear.y) > 0.5
  ctx.save()
  ctx.translate((front.x + rear.x) / 2, (front.y + rear.y) / 2)
  ctx.rotate(apart ? Math.atan2(front.y - rear.y, front.x - rear.x) : front.angle)
  // Seen from above: centred on the track
  ctx.drawImage(sprite.canvas, -sprite.width / 2, -sprite.height / 2, sprite.width, sprite.height)
  ctx.restore()
}

// One frame, in CSS px (the context is already scaled by the pixel ratio). Draw order makes the crossings read
// right: water, track, bridges, trees and buildings, coins, cars (those not on a top strand), tunnels / bridges of crossings,
// the cars on top strands, and last the mountains, which hide whatever is inside them.
export const drawGame = (
  ctx: CanvasRenderingContext2D,
  state: GameState,
  mode: GameMode,
  sprites: Sprites | null,
) => {
  const { width, height, scrollY, track } = state
  const style = mode.track
  const { crossingRadius: R } = mode.tuning
  ctx.clearRect(0, 0, width, height)
  ctx.fillStyle = style.background
  ctx.fillRect(0, 0, width, height)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  ctx.save()
  ctx.translate(0, -scrollY)
  const lo = scrollY - 40
  const hi = scrollY + height + 40

  // Dots fixed to the board, so the scroll is visible even over empty ground
  ctx.fillStyle = style.dot
  for (let y = Math.floor(lo / 80) * 80; y < hi; y += 80)
    for (let x = 40; x < width; x += 80) ctx.fillRect(x - 1.5, y - 1.5, 3, 3)

  const visible = [...state.obstacles.values()].filter((o) => {
    const y = o.row * mode.tuning.tile
    return y < hi && y + mode.tuning.tile > lo
  })
  for (const o of visible) if (isWater(o.kind)) ground(ctx, o, mode)

  // Sleepers, then rails
  ctx.strokeStyle = style.sleeper
  ctx.lineWidth = 3
  ctx.beginPath()
  for (const p of track.pts) {
    if (!p.sleeper || p.y < lo || p.y > hi) continue
    const nx = -Math.sin(p.angle) * 9
    const ny = Math.cos(p.angle) * 9
    ctx.moveTo(p.x - nx, p.y - ny)
    ctx.lineTo(p.x + nx, p.y + ny)
  }
  ctx.stroke()
  rails(ctx, track.pts, mode, lo, hi)
  const built = structures(track, state.obstacles, mode.tuning)
  const draw = (s: Structure) => {
    // Only the visible points of it
    const pts = slice(state, s.fromD, s.toD).filter((p) => p.y > lo - R && p.y < hi + R)
    if (!pts.length) return
    if (s.kind === 'bridge') bridge(ctx, pts, mode)
    else tunnel(ctx, pts, mode, s)
  }
  // Bridges lie under the cars; the deck of a viaduct is laid again below, over the strand it spans
  for (const s of built) if (s.kind === 'bridge') draw(s)

  // Trees and buildings stand up from the ground, so they hide the track behind them; the train is drawn later, to
  // keep the crash visible
  if (sprites)
    for (const o of visible) {
      if (!isDeadly(o.kind)) continue
      const sprite = o.kind === 'tree' ? sprites.tree : sprites.building
      ctx.drawImage(sprite.canvas, o.col * sprite.width, o.row * sprite.height, sprite.width, sprite.height)
    }

  if (sprites) for (const c of state.coins) {
    if (c.y < lo || c.y > hi) continue
    ctx.drawImage(sprites.coin.canvas, c.x - sprites.coin.width / 2, c.y - sprites.coin.height / 2, sprites.coin.width, sprites.coin.height)
  }

  // Rear pieces first, so the nose is on top where the train overlaps itself
  const pieces = carPieces(state, mode).map((piece, i) => ({ ...piece, i })).reverse()
  const onTop = (d: number) => track.crossings.some((c) => Math.abs(d - c.upperD) < R)
  const sprite = (i: number) => sprites!.locomotive[i] ?? sprites!.wagon
  if (sprites) for (const p of pieces) if (!onTop(p.d)) drawCar(ctx, sprite(p.i), state, p.d)

  for (const c of track.crossings) {
    if (c.y < lo - R || c.y > hi + R) continue
    if (c.kind === 'viaduct') bridge(ctx, slice(state, c.upperD - R, c.upperD + R), mode)
    else {
      // No mountain hides the lower strand here, so the tunnel brings its own cover; the upper strand runs over it
      ctx.lineCap = 'butt'
      ctx.strokeStyle = style.mountain
      ctx.lineWidth = 30
      trace(ctx, slice(state, c.lowerD - R, c.lowerD + R), -Infinity, Infinity)
      ctx.stroke()
      ctx.lineCap = 'round'
      rails(ctx, slice(state, c.upperD - R, c.upperD + R), mode, lo, hi)
    }
  }
  if (sprites) for (const p of pieces) if (onTop(p.d)) drawCar(ctx, sprite(p.i), state, p.d)

  for (const o of visible) if (o.kind === 'mountain') ground(ctx, o, mode)
  for (const s of built) if (s.kind === 'tunnel') draw(s)
  ctx.restore()
}
