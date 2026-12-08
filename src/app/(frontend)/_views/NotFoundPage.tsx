import { getTranslations } from 'next-intl/server'
import React from 'react'

import { GameLoader } from '@/components/game/GameLoader'
import { SiteSearch } from '@/components/search/SiteSearch'
import { BufferStopTrack } from '@/components/site/BufferStopTrack'
import { SiteFooter } from '@/components/site/SiteFooter'
import type { Locale } from '@/i18n/routing'
import { REPORT_URL } from '@/lib/links'

// The 404 page: a tram at the end of the track, the shared search and the game
export async function NotFoundContent({ locale }: { locale: Locale }) {
  const t = await getTranslations({ locale, namespace: 'NotFound' })
  const tFooter = await getTranslations({ locale, namespace: 'SiteFooter' })

  return (
    <>
      <main id="main">
        <section
          aria-labelledby="h404"
          className="mx-auto w-full max-w-6xl px-4 pt-8 sm:px-6 md:pt-16"
        >
          <BufferStopTrack />
          <div className="flex flex-wrap items-start gap-x-14 gap-y-8">
            <div className="min-w-0 flex-[1_1_26rem]">
              <p className="mb-3 font-bold tracking-wide text-platform uppercase">{t('kicker')}</p>
              <h1
                id="h404"
                className="mb-4 text-[2em] leading-[1.1] font-extrabold tracking-tight md:text-[2.75em]"
              >
                {t('title')}
              </h1>
              <p className="max-w-[48ch] text-xl">{t('lead')}</p>
            </div>
            <div className="min-w-0 flex-[1_1_26rem] rounded-[14px] border-2 bg-primary p-4 text-primary-foreground md:p-6">
              <SiteSearch />
            </div>
          </div>
        </section>

        <section aria-labelledby="hgame" className="mx-auto w-full max-w-6xl px-4 pt-12 sm:px-6">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-4 border-t-2 pt-8">
            <h2 id="hgame" className="flex-[1_1_18rem] text-[1.375em] leading-snug font-semibold">
              {t('depotTitle')}
            </h2>
            <GameLoader />
          </div>
        </section>
      </main>
      <SiteFooter actionLabel={tFooter('reportError')} actionHref={REPORT_URL}>
        <p>
          {locale === 'pl'
            ? 'Kasownik to niezależny serwis informacyjny. Nie sprzedajemy biletów i nie jesteśmy przewoźnikiem.'
            : "Kasownik is an independent information service. We don't sell tickets and we are not a transport operator."}
        </p>
      </SiteFooter>
    </>
  )
}
