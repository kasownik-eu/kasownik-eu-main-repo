'use client'

import { usePathname } from 'next/navigation'
import { useEffect, useRef } from 'react'

import { PAGE_BEACON_PATH } from '@/config/site'

// Statistics are counted on the server (mydevil-deployment/analytics): no cookies, nothing is stored on the device.
// The server sees a page when the browser loads the document. Inside the site the router swaps pages without asking the
// server (it even prefetches them), so a visitor's clicks are invisible. After each client-side page change this asks for
// a 1x1 image; its Referer is the new page's URL, which is all the server needs.
// - not on the first render: the document request has already counted that page;
// - a unique query on every request (time + counter: two changes can share a millisecond): otherwise the browser answers from its memory cache and the server sees only
//   the first visit to each page per tab;
// - referrerPolicy same-origin: the full URL is sent whatever policy the document has, and nothing leaves the site.
let sent = 0

export function PageBeacon() {
  const pathname = usePathname()
  const previous = useRef<string | null>(null)

  useEffect(() => {
    const last = previous.current
    previous.current = pathname
    if (last === null || last === pathname) return
    const image = new Image()
    image.referrerPolicy = 'same-origin'
    image.src = `${PAGE_BEACON_PATH}?${Date.now().toString(36)}${(sent++).toString(36)}`
  }, [pathname])

  return null
}
