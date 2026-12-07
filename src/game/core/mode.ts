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
  // Draft line while the finger is still down
  draft: string
  // Crossings: the mound over a tunnel, its portals, and the deck of a viaduct
  hill: string
  portal: string
  deck: string
  deckEdge: string
  background: string
  dot: string
}

// Every number a designer will want to tweak. Speeds are px per second, lengths px.
export type Tuning = {
  // Scroll speed after n coins: base · (1 + gain · ln(1 + n)), never above max
  scrollBase: number
  scrollGain: number
  scrollMax: number
  // The train drives this many times faster than the board scrolls (must be > 1, or drawing straight down loses)
  trainRatio: number
  coinRadius: number
  // Extra reach around the locomotive when picking a coin up
  pickupSlack: number
  // Scroll distance between two coins (±30 %), and the margin from the side edges
  coinSpacing: number
  coinMargin: number
  carGap: number
  // A stroke is appended to the track every this many px, while the pointer is still down
  chunk: number
  // Half the length of a tunnel / viaduct along the track
  crossingRadius: number
}

export type GameMode = {
  id: string
  vehicle: SpriteDef
  wagon: SpriteDef
  coin: SpriteDef
  track: TrackStyle
  tuning: Tuning
}
