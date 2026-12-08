import type { NextConfig } from 'next'
import createNextIntlPlugin from 'next-intl/plugin'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(__filename)

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts')

// `next dev` answers 403 to JS/HMR requests from any host but localhost, so a phone opening
// http://192.168.x.x:3000 gets server HTML with no JS: nothing hydrates and no button reacts.
// Allow private LAN addresses and mDNS names; extra hosts (tunnels etc.) via ALLOWED_DEV_ORIGINS.
// Dev-only: `next start` ignores this option.
const allowedDevOrigins = [
  '10.*.*.*',
  '192.168.*.*',
  ...Array.from({ length: 16 }, (_, i) => `172.${16 + i}.*.*`),
  '*.local',
  ...(process.env.ALLOWED_DEV_ORIGINS ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
]

// Static HTML: `next build` writes the whole site to out/ from the JSON files in data/; any file host can serve it
const nextConfig: NextConfig = {
  output: 'export',
  // /pl/miasta/ -> out/pl/miasta/index.html, which plain file hosts serve without rewrite rules
  trailingSlash: true,
  allowedDevOrigins,
  // One 404 for the whole site: the locales are separate root layouts, so there is no single layout.tsx to host not-found.tsx
  experimental: { globalNotFound: true },
  images: {
    unoptimized: true, // no image optimization server in a static export
  },
  turbopack: {
    root: path.resolve(dirname),
  },
}

export default withNextIntl(nextConfig)
