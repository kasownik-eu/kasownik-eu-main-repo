import { describe, expect, it } from 'vitest'

import { clickStreak, konami } from '@/lib/triggers'

const CODE =
  'ArrowUp ArrowUp ArrowDown ArrowDown ArrowLeft ArrowRight ArrowLeft ArrowRight b a'.split(' ')

describe('game triggers', () => {
  it('recognizes the Konami code, also after other keys and with Caps Lock', () => {
    const press = konami()
    const keys = ['x', 'ArrowUp', ...CODE.slice(0, -2), 'B', 'A']
    expect(keys.map(press).indexOf(true)).toBe(keys.length - 1)
  })

  it('ignores an incomplete code', () => {
    const press = konami()
    expect(CODE.slice(1).map(press)).not.toContain(true)
  })

  it('needs 5 quick clicks', () => {
    const click = clickStreak()
    expect([0, 100, 200, 300, 400].map(click)).toEqual([false, false, false, false, true])
    expect([5000, 5100, 5200, 5300, 7500].map(click)).not.toContain(true)
  })

  it('counts the clicks left, starting over after a pause', () => {
    const click = clickStreak()
    const left = [0, 100, 200, 5000].map((t) => (click(t), click.left()))
    expect(left).toEqual([4, 3, 2, 4])
  })
})
