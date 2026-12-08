import { getTranslations, setRequestLocale } from 'next-intl/server'
import React from 'react'

import { GameLoader } from '@/components/game/GameLoader'
import type { Locale } from '@/i18n/routing'
import { pageMetadata } from '@/seo/pageMetadata'

// Easter egg: no link in the navigation, kept out of search engines
export const gamePage = (locale: Locale) => ({
  async generateMetadata() {
    const t = await getTranslations({ locale, namespace: 'Metadata' })
    return pageMetadata({
      locale,
      route: { pathname: '/game' },
      title: t('gameTitle'),
      description: t('gameDescription'),
      noindex: true,
    })
  },

  async Page() {
    setRequestLocale(locale)
    const t = await getTranslations({ locale, namespace: 'Game' })
    return (
      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-6xl px-4 py-6 outline-none sm:px-6">
        <h1 className="mb-1 text-2xl font-bold">{t('title')}</h1>
        <p className="mb-4 text-muted-foreground">{t('intro')}</p>
        <GameLoader />
      </main>
    )
  },
})
