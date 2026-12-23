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

import { columnId, OPERATORS_ID } from './sections'

// The page of a city several operators run in holds the whole content of each of them and shows one at a time. Which one
// is a matter of the URL: the operator whose part of the page the #anchor is in. So every switch is a plain link, can be
// shared, and Back undoes it. Nothing is stored in the browser.
// Without an anchor a city's main operator is chosen. Where there is none, nobody is: the header compares them, and the
// sections below it are the first one's until the reader chooses

type Choice = {
  // Whose sections are on the page
  shown: string
  // The same, but null as long as nobody has been chosen
  chosen: string | null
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
  // The first one is the city's main operator
  main: boolean
  children: React.ReactNode
}

export function OperatorChoice({ operators: [first], main, children }: Props) {
  const initial = main ? first : null
  const [chosen, setChosen] = useState(initial)
  // Where to scroll once this operator is on the screen
  const arrival = useRef<{ operator: string; target: Element } | null>(null)
  // The URL at the time of `chooseFound`: it still names the operator shown before
  const outdatedHash = useRef<string | null>(null)

  useEffect(() => {
    if (arrival.current?.operator !== chosen) return
    arrival.current.target.scrollIntoView()
    arrival.current = null
  }, [chosen])

  // Opened with an anchor of an operator that is not chosen: the browser found it hidden and stayed at the top
  useEffect(() => {
    const target = hashTarget()
    const operator = operatorOf(target)
    if (!target || !operator || operator === initial) return
    // Without a main operator the header starts with whose ticket the trip needs: do not skip it
    const header = main
      ? null
      : target.id === columnId(operator) && target.closest(`#${OPERATORS_ID}`)
    arrival.current = { operator, target: header || target }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the server does not know the anchor
    setChosen(operator)
  }, [initial, main])

  // Back and Forward, or an anchor typed into the address bar. A link (JumpLink) has already switched by itself
  useEffect(() => {
    const follow = () => {
      const { hash } = window.location
      if (hash === outdatedHash.current) return
      outdatedHash.current = null
      setChosen((now) => (hash ? (operatorOf(hashTarget()) ?? now) : initial))
    }
    window.addEventListener('popstate', follow)
    window.addEventListener('hashchange', follow)
    return () => {
      window.removeEventListener('popstate', follow)
      window.removeEventListener('hashchange', follow)
    }
  }, [initial])

  return (
    <ChoiceContext
      value={{
        shown: chosen ?? first,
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
  const { shown: current, chooseFound } = useOperatorChoice()!
  const shown = current === operator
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

type ColumnProps = React.ComponentProps<'section'> & { operator: string }

// One operator in the header of a city without a main one. All are always there: `data-chosen` is for the styles, which on
// a small screen open only the chosen one's answers
export function OperatorColumn({ operator, ...props }: ColumnProps) {
  const chosen = useOperatorChoice()?.chosen === operator
  return <section data-operator={operator} data-chosen={chosen ? '' : undefined} {...props} />
}
