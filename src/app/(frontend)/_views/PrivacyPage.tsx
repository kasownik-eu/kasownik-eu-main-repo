import { getTranslations, setRequestLocale } from 'next-intl/server'
import React from 'react'

import { SiteFooter } from '@/components/site/SiteFooter'
import { getPrivacyPolicyHtml } from '@/legal/privacyPolicy'
import { PRIVACY_PATHNAME } from '@/lib/links'
import { pageMetadata } from '@/seo/pageMetadata'

// Polish only (no /en route, not a template page): the text is legal/polityka-prywatnosci.html
const locale = 'pl'

export const privacyPage = {
  async generateMetadata() {
    const t = await getTranslations({ locale, namespace: 'Metadata' })
    return pageMetadata({
      locale,
      locales: [locale],
      route: { pathname: PRIVACY_PATHNAME },
      title: t('privacyTitle'),
      description: t('privacyDescription'),
    })
  },

  async Page() {
    setRequestLocale(locale)
    const t = await getTranslations({ locale, namespace: 'SiteFooter' })
    return (
      <>
        <main
          id="main"
          className="mx-auto w-full max-w-[75ch] px-4 pt-8 break-words sm:px-6 [&_h1]:text-3xl [&_h1]:font-black [&_h2]:mt-8 [&_h2]:text-xl [&_h2]:font-bold [&_li]:mt-2 [&_ol]:list-[lower-alpha] [&_ol]:pl-6 [&_p]:mt-3"
          // Our own file; the values put into it are HTML-escaped
          dangerouslySetInnerHTML={{ __html: getPrivacyPolicyHtml() }}
        />
        <SiteFooter actionLabel={t('reportError')}>{null}</SiteFooter>
      </>
    )
  },
}
