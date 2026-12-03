// Public origin of the site: base of absolute URLs in metadata (og:image, twitter:image).
// Hard-coded on purpose: the build is the same for every environment, nothing in CI sets it.
export const SITE_URL = 'https://kasownik.eu'

// Author of every page (<meta name="author">, read by LinkedIn). The content is researched from the carriers' official
// pages and published by the site, so the site is the author; the carrier is only the source (see `sources`).
export const SITE_AUTHOR = 'Kasownik.eu'
