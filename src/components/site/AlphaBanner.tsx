import { TriangleAlertIcon } from 'lucide-react'
import { getTranslations } from 'next-intl/server'
import React from 'react'

import { Alert, AlertDescription } from '@/components/ui/alert'

// On every page while the site is in alpha. One line on a 390 px phone: a second one pushes prices off the first screen.
// The Markdown twins and llms.txt say the same (src/llm/markdown.ts)
export async function AlphaBanner() {
  const t = await getTranslations('AlphaNotice')

  return (
    <div className="bg-primary text-primary-foreground">
      <Alert
        role="note"
        className="mx-auto max-w-6xl rounded-none border-0 bg-transparent px-4 py-1 text-xs text-inherit has-[>svg]:gap-x-1.5 sm:px-6 sm:text-sm *:[svg:not([class*='size-'])]:size-3.5"
      >
        <TriangleAlertIcon aria-hidden="true" />
        <AlertDescription className="text-xs font-medium text-inherit sm:text-sm">
          {t('text')}
        </AlertDescription>
      </Alert>
    </div>
  )
}
