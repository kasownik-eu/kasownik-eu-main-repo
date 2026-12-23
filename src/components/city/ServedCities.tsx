import { getTranslations } from 'next-intl/server'
import React from 'react'

import { buttonVariants } from '@/components/ui/button'
import { cityHref } from '@/i18n/hrefs'
import { Link } from '@/i18n/navigation'
import type { CityRef } from '@/content'
import { cn } from '@/lib/utils'

import { Section } from './Section'

type Props = {
  cities: CityRef[]
}

// Every city that points to this operator; each opens the same content in that city's context. Compact on purpose: some
// carriers serve over 40 cities, and all their links stay in the page
export async function ServedCities({ cities }: Props) {
  if (!cities.length) return null

  const t = await getTranslations('OperatorPage')
  const regions = [...new Set(cities.map((city) => city.region))]

  return (
    <Section id="cities" title={t('servedCities')} lead={t('servedCitiesLead')}>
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
                      href={cityHref(city.params)}
                      className={cn(
                        buttonVariants({ variant: 'outline' }),
                        'h-11 px-3.5 text-[0.9375rem] hover:bg-highlight',
                      )}
                    >
                      {city.name}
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
