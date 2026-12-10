// A game mode is everything that makes one variant look and behave differently (tram, train, bus…): the core knows
// nothing about trams, it only reads this.
export type SpriteDef = {
  // Standalone SVG document (explicit colours, no CSS classes: it is rasterized outside the page)
  svg: string
  // Size on screen in CSS px; the sprite faces +x (forward)
  width: number
  height: number
}

export type TrackStyle = {
  rail: string
  railGap: string
  sleeper: string
  // Bridges and tunnels: portals of a tunnel, deck of a bridge (a tunnel's cover is the mountain colour)
  portal: string
  deck: string
  deckEdge: string
  background: string
  dot: string
  // Obstacle tiles
  water: string
  wave: string
  mountain: string
  // Lit and shaded side of a summit, and its snow
  slope: string
  slopeShade: string
  snow: string
  snowShade: string
}

// Every number a designer will want to tweak. Speeds are px per second, lengths px.
export type Tuning = {
  // Scroll speed grows by the same step for every coin, from base (no coins) to max (scrollFullAt coins)
  scrollBase: number
  scrollMax: number
  scrollFullAt: number
  // The slowest the train drives, as a multiple of the scroll speed (must be > 1, or drawing straight down loses)
  trainRatio: number
  // It chases the end of the drawing: speed = track still ahead / followDelay (seconds), never above trainMax
  followDelay: number
  trainMax: number
  // Seconds to get back to full speed after a respawn
  respawnRamp: number
  // While the front half of the train is on a bridge or in a tunnel: this multiple of the scroll speed (> 1 for the same reason).
  // It grows evenly from slowRatio (no coins) to slowRatioMax (scrollFullAt coins)
  slowRatio: number
  slowRatioMax: number
  coinRadius: number
  // Extra reach around the locomotive when picking a coin up
  pickupSlack: number
  // Scroll distance between two coins (±30 %), and the margin from the side edges
  coinSpacing: number
  coinMargin: number
  carGap: number
  // Half the length of a tunnel / viaduct along the track
  crossingRadius: number
  // Side of one obstacle tile
  tile: number
  // Scroll distance between two obstacle features (±30 %). It shrinks as the run goes on, halving the first time
  // after obstacleRamp px of board, but never below obstacleSpacingMin
  obstacleSpacing: number
  obstacleSpacingMin: number
  obstacleRamp: number
  // How close the middle of the nose may get to a tree or a building
  hitRadius: number
  // Power-ups (validator, ticket): scroll distance between two (±30 %) and how long the effect of one lasts, seconds
  powerUpSpacing: number
  powerUpDuration: number
  // Speed of board and train while a validator works (< 1); it returns to full over the last slowRecovery seconds
  slowFactor: number
  slowRecovery: number
  // Semaphores: scroll distance between two (±30 %), the share of red ones, and how close the nose may get to one
  signalSpacing: number
  redShare: number
  signalReach: number
  // A green one multiplies the speed by fastFactor for powerUpDuration seconds
  fastFactor: number
}

// Also the key of the mode's texts (`Game.vehicles.<id>` in messages/*.json) and of its saved best score
export type ModeId = 'tram' | 'pendolino' | 'metro'

export type GameMode = {
  id: ModeId
  // Articulated sections, front to back: each turns on its own, so the vehicle bends with the track
  locomotive: SpriteDef[]
  wagon: SpriteDef
  coin: SpriteDef
  // Power-ups: the validator slows the game down, the ticket makes the vehicle unstoppable
  validator: SpriteDef
  ticket: SpriteDef
  // Bad collectibles, railway semaphores: green speeds the game up, red costs a life
  greenSignal: SpriteDef
  redSignal: SpriteDef
  // Deadly obstacles, one tile each
  tree: SpriteDef
  building: SpriteDef
  track: TrackStyle
  tuning: Tuning
}
