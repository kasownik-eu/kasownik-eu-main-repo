import { defineRouting } from 'next-intl/routing'

export const routing = defineRouting({
  locales: ['pl', 'en'],
  defaultLocale: 'pl',
  // Keys are the internal app/ routes; values are the public, per-locale URLs
  pathnames: {
    '/': '/',
    '/cities': {
      pl: '/miasta',
      en: '/cities',
    },
    // A city: the country and voivodeship folders, then its slug from cities.json (`_2`, `_3`… for namesakes)
    '/[country]/[voivodeship]/[city]': '/[country]/[voivodeship]/[city]',
    '/game': {
      pl: '/gra',
      en: '/game',
    },
    '/operators': {
      pl: '/przewoznicy',
      en: '/operators',
    },
    // Static `operator` wins over a voivodeship (the loader rejects a voivodeship folder of that name)
    '/[country]/operator/[slug]': '/[country]/operator/[slug]',
  },
})

export type Locale = (typeof routing.locales)[number]
