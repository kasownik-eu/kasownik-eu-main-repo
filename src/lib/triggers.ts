// Ways into the hidden game. This file must not import game code, so other pages do not download it.

const KONAMI = [
  'arrowup',
  'arrowup',
  'arrowdown',
  'arrowdown',
  'arrowleft',
  'arrowright',
  'arrowleft',
  'arrowright',
  'b',
  'a',
]

// Feed it every pressed key; true when the last ones spell the Konami code
export function konami() {
  let keys: string[] = []
  return (key: string) => {
    keys = [...keys, key.toLowerCase()].slice(-KONAMI.length)
    const done = KONAMI.every((k, i) => keys[i] === k)
    if (done) keys = []
    return done
  }
}

// Feed it the time of every click; true on the `count`th one with no pause longer than `gap` ms between them.
// `left()` is how many more clicks are needed (for a countdown hint)
export function clickStreak(count = 5, gap = 2000) {
  let clicks = 0
  let last = -Infinity
  const click = (time: number) => {
    clicks = time - last > gap ? 1 : clicks + 1
    last = time
    if (clicks < count) return false
    clicks = 0
    return true
  }
  return Object.assign(click, { left: () => count - clicks })
}
