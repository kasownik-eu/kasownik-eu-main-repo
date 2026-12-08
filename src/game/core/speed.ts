import type { Tuning } from './mode'

// Linear: from scrollBase with no coins to scrollMax at scrollFullAt coins, steady after that
export const scrollSpeed = (coins: number, t: Tuning) =>
  t.scrollBase + (t.scrollMax - t.scrollBase) * Math.min(1, coins / t.scrollFullAt)

export const speeds = (coins: number, t: Tuning) => {
  const scroll = scrollSpeed(coins, t)
  return { scroll, train: scroll * t.trainRatio }
}

// The train catches up with the drawing; bridges and tunnels hold it back
export const trainSpeed = (coins: number, ahead: number, slowed: boolean, t: Tuning) => {
  const scroll = scrollSpeed(coins, t)
  if (slowed) return scroll * t.slowRatio
  return Math.max(scroll * t.trainRatio, Math.min(t.trainMax, ahead / t.followDelay))
}

// Obstacles get denser the further the run has gone
export const obstacleSpacing = (scrollY: number, t: Tuning) =>
  Math.max(t.obstacleSpacingMin, t.obstacleSpacing / (1 + scrollY / t.obstacleRamp))
