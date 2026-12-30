import { TriangleAlertIcon } from 'lucide-react'
import { getTranslations } from 'next-intl/server'
import React from 'react'

import { Alert, AlertDescription } from '@/components/ui/alert'

// On every page while the site is in testing. Two tight lines on a 390 px phone: any taller pushes prices off the first
// screen. The Markdown twins and llms.txt say the same (src/llm/markdown.ts)
export async function TestStageBanner() {
  const t = await getTranslations('TestStageNotice')

  return (
    <div className="bg-primary text-primary-foreground">
      <Alert
        role="note"
        className="mx-auto max-w-6xl rounded-none border-0 bg-transparent gap-y-0 px-4 py-px text-xs text-inherit has-[>svg]:gap-x-1.5 sm:px-6 sm:py-1 sm:text-sm *:[svg:not([class*='size-'])]:size-3.5"
      >
        <TriangleAlertIcon aria-hidden="true" />
        <AlertDescription className="text-xs leading-3.5 font-medium text-inherit sm:text-sm sm:leading-5">
          {t('text')}
        </AlertDescription>
      </Alert>
    </div>
  )
}
