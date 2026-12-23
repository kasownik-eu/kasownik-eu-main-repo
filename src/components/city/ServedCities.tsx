import { getTranslations } from 'next-intl/server'
import Link from 'next/link'
import React from 'react'

import { buttonVariants } from '@/components/ui/button'
import type { CityRef } from '@/content'
import { cn } from '@/lib/utils'

import { Section } from './Section'
import { anchorOf } from './sections'

type Props = {
  // `href`: the city's page, with this operator chosen there. `others`: names of the other operators that run in the city
  cities: (CityRef & { href: string; others: string[] })[]
  // anchorSuffix() of the operator
  suffix?: string
}

// Every city that points to this operator; each opens the same content in that city's context. Compact on purpose: some
// carriers serve over 40 cities, and all their links stay in the page
export async function ServedCities({ cities, suffix }: Props) {
  if (!cities.length) return null

  const t = await getTranslations('OperatorPage')
  const shared = cities.some(({ others }) => others.length)
  const regions = [...new Set(cities.map((city) => city.region))]

  return (
    <Section
      id={anchorOf('cities', suffix)}
      title={t('servedCities')}
      lead={[t('servedCitiesLead'), shared && t('servedCitiesShared')].filter(Boolean).join(' ')}
    >
      <div className="grid gap-5">
        {regions.map((region) => (
          <div key={region ?? ''}>
            {/* The region only matters when there is more than one */}
            {regions.length > 1 && region && <h3 className="mb-2.5 font-semibold">{region}</h3>}
            <ul className="flex flex-wrap gap-2">
              {cities
                .filter((city) => city.region === region)
                .map((city) => (
                  <li key={city.id}>
                    <Link
                      href={city.href}
                      className={cn(
                        buttonVariants({ variant: 'outline' }),
                        'h-auto min-h-11 flex-wrap gap-x-1.5 gap-y-0 px-3.5 py-1 text-[0.9375rem] whitespace-normal hover:bg-highlight',
                      )}
                    >
                      {city.name}
                      {city.others.length > 0 && (
                        <span className="text-sm font-normal text-muted-foreground">
                          {t('alsoOperator', { operator: city.others.join(', ') })}
                        </span>
                      )}
                    </Link>
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </div>
    </Section>
  )
}
