import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

let pathname = '/pl/miasta/'
vi.mock('next/navigation', () => ({ usePathname: () => pathname }))

import { PageBeacon } from '@/components/site/PageBeacon'
import { PAGE_BEACON_PATH } from '@/config/site'

type FakeImage = { src: string; referrerPolicy: string }
let images: FakeImage[]
let root: Root

// React's own act() instead of Testing Library (its peer @testing-library/dom is not installed here)
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
const show = () => act(() => root.render(React.createElement(PageBeacon)))

beforeEach(() => {
  pathname = '/pl/miasta/'
  images = []
  root = createRoot(document.createElement('div'))
  vi.stubGlobal(
    'Image',
    class {
      src = ''
      referrerPolicy = ''
      constructor() {
        images.push(this)
      }
    },
  )
})
afterEach(() => {
  act(() => root.unmount())
  vi.unstubAllGlobals()
})

const go = (to: string) => {
  pathname = to
  return show()
}

describe('PageBeacon', () => {
  it('asks for nothing on the first render: the document request has counted that page', () => {
    show()
    expect(images).toHaveLength(0)
  })

  it('asks for the image after a client-side page change, same-origin and with a query', () => {
    show()
    go('/pl/polska/slaskie/katowice/')
    expect(images).toHaveLength(1)
    expect(images[0].src).toMatch(new RegExp(`^${PAGE_BEACON_PATH}\\?[0-9a-z]+$`))
    expect(images[0].referrerPolicy).toBe('same-origin')
  })

  it('does not ask again for a re-render on the same page', () => {
    show()
    go('/pl/przewoznicy/')
    go('/pl/przewoznicy/')
    expect(images).toHaveLength(1)
  })

  it('asks on every change, also back to a page seen before, with a URL the browser cannot answer from cache', () => {
    show()
    go('/pl/przewoznicy/')
    go('/pl/miasta/')
    go('/pl/przewoznicy/')
    expect(images).toHaveLength(3)
    expect(new Set(images.map((i) => i.src)).size).toBe(3)
  })
})
