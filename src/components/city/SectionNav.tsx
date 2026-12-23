'use client'

import React, { useEffect, useMemo, useRef, useState } from 'react'

import { cn } from '@/lib/utils'

import { JumpLink, OperatorLink } from './JumpLink'
import { useOperatorChoice } from './OperatorChoice'
import { sameStop, type Stop } from './sections'

type Props = {
  label: string
  // Sections of this page in page order; `id` is the section's anchor
  stops: Stop[]
  // In a city several operators run in: each with its own sections, which follow `stops`. Only the chosen one's are on
  // the screen, so only they are in the bar
  operators?: { slug: string; name: string; shortName: string; stops: Stop[] }[]
  switchLabel?: string
}

// Below this distance from the top of the window a section counts as the one being read (bar + scroll margin)
const READING_LINE = 96

// The page's sections as stops on a line, always within reach at the top of the window. Plain links, so they work
// without JavaScript; with it, the stop of the section being read is yellow. Where several operators run, the bar starts
// with a switch: whose prices these are, and a tap leads to the same section of the other one
export function SectionNav({ label, stops, operators, switchLabel }: Props) {
  const shown = useOperatorChoice()?.shown
  const owner = operators?.find(({ slug }) => slug === shown)
  const items = useMemo(() => (owner ? [...stops, ...owner.stops] : stops), [stops, owner])
  const [current, setCurrent] = useState<string | null>(null)
  const list = useRef<HTMLUListElement>(null)
  const reading = items.find(({ id }) => id === current)?.section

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
    // Above the first section nothing is current: back to the start of the line
    bar?.scrollTo({
      left: link ? link.offsetLeft - (bar.clientWidth - link.offsetWidth) / 2 : 0,
    })
  }, [current])

  return (
    <nav
      aria-label={label}
      className="sticky top-0 z-30 -mx-4 mb-3 flex items-center border-b-2 bg-background sm:-mx-6 sm:mb-5"
    >
      {operators && (
        // With very large text it scrolls sideways too, and leaves room for the sections
        <ul
          aria-label={switchLabel}
          className="flex max-w-[68%] shrink-0 items-center gap-1 overflow-x-auto py-1 pl-4 sm:gap-1.5 sm:pl-6"
        >
          {operators.map((operator) => (
            <li key={operator.slug} className="shrink-0">
              <OperatorLink
                operator={operator.slug}
                reading={Boolean(reading)}
                to={sameStop(reading, operator)}
                className="flex min-h-11 items-center rounded-lg border-2 px-2.5 text-[0.9375rem] font-medium whitespace-nowrap hover:bg-highlight focus-visible:-outline-offset-3 focus-visible:shadow-none aria-[current]:bg-primary aria-[current]:font-bold aria-[current]:text-primary-foreground sm:px-3"
              >
                {operator.shortName === operator.name ? (
                  operator.name
                ) : (
                  <>
                    <span aria-hidden="true" className="lg:hidden">
                      {operator.shortName}
                    </span>
                    <span className="max-lg:sr-only">{operator.name}</span>
                  </>
                )}
              </OperatorLink>
            </li>
          ))}
        </ul>
      )}
      <ul
        ref={list}
        className="relative flex min-w-0 flex-1 items-center overflow-x-auto px-3 py-1 sm:px-5"
      >
        {items.map((item, index) => {
          const active = item.id === current
          return (
            <li key={item.id} className="flex shrink-0 items-center">
              {index > 0 && <span aria-hidden="true" className="h-1 w-4 bg-foreground sm:w-8" />}
              <JumpLink
                to={item.id}
                aria-current={active ? 'location' : undefined}
                className="group flex min-h-11 items-center gap-2 rounded-lg px-1.5 text-[0.9375rem] font-medium whitespace-nowrap hover:underline hover:underline-offset-4 focus-visible:-outline-offset-3 focus-visible:shadow-none aria-[current]:font-bold"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'size-4 shrink-0 rounded-full border-4 border-foreground',
                    active ? 'bg-primary' : 'bg-background group-hover:bg-highlight-hover',
                  )}
                />
                <span>
                  {/* The switch shows it; a screen reader's list of links does not */}
                  {owner && item.section && <span className="sr-only">{owner.name}: </span>}
                  {item.label}
                </span>
              </JumpLink>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
