// A game mode is everything that makes one variant look and behave differently (tram, train, bus…): the core knows
// nothing about trams, it only reads this. Phase 1 uses the vehicle and track style; collectibles and rule hooks
// join here when they exist.
export type SpriteDef = {
  // Standalone SVG document (explicit colours, no CSS classes: it is rasterized outside the page)
  svg: string
  // Size on screen in CSS px
  width: number
  height: number
}

export type TrackStyle = {
  rail: string
  railGap: string
  sleeper: string
  // Distance between sleepers in px
  sleeperStep: number
  // Draft line while the finger is still down
  draft: string
}

export type GameMode = {
  id: string
  vehicle: SpriteDef
  track: TrackStyle
}
