import type { Metadata } from 'next'

import { SITE_NOINDEX, SITE_VERIFICATION } from '@/config/site'

// Site-wide metadata shared by the root layout (the "/" redirect page, which Search Console checks first), the locale
// layouts and the 404 page: ownership tags and the staging noindex.
export const siteWideMetadata = (): Pick<Metadata, 'verification' | 'robots'> => ({
  ...(SITE_VERIFICATION.google || SITE_VERIFICATION.bing
    ? {
        verification: {
          ...(SITE_VERIFICATION.google ? { google: SITE_VERIFICATION.google } : {}),
          ...(SITE_VERIFICATION.bing ? { other: { 'msvalidate.01': SITE_VERIFICATION.bing } } : {}),
        },
      }
    : {}),
  ...(SITE_NOINDEX ? { robots: { index: false, follow: false } } : {}),
})
