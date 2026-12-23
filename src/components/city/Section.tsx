import { ArrowRightIcon } from 'lucide-react'
import React from 'react'

import { LineMark } from '@/components/site/decor'
import { cn } from '@/lib/utils'

import { JumpLink } from './JumpLink'

// In a city with several operators: whose section it is, and links that switch to the same section of the others. A
// reader who scrolled here no longer sees the header that says so
export type SectionOwner = {
  name: string
  // `to`: the anchor of that section on this page
  others: { label: string; to: string }[]
}

type Props = {
  // The section's anchor (#id)
  id: string
  title: string
  lead?: string
  owner?: SectionOwner
  children: React.ReactNode
}

// Room for the jump navigation, which stays at the top of the window (SectionNav). tabIndex -1: following a jump link
// moves the keyboard there too, without drawing a focus ring around the whole section
export const anchorTarget = 'scroll-mt-16 outline-none focus-visible:shadow-none'

export const OtherOwners = ({ owner }: { owner?: SectionOwner }) =>
  owner?.others.length ? (
    <p className="mt-1 flex flex-wrap gap-x-6">
      {owner.others.map(({ label, to }) => (
        <JumpLink
          key={to}
          to={to}
          className="inline-flex min-h-11 items-center gap-1.5 font-semibold underline underline-offset-4"
        >
          {label}
          <ArrowRightIcon aria-hidden="true" className="size-4 shrink-0" />
        </JumpLink>
      ))}
    </p>
  ) : null

// Module shell: h2 + lead, labelled for assistive tech
export function Section({ id, title, lead, owner, children }: Props) {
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
        <span className="min-w-0 hyphens-auto">
          {title}
          {owner && <span className="block text-lg font-bold sm:text-xl">{owner.name}</span>}
        </span>
      </h2>
      {lead && <p className="mt-2 text-lg text-muted-foreground">{lead}</p>}
      <OtherOwners owner={owner} />
      <div className="mt-6">{children}</div>
    </section>
  )
}
