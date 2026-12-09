import type { GameMode } from '../core/mode'
import {
  isDeadly,
  isWater,
  type Obstacle,
  type ObstacleKind,
  type Obstacles,
} from '../core/obstacles'
import { carPieces, trainLength, type GameState } from '../core/state'
import { structures, type Structure } from '../core/structures'
import { indexAt, pointAt, type TrackPoint } from '../core/track'
import type { Sprite, Sprites } from './sprites'

// A canvas of its own, in CSS px, for art that is drawn once and stamped every frame
const offscreen = (width: number, height: number, dpr: number) => {
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(width * dpr)
  canvas.height = Math.ceil(height * dpr)
  const ctx = canvas.getContext('2d')!
  ctx.scale(dpr, dpr)
  return { canvas, ctx }
}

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

const rails = (
  ctx: CanvasRenderingContext2D,
  pts: TrackPoint[],
  mode: GameMode,
  lo: number,
  hi: number,
) => {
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

// Outline of all the water or all the mountain tiles: neighbours merge into one shape, whose corners are rounded both
// ways, outwards and into the steps. Beyond the sides of the board counts as more of the same, so nothing is rounded there
const CORNERS = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
]
const ground = (
  ctx: CanvasRenderingContext2D,
  state: GameState,
  tiles: Obstacle[],
  match: (kind: ObstacleKind) => boolean,
  mode: GameMode,
) => {
  const T = mode.tuning.tile
  const R = T * 0.4
  const filled = (col: number, row: number) => {
    if (col < 0 || col * T >= state.width) return true
    const found = state.obstacles.get(`${col},${row}`)
    return !!found && match(found.kind)
  }
  ctx.beginPath()
  for (const { col, row } of tiles) {
    const x = col * T
    const y = row * T
    const [tl, tr, br, bl] = CORNERS.map(([dx, dy]) =>
      filled(col + dx, row) || filled(col, row + dy) ? 0 : R,
    )
    // A hair larger than the tile, so no seam shows between neighbours
    ctx.roundRect(x, y, T + 0.5, T + 0.5, [tl, tr, br, bl])
    for (const [dx, dy] of CORNERS) {
      if (!filled(col + dx, row) || !filled(col, row + dy) || filled(col + dx, row + dy)) continue
      // A step: fill the inner corner of the empty tile with a curve
      const cx = x + (dx > 0 ? T : 0)
      const cy = y + (dy > 0 ? T : 0)
      // Wound clockwise like the rectangles, or overlapping parts would cancel out
      const [ax, ay, bx, by] = dx * dy > 0 ? [dx * R, 0, 0, dy * R] : [0, dy * R, dx * R, 0]
      ctx.moveTo(cx, cy)
      ctx.lineTo(cx + ax, cy + ay)
      ctx.quadraticCurveTo(cx, cy, cx + bx, cy + by)
      ctx.closePath()
    }
  }
}

const shape = (ctx: CanvasRenderingContext2D, colour: string, draw: () => void) => {
  ctx.fillStyle = colour
  ctx.beginPath()
  draw()
  ctx.fill()
}

// A sharp summit with a lit and a shaded face under a snow cap
const summit = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  mode: GameMode,
) => {
  const face = (colour: string, points: [number, number][]) =>
    shape(ctx, colour, () => {
      // Given as fractions of the width from the middle and of the height from the foot
      for (const [px, py] of points) ctx.lineTo(x + px * w, y - py * h)
    })
  face(mode.track.slope, [
    [0, 1],
    [-0.5, 0],
    [0.07, 0],
  ])
  face(mode.track.slopeShade, [
    [0, 1],
    [0.07, 0],
    [0.5, 0],
  ])
  face(mode.track.snow, [
    [0, 1],
    [-0.18, 0.64],
    [-0.07, 0.7],
    [0, 0.58],
    [0.04, 0.68],
  ])
  face(mode.track.snowShade, [
    [0, 1],
    [0.04, 0.68],
    [0.1, 0.62],
    [0.18, 0.64],
  ])
}

// The relief is a repeating pattern fixed to the board: staggered rows of summits, drawn from the far one to the near
// one, so each hides the foot of the one behind (2.5D)
const RIDGE = { step: 44, row: 26, width: 62, height: 44 }
// The same place always looks the same
const noise = (a: number, b: number) => {
  const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453
  return n - Math.floor(n)
}

const relief = (
  ctx: CanvasRenderingContext2D,
  state: GameState,
  mountains: Obstacle[],
  mode: GameMode,
) => {
  const T = mode.tuning.tile
  // The board's sides count as mountain
  const on = (x: number, y: number) =>
    state.obstacles.get(
      `${Math.floor(Math.max(0, Math.min(state.width - 1, x)) / T)},${Math.floor(y / T)}`,
    )?.kind === 'mountain'
  const rows = mountains.map((o) => o.row)
  const bottom = (Math.max(...rows) + 1) * T
  for (let j = Math.floor((Math.min(...rows) * T) / RIDGE.row); j * RIDGE.row < bottom; j++)
    for (let i = 0; i * RIDGE.step < state.width + RIDGE.step; i++) {
      const size = 0.75 + noise(i, j) * 0.35
      const w = RIDGE.width * size
      const h = RIDGE.height * size
      const x = i * RIDGE.step + (j % 2 ? RIDGE.step / 2 : 0) + (noise(j, i) - 0.5) * 8
      const y = j * RIDGE.row
      // The foot stays on the mountain, sideways too; only a tip may stick out at the far side
      if (!on(x, y) || !on(x - w * 0.4, y) || !on(x + w * 0.4, y) || !on(x, y - h * 0.65)) continue
      summit(ctx, x, y, w, h, mode)
    }
}

// A mountain never changes while it scrolls by, and is hundreds of shapes: each one is painted once and kept as an
// image. Mountains never share or touch rows, so a run of rows with mountain tiles is one of them
type Painted = {
  canvas: HTMLCanvasElement
  x: number
  y: number
  width: number
  dpr: number
  tiles: Set<Obstacle>
}
// Per board (a new game has a new one), keyed by the bottom row, which stays as upper rows are forgotten
const painted = new WeakMap<Obstacles, Map<number, Painted>>()
// How far summits stick out of their tiles, above and to the sides
const SPILL = { top: 20, side: 8 }

const paint = (state: GameState, tiles: Obstacle[], mode: GameMode, dpr: number): Painted => {
  const T = mode.tuning.tile
  const cols = tiles.map((o) => o.col)
  const rows = tiles.map((o) => o.row)
  const x = Math.min(...cols) * T - SPILL.side
  const y = Math.min(...rows) * T - SPILL.top
  const width = (Math.max(...cols) + 1) * T + SPILL.side - x
  const height = (Math.max(...rows) + 1) * T + 2 - y
  const { canvas, ctx } = offscreen(width, height, dpr)
  ctx.translate(-x, -y)
  ground(ctx, state, tiles, (kind) => kind === 'mountain', mode)
  ctx.fillStyle = mode.track.mountain
  ctx.fill()
  relief(ctx, state, tiles, mode)
  return { canvas, x, y, width: state.width, dpr, tiles: new Set(tiles) }
}

const mountains = (
  ctx: CanvasRenderingContext2D,
  state: GameState,
  mode: GameMode,
  lo: number,
  hi: number,
) => {
  const T = mode.tuning.tile
  const dpr = ctx.getTransform().a
  const all = [...state.obstacles.values()]
    .filter((o) => o.kind === 'mountain')
    .sort((a, b) => a.row - b.row)
  const groups: Obstacle[][] = []
  for (const o of all) {
    const group = groups[groups.length - 1]
    if (group && o.row - group[group.length - 1].row <= 1) group.push(o)
    else groups.push([o])
  }
  const before = painted.get(state.obstacles)
  const after = new Map<number, Painted>()
  for (const tiles of groups) {
    const bottom = tiles[tiles.length - 1].row
    let image = before?.get(bottom)
    // Repainted when tiles on screen are cleared (a respawn) or the board or the screen changes; rows forgotten above
    // the screen do not matter
    if (image) {
      const current = new Set(tiles)
      const stale =
        image.width !== state.width ||
        image.dpr !== dpr ||
        tiles.some((o) => !image!.tiles.has(o)) ||
        [...image.tiles].some((o) => !current.has(o) && (o.row + 1) * T >= state.scrollY)
      if (stale) image = undefined
    }
    const visible = tiles[0].row * T - SPILL.top < hi && (bottom + 1) * T > lo
    if (!image && visible) image = paint(state, tiles, mode, dpr)
    if (!image) continue
    after.set(bottom, image)
    if (!visible) continue
    // On whole device pixels, or the image would blur as it scrolls
    const top = state.scrollY + Math.round((image.y - state.scrollY) * dpr) / dpr
    ctx.drawImage(image.canvas, image.x, top, image.canvas.width / dpr, image.canvas.height / dpr)
  }
  painted.set(state.obstacles, after)
}

// Rows of small crests drifting sideways over all the water at once. Everything is in board coordinates and clipped to
// the water, so the waves run on across tile seams and stop at the banks. `time` is in seconds
const WAVE = { row: 13, length: 28, height: 2.5, speed: 14 }
// Room for a crest and the width of its line
const STRIP = WAVE.height * 2 + 4

// One row of crests, a wavelength wider than the board at each end. Stroking hundreds of curves every frame drops
// frames, so it is done once and the row is stamped wherever one is needed
let strip: { key: string; canvas: HTMLCanvasElement } | null = null
const waveStrip = (width: number, colour: string, dpr: number) => {
  const key = `${width} ${colour} ${dpr}`
  if (strip?.key === key) return strip.canvas
  const { canvas, ctx } = offscreen(width + 2 * WAVE.length, STRIP, dpr)
  ctx.strokeStyle = colour
  ctx.lineWidth = 2
  ctx.lineCap = 'round'
  ctx.beginPath()
  // One crest per wavelength, with flat water between two
  for (let x = 0; x < width + 2 * WAVE.length; x += WAVE.length) {
    ctx.moveTo(x, STRIP / 2)
    ctx.quadraticCurveTo(
      x + WAVE.length / 4,
      STRIP / 2 - WAVE.height * 2,
      x + WAVE.length / 2,
      STRIP / 2,
    )
  }
  ctx.stroke()
  strip = { key, canvas }
  return canvas
}

const waves = (
  ctx: CanvasRenderingContext2D,
  state: GameState,
  water: Obstacle[],
  mode: GameMode,
  time: number,
) => {
  if (!water.length) return
  const T = mode.tuning.tile
  const dpr = ctx.getTransform().a
  const row = waveStrip(state.width, mode.track.wave, dpr)
  ctx.save()
  ground(ctx, state, water, isWater, mode)
  ctx.clip()
  const ys = water.map((o) => o.row * T)
  for (let i = Math.floor(Math.min(...ys) / WAVE.row); i * WAVE.row < Math.max(...ys) + T; i++) {
    // Neighbouring rows drift opposite ways, and each one bobs a little out of step with the next
    const shift = time * WAVE.speed * (i % 2 ? 1 : -1) + i * 11
    const y = i * WAVE.row + Math.sin(time * 1.5 + i) * 1.5
    // Between one wavelength left of the board and its edge
    const x = (((shift % WAVE.length) + WAVE.length) % WAVE.length) - WAVE.length
    ctx.drawImage(row, x, y - STRIP / 2, row.width / dpr, row.height / dpr)
  }
  ctx.restore()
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

// A soft ring behind each power-up, breathing so that it stands out from the coins
const HALO = { validator: '#8cc7ea', ticket: '#ff8fb8' }
const powerUps = (
  ctx: CanvasRenderingContext2D,
  state: GameState,
  sprites: Sprites,
  time: number,
  lo: number,
  hi: number,
) => {
  for (const p of state.powerUps) {
    if (p.y < lo || p.y > hi) continue
    const sprite = sprites[p.kind]
    const pulse = 1 + Math.sin(time * 4) * 0.08
    ctx.globalAlpha = 0.55
    shape(ctx, HALO[p.kind], () => ctx.arc(p.x, p.y, sprite.width * 0.7 * pulse, 0, Math.PI * 2))
    ctx.globalAlpha = 1
    const w = sprite.width * pulse
    ctx.drawImage(sprite.canvas, p.x - w / 2, p.y - w / 2, w, w)
  }
}

// The ticket's glow along the whole train, changing colour slowly; it blinks when the time is nearly up
const aura = (ctx: CanvasRenderingContext2D, state: GameState, mode: GameMode, time: number) => {
  if (state.starFor <= 0) return
  // No blinking with reduced motion (time stands still)
  if (time && state.starFor < 2 && Math.floor(state.starFor * 4) % 2 === 0) return
  const pts = slice(state, state.headD - trainLength(state, mode), state.headD)
  ctx.strokeStyle = `hsl(${(45 + time * 120) % 360} 95% 58%)`
  for (const [alpha, width] of [
    [0.35, 30],
    [0.8, 20],
  ]) {
    ctx.globalAlpha = alpha
    ctx.lineWidth = width
    trace(ctx, pts, -Infinity, Infinity)
    ctx.stroke()
  }
  ctx.globalAlpha = 1
}

// One frame, in CSS px (the context is already scaled by the pixel ratio). Draw order makes the crossings read
// right: water, track, bridges, trees and buildings, coins, cars (those not on a top strand), tunnels / bridges of crossings,
// the cars on top strands, and last the mountains, which hide whatever is inside them.
export const drawGame = (
  ctx: CanvasRenderingContext2D,
  state: GameState,
  mode: GameMode,
  sprites: Sprites | null,
  time = 0,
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
  const water = visible.filter((o) => isWater(o.kind))
  ground(ctx, state, water, isWater, mode)
  ctx.fillStyle = style.water
  ctx.fill()
  waves(ctx, state, water, mode, time)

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
      ctx.drawImage(
        sprite.canvas,
        o.col * sprite.width,
        o.row * sprite.height,
        sprite.width,
        sprite.height,
      )
    }

  if (sprites)
    for (const c of state.coins) {
      if (c.y < lo || c.y > hi) continue
      ctx.drawImage(
        sprites.coin.canvas,
        c.x - sprites.coin.width / 2,
        c.y - sprites.coin.height / 2,
        sprites.coin.width,
        sprites.coin.height,
      )
    }

  // No halo: only what is good for the player glows
  if (sprites)
    for (const s of state.signals) {
      if (s.y < lo || s.y > hi) continue
      const sprite = s.kind === 'red' ? sprites.redSignal : sprites.greenSignal
      ctx.drawImage(
        sprite.canvas,
        s.x - sprite.width / 2,
        s.y - sprite.height / 2,
        sprite.width,
        sprite.height,
      )
    }
  if (sprites) powerUps(ctx, state, sprites, time, lo, hi)
  aura(ctx, state, mode, time)

  // Rear pieces first, so the nose is on top where the train overlaps itself
  const pieces = carPieces(state, mode)
    .map((piece, i) => ({ ...piece, i }))
    .reverse()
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

  mountains(ctx, state, mode, lo, hi)
  for (const s of built) if (s.kind === 'tunnel') draw(s)
  ctx.restore()

  // Slow motion: a cool tint over everything, fading as the speed comes back
  if (state.slowFor > 0) {
    ctx.globalAlpha = 0.14 * Math.min(1, state.slowFor / mode.tuning.slowRecovery)
    ctx.fillStyle = HALO.validator
    ctx.fillRect(0, 0, width, height)
    ctx.globalAlpha = 1
  }
}
