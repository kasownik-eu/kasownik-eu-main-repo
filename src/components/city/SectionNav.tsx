'use client'

import Link from 'next/link'
import React, { useEffect, useRef, useState } from 'react'

import { cn } from '@/lib/utils'

type Props = {
  label: string
  // Sections of this page in page order; `id` is the section's anchor
  items: { id: string; label: string }[]
}

// Below this distance from the top of the window a section counts as the one being read (bar + scroll margin)
const READING_LINE = 96

// The page's sections as stops on a line, always within reach at the top of the window. Plain links, so they work
// without JavaScript; with it, the stop of the section being read is yellow
export function SectionNav({ label, items }: Props) {
  const [current, setCurrent] = useState<string | null>(null)
  const list = useRef<HTMLUListElement>(null)

  useEffect(() => {
    let frame = 0
    const update = () => {
      frame = 0
      const passed = items.filter(
        ({ id }) =>
          (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) <= READING_LINE,
      )
      // The last section can be too short to reach the line
      const atEnd =
        window.scrollY > 0 &&
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2
      setCurrent((atEnd ? items.at(-1) : passed.at(-1))?.id ?? null)
    }
    const schedule = () => {
      frame ||= requestAnimationFrame(update)
    }
    schedule()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
    }
  }, [items])

  // On a phone the bar scrolls sideways: keep the current stop in it (never scrolls the page itself)
  useEffect(() => {
    const bar = list.current
    const link = bar?.querySelector<HTMLElement>('[aria-current]')
    if (bar && link)
      bar.scrollTo({ left: link.offsetLeft - (bar.clientWidth - link.offsetWidth) / 2 })
  }, [current])

  return (
    <nav
      aria-label={label}
      className="sticky top-0 z-30 -mx-4 mb-5 border-b-2 bg-background sm:-mx-6"
    >
      <ul ref={list} className="relative flex items-center overflow-x-auto px-3 py-1 sm:px-5">
        {items.map((item, index) => {
          const active = item.id === current
          return (
            <li key={item.id} className="flex shrink-0 items-center">
              {index > 0 && <span aria-hidden="true" className="h-1 w-4 bg-foreground sm:w-8" />}
              {/* next/link and not <a>: the router keeps its own state in the history entry, which the Back button of the
                  ticket popup relies on (TicketValidation) */}
              <Link
                href={`#${item.id}`}
                prefetch={false}
                aria-current={active ? 'location' : undefined}
                onClick={() => document.getElementById(item.id)?.focus({ preventScroll: true })}
                className="group flex min-h-11 items-center gap-2 rounded-lg px-1.5 text-[0.9375rem] font-medium whitespace-nowrap hover:underline hover:underline-offset-4 focus-visible:-outline-offset-3 focus-visible:shadow-none aria-[current]:font-bold"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'size-4 shrink-0 rounded-full border-4 border-foreground',
                    active ? 'bg-primary' : 'bg-background group-hover:bg-highlight-hover',
                  )}
                />
                {item.label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
