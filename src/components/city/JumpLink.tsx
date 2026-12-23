'use client'

import Link from 'next/link'
import React from 'react'
import { flushSync } from 'react-dom'

import { operatorOf, useOperatorChoice } from './OperatorChoice'

type Props = Omit<React.ComponentProps<typeof Link>, 'href' | 'prefetch' | 'onClick'> & {
  // Id of the element on this page (it needs `tabIndex={-1}` and `anchorTarget`)
  to: string
}

// A link to a place on the same page. next/link and not <a>: the router keeps its own state in the history entry, which
// the Back button of the ticket popup relies on (TicketValidation). Works as a plain anchor without JavaScript
export function JumpLink({ to, ...props }: Props) {
  const choice = useOperatorChoice()

  const onClick = (event: React.MouseEvent) => {
    // Opened in a new tab: this page stays as it is
    if (event.ctrlKey || event.metaKey || event.shiftKey) return
    const target = document.getElementById(to)
    // A place in a part that is not shown: show it first, the outer part before the inner one. flushSync: a part not
    // rendered yet is still hidden and inert, and focus() on it silently does nothing
    const operator = operatorOf(target)
    if (choice && operator) flushSync(() => choice.choose(operator))
    const panel = target?.closest('[role="tabpanel"][hidden]')
    if (panel)
      flushSync(() => document.querySelector<HTMLElement>(`[aria-controls="${panel.id}"]`)?.click())
    target?.focus({ preventScroll: true })
  }
  return <Link href={`#${to}`} prefetch={false} onClick={onClick} {...props} />
}

// In a city several operators run in: a link that switches to one of them. `aria-current` marks the one shown
export function OperatorLink({ operator, ...props }: Props & { operator: string }) {
  const choice = useOperatorChoice()
  return <JumpLink aria-current={choice?.chosen === operator ? 'true' : undefined} {...props} />
}
