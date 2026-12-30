'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useParams, useRouter } from 'next/navigation'
import React from 'react'

import { Button } from '@/components/ui/button'
import { getPathname, Link, usePathname } from '@/i18n/navigation'
import { type RegionSlugs, translateParams } from '@/i18n/regionSlugs'
import { type Locale, routing } from '@/i18n/routing'
import { PRIVACY_PATHNAME } from '@/lib/links'

type Href = Parameters<typeof getPathname>[0]['href']

// Links to the current page in every locale (localized pathnames need the route params)
export function LanguageSwitcher({ regions }: { regions: RegionSlugs }) {
  const t = useTranslations('SiteHeader')
  const locale = useLocale() as Locale
  const pathname = usePathname()
  const params = useParams()
  const router = useRouter()

  const hrefIn = (code: Locale) =>
    // The privacy policy has no other language: switching there goes to the home page
    (pathname as string).replace(/\/$/, '') === PRIVACY_PATHNAME && code !== locale
      ? '/'
      : ({ pathname, params: translateParams(params, regions, locale, code) ?? params } as Href)

  // The #anchor, known only in the browser, is the same in every language: keep the section being read and, in a city
  // several operators run in, the operator (without it the prices of another one would come up)
  const keepAnchor = (event: React.MouseEvent, code: Locale) => {
    const { hash } = window.location
    if (!hash || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    router.push(getPathname({ href: hrefIn(code), locale: code }) + hash)
  }

  return (
    <nav aria-label={t('language')} className="flex gap-1">
      {routing.locales.map((code) => (
        <Button
          key={code}
          variant={code === locale ? 'secondary' : 'ghost'}
          size="lg"
          className="min-w-11 px-3"
          nativeButton={false}
          render={
            <Link
              href={hrefIn(code)}
              onClick={(event: React.MouseEvent) => keepAnchor(event, code)}
              locale={code}
              lang={code}
              aria-current={code === locale ? 'true' : undefined}
            />
          }
        >
          {code.toUpperCase()}
        </Button>
      ))}
    </nav>
  )
}
