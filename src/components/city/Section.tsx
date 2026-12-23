import React from 'react'

import { LineMark } from '@/components/site/decor'
import { cn } from '@/lib/utils'

type Props = {
  // The section's anchor (#id)
  id: string
  title: string
  lead?: string
  children: React.ReactNode
}

// Room for the jump navigation, which stays at the top of the window (SectionNav). tabIndex -1: following a jump link
// moves the keyboard there too, without drawing a focus ring around the whole section
export const anchorTarget = 'scroll-mt-16 outline-none focus-visible:shadow-none'

// Module shell: h2 + lead, labelled for assistive tech
export function Section({ id, title, lead, children }: Props) {
  const headingId = `${id}-title`

  return (
    <section
      id={id}
      tabIndex={-1}
      aria-labelledby={headingId}
      className={cn('mt-12', anchorTarget)}
    >
      <h2
        id={headingId}
        className="flex items-center gap-3 text-2xl font-semibold tracking-tight sm:text-3xl"
      >
        <LineMark />
        <span>{title}</span>
      </h2>
      {lead && <p className="mt-2 text-lg text-muted-foreground">{lead}</p>}
      <div className="mt-6">{children}</div>
    </section>
  )
}
