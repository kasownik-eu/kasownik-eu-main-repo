import React from 'react'

import { siteWideMetadata } from '@/seo/siteMetadata'

// The "/" page is the first one Search Console and Bing fetch to verify ownership
export const metadata = { title: 'Kasownik.eu', ...siteWideMetadata() }

// Bare root layout for "/" only; the site itself lives under /pl and /en (app/(frontend)/<locale>)
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pl">
      <body>{children}</body>
    </html>
  )
}
