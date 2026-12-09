// Public origin of the site: base of absolute URLs in metadata (og:image, twitter:image).
// Read at build time from the SITE_URL environment variable (full origin, e.g. https://kasownik.eu), so every
// environment needs its own build. `||`: an unset GitHub variable or Docker ARG arrives as an empty string.
export const SITE_URL = (process.env.SITE_URL?.trim() || 'http://localhost:3000').replace(
  /\/+$/,
  '',
)

// Author of every page (<meta name="author">, read by LinkedIn). The content is researched from the carriers' official
// pages and published by the site, so the site is the author; the carrier is only the source (see `sources`).
export const SITE_AUTHOR = 'Kasownik.eu'

// Staging (the `develop` deploy) must never compete with production in search results: SITE_NOINDEX=1 makes every page
// `noindex`, leaves the sitemap empty and drops its line from robots.txt. Explicit, not derived from SITE_URL.
// robots.txt itself must NOT disallow the site: a crawler that cannot fetch a page never sees its noindex tag.
export const SITE_NOINDEX = ['1', 'true'].includes(
  process.env.SITE_NOINDEX?.trim().toLowerCase() ?? '',
)

// Search engine ownership tags (Next `metadata.verification`). Optional: a DNS TXT record verifies a Domain property
// in Search Console without any of this; the tags are the fallback for a URL-prefix property.
export const SITE_VERIFICATION = {
  google: process.env.GOOGLE_SITE_VERIFICATION?.trim() || undefined,
  bing: process.env.BING_SITE_VERIFICATION?.trim() || undefined,
}

// IndexNow key (public by design: it is published as /indexnow-key.txt). See src/seo/indexNow.ts
export const INDEXNOW_KEY = process.env.INDEXNOW_KEY?.trim() || undefined
export const INDEXNOW_KEY_FILE = 'indexnow-key.txt'
