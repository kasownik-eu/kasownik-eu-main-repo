'use client'

import { REPORT_URL } from '@/lib/links'
import { cn } from 'cn'
import { ChevronRightIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'
import React, { useEffect, useMemo, useState } from 'react'

import { StopDot } from '@/components/site/decor'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from '@/components/ui/empty'
import { SiteSearch } from '@/components/search/SiteSearch'
import { Link } from '@/i18n/navigation'
import { useSearch } from '@/search/useSearch'

export type CityGroup = {
  id: string
  name: string
  cities: {
    slug: string
    name: string
  }[]
}

type Props = {
  groups: CityGroup[]
  reportUrl?: string
}

// The list follows the site search: the same data and matching as the search bar above it
// (a region name matches all of its cities)
export function CitiesBrowser({ groups, reportUrl = REPORT_URL }: Props) {
  const t = useTranslations('CitiesList')
  const [query, setQuery] = useState('')
  const { hits, active, status } = useSearch(query)

  const visible = useMemo(() => {
    if (!active || !hits) return groups
    const found = new Set(hits.flatMap((hit) => (hit.kind === 'city' ? hit.slug : [])))
    return groups.flatMap((group) => {
      const cities = group.cities.filter((city) => found.has(city.slug))
      return cities.length ? [{ ...group, cities }] : []
    })
  }, [groups, hits, active])
  const columns = useColumnCount()
  const total = visible.reduce((sum, group) => sum + group.cities.length, 0)

  return (
    <>
      <div className="relative z-10 mt-6">
        <SiteSearch query={query} onQueryChange={setQuery} />
        <p aria-live="polite" className="mt-4 text-sm text-muted-foreground">
          {active && status === 'loading'
            ? null
            : active
              ? t('statusFound', { count: total })
              : t('statusAll', { cities: total, regions: visible.length })}
        </p>
      </div>

      {visible.length === 0 ? (
        <Empty className="mt-6 rounded-[14px] border-2 border-solid py-12">
          <EmptyHeader>
            <EmptyTitle className="text-xl">
              {t('noResultsTitle', { query: query.trim() })}
            </EmptyTitle>
            <EmptyDescription className="text-base">{t('noResultsDescription')}</EmptyDescription>
          </EmptyHeader>
          <EmptyContent className="flex-row flex-wrap justify-center">
            <Button variant="outline" size="lg" onClick={() => setQuery('')}>
              {t('clearSearch')}
            </Button>
            <Button size="lg" nativeButton={false} render={<a href={reportUrl} target="_blank" rel="noopener noreferrer" />}>
              {t('reportMissing')}
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <div
          className={
            columns
              ? cn('mt-6 grid items-start gap-6', columns === 3 ? 'grid-cols-3' : 'grid-cols-2')
              : // No JS (or one column): plain CSS columns, every region stays one intact card
                'mt-6 gap-6 md:columns-2 lg:columns-3'
          }
        >
          {columns
            ? splitIntoColumns(visible, columns).map((column, index) => (
                <div key={index} className="flex flex-col gap-6">
                  {column.map((part) => (
                    <GroupCard key={`${part.group.id}-${part.continued}`} {...part} />
                  ))}
                </div>
              ))
            : visible.map((group) => (
                <div key={group.id} className="mb-6 break-inside-avoid">
                  <GroupCard group={group} cities={group.cities} continued={false} />
                </div>
              ))}
        </div>
      )}
    </>
  )
}

type Part = { group: CityGroup; cities: CityGroup['cities']; continued: boolean }

// One card = a region header + a run of its cities. A long region is cut into several
// cards, each with its own header, so no column ever starts with a header-less list.
function GroupCard({ group, cities, continued }: Part) {
  const t = useTranslations('CitiesList')
  return (
    <section aria-labelledby={group.id}>
      <Card className="gap-0 py-0 shadow-xs">
        <CardHeader className="flex items-center justify-between gap-3 border-b-2 bg-highlight px-5 py-3.5 [.border-b]:pb-3.5">
          <CardTitle className="text-lg font-semibold">
            {continued ? (
              <p aria-hidden="true">
                {group.name} <span className="text-sm font-normal text-muted-foreground">{t('continued')}</span>
              </p>
            ) : (
              <h2 id={group.id}>{group.name}</h2>
            )}
          </CardTitle>
          <Badge className="h-auto rounded-full border-border px-3 text-[0.8125rem] font-bold">
            {group.cities.length}
          </Badge>
        </CardHeader>
        <ul>
          {cities.map((city) => (
            <li key={city.slug} className="border-b last:border-b-0">
              <Link
                href={{ pathname: '/city/[slug]', params: { slug: city.slug } }}
                className="group flex min-h-14 items-center justify-between gap-3 px-5 py-2 text-lg font-medium hover:bg-highlight"
              >
                <span className="flex items-center gap-3">
                  <StopDot />
                  <span>{city.name}</span>
                </span>
                <ChevronRightIcon
                  aria-hidden="true"
                  className="size-5 shrink-0 text-muted-foreground motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5"
                />
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </section>
  )
}

// Same breakpoints as Tailwind md / lg. null = server render, no JS, or a single column.
function useColumnCount(): 2 | 3 | null {
  const [count, setCount] = useState<2 | 3 | null>(null)
  useEffect(() => {
    const md = window.matchMedia('(min-width: 768px)')
    const lg = window.matchMedia('(min-width: 1024px)')
    const update = () => setCount(lg.matches ? 3 : md.matches ? 2 : null)
    update()
    md.addEventListener('change', update)
    lg.addEventListener('change', update)
    return () => {
      md.removeEventListener('change', update)
      lg.removeEventListener('change', update)
    }
  }, [])
  return count
}

// Fills the columns one after another with equal numbers of rows (a header counts as one row).
// A region may be cut between columns; the next column repeats its header. A cut never leaves
// fewer than 2 cities on either side.
function splitIntoColumns(groups: CityGroup[], count: number): Part[][] {
  const rows = groups.reduce((sum, group) => sum + 1 + group.cities.length, 0)
  const capacity = Math.ceil(rows / count)
  const columns: Part[][] = Array.from({ length: count }, () => [])
  let column = 0
  let free = capacity

  for (const group of groups) {
    let done = 0
    while (done < group.cities.length) {
      const left = group.cities.length - done
      const last = column === count - 1
      if (!last && free < 3 && left >= 1) {
        column++
        free = capacity
        continue
      }
      let take = last ? left : Math.min(left, free - 1)
      if (!last && left - take === 1) take = take > 2 ? take - 1 : left
      columns[column].push({ group, cities: group.cities.slice(done, done + take), continued: done > 0 })
      done += take
      free -= 1 + take
      if (!last && free <= 0) {
        column++
        free = capacity
      }
    }
  }
  return columns
}
