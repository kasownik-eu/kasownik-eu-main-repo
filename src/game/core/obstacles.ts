import type { Tuning } from './mode'
import type { Rng } from './rng'
import type { Point } from './track'

// Obstacles sit on a square grid fixed to the board. Tree and building are deadly; water is crossed on a bridge and
// a mountain through a tunnel, both laid automatically wherever the track runs over such a tile.
export type ObstacleKind = 'tree' | 'building' | 'lake' | 'river' | 'mountain'
export type Obstacle = { col: number; row: number; kind: ObstacleKind }
// Keyed by "col,row", so asking what lies under a point is cheap
export type Obstacles = Map<string, Obstacle>

export const isDeadly = (kind: ObstacleKind) => kind === 'tree' || kind === 'building'
export const isWater = (kind: ObstacleKind) => kind === 'lake' || kind === 'river'

// Of the tile's side, matching the tree sprite
const TREE_RADIUS = 0.43

const key = (col: number, row: number) => `${col},${row}`

export const addObstacle = (obstacles: Obstacles, col: number, row: number, kind: ObstacleKind) =>
  obstacles.set(key(col, row), { col, row, kind })

export const obstacleAt = (obstacles: Obstacles, p: Point, tile: number) =>
  obstacles.get(key(Math.floor(p.x / tile), Math.floor(p.y / tile)))?.kind

// Whether a circle reaches into any tile of a matching kind
export const touches = (
  obstacles: Obstacles,
  p: Point,
  radius: number,
  tile: number,
  match: (kind: ObstacleKind) => boolean,
) => {
  for (let row = Math.floor((p.y - radius) / tile); row <= Math.floor((p.y + radius) / tile); row++)
    for (
      let col = Math.floor((p.x - radius) / tile);
      col <= Math.floor((p.x + radius) / tile);
      col++
    ) {
      const found = obstacles.get(key(col, row))
      if (!found || !match(found.kind)) continue
      // A tree is round, everything else fills its tile
      const inset = found.kind === 'tree' ? tile / 2 : 0
      const round = found.kind === 'tree' ? tile * TREE_RADIUS : 0
      const dx = p.x - Math.max(col * tile + inset, Math.min(p.x, (col + 1) * tile - inset))
      const dy = p.y - Math.max(row * tile + inset, Math.min(p.y, (row + 1) * tile - inset))
      if (Math.hypot(dx, dy) < radius + round) return true
    }
  return false
}

// Removes every deadly tile the circle reaches into; says how many
export const smash = (obstacles: Obstacles, p: Point, radius: number, tile: number) => {
  let smashed = 0
  for (let row = Math.floor((p.y - radius) / tile); row <= Math.floor((p.y + radius) / tile); row++)
    for (
      let col = Math.floor((p.x - radius) / tile);
      col <= Math.floor((p.x + radius) / tile);
      col++
    ) {
      const found = obstacles.get(key(col, row))
      if (
        found &&
        isDeadly(found.kind) &&
        touches(new Map([[key(col, row), found]]), p, radius, tile, isDeadly)
      ) {
        obstacles.delete(key(col, row))
        smashed++
      }
    }
  return smashed
}

type Cell = [col: number, row: number]

const int = (rng: Rng, from: number, to: number) => from + Math.floor(rng() * (to - from + 1))

// A pixelated circle of tiles; what sticks out of the board is cut off
const disc = (radius: number, columns: number, rng: Rng) => {
  const centre = int(rng, 0, columns - 1)
  return block(2 * radius + 1, 2 * radius + 1)
    .filter(([c, r]) => (c - radius) ** 2 + (r - radius) ** 2 <= radius * (radius + 1))
    .map(([c, r]): Cell => [c - radius + centre, r])
    .filter(([c]) => c >= 0 && c < columns)
}

const block = (width: number, height: number) =>
  Array.from({ length: width * height }, (_, i): Cell => [i % width, Math.floor(i / width)])

// Cells of one feature, from its top row (row 0) down
const shape = (kind: ObstacleKind, columns: number, rng: Rng): Cell[] => {
  const place = (cells: Cell[], width: number) => {
    const left = int(rng, 0, Math.max(0, columns - width))
    return cells.map(([c, r]): Cell => [c + left, r])
  }
  if (kind === 'river') {
    // Right across the board, 2-3 tiles thick, wandering by at most a row
    const thickness = int(rng, 2, 3)
    const cells: Cell[] = []
    let row = int(rng, 0, 1)
    for (let col = 0; col < columns; col++) {
      const previous = row
      if (rng() < 0.25) row = 1 - row
      // A step covers both rows, so the banks stay stepped, never broken
      for (let r = Math.min(row, previous); r < Math.max(row, previous) + thickness; r++)
        cells.push([col, r])
    }
    return cells
  }
  if (kind === 'lake') {
    const width = int(rng, 2, 4)
    const height = int(rng, 2, 3)
    // Rounded: big lakes lose their corners
    const corner = ([c, r]: Cell) => (c === 0 || c === width - 1) && (r === 0 || r === height - 1)
    const cells = block(width, height)
    return place(width > 2 && height > 2 ? cells.filter((cell) => !corner(cell)) : cells, width)
  }
  if (kind === 'mountain') return disc(int(rng, 1, 4), columns, rng)
  return place([[0, 0]], 1)
}

const pick = (rng: Rng): ObstacleKind => {
  const roll = rng()
  if (roll < 0.35) return 'tree'
  if (roll < 0.55) return 'building'
  if (roll < 0.73) return 'lake'
  if (roll < 0.9) return 'mountain'
  return 'river'
}

// Adds one feature with its top edge in `row`, and says which row is the first below it. Features never share a row,
// so there is always a way past the deadly ones. `track` is what has been drawn already (possibly below the screen,
// out of sight): nothing deadly is put on it
export const spawnFeature = (
  obstacles: Obstacles,
  row: number,
  width: number,
  t: Tuning,
  rng: Rng,
  track: Point[] = [],
) => {
  const kind = pick(rng)
  const cells = shape(kind, Math.max(1, Math.ceil(width / t.tile)), rng)
  for (const [c, r] of cells) {
    addObstacle(obstacles, c, row + r, kind)
    if (isDeadly(kind) && track.some((p) => touches(obstacles, p, t.hitRadius, t.tile, isDeadly)))
      obstacles.delete(key(c, row + r))
  }
  return row + 1 + Math.max(...cells.map(([, r]) => r))
}

export const pruneObstacles = (obstacles: Obstacles, aboveY: number, tile: number) => {
  for (const [k, o] of obstacles) if ((o.row + 1) * tile < aboveY) obstacles.delete(k)
}
