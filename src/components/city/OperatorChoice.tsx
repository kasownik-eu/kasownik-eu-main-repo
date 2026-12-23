'use client'

import React, {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { flushSync } from 'react-dom'

import { cn } from '@/lib/utils'

// The page of a city several operators run in holds the whole content of each of them and shows one at a time. Which one
// is a matter of the URL: the operator whose part of the page the #anchor is in (none: the first). So every switch is a
// plain link, can be shared, and Back undoes it. Nothing is stored in the browser

type Choice = {
  chosen: string
  choose: (operator: string) => void
  // Chosen without a new URL (the browser's search on the page)
  chooseFound: (operator: string) => void
}

const ChoiceContext = createContext<Choice | null>(null)

// null on pages with one operator
export const useOperatorChoice = () => useContext(ChoiceContext)

// Whose part of the page an element is in
export const operatorOf = (element: Element | null | undefined) =>
  element?.closest<HTMLElement>('[data-operator]')?.dataset.operator

const hashTarget = () => {
  // Not decoded: every anchor is a plain slug, and a mangled link ("#100%") must not throw
  const id = window.location.hash.slice(1)
  return id ? document.getElementById(id) : null
}

type Props = {
  // Slugs, the one shown first (and without JavaScript) at the start
  operators: string[]
  children: React.ReactNode
}

export function OperatorChoice({ operators: [first], children }: Props) {
  const [chosen, setChosen] = useState(first)
  // Where to scroll once this operator is on the screen
  const arrival = useRef<{ operator: string; target: Element } | null>(null)
  // The URL at the time of `chooseFound`: it still names the operator shown before
  const outdatedHash = useRef<string | null>(null)

  useEffect(() => {
    if (arrival.current?.operator !== chosen) return
    arrival.current.target.scrollIntoView()
    arrival.current = null
  }, [chosen])

  // Opened with an anchor of another operator: the browser found it hidden and stayed at the top
  useEffect(() => {
    const target = hashTarget()
    const operator = operatorOf(target)
    if (!target || !operator || operator === first) return
    arrival.current = { operator, target }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the server does not know the anchor
    setChosen(operator)
  }, [first])

  // Back and Forward, or an anchor typed into the address bar. A link (JumpLink) has already switched by itself
  useEffect(() => {
    const follow = () => {
      const { hash } = window.location
      if (hash === outdatedHash.current) return
      outdatedHash.current = null
      setChosen((now) => (hash ? (operatorOf(hashTarget()) ?? now) : first))
    }
    window.addEventListener('popstate', follow)
    window.addEventListener('hashchange', follow)
    return () => {
      window.removeEventListener('popstate', follow)
      window.removeEventListener('hashchange', follow)
    }
  }, [first])

  return (
    <ChoiceContext
      value={{
        chosen,
        choose: (operator) => {
          outdatedHash.current = null
          setChosen(operator)
        },
        chooseFound: (operator) => {
          outdatedHash.current = window.location.hash
          setChosen(operator)
        },
      }}
    >
      {children}
    </ChoiceContext>
  )
}

// One operator's sections. The browser's search on the page (Ctrl+F) also finds text of an operator that is not shown,
// and switches to it (`hidden="until-found"`, which React cannot write itself)
export function OperatorPanel({
  operator,
  children,
}: {
  operator: string
  children: React.ReactNode
}) {
  const { chosen, chooseFound } = useOperatorChoice()!
  const shown = chosen === operator
  const panel = useRef<HTMLDivElement>(null)
  const onFound = useRef(chooseFound)
  useEffect(() => {
    onFound.current = chooseFound
  })

  useLayoutEffect(() => {
    const element = panel.current
    if (!element || shown) return
    element.setAttribute('hidden', 'until-found')
    // At once, so that the browser scrolls to the found text in the final layout
    const found = () => flushSync(() => onFound.current(operator))
    element.addEventListener('beforematch', found)
    return () => element.removeEventListener('beforematch', found)
  }, [shown, operator])

  return (
    <div ref={panel} data-operator={operator} hidden={!shown}>
      {children}
    </div>
  )
}

type ColumnProps = React.ComponentProps<'section'> & {
  operator: string
  // Hides the columns of the others on screens with no room to compare
  whenOther: string
}

// An operator's short answers in the header: side by side where there is room, else only the chosen one's
export function OperatorColumn({ operator, whenOther, className, ...props }: ColumnProps) {
  const { chosen } = useOperatorChoice()!
  return (
    <section
      data-operator={operator}
      className={cn(className, chosen !== operator && whenOther)}
      {...props}
    />
  )
}
