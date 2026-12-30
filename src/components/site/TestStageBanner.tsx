'use client'

import { TriangleAlertIcon, XIcon } from 'lucide-react'
import { usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'
import React, { useState } from 'react'

import { Alert, AlertAction, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'

// On every page while the site is in testing. The Markdown twins and llms.txt say the same (src/llm/markdown.ts).
// Closing lasts for the page on screen only and nothing is stored: the layout stays mounted across in-site
// navigation, so the key brings the banner back on every other page
export function TestStageBanner() {
  return <Notice key={usePathname()} />
}

function Notice() {
  const t = useTranslations('TestStageNotice')
  const [closed, setClosed] = useState(false)
  if (closed) return null

  return (
    <div className="bg-primary text-primary-foreground">
      <Alert
        role="note"
        className="mx-auto max-w-6xl items-center rounded-none border-0 bg-transparent py-2.5 pl-3 text-inherit has-data-[slot=alert-action]:pr-12 has-[>svg]:gap-x-2 sm:py-4 sm:pl-6 sm:has-[>svg]:gap-x-3 *:[svg]:translate-y-0 *:[svg:not([class*='size-'])]:size-5 sm:*:[svg:not([class*='size-'])]:size-6"
      >
        <TriangleAlertIcon aria-hidden="true" />
        <AlertDescription className="text-sm leading-5 font-bold text-inherit sm:text-base sm:leading-6">
          {t('text')}
        </AlertDescription>
        <AlertAction className="top-1/2 right-0.5 -translate-y-1/2 sm:right-4">
          <Button
            variant="ghost"
            size="icon-lg"
            className="size-11 hover:bg-black/10 hover:text-primary-foreground"
            aria-label={t('close')}
            onClick={() => setClosed(true)}
          >
            <XIcon aria-hidden="true" className="size-5" />
          </Button>
        </AlertAction>
      </Alert>
    </div>
  )
}
