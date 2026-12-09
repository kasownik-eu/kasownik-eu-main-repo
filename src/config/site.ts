// Public origin of the site: base of absolute URLs in metadata (og:image, twitter:image).
// Read at build time from the SITE_URL environment variable (full origin, e.g. https://kasownik.eu), so every
// environment needs its own build. `||`: an unset GitHub variable or Docker ARG arrives as an empty string.
export const SITE_URL = (process.env.SITE_URL?.trim() || 'http://localhost:3000').replace(/\/+$/, '')

// Author of every page (<meta name="author">, read by LinkedIn). The content is researched from the carriers' official
// pages and published by the site, so the site is the author; the carrier is only the source (see `sources`).
export const SITE_AUTHOR = 'Kasownik.eu'

// The 1x1 image the browser asks for after every client-side page change (components/site/PageBeacon.tsx). The host's
// server-side statistics read the page from its Referer. The host must be told the same path (ANALYTICS_BEACON_PATH
// in mydevil-deployment, default the same value); a different path there means soft navigation is not counted.
export const PAGE_BEACON_PATH = '/dot.gif'
