import React from 'react'

import { type JsonLd as JsonLdData, serializeJsonLd } from '@/seo/jsonLd'

// Structured data of a page as <script type="application/ld+json"> (a plain script, no UI)
export function JsonLd({ data }: { data: JsonLdData }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
    />
  )
}
