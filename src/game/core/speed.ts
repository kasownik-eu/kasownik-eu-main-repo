import type { Tuning } from './mode'

// Steady for the first coins, then logarithmic: each coin adds less than the one before; capped at scrollMax
export const scrollSpeed = (coins: number, t: Tuning) =>
  Math.min(t.scrollMax, t.scrollBase * (1 + t.scrollGain * Math.log(1 + Math.max(0, coins - t.speedUpAfter))))

export const speeds = (coins: number, t: Tuning) => {
  const scroll = scrollSpeed(coins, t)
  return { scroll, train: scroll * t.trainRatio }
}
