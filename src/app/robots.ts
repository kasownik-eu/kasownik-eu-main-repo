import type { MetadataRoute } from 'next'

import { SITE_NOINDEX, SITE_URL } from '@/config/site'

// Everything is public and meant to be found, AI crawlers included (the site exists to be quoted); the sitemap and
// /llms.txt point at the pages. Static export: written once at build time.
export const dynamic = 'force-static'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/' },
    // Staging has no sitemap (and no Disallow: crawlers must be able to read each page's noindex tag)
    ...(SITE_NOINDEX ? {} : { sitemap: `${SITE_URL}/sitemap.xml` }),
  }
}
