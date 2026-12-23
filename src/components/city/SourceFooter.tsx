import { REPORT_URL } from '@/lib/links'
import { getFormatter, getTranslations } from 'next-intl/server'
import React from 'react'

import { SiteFooter } from '@/components/site/SiteFooter'
import type { SourcesView } from '@/content'

type Props = {
  // Everyone whose data is on the page; `name` only when there are several
  origins: { name?: string; sources: SourcesView | null; verifiedAt?: string | null }[]
  reportUrl?: string
}

export async function SourceFooter({ origins, reportUrl = REPORT_URL }: Props) {
  const t = await getTranslations('SourceFooter')
  const tCommon = await getTranslations('Common')
  const format = await getFormatter()

  return (
    <SiteFooter actionLabel={t('reportError')} actionHref={reportUrl} markdown>
      {origins.map(({ name, sources, verifiedAt }, i) => {
        const items = sources?.items ?? []
        return (
          <div key={i} className="not-first:mt-3">
            {items.length > 0 && (
              <p>
                {name ? `${t('sources')}, ${name}` : t('sources')}:{' '}
                {items.map((source, index) => (
                  <React.Fragment key={index}>
                    {index > 0 && ', '}
                    {source.url ? (
                      <a
                        href={source.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline underline-offset-3 hover:text-primary"
                      >
                        {source.label}
                        <span className="sr-only"> {tCommon('opensInNewTab')}</span>
                      </a>
                    ) : (
                      source.label
                    )}
                  </React.Fragment>
                ))}
              </p>
            )}
            {(sources?.aiAssisted || verifiedAt) && (
              <p className="mt-1">
                {sources?.aiAssisted && t('aiAssisted')}
                {sources?.aiAssisted && verifiedAt && ' · '}
                {verifiedAt &&
                  t('verified', {
                    date: format.dateTime(new Date(verifiedAt), { dateStyle: 'medium' }),
                  })}
              </p>
            )}
          </div>
        )
      })}
    </SiteFooter>
  )
}
