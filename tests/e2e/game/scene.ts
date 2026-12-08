// Runs in the browser, bundled by game.render.e2e.spec.ts: draws hand-made boards with the real renderer
import { addObstacle, pruneObstacles, type ObstacleKind } from '@/game/core/obstacles'
import { mulberry32 } from '@/game/core/rng'
import { createState, type GameState } from '@/game/core/state'
import { createTrack } from '@/game/core/track'
import { tramMode as mode } from '@/game/modes/tram'
import { drawGame } from '@/game/render/draw'
import { rasterizeMode, type Sprites } from '@/game/render/sprites'

const W = 400
const H = 600
const T = mode.tuning.tile

const canvas = document.createElement('canvas')
canvas.width = W
canvas.height = H
document.body.append(canvas)
const ctx = canvas.getContext('2d', { willReadFrequently: true })!
let sprites: Sprites
let state: GameState

const api = {
  // A new game on an empty board, the track running down the middle
  async reset() {
    sprites ??= await rasterizeMode(mode, 1)
    state = createState(W, H, mulberry32(1))
    state.track = createTrack({ x: W / 2, y: -500 }, { x: W / 2, y: 900 })
    state.headD = 700
  },
  fill(kind: ObstacleKind, col: number, row: number, columns: number, rows: number) {
    for (let c = col; c < col + columns; c++)
      for (let r = row; r < row + rows; r++) addObstacle(state.obstacles, c, r, kind)
  },
  remove(col: number, row: number, columns: number, rows: number) {
    for (let c = col; c < col + columns; c++)
      for (let r = row; r < row + rows; r++) state.obstacles.delete(`${c},${r}`)
  },
  prune: (aboveY: number) => pruneObstacles(state.obstacles, aboveY, T),
  draw(scrollY = 0, time = 0) {
    state.scrollY = scrollY
    drawGame(ctx, state, mode, sprites, time)
  },
  // Pixels close to a colour inside a rectangle of the screen
  count(hex: string, x = 0, y = 0, w = W, h = H) {
    const want = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
    const { data } = ctx.getImageData(x, y, w, h)
    let n = 0
    for (let i = 0; i < data.length; i += 4)
      if (want.every((v, k) => Math.abs(data[i + k] - v) <= 10)) n++
    return n
  },
  pixels: (x: number, y: number, w: number, h: number) =>
    Array.from(ctx.getImageData(x, y, w, h).data),
}
export type Scene = typeof api
;(window as unknown as { scene: Scene }).scene = api
