import type { Tuning } from './mode'

// 0 with no coins, 1 from scrollFullAt coins on
const progress = (coins: number, t: Tuning) => Math.min(1, coins / t.scrollFullAt)

// Linear: from scrollBase with no coins to scrollMax at scrollFullAt coins, steady after that
export const scrollSpeed = (coins: number, t: Tuning) =>
  t.scrollBase + (t.scrollMax - t.scrollBase) * progress(coins, t)

// Bridges and tunnels hold the train back less and less: late in a run the challenge is the obstacles
export const slowRatio = (coins: number, t: Tuning) =>
  t.slowRatio + (t.slowRatioMax - t.slowRatio) * progress(coins, t)

export const speeds = (coins: number, t: Tuning) => {
  const scroll = scrollSpeed(coins, t)
  return { scroll, train: scroll * t.trainRatio }
}

// The train catches up with the drawing; bridges and tunnels hold it back
export const trainSpeed = (coins: number, ahead: number, slowed: boolean, t: Tuning) => {
  const scroll = scrollSpeed(coins, t)
  if (slowed) return scroll * slowRatio(coins, t)
  return Math.max(scroll * t.trainRatio, Math.min(t.trainMax, ahead / t.followDelay))
}

// Obstacles get denser the further the run has gone
export const obstacleSpacing = (scrollY: number, t: Tuning) =>
  Math.max(t.obstacleSpacingMin, t.obstacleSpacing / (1 + scrollY / t.obstacleRamp))
