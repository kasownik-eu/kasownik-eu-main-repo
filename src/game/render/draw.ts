import type { GameMode } from '../core/mode'
import { carPieces, type GameState } from '../core/state'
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

const slice = (state: GameState, distance: number, radius: number) => {
  const { pts } = state.track
  return pts.slice(indexAt(pts, distance - radius), indexAt(pts, distance + radius) + 2)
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
// right: track, cars (those not on a top strand), tunnel mounds / viaduct decks, then the cars on top strands.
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
    if (c.kind === 'tunnel') {
      // A mound over the lower strand with a dark portal at each end; the upper strand runs over it
      const under = slice(state, c.lowerD, R)
      ctx.strokeStyle = style.hill
      ctx.lineWidth = 30
      trace(ctx, under, -Infinity, Infinity)
      ctx.stroke()
      ctx.fillStyle = style.portal
      for (const p of [under[0], under[under.length - 1]]) {
        ctx.beginPath()
        ctx.arc(p.x, p.y, 8, 0, Math.PI * 2)
        ctx.fill()
      }
    } else {
      // A bridge deck under the upper strand
      const over = slice(state, c.upperD, R)
      ctx.strokeStyle = style.deckEdge
      ctx.lineWidth = 22
      trace(ctx, over, -Infinity, Infinity)
      ctx.stroke()
      ctx.strokeStyle = style.deck
      ctx.lineWidth = 17
      trace(ctx, over, -Infinity, Infinity)
      ctx.stroke()
    }
    rails(ctx, slice(state, c.upperD, R), mode, -Infinity, Infinity)
  }
  if (sprites) for (const p of pieces) if (onTop(p.d)) drawCar(ctx, sprite(p.i), state, p.d)
  ctx.restore()
}
