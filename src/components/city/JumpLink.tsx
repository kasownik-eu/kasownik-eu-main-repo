'use client'

import Link from 'next/link'
import React from 'react'
import { flushSync } from 'react-dom'

type Props = Omit<React.ComponentProps<typeof Link>, 'href' | 'prefetch' | 'onClick'> & {
  // Id of the element on this page (it needs `tabIndex={-1}` and `anchorTarget`)
  to: string
}

// A link to a place on the same page. next/link and not <a>: the router keeps its own state in the history entry, which
// the Back button of the ticket popup relies on (TicketValidation). Works as a plain anchor without JavaScript
export function JumpLink({ to, ...props }: Props) {
  const onClick = () => {
    const target = document.getElementById(to)
    // A place in a closed ticket tab: open the tab first. flushSync: a panel not rendered yet is still hidden and inert,
    // and focus() on it silently does nothing
    const panel = target?.closest('[role="tabpanel"][hidden]')
    if (panel)
      flushSync(() => document.querySelector<HTMLElement>(`[aria-controls="${panel.id}"]`)?.click())
    target?.focus({ preventScroll: true })
  }
  return <Link href={`#${to}`} prefetch={false} onClick={onClick} {...props} />
}
