import { PRIVACY_HREF, REPORT_URL } from '@/lib/links'
import { useTranslations } from 'next-intl'
import React from 'react'

import { Button } from '@/components/ui/button'

import { TramStrip } from './TramStrip'

type Props = {
  // Page-specific text (a note, sources…); the shell around it is the same on every page
  children: React.ReactNode
  actionLabel: string
  actionHref?: string
  // The page has a Markdown twin next to it (city and operator pages): linked for language models
  markdown?: boolean
}

// Black site footer: tram strip, the page's note and one yellow action button
export function SiteFooter({ children, actionLabel, actionHref = REPORT_URL, markdown }: Props) {
  const t = useTranslations('SiteFooter')

  return (
    <footer className="chrome mt-16 pb-8">
      <TramStrip />
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-4 px-4 sm:px-6">
        <div className="max-w-[70ch] flex-[1_1_20rem] text-sm">{children}</div>
        <Button
          size="lg"
          nativeButton={false}
          render={<a href={actionHref} target="_blank" rel="noopener noreferrer" />}
        >
          {actionLabel}
        </Button>
      </div>
      <div className="mx-auto mt-4 flex w-full max-w-6xl flex-wrap gap-x-6 px-4 text-sm sm:justify-end sm:px-6">
        {/* For language models and people who feed pages to one: plain links, so any HTML-to-text converter keeps them.
            The twin is relative: page URLs always end with a slash (trailingSlash), so it resolves next to the page */}
        <span className="inline-flex min-h-11 flex-wrap items-center gap-x-3">
          <span>{t('forAi')}</span>
          {markdown && (
            <a
              href="index.html.md"
              type="text/markdown"
              className="underline underline-offset-3 hover:text-primary"
            >
              {t('markdownVersion')}
            </a>
          )}
          <a href="/llms.txt" className="underline underline-offset-3 hover:text-primary">
            llms.txt
          </a>
        </span>
        <a
          href={PRIVACY_HREF}
          hrefLang="pl"
          className="inline-flex min-h-11 items-center underline underline-offset-3 hover:text-primary"
        >
          {t('privacyPolicy')}
        </a>
      </div>
    </footer>
  )
}
