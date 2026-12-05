import { describe, expect, it } from 'vitest'

import { zonesFile } from '@/content/schema'

const zone = (name: string, covers?: string) => ({ name: { pl: name }, ...(covers ? { covers: { pl: covers } } : {}) })
const ab = [zone('Strefa A'), zone('Strefa B')]
const abc = [...ab, zone('Strefa C')]
const airport = [...abc, zone('Lotnisko')] // index 3
const stop = (name: string, z: number | number[]) => ({ name: { pl: name }, zone: z })
const line = (stops: ReturnType<typeof stop>[], extra: object = {}) => ({
  type: 'line',
  ...extra,
  lines: [{ name: { pl: 'Linia 1' }, stops }],
})
const place = (name: string, z: number) => ({ name: { pl: name }, zone: z })

const messages = (value: unknown) => {
  const result = zonesFile.safeParse(value)
  return result.success ? [] : result.error.issues.map((issue) => issue.message)
}
const valid = (value: unknown) => expect(messages(value)).toEqual([])
const invalid = (value: unknown, text: string | RegExp) =>
  expect(messages(value).join(' | ')).toMatch(text)

describe('zones.json: the file', () => {
  it('is either a single fare area or zones with a diagram', () => {
    valid({ enabled: false })
    valid({ enabled: true, items: ab, diagram: { type: 'rings' } })
  })

  it('has no legacy form: no diagram, no default, no "none", no map', () => {
    expect(messages({ enabled: true, items: ab }).length).toBeGreaterThan(0)
    expect(messages({ enabled: true, items: ab, diagram: { type: 'none' } }).length).toBeGreaterThan(0)
    expect(messages({ enabled: true, items: ab, diagram: { type: 'rings' }, map: { file: 'x.svg' } }).length).toBeGreaterThan(0)
    expect(messages({ enabled: false, items: ab }).length).toBeGreaterThan(0)
    expect(messages({ enabled: false, diagram: { type: 'rings' } }).length).toBeGreaterThan(0)
  })

  it('needs 2 to 12 zones with different names', () => {
    invalid({ enabled: true, items: [zone('A')], diagram: { type: 'rings' } }, />=2/)
    invalid({ enabled: true, items: Array.from({ length: 13 }, (_, i) => zone(`Z${i}`)), diagram: { type: 'rings' } }, /<=12/)
    invalid({ enabled: true, items: [zone('Strefa A'), zone(' strefa a ')], diagram: { type: 'rings' } }, /same name/)
  })

  it('rejects unknown keys and unknown diagram types', () => {
    expect(messages({ enabled: true, items: ab, diagram: { type: 'venn' } }).length).toBeGreaterThan(0)
    expect(messages({ enabled: true, items: ab, diagram: { type: 'rings', rings: 3 } }).length).toBeGreaterThan(0)
  })
})

describe('zones.json: rings', () => {
  const rings = (satellites: number[], items = airport) => ({ enabled: true, items, diagram: { type: 'rings', satellites } })

  it('takes satellites (an airport zone outside the rings)', () => {
    valid(rings([3]))
    valid(rings([2, 3]))
  })

  it('rejects a missing zone, a zone listed twice and nothing left in the rings', () => {
    invalid(rings([4]), /does not exist/)
    invalid(rings([3, 3]), /listed twice/)
    invalid(rings([0, 1], ab), /at least one zone must stay/i)
  })

  it('allows at most 4 satellites', () => {
    expect(messages(rings([1, 2, 3, 4, 5], Array.from({ length: 8 }, (_, i) => zone(`Z${i}`)))).length).toBeGreaterThan(0)
  })
})

describe('zones.json: line', () => {
  const file = (diagram: object, items = abc) => ({ enabled: true, items, diagram })

  it('accepts stops going outwards with border stops between neighbours', () => {
    valid(file(line([stop('Rynek', 0), stop('Most', [0, 1]), stop('Młyn', 1), stop('Las', [1, 2]), stop('Dwór', 2)])))
  })

  it('rejects a stop in a zone that does not exist', () => {
    invalid(file(line([stop('A', 0), stop('B', 1), stop('C', 2), stop('X', 3)])), /does not exist/)
  })

  it('rejects stops that go back towards the hub', () => {
    invalid(file(line([stop('A', 1), stop('B', 0), stop('C', 2)])), /must go outwards/)
  })

  it('rejects a border stop that is not between two neighbours', () => {
    invalid(file(line([stop('A', 0), stop('B', 1), stop('C', [0, 2])])), /neighbouring zones/)
    invalid(file(line([stop('A', 0), stop('B', 1), stop('C', [1, 1]), stop('D', 2)])), /neighbouring zones/)
  })

  it('rejects a zone that is on no line', () => {
    invalid(file(line([stop('A', 0), stop('B', 1)])), /on no line/)
  })

  it('treats the hub as zone 0, so zone 0 needs no stop', () => {
    valid(file(line([stop('B', 1), stop('C', 2)])))
  })

  it('needs 1 to 6 lines with 1 to 12 stops', () => {
    invalid(file({ type: 'line', lines: [] }), />=1/)
    invalid(file({ type: 'line', lines: [{ name: { pl: 'L' }, stops: [] }] }), />=1/)
    const many = Array.from({ length: 13 }, (_, i) => stop(`P${i}`, 0))
    invalid(file(line(many)), /<=12/)
  })

  describe('satellites (an airport)', () => {
    const base = [stop('A', 0), stop('B', 1), stop('C', 2)]

    it('closes a line that stops in it, in any order of the stops', () => {
      valid(file(line([...base, stop('Terminal', 3)], { satellites: [3] }), airport))
      valid(file(line([stop('Terminal', 3), ...base], { satellites: [3] }), airport))
    })

    it('has its own row when no line stops in it, if it says what it covers', () => {
      valid(file(line(base, { satellites: [3] }), [...abc, zone('Lotnisko', 'Port lotniczy')]))
      invalid(file(line(base, { satellites: [3] }), airport), /needs "covers"/)
    })

    it('is never the hub zone, never missing, never twice, never a border stop', () => {
      invalid(file(line(base, { satellites: [0] })), /hub/)
      invalid(file(line(base, { satellites: [3] })), /does not exist/)
      invalid(file(line(base, { satellites: [2, 2] })), /listed twice/)
      invalid(file(line([...base, stop('Terminal', [2, 3])], { satellites: [3] }), airport), /neighbouring zones/)
    })
  })
})

describe('zones.json: cluster', () => {
  const file = (places: ReturnType<typeof place>[], items = abc) => ({ enabled: true, items, diagram: { type: 'cluster', places } })

  it('lists the places of every zone', () => {
    valid(file([place('Górnogród', 0), place('Hutniczów', 1), place('Kopalnin', 1), place('Kuźnica', 2)]))
  })

  it('rejects a place in a zone that does not exist', () => {
    invalid(file([place('A', 0), place('B', 1), place('C', 2), place('D', 3)]), /does not exist/)
  })

  it('rejects an empty zone', () => {
    invalid(file([place('A', 0), place('B', 1)]), /has no place/)
  })

  it('rejects a place listed twice, in one zone or two', () => {
    invalid(file([place('A', 0), place('B', 1), place('C', 2), place(' a ', 1)]), /listed twice/)
  })

  it('needs 1 to 60 places and takes only one zone per place', () => {
    invalid(file([]), />=1/)
    const many = Array.from({ length: 61 }, (_, i) => place(`P${i}`, i % 3))
    invalid(file(many), /<=60/)
    expect(messages(file([{ name: { pl: 'A' }, zone: [0, 1] } as never])).length).toBeGreaterThan(0)
  })
})
