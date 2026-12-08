'use client'

import { useEffect } from 'react'

import { useRouter } from '@/i18n/navigation'
import { konami } from '@/lib/triggers'

// The Konami code on any page opens the hidden game
export function KonamiTrigger() {
  const router = useRouter()

  useEffect(() => {
    const press = konami()
    const onKey = (event: KeyboardEvent) => {
      // Typing in the search field is not a code
      const target = event.target as HTMLElement
      if (target.closest?.('input, textarea, select, [contenteditable="true"]')) return
      if (press(event.key)) router.push('/game')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [router])

  return null
}
