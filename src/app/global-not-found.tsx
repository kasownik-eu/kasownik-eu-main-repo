import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'

import { localeLayout } from './(frontend)/_views/LocaleLayout'
import { NotFoundContent } from './(frontend)/_views/NotFoundPage'

// A static export has one 404.html for every unmatched URL, so it cannot know the visitor's language: default locale
const locale = 'pl'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations({ locale, namespace: 'NotFound' })
  // One 404.html for every unknown URL: never worth indexing
  return { title: t('metaTitle'), robots: { index: false, follow: true } }
}

// Bypasses the locale layouts, so it renders the same shell (header, fonts, providers) itself
export default function GlobalNotFound() {
  return localeLayout(locale).Layout({ children: <NotFoundContent locale={locale} /> })
}
