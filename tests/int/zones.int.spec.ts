import { describe, expect, it } from 'vitest'

import { zonesFile } from '@/content/schema'

const items = [{ name: { pl: 'Strefa 1' } }, { name: { pl: 'Strefa 2' } }]
const line = (zone: number | number[]) => ({
  type: 'line',
  lines: [{ name: { pl: 'Linia 1' }, stops: [{ name: { pl: 'Rynek' }, zone }] }],
})

describe('zones.json diagram', () => {
  it('accepts rings, none and a line with a border stop', () => {
    expect(zonesFile.safeParse({ enabled: true, items, diagram: { type: 'rings' } }).success).toBe(true)
    expect(zonesFile.safeParse({ enabled: true, items, diagram: { type: 'none' } }).success).toBe(true)
    expect(zonesFile.safeParse({ enabled: true, items, diagram: line([0, 1]) }).success).toBe(true)
  })

  it('accepts a cluster and rejects a place in a missing zone or a missing items list', () => {
    const cluster = (zone: number) => ({ type: 'cluster', places: [{ name: { pl: 'Rynek' }, zone }] })
    expect(zonesFile.safeParse({ enabled: true, items, diagram: cluster(1) }).success).toBe(true)
    expect(zonesFile.safeParse({ enabled: true, items, diagram: cluster(2) }).success).toBe(false)
    expect(zonesFile.safeParse({ enabled: true, diagram: cluster(0) }).success).toBe(false)
  })

  it('validates rings satellites (an airport zone outside the rings)', () => {
    const three = [...items, { name: { pl: 'Lotnisko' } }]
    const rings = (satellites: number[]) => ({ enabled: true, items: three, diagram: { type: 'rings', satellites } })
    expect(zonesFile.safeParse(rings([2])).success).toBe(true)
    expect(zonesFile.safeParse(rings([3])).success).toBe(false) // no such zone
    expect(zonesFile.safeParse(rings([2, 2])).success).toBe(false) // twice
    expect(zonesFile.safeParse({ enabled: true, items, diagram: { type: 'rings', satellites: [0, 1] } }).success).toBe(false) // nothing left in the rings
  })

  it('validates line satellites: not the hub zone, existing, and one zone stays on the routes', () => {
    const three = [...items, { name: { pl: 'Lotnisko' } }]
    const withSats = (satellites: number[]) => ({
      enabled: true,
      items: three,
      diagram: { ...line(1), satellites },
    })
    expect(zonesFile.safeParse(withSats([2])).success).toBe(true)
    expect(zonesFile.safeParse(withSats([0])).success).toBe(false) // zone 0 is the hub
    expect(zonesFile.safeParse(withSats([3])).success).toBe(false) // no such zone
    expect(zonesFile.safeParse(withSats([2, 2])).success).toBe(false) // twice
  })

  it('needs no diagram at all', () => {
    expect(zonesFile.safeParse({ enabled: true, items }).success).toBe(true)
  })

  it('rejects a stop pointing at a zone that is not in items', () => {
    const result = zonesFile.safeParse({ enabled: true, items, diagram: line(2) })
    expect(result.success).toBe(false)
    expect(JSON.stringify(result.error?.issues)).toContain('does not exist')
  })

  it('rejects a line diagram without listed zones', () => {
    expect(zonesFile.safeParse({ enabled: true, diagram: line(0) }).success).toBe(false)
  })

  it('rejects unknown keys and unknown diagram types', () => {
    expect(zonesFile.safeParse({ enabled: true, items, diagram: { type: 'venn' } }).success).toBe(false)
    expect(zonesFile.safeParse({ enabled: true, items, diagram: { type: 'rings', rings: 3 } }).success).toBe(false)
  })
})
