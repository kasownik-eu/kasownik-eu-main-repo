import type { Tuning } from './mode'

// Logarithmic: the first coins speed the game up a lot, later ones less and less; capped at scrollMax
export const scrollSpeed = (coins: number, t: Tuning) =>
  Math.min(t.scrollMax, t.scrollBase * (1 + t.scrollGain * Math.log(1 + coins)))

export const speeds = (coins: number, t: Tuning) => {
  const scroll = scrollSpeed(coins, t)
  return { scroll, train: scroll * t.trainRatio }
}
