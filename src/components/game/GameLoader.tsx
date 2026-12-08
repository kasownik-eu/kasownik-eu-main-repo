'use client'

import { Gamepad2Icon } from 'lucide-react'
import dynamic from 'next/dynamic'
import { useTranslations } from 'next-intl'
import React, { useRef } from 'react'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import type { GameState } from '@/game/core/state'

// The game (canvas, spline library) is a separate chunk, loaded when the player opens it; no server render, it is all
// browser APIs
const GameCanvas = dynamic(() => import('./GameCanvas'), {
  ssr: false,
  loading: () => <div className="size-full rounded-lg border bg-card" />,
})

// The game takes the whole screen, as a column of limited size: a bigger board would be a different game
export function GameLoader() {
  const t = useTranslations('Game')
  const stateRef = useRef<GameState | null>(null)

  return (
    <Dialog>
      <DialogTrigger render={<Button size="lg" className="w-full sm:w-auto" />}>
        <Gamepad2Icon aria-hidden />
        {t('play')}
      </DialogTrigger>
      <DialogContent
        showCloseButton={false}
        className="top-0 left-0 h-dvh max-h-dvh max-w-none translate-x-0 translate-y-0 items-center overflow-hidden overscroll-none rounded-none p-2 ring-0 data-ending-style:scale-100 data-starting-style:scale-100 sm:max-w-none"
      >
        <DialogTitle className="sr-only">{t('title')}</DialogTitle>
        <div className="h-full max-h-[56rem] w-full max-w-md sm:my-auto">
          <GameCanvas stateRef={stateRef} />
        </div>
      </DialogContent>
    </Dialog>
  )
}
