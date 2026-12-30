import { NextIntlClientProvider } from 'next-intl'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { Roboto } from 'next/font/google'
import React from 'react'

import '../globals.css'

import { TestStageBanner } from '@/components/site/TestStageBanner'
import { KonamiTrigger } from '@/components/site/KonamiTrigger'
import { SiteHeader } from '@/components/site/SiteHeader'
import { getSearchSource } from '@/content'
import { SearchSourceProvider } from '@/search/useSearch'
import { SITE_URL } from '@/config/site'
import type { Locale } from '@/i18n/routing'
import { ogMetadata } from '@/og/meta'
import { siteWideMetadata } from '@/seo/siteMetadata'

const roboto = Roboto({
  subsets: ['latin', 'latin-ext'],
  weight: ['400', '500', '700', '900'],
  variable: '--font-sans',
})

// Each locale is its own root layout (app/(frontend)/<locale>/layout.tsx): a static export has no middleware
// to rewrite localized URLs, so every locale gets real folders with its own path names
export const localeLayout = (locale: Locale) => ({
  async generateMetadata() {
    const t = await getTranslations({ locale, namespace: 'Metadata' })
    const og = await getTranslations({ locale, namespace: 'Og' })
    // The picture of every page that has none of its own (home, lists): one per language, shared. Cities and
    // operators replace it with theirs in their own metadata.
    const slogan = og('slogan')
    const images = ogMetadata(
      { locale, type: 'page', slug: 'site', name: '', slogan },
      og('siteAlt', { slogan }),
    )
    // Follow the OS text-size setting (the root font size must stay untouched, so there is no in-page size control)
    return {
      metadataBase: new URL(SITE_URL),
      title: t('siteTitle'),
      ...images,
      ...siteWideMetadata(),
      other: { 'text-scale': 'scale' },
    }
  },

  Layout({ children }: { children: React.ReactNode }) {
    setRequestLocale(locale)

    return (
      <html lang={locale} className={roboto.variable} suppressHydrationWarning>
        <body className="min-h-dvh antialiased">
          <NextIntlClientProvider>
            {/* Only the data version goes into the page; the search data itself is fetched on first use */}
            <SearchSourceProvider source={getSearchSource(locale)}>
              <TestStageBanner />
              <SiteHeader />
              {children}
              <KonamiTrigger />
            </SearchSourceProvider>
          </NextIntlClientProvider>
        </body>
      </html>
    )
  },
})
